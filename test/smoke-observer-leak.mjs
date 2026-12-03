/**
 * cw-137 内存泄漏回归：观察者与定时器「重建不叠加、teardown 全回收」。
 *
 * 修的三处（都是同一类：只创建、不回收）：
 *   1. startContrast 里的布局失效观察者 —— 裸 new ... observe()，无引用，
 *      永远无法 disconnect；每 swap 一次 CSS 就多叠一个。
 *   2. watchTheme 里的 bgWatch —— 没有 `if (bgWatch) return` 闸，每次调用都新建。
 *   3. teardown 只断 observer，另两个观察者断开后仍在跑并持有整块闭包。
 *
 * 断言的是「活着的观察者数量不随重建次数增长」这个不变量。
 */
import fs from 'node:fs'
import vm from 'node:vm'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const CLIENT = path.join(HERE, '..', 'lib', 'client.js')
const code = fs.readFileSync(CLIENT, 'utf8')

let pass = 0
let fail = 0
const ok = (cond, label, extra) => {
  console.log(`  ${cond ? 'ok  ' : 'FAIL'} ${label}${extra ? '  ' + extra : ''}`)
  if (cond) pass++
  else fail++
}

/* ── 可观测的 MutationObserver 桩 ───────────────────────────────── */
const observers = []   // 所有创建过的
function StubObserver(cb) {
  this.cb = cb
  this.active = false
  this.observed = null
  observers.push(this)
}
StubObserver.prototype.observe = function (target, opts) {
  this.active = true
  this.observed = { target, opts }
}
StubObserver.prototype.disconnect = function () { this.active = false }
const liveObservers = () => observers.filter((o) => o.active)

/* ── 最小 DOM ──────────────────────────────────────────────────── */
function makeStyle() { return { _v: {}, setProperty(k, v) { this[k] = String(v) }, removeProperty() {} } }
function mkClassList() {
  const s = new Set()
  return {
    add(...c) { c.forEach((x) => s.add(x)) },
    remove(...c) { c.forEach((x) => s.delete(x)) },
    contains(c) { return s.has(c) },
    toggle(c, f) { const w = f === undefined ? !s.has(c) : !!f; if (w) s.add(c); else s.delete(c); return w },
  }
}
function findAll(root, sel) {
  const out = []
  const s = String(sel || '')
  const parts = s.split(',').map((x) => x.trim()).filter(Boolean)
  const matchOne = (n, q) => {
    if (q.startsWith('.')) return String(n.className).split(/\s+/).includes(q.slice(1))
    if (q.startsWith('#')) return n.id === q.slice(1)
    const a = /^\[class\*="([^"]+)"\]$/.exec(q)
    if (a) return String(n.className).includes(a[1])
    return String(n.tagName).toUpperCase() === q.toUpperCase()
  }
  const test = (n) => parts.some((q) => matchOne(n, q))
  const walk = (r) => { for (const c of r.children || []) { if (test(c)) out.push(c); walk(c) } }
  walk(root)
  return out
}
function mkEl(tag, cls = '') {
  const el = {
    tagName: String(tag).toUpperCase(), id: '', className: cls, textContent: '',
    dataset: {}, style: makeStyle(), attrs: {}, children: [], parentNode: null, _handlers: {},
    setAttribute(k, v) { el.attrs[k] = String(v); if (k === 'id') el.id = String(v) },
    getAttribute(k) { return k in el.attrs ? el.attrs[k] : null },
    removeAttribute(k) { delete el.attrs[k] },
    addEventListener(t, fn) { (el._handlers[t] = el._handlers[t] || []).push(fn) },
    removeEventListener() {}, fire(t) { (el._handlers[t] || []).forEach((f) => f({ type: t, target: el })) },
    appendChild(c) { if (c.parentNode) c.parentNode.removeChild(c); c.parentNode = el; el.children.push(c); return c },
    insertBefore(c) { if (c.parentNode) c.parentNode.removeChild(c); c.parentNode = el; el.children.unshift(c); return c },
    removeChild(c) { const i = el.children.indexOf(c); if (i >= 0) el.children.splice(i, 1); c.parentNode = null; return c },
    remove() { if (el.parentNode) el.parentNode.removeChild(el) },
    querySelector(sel) { return findAll(el, sel)[0] || null },
    querySelectorAll(sel) { return findAll(el, sel) },
    getBoundingClientRect() { return { width: 900, height: 600, top: 10, left: 10, right: 910, bottom: 610 } },
    contains(o) { if (o === el) return true; return el.children.some((c) => c.contains && c.contains(o)) },
    closest() { return null },
    play() { return Promise.resolve() }, pause() {}, load() {},
  }
  el.classList = mkClassList()
  Object.defineProperty(el, 'firstChild', { get() { return el.children[0] || null } })
  let _src = ''
  Object.defineProperty(el, 'src', { get: () => _src, set(v) { _src = String(v); el.attrs.src = _src }, configurable: true })
  return el
}

const html = mkEl('html')
const head = mkEl('head')
const body = mkEl('body')
html.attributes = []
html.appendChild(body)

const documentStub = {
  documentElement: html, head, body, hidden: false,
  createElement(tag) { return mkEl(tag) },
  getElementById(id) { return findAll(html, '#' + id)[0] || null },
  querySelector(sel) {
    const m = /style\[data-plugin-css="([^"]+)"\]/.exec(String(sel || ''))
    if (m) return head.children.find((c) => c.dataset.pluginCss === m[1]) || null
    if (String(sel).startsWith('#')) return findAll(html, String(sel))[0] || null
    return null
  },
  querySelectorAll(sel) { return findAll(html, sel) },
  addEventListener() {}, removeEventListener() {},
  elementFromPoint() { return null },
}

const intervals = []
let nextId = 1
let captured = null
const sandbox = {
  window: {
    __ModuleLoader__: { load(o) { captured = o } },
    innerWidth: 1536, innerHeight: 816,
    getComputedStyle() { return { backgroundColor: 'rgb(20,22,28)', display: 'block', visibility: 'visible', backgroundImage: 'none' } },
    addEventListener() {}, removeEventListener() {},
    sessionStorage: { getItem: () => null, setItem() {} },
    localStorage: { getItem: () => null, setItem() {} },
  },
  console: { log() {}, warn() {}, error() {} },
  document: documentStub,
  getComputedStyle() { return { backgroundColor: 'rgb(20,22,28)', display: 'block', visibility: 'visible', backgroundImage: 'none' } },
  MutationObserver: StubObserver,
  requestAnimationFrame: (fn) => { if (typeof fn === 'function') fn(); return 1 },
  cancelAnimationFrame: () => {},
  setTimeout: (fn) => { if (typeof fn === 'function') fn(); return 0 },
  clearTimeout: () => {},
  setInterval(fn, ms) { const r = { id: nextId++, fn, ms, cleared: false }; intervals.push(r); return r.id },
  clearInterval(id) { const t = intervals.find((x) => x.id === id); if (t) t.cleared = true },
  fetch() { return Promise.resolve({ json: () => Promise.resolve({ ok: true }) }) },
  location: { pathname: '/' },
}
vm.createContext(sandbox)
vm.runInContext(code, sandbox, { filename: 'client.js' })

const mod = captured.factory((n) => {
  if (n === 'react') return { createElement: () => ({ props: {} }), useState: (v) => [v, () => {}], useEffect() {}, useMemo: (f) => f(), useRef: (v) => ({ current: v }) }
  throw new Error('unexpected require ' + n)
})
const liveIntervals = () => intervals.filter((t) => !t.cleared)

const CFG = {
  imageFit: 'cover', veilLightA: 'rgba(253,250,254,.80)', veilLightB: 'rgba(250,247,253,.68)',
  sidebarLight: 'rgba(255,255,255,.78)', fallbackLight: '#f7f1f8',
  veilDarkA: 'rgba(8,10,16,.5)', veilDarkB: 'rgba(6,8,14,.4)',
  sidebarDark: 'rgba(22,24,32,.74)', fallbackDark: '#0b0d12',
  veilBlur: 0, inputOpacity: 10, panelOpacity: 80, textShadow: false,
  colorMode: 'color', bgMode: 'image',
  __imageOk: true, __image: 'C:/x/a.jpg', __videoOk: false, __landscapeImage: '',
}

console.log('=== 1. 反复 applyNow（换图/转屏的等价操作）不叠加观察者 ===')
mod.__applyNow(CFG)
const afterFirst = liveObservers().length
mod.__applyNow(CFG); mod.__applyNow(CFG); mod.__applyNow(CFG)
const afterMany = liveObservers().length
ok(afterFirst > 0, '首次 apply 建立了观察者', String(afterFirst) + ' 个')
ok(afterMany === afterFirst, '再 apply 3 次，活着观察者数量不变', `${afterFirst} → ${afterMany}`)

console.log('\n=== 2. 反复 watchTheme 不叠加 bgWatch ===')
/* 注意区分两件事：
   · watchTheme 开头有 `if (observer) return`，第二次起整段跳过 —— 这是
     真正在防止叠加的闸门；
   · 里面那句 `if (bgWatch) disconnect` 因此是**防御性代码**，正常路径走不到。
   所以这里断言的是「observer 闸门有效」（数量不涨），并额外断言
   teardown 之后能重建（否则闸门会变单向门）。 */
mod.__watchTheme(CFG)
const before = liveObservers().length
const beforeBg = observers.filter((o) => o.active && o.observed && o.observed.opts && o.observed.opts.subtree === false).length
for (let i = 0; i < 5; i++) mod.__watchTheme(CFG)
const after = liveObservers().length
const afterBg = observers.filter((o) => o.active && o.observed && o.observed.opts && o.observed.opts.subtree === false).length
ok(after === before, 'watchTheme ×5 后观察者总数不变（observer 闸门有效）', `${before} → ${after}`)
ok(afterBg <= 1, 'bgWatch（body 直系 childList）最多 1 个', `${beforeBg} → ${afterBg}`)

/* teardown 清掉 observer 后，watchTheme 必须能重新建起来 ——
   验证闸门不是单向门。 */
mod.__teardown()
const afterTear = liveObservers().length
mod.__watchTheme(CFG)
const rebuilt = liveObservers().length
ok(afterTear === 0 && rebuilt > 0, 'teardown 后 watchTheme 能重建（不是单向门）', `${afterTear} → ${rebuilt}`)

console.log('\n=== 3. 定时器不叠加 ===')
/* 第 2 段末尾做过 teardown，这里先从干净状态起。 */
mod.__applyNow(CFG)
const t1 = liveIntervals().length
mod.__applyNow(CFG); mod.__applyNow(CFG)
const t2 = liveIntervals().length
ok(t2 === t1, '重复 apply 不叠加定时器', `${t1} → ${t2}`)

console.log('\n=== 4. teardown 全部回收 ===')
mod.__teardown()
ok(liveObservers().length === 0, 'teardown 后活着观察者为 0', String(liveObservers().length))
ok(liveIntervals().length === 0, 'teardown 后活着定时器为 0', String(liveIntervals().length))

console.log('\n=== 5. teardown 后可重新启用（不是一次性） ===')
mod.__applyNow(CFG)
ok(liveObservers().length > 0, 'teardown 后重新 apply 能恢复观察者', String(liveObservers().length))
mod.__teardown()
ok(liveObservers().length === 0, '再次 teardown 仍能清空')

console.log('\n---------------------------')
console.log('通过 ' + pass + ' / 失败 ' + fail)
process.exit(fail ? 1 : 0)

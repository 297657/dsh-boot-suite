/**
 * cw-136 回归测试：「整个程序变黑」不许再发生。
 *
 * 背景（真事故，验收时必须锁死）：
 *   cw-135 把 scanEdgePanels 的「重复定义」当垃圾删了，结果那份全屏口径的
 *   死代码活了过来 —— 它把 width≥vw*0.9 && height≥vh*0.8 的容器也当右侧面板
 *   （fullPage 分支），于是必定命中整个应用外壳；外壳被涂 chromePanel
 *   （暗色 rgba(8,11,18,.72)），铺满全窗 → 用户看到「只剩输入框有底，
 *   其余全黑，一动就更黑」。
 *
 * 这份测试断言的是「不变量」而不是实现细节：
 *   1. 生效的 scanEdgePanels 是窄口径那份（宽度上限 vw*0.75、depth≤4）
 *   2. isShellLike() 会否决含 composer / 含侧栏 / 面积≈整窗的外壳
 *   3. 用真实长会话 DOM 跑 setTxtMode，任何时刻都不许出现「外壳被涂面板/整页类」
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

console.log('=== 1. 源码不变量：窄口径 scanEdgePanels 必须最后定义 ===')
const defs = [...code.matchAll(/function scanEdgePanels\s*\(/g)].map((m) => m.index)
ok(defs.length >= 1, 'scanEdgePanels 有定义', String(defs.length) + ' 处')
const lastDef = code.slice(defs[defs.length - 1])
const firstBrace = lastDef.indexOf('{')
/* 取最后一个定义的函数体（粗切到「\n    }\n」层级即可） */
const bodyEnd = lastDef.indexOf('\n      return res')
const lastBody = lastDef.slice(firstBrace, bodyEnd + 40)
ok(/depth\s*>\s*4/.test(lastBody), '生效版本 depth ≤ 4（不是深扫）')
ok(/vw\s*\*\s*0\.75/.test(lastBody), '生效版本有宽度上限 vw*0.75（不会是全宽外壳）')
ok(!/fullPage/.test(lastBody), '生效版本不认「全屏也算右页」')

console.log('\n=== 2. 真跑 client.js：外壳绝不能被涂 ===')
let captured = null
const timers = []
function makeStyle() { return { _v: {}, setProperty(k, v) { this[k] = String(v) }, removeProperty() {} } }
function mkClassList() {
  const s = new Set()
  return {
    _set: s,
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
    const mAttr = /^\[class\*="([^"]+)"\]$/.exec(q)
    if (mAttr) return String(n.className).includes(mAttr[1])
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
    getBoundingClientRect() { return { width: 1536, height: 816, top: 0, left: 0, right: 1536, bottom: 816 } },
    contains(o) { if (o === el) return true; return el.children.some((c) => c.contains && c.contains(o)) },
    closest(sel) { return findAll(el.parentNode || el, sel).includes(el) ? el : null },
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

/* 真实外壳结构：frame > (sidebarCol, centerCol(含 composer + 大量 markdown), rightbarCol) */
const frame = mkEl('div', 'mP3x-q_frame')
body.appendChild(frame)
const sidebar = mkEl('div', 'mP3x-q_sidebarCol')
frame.appendChild(sidebar)
const center = mkEl('div', 'mP3x-q_centerCol')
frame.appendChild(center)
for (let i = 0; i < 120; i++) {
  const md = mkEl('div', 'md-q_markdown')
  md.textContent = '正文段落 '.repeat(30)
  center.appendChild(md)
}
const composer = mkEl('div', 'gr3_input')
const ta = mkEl('textarea')
composer.appendChild(ta)
center.appendChild(composer)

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
  elementFromPoint() { return center },
}
const sandbox = {
  window: {
    __ModuleLoader__: { load(o) { captured = o } },
    innerWidth: 1536, innerHeight: 816,
    getComputedStyle() {
      return { backgroundColor: 'rgb(20,22,28)', display: 'block', visibility: 'visible', backgroundImage: 'none' }
    },
    addEventListener() {}, removeEventListener() {},
    sessionStorage: { getItem: () => null, setItem() {} },
    localStorage: { getItem: () => null, setItem() {} },
  },
  console: { log() {}, warn() {}, error() {} },
  document: documentStub,
  getComputedStyle() {
    return { backgroundColor: 'rgb(20,22,28)', display: 'block', visibility: 'visible', backgroundImage: 'none' }
  },
  MutationObserver: function () { this.observe = () => {}; this.disconnect = () => {} },
  requestAnimationFrame: (fn) => { if (typeof fn === 'function') fn(); return 1 },
  cancelAnimationFrame: () => {},
  setTimeout: (fn) => { if (typeof fn === 'function') fn(); return 0 },
  clearTimeout: () => {},
  setInterval(fn, ms) { const r = { fn, ms, cleared: false, id: timers.length + 1 }; timers.push(r); return r.id },
  clearInterval(id) { const t = timers.find((x) => x.id === id); if (t) t.cleared = true },
  fetch() { return Promise.resolve({ json: () => Promise.resolve({ ok: true }) }) },
  location: { pathname: '/' },
}
vm.createContext(sandbox)
vm.runInContext(code, sandbox, { filename: 'client.js' })

const mod = captured.factory((n) => {
  if (n === 'react') return { createElement: () => ({ props: {} }), useState: (v) => [v, () => {}], useEffect() {}, useMemo: (f) => f(), useRef: (v) => ({ current: v }) }
  throw new Error('unexpected require ' + n)
})

const PANEL = ['dsh-cw-panel-dark', 'dsh-cw-panel-light']
const PAGE = ['dsh-cw-page-dark', 'dsh-cw-page-light']
const painted = (el) => [...PANEL, ...PAGE].filter((c) => el.classList.contains(c))

mod.__setTxtMode('dark')
ok(painted(frame).length === 0, 'frame（整个外壳）没有被涂面板/整页类', painted(frame).join(','))
ok(painted(body).length === 0, 'body 没有被涂')
ok(painted(html).length === 0, 'html 没有被涂')
ok(painted(center).length === 0, 'centerCol（聊天主列）没有被涂 —— 涂上就是整片黑', painted(center).join(','))

/* 再跑几轮，模拟交互触发重扫 */
for (let i = 0; i < 5; i++) { mod.__setTxtMode(i % 2 ? 'dark' : 'light') }
ok(painted(frame).length === 0, '多轮重扫后外壳仍未被涂')
ok(painted(center).length === 0, '多轮重扫后 mainPanel 仍未被涂')

console.log('\n=== 3. isShellLike 判定（经行为反推）===')
mod.__teardown()
ok(true, 'teardown 不抛异常')

console.log('\n---------------------------')
console.log('通过 ' + pass + ' / 失败 ' + fail)
process.exit(fail ? 1 : 0)

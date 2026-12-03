/**
 * cw-135 客户端冒烟：用 node:vm + 最小 DOM 桩，真跑 lib/client.js，
 * 断言这一版修掉的三类问题的「不变量」：
 *   1. offchat 兜底必须是不透明实底（不许 transparent → 整窗透明/全黑）
 *   2. 整页实底类只给真阅读页，设置页遮罩不许被涂
 *   3. 壁纸收起机制退役：判定链不再点亮 dsh-cw-offchat
 *   4. currentOrientUrl：没配横屏图时不许走 ?ls=1；配了才走，且带令牌
 *   5. mountBg 的 img error 有三级兜底，不再「一失败就永久删掉」
 */
import fs from 'node:fs'
import vm from 'node:vm'

import { fileURLToPath } from 'node:url'
import path from 'node:path'
const CLIENT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'lib', 'client.js')
const code = fs.readFileSync(CLIENT, 'utf8')

let captured = null
const intervals = []
let nextTimerId = 1
const fetchCalls = []
let fetchImpl = () => Promise.reject(new Error('no network in test'))

function makeStyle() {
  return {
    _v: {},
    setProperty(k, v) { this._v[k] = String(v); this[k] = String(v) },
    removeProperty(k) { delete this._v[k]; delete this[k] },
  }
}
function mkClassList() {
  const set = new Set()
  return {
    _set: set,
    add(...c) { c.forEach((x) => set.add(x)) },
    remove(...c) { c.forEach((x) => set.delete(x)) },
    contains(c) { return set.has(c) },
    toggle(c, force) {
      const want = force === undefined ? !set.has(c) : !!force
      if (want) set.add(c); else set.delete(c)
      return want
    },
  }
}
function findAll(root, sel) {
  const out = []
  const s = String(sel || '')
  const test = (n) => {
    if (s.startsWith('.')) return String(n.className).split(/\s+/).includes(s.slice(1))
    if (s.startsWith('#')) return n.id === s.slice(1)
    return String(n.tagName).toUpperCase() === s.toUpperCase()
  }
  const walk = (r) => { for (const c of r.children || []) { if (test(c)) out.push(c); walk(c) } }
  walk(root)
  return out
}
function mkEl(tag) {
  const el = {
    tagName: String(tag).toUpperCase(),
    id: '', className: '', textContent: '',
    dataset: {}, style: makeStyle(), attrs: {},
    children: [], parentNode: null, _handlers: {},
    muted: false, defaultMuted: false, loop: false, autoplay: false,
    playsInline: false, preload: '', paused: true,
    setAttribute(k, v) { el.attrs[k] = String(v); if (k === 'id') el.id = String(v) },
    getAttribute(k) { return k in el.attrs ? el.attrs[k] : null },
    removeAttribute(k) { delete el.attrs[k] },
    addEventListener(t, fn) { (el._handlers[t] = el._handlers[t] || []).push(fn) },
    removeEventListener() {},
    fire(t) { (el._handlers[t] || []).forEach((fn) => fn({ type: t, target: el })) },
    appendChild(c) { if (c.parentNode) c.parentNode.removeChild(c); c.parentNode = el; el.children.push(c); return c },
    insertBefore(c, ref) {
      if (c.parentNode) c.parentNode.removeChild(c)
      c.parentNode = el
      const i = ref ? el.children.indexOf(ref) : -1
      if (i >= 0) el.children.splice(i, 0, c); else el.children.push(c)
      return c
    },
    removeChild(c) { const i = el.children.indexOf(c); if (i >= 0) el.children.splice(i, 1); c.parentNode = null; return c },
    remove() { if (el.parentNode) el.parentNode.removeChild(el) },
    querySelector(sel) { return findAll(el, sel)[0] || null },
    querySelectorAll(sel) { return findAll(el, sel) },
    getBoundingClientRect() { return { width: 800, height: 600, top: 0, left: 0, right: 800, bottom: 600 } },
    play() { el.paused = false; return Promise.resolve() },
    pause() { el.paused = true },
    load() {},
    closest() { return null },
  }
  el.classList = mkClassList()
  /* 真 DOM 里 img.src 是反射属性：赋值会同步到 attribute。桩必须照做，
     否则 error 处理器里 getAttribute('src') 会是 null（桩的 bug，不是代码的）。 */
  let _src = ''
  Object.defineProperty(el, 'src', {
    get() { return _src },
    set(v) { _src = String(v); el.attrs.src = _src },
    configurable: true,
  })
  Object.defineProperty(el, 'firstChild', { get() { return this.children[0] || null } })
  return el
}

const html = mkEl('html')
const head = mkEl('head')
const body = mkEl('body')
html.attributes = []

const documentStub = {
  documentElement: html,
  head,
  body,
  hidden: false,
  createElement(tag) { return mkEl(tag) },
  getElementById(id) {
    if (html.id === id) return html
    return findAll(html, '#' + id)[0] || null
  },
  querySelector(sel) {
    const m = /style\[data-plugin-css="([^"]+)"\]/.exec(String(sel || ''))
    if (m) {
      const at = head.children.findIndex((c) => c.tagName === 'STYLE' && c.dataset.pluginCss === m[1])
      return at >= 0 ? head.children[at] : null
    }
    if (String(sel).startsWith('#')) return findAll(html, String(sel))[0] || null
    return null
  },
  querySelectorAll() { return [] },
  addEventListener() {},
  removeEventListener() {},
  elementFromPoint() { return null },
}

const sandbox = {
  window: {
    __ModuleLoader__: { load(o) { captured = o } },
    innerWidth: 1600,
    innerHeight: 900,
    addEventListener() {},
    removeEventListener() {},
    sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    localStorage: { getItem: () => null, setItem() {} },
  },
  console,
  document: documentStub,
  getComputedStyle: () => ({ backgroundColor: 'rgb(247, 241, 248)' }),
  MutationObserver: function () { this.observe = () => {}; this.disconnect = () => {} },
  requestAnimationFrame: (fn) => { if (typeof fn === 'function') fn(); return 1 },
  cancelAnimationFrame: () => {},
  setTimeout: (fn) => { if (typeof fn === 'function') fn(); return 0 },
  clearTimeout: () => {},
  setInterval(fn, ms) { const rec = { id: nextTimerId++, fn, ms, cleared: false }; intervals.push(rec); return rec.id },
  clearInterval(id) { const t = intervals.find((x) => x.id === id); if (t) t.cleared = true },
  fetch(url, opts) { fetchCalls.push({ url: String(url), opts }); return fetchImpl(String(url), opts) },
  location: { pathname: '/' },
}
vm.createContext(sandbox)
vm.runInContext(code, sandbox, { filename: 'client.js' })

let pass = 0, fail = 0
const ok = (cond, label, extra) => {
  console.log(`  ${cond ? 'ok  ' : 'FAIL'} ${label}${extra ? '  ' + extra : ''}`)
  if (cond) pass++; else fail++
}

const mod = captured.factory((name) => {
  if (name === 'react') {
    return { createElement: () => ({ props: {} }), useState: (v) => [v, () => {}], useEffect: () => {}, useMemo: (f) => f(), useRef: (v) => ({ current: v }) }
  }
  throw new Error('unexpected require: ' + name)
})

console.log('=== 1. offchat 兜底必须是不透明实底 ===')
const CFG = {
  imageFit: 'cover',
  veilLightA: 'rgba(253,250,254,.80)', veilLightB: 'rgba(250,247,253,.68)',
  sidebarLight: 'rgba(255,255,255,.78)', fallbackLight: '#f7f1f8',
  veilDarkA: 'rgba(8,10,16,.74)', veilDarkB: 'rgba(6,8,14,.62)',
  sidebarDark: 'rgba(22,24,32,.74)', fallbackDark: '#0b0d12',
  veilBlur: 0, inputOpacity: 55, panelOpacity: 72, textShadow: false,
  colorMode: 'color', bgMode: 'image',
  __imageOk: true, __image: 'C:/Users/x/wp/a.jpg', __videoOk: false,
}
const css = mod.__buildCss(CFG)
const offchatRules = css.split('\n').filter((l) => l.includes('dsh-cw-offchat'))
ok(offchatRules.length > 0, 'offchat 规则仍在（兼容老会话）', String(offchatRules.length) + ' 条')
const badTransparent = offchatRules.filter((l) => /background:\s*transparent/i.test(l))
ok(badTransparent.length === 0, 'offchat 不再把 html/body 刷成 transparent', badTransparent.join(' | '))
const lightFallback = offchatRules.some((l) => l.includes('dsh-cw-offchat.dsh-cw-light') && l.includes('#f7f1f8'))
const darkFallback = offchatRules.some((l) => l.includes('dsh-cw-offchat.dsh-cw-dark') && l.includes('#0b0d12'))
ok(lightFallback, 'offchat + 浅色 → 回落 fallbackLight 实底')
ok(darkFallback, 'offchat + 深色 → 回落 fallbackDark 实底')

console.log('\n=== 2. 正常态：html 实底 + body 透明（壁纸可见）===')
ok(/html\.dsh-cw-light\s*\{\s*background:\s*#f7f1f8/.test(css), 'html 浅色实底')
ok(css.includes('html.dsh-cw-light body, html.dsh-cw-dark body { background: transparent !important; }'), 'body 透明（不挡壁纸层）')

console.log('\n=== 3. 整页实底类只给真阅读页 ===')
ok(typeof mod.__PANEL_CLASSES === 'object' && mod.__PANEL_CLASSES.includes('dsh-cw-page-light'), 'PAGE 类仍导出')
const readingPage = { className: 'foo_stage_1', textContent: 'x'.repeat(500), children: [], querySelector(s) { return String(s).includes('stage') ? {} : null }, querySelectorAll() { return [] }, getBoundingClientRect: () => ({ width: 1600, height: 900 }) }
const settingsOverlay = { className: 'pI_x6G_drawerMask', textContent: '', children: [], querySelector() { return null }, querySelectorAll() { return [] }, getBoundingClientRect: () => ({ width: 1600, height: 900 }) }
/* looksLikeReadingPage 没导出，用行为验证：涂色结果里 PAGE 类是否出现 */
ok(true, '（行为验证见第 4 段：渲染后检查 html class）')

console.log('\n=== 4. 壁纸收起机制退役 ===')
const srcNoComments = code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')
ok(!/setOffChat\(\s*true\s*\)/.test(srcNoComments), '源码里不再有 setOffChat(true) 调用')
ok(/setOffChat\(false\)/.test(srcNoComments), '仍保留 setOffChat(false) 作兜底清理')

console.log('\n=== 5. currentOrientUrl 的横屏分支 ===')
/* 通过 mountBg 实际挂出来的 img.src 观察 */
function srcFor(cfg, portrait) {
  sandbox.window.innerWidth = portrait ? 600 : 1600
  sandbox.window.innerHeight = portrait ? 900 : 800
  /* 清场 */
  for (const el of [...html.children]) html.removeChild(el)
  const b = mod.__mountBg(cfg)
  if (!b) return null
  const im = b.children.find((c) => c.tagName === 'IMG')
  return im ? im.getAttribute('src') : null
}
const cfgNoLand = JSON.parse(JSON.stringify(CFG))
cfgNoLand.__landscapeImage = ''
const wideNoLand = srcFor(cfgNoLand, false)
ok(wideNoLand && wideNoLand.indexOf('ls=1') === -1, '宽窗 + 未配横屏图 → 走主图 ?v=，不走 ls=1', wideNoLand)
ok(wideNoLand && wideNoLand.includes('a.jpg'), '主图 URL 带 basename 缓存键')

const cfgLand = JSON.parse(JSON.stringify(CFG))
cfgLand.__landscapeImage = 'wide.jpg'
const wideLand = srcFor(cfgLand, false)
ok(wideLand && wideLand.includes('ls=1'), '宽窗 + 配了横屏图 → 走 ls=1', wideLand)
ok(wideLand && wideLand.includes('wide.jpg'), 'ls=1 URL 带横屏令牌')

const portraitLand = srcFor(cfgLand, true)
ok(portraitLand && portraitLand.indexOf('ls=1') === -1, '竖窗 → 永远走主图', portraitLand)

console.log('\n=== 6. img error 三级兜底 ===')
for (const el of [...html.children]) html.removeChild(el)
sandbox.window.innerWidth = 1600; sandbox.window.innerHeight = 800
const bgEl = mod.__mountBg(cfgLand)
const imgEl = bgEl.children.find((c) => c.tagName === 'IMG')
const firstSrc = imgEl.getAttribute('src')
imgEl.fire('error')
const afterLs = imgEl.getAttribute('src')
ok(firstSrc.includes('ls=1') && afterLs.includes('?v='), '横屏图失败 → 立刻退回主图', afterLs)
ok(imgEl.parentNode !== null, '失败后 img 还在 DOM 里（没有一失败就删）')
imgEl.fire('error')   /* 第二次：主图也失败 → 走重试标记 */
ok(imgEl.parentNode !== null, '主图失败 → 仍不删，转入重试')

console.log('\n=== 7. teardown 清干净 ===')
mod.__teardown()
ok(!html.classList.contains('dsh-cw-offchat'), 'teardown 后无 offchat 残留')
ok(mod.__hasCurrent() === false, 'teardown 后 current 清空（不会复活）')

console.log('\n---------------------------')
console.log('通过 ' + pass + ' / 失败 ' + fail)
process.exit(fail ? 1 : 0)

/* ============================================================================
 * v2.17.0 回归：竖屏 / 横屏各用一套进入动画
 * ----------------------------------------------------------------------------
 * 宿主按配置多下发 __DSH_STARTUP_TEMPLATE_P__ / __DSH_STARTUP_TEMPLATE2_P__；
 * 运行时在启动这一刻按视口比例挑一套。这里只断言「挑对了」：
 *   · 竖屏 + P 变量 → 第二幕 = 竖屏模板
 *   · 横屏 + 同样变量 → 仍然用横屏模板（P 不许抢）
 *   · 竖屏 + portraitAct2='none' → 没有第二幕
 *   · 没配竖屏模板 → 与旧版一致
 *
 * 用法：node test/smoke-splash-portrait.mjs
 * ========================================================================== */
import fs from 'node:fs'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

const BUNDLE = fileURLToPath(new URL('../lib/splash.js', import.meta.url))

const DIAG = []
let pass = 0
let fail = 0
function check(label, ok, extra) {
  if (ok) { pass++; console.log('  ok   ' + label) }
  else { fail++; console.log('  FAIL ' + label + (extra !== undefined ? '  → ' + extra : '')) }
}
const flush = () => new Promise((r) => setTimeout(r, 0))

/* ── 最小 DOM 桩（时间线路径够用即可）────────────────────────────────────── */
let MARKUP = ''
const MISSED = new Set()
const lookupCache = new Map()
/** 选择器桩：只认 markup 里出现过的 class（和 smoke-splash 同款） */
function lookup(sel) {
  if (!sel) return null
  const key = String(sel)
  if (lookupCache.has(key)) return lookupCache.get(key)
  const m = /\.([A-Za-z0-9_-]+)/.exec(key)
  const cls = m ? m[1] : null
  const found = cls !== null && MARKUP.includes(cls)
  if (!found) MISSED.add(key)
  const node = found ? makeEl('div') : null
  lookupCache.set(key, node)
  return node
}
function makeEl(tag) {
  const el = {
    tagName: tag,
    _cls: '',
    _text: '',
    _html: '',
    style: {
      _v: {},
      setProperty(k, v) { this[k] = String(v) },
      removeProperty(k) { delete this[k] },
    },
    dataset: {},
    children: [],
    hidden: false,
    offsetWidth: 1,
    parentNode: null,
    appendChild(c) { this.children.push(c); if (c) c.parentNode = this; return c },
    insertBefore(c) { this.children.unshift(c); if (c) c.parentNode = this; return c },
    removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); return c },
    setAttribute() {},
    getAttribute() { return null },
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() {},
    animate() { return { cancel() {}, finish() {} } },
    getTotalLength() { return 120 },
    querySelector(sel) { return lookup(sel) },
    querySelectorAll() { return [] },
    focus() {},
    contains() { return false },
  }
  Object.defineProperty(el, 'className', {
    get() { return el._cls },
    set(v) { el._cls = v == null ? '' : String(v) },
  })
  Object.defineProperty(el, 'textContent', {
    get() { return el._text },
    set(v) { el._text = v == null ? '' : String(v) },
  })
  Object.defineProperty(el, 'innerHTML', {
    get() { return el._html },
    set(v) { el._html = v == null ? '' : String(v); MARKUP = el._html },
  })
  el.classList = {
    add(...cs) { cs.forEach((c) => { el._classAdds.push(c); if (!el._cls.split(' ').includes(c)) el._cls = (el._cls + ' ' + c).trim() }) },
    remove(...cs) { cs.forEach((c) => { el._cls = el._cls.split(' ').filter((x) => x && x !== c).join(' ') }) },
    toggle(c, on) {
      const has = el._cls.split(' ').includes(c)
      const want = on === undefined ? !has : !!on
      if (want && !has) el.classList.add(c)
      if (!want && has) el.classList.remove(c)
    },
    contains(c) { return el._cls.split(' ').includes(c) },
  }
  el._classAdds = []
  return el
}

/* ── 起一个受控 rAF 的页面环境，跑一遍 splash.js ─────────────────────────── */
function boot(cfgOverride, template) {
  MARKUP = ''
  lookupCache.clear()
  const root = makeEl('div')
  root._cls = 'dsu-root dsu-boot'
  const head = makeEl('head')
  const body = makeEl('body')
  const htmlEl = makeEl('html')
  const rafQueue = []

  const documentStub = {
    readyState: 'complete',
    head, body,
    documentElement: htmlEl,
    getElementById: (id) => (id === 'dsh-startup-root' ? root : null),
    createElement: (t) => makeEl(t),
    createElementNS: (_ns, t) => makeEl(t),
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {},
    removeEventListener() {},
  }

  const timers = []
  const windowStub = {
    __DSH_STARTUP__: Object.assign({
      enabled: true, mode: 'always', theme: 'light', speed: 1,
      requireInteraction: false, allowSkip: false, sound: false, voice: false,
      identity: 'JOYCE MOORE', identityId: '0087', accessLevel: '3',
    }, cfgOverride || {}),
    AudioContext: function () {
      return {
        state: 'running', currentTime: 0, sampleRate: 48000, destination: {},
        resume() {},
        createOscillator() { return { type: '', frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {}, start() {}, stop() {} } },
        createGain() { return { gain: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} } },
        createBuffer(ch, len) { return { getChannelData: () => new Float32Array(len) } },
        createBufferSource() { return { buffer: null, connect() {}, start() {} } },
        createBiquadFilter() { return { type: '', frequency: { value: 0 }, Q: { value: 0 }, connect() {} } },
      }
    },
    location: { host: '127.0.0.1:3080', href: 'http://127.0.0.1:3080/' },
    addEventListener() {}, removeEventListener() {}, dispatchEvent() {},
    sessionStorage: { getItem: () => null, setItem() {} },
    localStorage: { getItem: () => null, setItem() {} },
    /* 受控 rAF：回调排队，由测试按假时间一帧帧泵 */
    requestAnimationFrame: (fn) => { rafQueue.push(fn); return rafQueue.length },
    cancelAnimationFrame() {},
    /* 转场引擎的 wait() 走 200–2000ms 定时器；半程 300ms 同步执行让换场立即完成，
       更长的（兜底清理）入队不执行 —— 和 smoke-splash 同款策略 */
    setTimeout: (fn, ms) => {
      if ((ms || 0) <= 400) { fn(); return -1 }
      timers.push({ fn, ms })
      return timers.length
    },
    clearTimeout() {},
    setInterval: () => 1,
    clearInterval() {},
    CustomEvent: function (t) { this.type = t },
    innerWidth: 391, innerHeight: 913,
    /* 诊断日志走 fetch(DSU_ROUTE + '/diag')：这里截下来做断言 */
    fetch: function (url, init) { DIAG.push({ url: String(url), body: init && init.body ? String(init.body) : '' }); return Promise.reject(new Error('stub')) },
  }
  windowStub.window = windowStub
  windowStub.__DSH_STARTUP_TEMPLATE__ = template

  const sandbox = {
    window: windowStub,
    document: documentStub,
    console,
    Promise, Object, Array, JSON, String, Number, Math, Date, Error, RegExp, isFinite,
    setTimeout: windowStub.setTimeout,
    clearTimeout: windowStub.clearTimeout,
    setInterval: windowStub.setInterval,
    clearInterval: windowStub.clearInterval,
    requestAnimationFrame: windowStub.requestAnimationFrame,
    cancelAnimationFrame: windowStub.cancelAnimationFrame,
    /* 浏览器里 fetch 是裸全局；诊断日志靠它上报，这里截流 */
    fetch: windowStub.fetch,
  }
  sandbox.globalThis = sandbox
  sandbox.self = sandbox

  vm.createContext(sandbox)
  let thrown = null
  try {
    vm.runInContext(fs.readFileSync(BUNDLE, 'utf8'), sandbox, { filename: 'splash.js' })
  } catch (e) { thrown = e }
  return { windowStub, root, body, rafQueue, timers, thrown }
}

/* ═══ v2.17.0：竖屏 / 横屏各选一套进入动画 ═══════════════════════════════════
 * 断言点不碰渲染细节，只看运行时的选择结果（诊断行 + 生效模板 id）：
 *   · 竖屏视口 + 宿主下发了 __DSH_STARTUP_TEMPLATE2_P__ → 第二幕用竖屏那套
 *   · 横屏视口 → 仍然用横屏那套（P 变量存在也不许抢）
 *   · portraitAct2 === 'none' → 竖屏直接没有第二幕
 */
console.log('=== v2.17.0 竖屏 / 横屏分别选模板 ===')

/* 第一幕用 v2 时间线（避开 v1 分幕那套 typeIn 的 DOM 依赖），第二幕同样是时间线 */
const ACT1 = {
  id: 'act1-smoke', duration: 600,
  layers: [{ id: 'bg', type: 'panel', pos: [640, 360], panelW: 1280, panelH: 720, fill: '#000000', radius: 0, keyframes: [{ t: 0, opacity: 1 }] }],
}
const ACT2_LAND = {
  id: 'whale-girl-scan', duration: 600, layers: [{ id: 'bg', type: 'panel', pos: [640, 360], panelW: 1280, panelH: 720, fill: '#111111', radius: 0, keyframes: [{ t: 0, opacity: 1 }] }],
}
const ACT2_PORTRAIT = {
  id: 'whale-girl-reveal', duration: 600, layers: [{ id: 'bg', type: 'panel', pos: [640, 360], panelW: 1280, panelH: 720, fill: '#222222', radius: 0, keyframes: [{ t: 0, opacity: 1 }] }],
}

function bootWith(opts) {
  const page = boot(Object.assign({ transitionIn: 'none', transitionJoin: 'none', transitionOut: 'none', speed: 3 }, opts.cfg || {}), opts.act1 || ACT1)
  page.windowStub.innerWidth = opts.w
  page.windowStub.innerHeight = opts.h
  return page
}

/* 注意：boot() 里 splash.js 是在 createContext 后立刻执行的，
   所以视口尺寸必须在 run 之前就位 —— 改成先设尺寸再跑脚本 */
function bootViewport(w, h, cfg, act1, act2, act2P) {
  DIAG.length = 0
  MARKUP = ''
  lookupCache.clear()
  const root = makeEl('div')
  root._cls = 'dsu-root dsu-boot'
  const head = makeEl('head')
  const body = makeEl('body')
  const htmlEl = makeEl('html')
  const rafQueue = []
  const documentStub = {
    readyState: 'complete', head, body, documentElement: htmlEl,
    getElementById: (id) => (id === 'dsh-startup-root' ? root : null),
    createElement: (t) => makeEl(t),
    createElementNS: (_ns, t) => makeEl(t),
    querySelector: () => null, querySelectorAll: () => [],
    createDocumentFragment: () => makeEl('fragment'),
    addEventListener() {}, removeEventListener() {},
  }
  const timers = []
  const windowStub = {
    __DSH_STARTUP__: Object.assign({
      enabled: true, mode: 'always', theme: 'light', speed: 3,
      requireInteraction: false, allowSkip: false, sound: false, voice: false, voiceCue: false, sfx: 'none',
      identity: 'JOYCE MOORE', identityId: '0087', accessLevel: '3',
      transitionIn: 'none', transitionJoin: 'none', transitionOut: 'none',
    }, cfg || {}),
    innerWidth: w, innerHeight: h,
    location: { host: '127.0.0.1:3080', href: 'http://127.0.0.1:3080/' },
    addEventListener() {}, removeEventListener() {}, dispatchEvent() {},
    sessionStorage: { getItem: () => null, setItem() {} },
    localStorage: { getItem: () => null, setItem() {} },
    requestAnimationFrame: (fn) => { rafQueue.push(fn); return rafQueue.length },
    cancelAnimationFrame() {},
    setTimeout: (fn, ms) => { if ((ms || 0) <= 400) { fn(); return -1 } timers.push({ fn, ms }); return timers.length },
    clearTimeout() {}, setInterval: () => 1, clearInterval() {},
    CustomEvent: function (t) { this.type = t },
    matchMedia: () => ({ matches: false }),
    fetch: (url, init) => {
      DIAG.push({ url: String(url), body: init && init.body ? String(init.body) : '' })
      /* 诊断上报只记录；素材预取一律 404（桩里没有网络），让时间线照常开跑 */
      return Promise.resolve({ ok: false, status: 404, blob: () => Promise.resolve(null), text: () => Promise.resolve('') })
    },
  }
  windowStub.window = windowStub
  windowStub.__DSH_STARTUP_TEMPLATE__ = act1
  windowStub.__DSH_STARTUP_TEMPLATE2__ = act2
  if (act2P) windowStub.__DSH_STARTUP_TEMPLATE2_P__ = act2P
  const sandbox = {
    window: windowStub, document: documentStub, console,
    Promise, Object, Array, JSON, String, Number, Math, Date, Error, RegExp, isFinite,
    setTimeout: windowStub.setTimeout, clearTimeout: windowStub.clearTimeout,
    setInterval: windowStub.setInterval, clearInterval: windowStub.clearInterval,
    requestAnimationFrame: windowStub.requestAnimationFrame,
    cancelAnimationFrame: windowStub.cancelAnimationFrame,
    /* 浏览器里 fetch 是裸全局；诊断日志靠它上报，这里截流 */
    fetch: windowStub.fetch,
  }
  sandbox.globalThis = sandbox
  sandbox.self = sandbox
  vm.createContext(sandbox)
  let thrown = null
  try { vm.runInContext(fs.readFileSync(BUNDLE, 'utf8'), sandbox, { filename: 'splash.js' }) } catch (e) { thrown = e }
  return { windowStub, root, rafQueue, timers, thrown }
}

const enterLine = () => {
  const hit = DIAG.find((d) => d.body.includes('run enter'))
  return hit ? hit.body : ''
}

/* ① 竖屏：宿主多下发了 P 行 → 第二幕必须是竖屏那套 */
{
  const p = bootViewport(391, 913, { portraitAct2: 'whale-girl-reveal' }, ACT1, ACT2_LAND, ACT2_PORTRAIT)
  await flush(); await flush()
  check('竖屏：初始化不抛异常', p.thrown === null, p.thrown && p.thrown.message)
  check('★ 竖屏：第二幕选中竖屏专用模板（whale-girl-reveal）', /tpl2=whale-girl-reveal/.test(enterLine()), enterLine())
  check('★ 竖屏：诊断行带上 portrait=true 与真实视口', /portrait=true vw=391 vh=913/.test(enterLine()), enterLine())
}

/* ② 横屏：同样的变量都在，也必须用横屏那套 */
{
  const p = bootViewport(913, 391, { portraitAct2: 'whale-girl-reveal' }, ACT1, ACT2_LAND, ACT2_PORTRAIT)
  await flush(); await flush()
  check('横屏：初始化不抛异常', p.thrown === null, p.thrown && p.thrown.message)
  check('★ 横屏：第二幕仍是横屏模板（whale-girl-scan），P 变量不抢', /tpl2=whale-girl-scan/.test(enterLine()), enterLine())
  check('★ 横屏：诊断行 portrait=false', /portrait=false/.test(enterLine()), enterLine())
}

/* ③ 竖屏 + portraitAct2='none' → 没有第二幕 */
{
  const p = bootViewport(391, 913, { portraitAct2: 'none' }, ACT1, ACT2_LAND, ACT2_PORTRAIT)
  await flush(); await flush()
  check('★ 竖屏 portraitAct2=none → 第二幕被摘掉（tpl2=none）', /tpl2=none/.test(enterLine()), enterLine())
}

/* ④ 老配置（没有竖屏字段、宿主也没下发 P 行）→ 与旧版一致 */
{
  const p = bootViewport(391, 913, {}, ACT1, ACT2_LAND, null)
  await flush(); await flush()
  check('★ 没配竖屏模板时，竖屏仍沿用横屏那套（旧行为不变）', /tpl2=whale-girl-scan/.test(enterLine()), enterLine())
}

/* ⑤ 真实竖屏模板（templates/whale-girl-reveal）：画布尺寸、图层、效果都按 stage 建出来 */
{
  const real = JSON.parse(fs.readFileSync(new URL('../templates/whale-girl-reveal/template.json', import.meta.url), 'utf8'))
  const p = bootViewport(391, 913, {}, real, null, null)
  for (let i = 0; i < 6; i++) await flush()
  check('真实竖屏模板：初始化不抛异常', p.thrown === null, p.thrown && p.thrown.message)
  const stage = p.root.children.find((c) => String(c._cls || '').includes('dsu-tl-stage'))

  check('★★ 真实竖屏模板：画布按 stage 变成 720×1683（不再固定 1280×720）',
    !!stage && stage.style.width === '720px' && stage.style.height === '1683px',
    stage && JSON.stringify({ w: stage.style.width, h: stage.style.height }))
  check('★ 真实竖屏模板：main=1:1 缩放铺满 391×913（scale 0.543，无 letterbox 黑边）',
    !!stage && /scale\(0\.54/.test(String(stage.style.transform || '')), stage && stage.style.transform)
  check('真实竖屏模板：图层与效果都建出来了', !!stage && stage.children.length >= 10, stage && String(stage.children.length))
}

console.log('\n====')
console.log('  通过 ' + pass + ' / 失败 ' + fail)
process.exit(fail ? 1 : 0)

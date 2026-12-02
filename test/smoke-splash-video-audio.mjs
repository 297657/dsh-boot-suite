/* ============================================================================
 * v2.17.6 回归：第二幕视频自带音轨（layer.audio 槽）必须真的被取到
 * ----------------------------------------------------------------------------
 * 旧代码把视频分支写在 buildTimeline 的 for 循环里，`var L` 是函数作用域：
 * playing 回调闭包读到的是**循环结束后最后一个图层**，`String(L.audio||'')`
 * 拿到空串 —— 真机日志正是 `video webaudio asset missing ` 后面没有名字。
 * 这里把 video 放在图层中间（后面还有 text），断言：
 *   · playing 后请求的素材 URL 是 whale-girl-audio.m4a（不是空名字）
 *   · 诊断行 `video webaudio play whale-girl-audio`
 *   · 素材 404 时回退到 <video> 出声（video audio fallback to <video>）
 *
 * 用法：node test/smoke-splash-video-audio.mjs
 * ========================================================================== */
import fs from 'node:fs'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

const BUNDLE = fileURLToPath(new URL('../lib/splash.js', import.meta.url))

let pass = 0
let fail = 0
function check(label, ok, extra) {
  if (ok) { pass++; console.log('  ok   ' + label) }
  else { fail++; console.log('  FAIL ' + label + (extra !== undefined ? '  → ' + extra : '')) }
}
const flush = () => new Promise((r) => setTimeout(r, 0))

function makeEl(tag) {
  const listeners = {}
  const el = {
    tagName: tag,
    _cls: '',
    _text: '',
    style: { _v: {}, setProperty(k, v) { this[k] = String(v) }, removeProperty(k) { delete this[k] } },
    dataset: {},
    children: [],
    hidden: false,
    offsetWidth: 1,
    offsetHeight: 1,
    parentNode: null,
    isConnected: true,
    paused: false,
    ended: false,
    muted: true,
    defaultMuted: true,
    currentSrc: '',
    videoWidth: 720,
    videoHeight: 900,
    duration: 8.2,
    appendChild(c) { this.children.push(c); if (c) c.parentNode = this; return c },
    insertBefore(c) { this.children.unshift(c); if (c) c.parentNode = this; return c },
    removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); return c },
    remove() { if (this.parentNode) this.parentNode.removeChild(this) },
    setAttribute() {},
    getAttribute() { return null },
    addEventListener(t, fn) { (listeners[t] = listeners[t] || []).push(fn) },
    removeEventListener(t, fn) { const a = listeners[t] || []; const i = a.indexOf(fn); if (i >= 0) a.splice(i, 1) },
    dispatchEvent(ev) { for (const fn of (listeners[ev.type] || []).slice()) fn(ev); return true },
    __fire(t) { for (const fn of (listeners[t] || []).slice()) fn({ type: t }) },
    animate() { return { cancel() {}, finish() {} } },
    getTotalLength() { return 120 },
    getBoundingClientRect() { return { width: 720, height: 900, left: 0, top: 0 } },
    getVideoPlaybackQuality() { return { droppedVideoFrames: 0, totalVideoFrames: 30 } },
    play() { this.paused = false; return Promise.resolve() },
    pause() { this.paused = true },
    load() {},
    querySelector() { return makeEl('div') },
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
  el.classList = {
    add(...cs) { cs.forEach((c) => { if (!el._cls.split(' ').includes(c)) el._cls = (el._cls + ' ' + c).trim() }) },
    remove(...cs) { el._cls = el._cls.split(' ').filter((x) => x && !cs.includes(x)).join(' ') },
    toggle() {},
    contains(c) { return el._cls.split(' ').includes(c) },
  }
  el.__listeners = listeners
  return el
}

/* ── 一个能跑时间线的最小页面 ─────────────────────────────────────────────── */
function bootPage(cfg, act1, act2, fetchImpl) {
  const DIAG = []
  const FETCHES = []
  const VIDEOS = []
  const rafQueue = []
  const timers = []

  const documentStub = {
    readyState: 'complete',
    head: makeEl('head'),
    body: makeEl('body'),
    documentElement: makeEl('html'),
    hidden: false,
    getElementById: (id) => (id === 'dsh-startup-root' ? ROOT : null),
    createElement: (t) => {
      const el = makeEl(t)
      if (t === 'video') {
        el.paused = false
        VIDEOS.push(el)
      }
      return el
    },
    createElementNS: (_ns, t) => makeEl(t),
    querySelector: () => makeEl('div'),
    querySelectorAll: (sel) => (/dsu-tl-video/.test(String(sel)) ? VIDEOS : []),
    createDocumentFragment: () => makeEl('fragment'),
    addEventListener() {},
    removeEventListener() {},
  }
  const ROOT = makeEl('div')
  ROOT._cls = 'dsu-root dsu-boot'

  const windowStub = {
    __DSH_STARTUP__: Object.assign({
      enabled: true, mode: 'always', theme: 'light', speed: 3,
      requireInteraction: false, allowSkip: false, sound: false, voice: false, voiceCue: false,
      sfx: 'none', voicePack: 'f', voiceVolume: 0.9,
      act1VideoSound: false, act2VideoSound: true,
      identity: 'JOYCE MOORE', identityId: '0087', accessLevel: '3',
      transitionIn: 'none', transitionJoin: 'none', transitionOut: 'none',
    }, cfg || {}),
    innerWidth: 391, innerHeight: 913,
    location: { host: '127.0.0.1:3080', href: 'http://127.0.0.1:3080/' },
    addEventListener() {}, removeEventListener() {}, dispatchEvent() {},
    sessionStorage: { getItem: () => null, setItem() {} },
    localStorage: { getItem: () => null, setItem() {} },
    requestAnimationFrame: (fn) => { rafQueue.push(fn); return rafQueue.length },
    cancelAnimationFrame() {},
    setTimeout: (fn, ms) => { if ((ms || 0) <= 400) { fn(); return -1 } timers.push({ fn, ms }); return timers.length },
    clearTimeout() {},
    setInterval: () => 1,
    clearInterval() {},
    CustomEvent: function (t) { this.type = t },
    matchMedia: () => ({ matches: false }),
    AudioContext: function () {
      return {
        state: 'running', currentTime: 0, sampleRate: 48000, destination: {},
        resume() {},
        createOscillator() { return { type: '', frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {}, value: 0 }, connect() {}, start() {}, stop() {}, disconnect() {} } },
        createGain() { return { gain: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {}, disconnect() {} } },
        createBuffer(ch, len) { return { getChannelData: () => new Float32Array(len) } },
        createBufferSource() {
          const src = {
            buffer: null, onended: null,
            connect() {}, disconnect() {},
            start() {
              /* 真机上 onended 在播完后触发；这里同步回调，让 playAssetAndWait 立即 resolve */
              if (src.onended) src.onended()
            },
            stop() {},
          }
          return src
        },
        createBiquadFilter() { return { type: '', frequency: { value: 0 }, Q: { value: 0 }, gain: { value: 0 }, connect() {}, disconnect() {} } },
        createWaveShaper() { return { curve: null, oversample: '', connect() {}, disconnect() {} } },
        decodeAudioData() { return Promise.resolve({ duration: 8.21, numberOfChannels: 2 }) },
      }
    },
  }
  windowStub.window = windowStub
  windowStub.__DSH_STARTUP_TEMPLATE__ = act1
  windowStub.__DSH_STARTUP_TEMPLATE2__ = act2
  windowStub.fetch = (url, init) => {
    const u = String(url)
    DIAG.push({ url: u, body: init && init.body ? String(init.body) : '' })
    FETCHES.push(u)
    if (fetchImpl) return fetchImpl(u, init)
    if (/\/template-asset\//.test(u)) {
      return Promise.resolve({ ok: true, status: 200, arrayBuffer: () => Promise.resolve(new ArrayBuffer(64)) })
    }
    return Promise.resolve({ ok: false, status: 404, arrayBuffer: () => Promise.resolve(null) })
  }

  const sandbox = {
    window: windowStub, document: documentStub, console,
    Promise, Object, Array, JSON, String, Number, Math, Date, Error, RegExp, isFinite,
    setTimeout: windowStub.setTimeout, clearTimeout: windowStub.clearTimeout,
    setInterval: windowStub.setInterval, clearInterval: windowStub.clearInterval,
    requestAnimationFrame: windowStub.requestAnimationFrame,
    cancelAnimationFrame: windowStub.cancelAnimationFrame,
    fetch: windowStub.fetch,
    navigator: { maxTouchPoints: 0, userAgent: 'smoke' },
  }
  sandbox.globalThis = sandbox
  sandbox.self = sandbox
  vm.createContext(sandbox)
  let thrown = null
  try { vm.runInContext(fs.readFileSync(BUNDLE, 'utf8'), sandbox, { filename: 'splash.js' }) } catch (e) { thrown = e }
  return { DIAG, FETCHES, VIDEOS, rafQueue, timers, root: ROOT, thrown, windowStub }
}

/** 泵 rAF：假时间 16ms/帧，跑到第二幕的 video 出现（或帧数上限）为止 */
async function pump(page, frames, until) {
  let t = 0
  for (let i = 0; i < frames; i++) {
    if (until && until()) return i
    const fn = page.rafQueue.shift()
    if (!fn) break
    t += 16
    try { fn(t) } catch (e) { /* 帧回调异常不影响断言 */ }
    /* 转场/等待用的长定时器：每帧放一个，模拟「时间在走」 */
    const tmr = page.timers.shift()
    if (tmr) { try { tmr.fn() } catch (e2) { /* noop */ } }
    /* 让 fetch / promise 链落地（第二幕的预取与建层都在微任务里） */
    await flush()
  }
  return frames
}

const PANEL = (id, fill) => ({ id, type: 'panel', pos: [360, 820], panelW: 720, panelH: 1683, fill, radius: 0, keyframes: [{ t: 0, opacity: 1 }] })
const ACT1 = { id: 'act1-video-smoke', duration: 320, layers: [PANEL('bg', '#000000')] }
/* video 夹在中间：后面还有 text —— 旧代码的 var L 会被这一层覆盖 */
const ACT2 = {
  id: 'whale-girl-reveal',
  duration: 8200,
  assets: { 'whale-girl-audio': 'whale-girl-audio.m4a' },
  layers: [
    PANEL('bg', '#000000'),
    {
      id: 'whale', type: 'video', pos: [360, 750], videoW: 720, videoH: 900,
      src: 'whale-girl-reveal.mp4', audio: 'whale-girl-audio',
      keyframes: [{ t: 0, opacity: 0 }, { t: 320, opacity: 1 }, { t: 8200, opacity: 1 }],
    },
    { id: 'brand', type: 'text', text: 'DEEPSEEK HARNESS', pos: [360, 1500], color: '#ffffff', size: 32, keyframes: [{ t: 0, opacity: 1 }] },
  ],
}

console.log('=== v2.17.6 第二幕视频自带音轨 ===')

/* ① 正常：playing 后 WebAudio 取到 whale-girl-audio.m4a */
{
  const page = bootPage({}, ACT1, ACT2)
  await flush(); await flush()
  check('初始化不抛异常', page.thrown === null, page.thrown && page.thrown.message)

  await pump(page, 400, () => page.VIDEOS.length > 0)
  check('第二幕视频图层建出来了', page.VIDEOS.length === 1, String(page.VIDEOS.length))

  const v = page.VIDEOS[0]
  if (v) v.__fire('playing')
  for (let i = 0; i < 8; i++) await flush()

  const audioReq = page.FETCHES.filter((u) => /template-asset/.test(u))
  check('★ 素材请求指向 whale-girl-audio.m4a（不是空槽名）',
    audioReq.some((u) => /whale-girl-audio\.m4a/.test(u)), audioReq.join(' | ') || '（没有任何素材请求）')

  const diagText = page.DIAG.map((d) => d.body).join('\n')
  check('★ 诊断行 video webaudio play whale-girl-audio',
    /video webaudio play whale-girl-audio/.test(diagText),
    (diagText.match(/video webaudio[^\n]*/g) || []).join(' / ') || '（无 webaudio 诊断）')
  check('视频层仍保持静音（声音只走 WebAudio，不重复出声）', v && v.muted === true, v && String(v.muted))
}

/* ② 素材取不到：必须回退到 <video> 出声，而不是整段无声 */
{
  const page = bootPage({}, ACT1, ACT2, (u) => {
    if (/\/template-asset\//.test(u)) return Promise.resolve({ ok: false, status: 404, arrayBuffer: () => Promise.resolve(null) })
    return Promise.resolve({ ok: false, status: 404, arrayBuffer: () => Promise.resolve(null) })
  })
  await flush(); await flush()
  await pump(page, 400, () => page.VIDEOS.length > 0)
  const v = page.VIDEOS[0]
  if (v) v.__fire('playing')
  for (let i = 0; i < 8; i++) await flush()

  const diagText = page.DIAG.map((d) => d.body).join('\n')
  check('★ 素材缺失时回退：video audio fallback to <video>',
    /video audio fallback to <video>/.test(diagText),
    (diagText.match(/video (webaudio|audio fallback)[^\n]*/g) || []).join(' / '))
  check('★ 回退时视频被解静音（真的会出声）', v && v.muted === false, v && String(v.muted))
}

console.log('\n====')
console.log('  通过 ' + pass + ' / 失败 ' + fail)
process.exit(fail ? 1 : 0)

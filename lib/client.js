/**
 * dsh-boot-suite — 浏览器半侧（合并版）
 * ---------------------------------------------------------------------------
 * 由两个插件合并而来：
 *   · 开机动画  ← 原 dsh-startup-screen/lib/client.js（DSH 设置页「启动动画」）
 *   · 聊天壁纸  ← 原 dsh-chat-wallpaper/lib/client.js（DSH 设置页「聊天背景」）
 *
 * 两半各在自己的 IIFE 里跑，互不污染作用域；对外只注册 dsh-boot-suite 一个模块 id
 * （必须等于 bundle 行名，否则 ModuleLoader 会报 loaded without registering）。
 *
 * 执行顺序：开机动画先（它要在 DOM 里立起 #dsh-startup-root，壁纸半侧的起始闸门
 * 靠这个浮层判断"开机动画放完没有"）；导出合并顺序：壁纸先、开机动画后 ——
 * 壁纸半侧自己声明 inject: []，开机动画半侧要 inject: [slots]，后者必须赢。
 */
window.__ModuleLoader__.load({
  id: 'dsh-boot-suite',
  factory: (require) => {
    var module = { exports: {} }
    var exports = module.exports
    /* ── 反代/子路径前缀 ──────────────────────────────────────────────────
       DSH 可能被反向代理挂在站点子路径下（例如 fnOS 应用网关的
       /app/fn-deepseek-harness）。此时根绝对路径的 fetch 会打到站点根，
       被网关用 HTML 兜底页回掉，设置页报
       「读取配置失败：Unexpected token '<'」。这里按页面所在的挂载目录补
       前缀；根部署（pathname 为 '/'）时前缀为空串，行为与旧版一致。 */
    var mountPrefix = (function () {
      try {
        var p = String((typeof location !== 'undefined' && location.pathname) || '/')
        var i = p.lastIndexOf('/dsh-startup')
        if (i >= 0) return p.slice(0, i)
        while (p.length > 1 && p.charAt(p.length - 1) === '/') p = p.slice(0, -1)
        return p === '/' ? '' : p
      } catch (e) { return '' }
    })()
    function withBase(path) {
      var s = String(path == null ? '' : path)
      if (s.charAt(0) !== '/') return s
      return mountPrefix + s
    }

    /* 第一段执行：开机动画（原 dsh-startup-screen）*/
    var __bootHalf = (function () {
    var module = { exports: {} }
    var exports = module.exports
    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' })

    var react = require('react')
    var h = react.createElement

    var API = withBase('/dsh-startup/config')
    var STARTUP_ROUTE = withBase('/dsh-startup')

    /* ── CSS ─────────────────────────────────────────────────────────────── */
    var CSS = [
      '.__ss_root{max-width:620px;display:flex;flex-direction:column;gap:14px;font-size:13px;color:var(--dsw-alias-label-primary)}',
      '.__ss_version{font-family:ui-monospace,Consolas,monospace;font-size:12px;letter-spacing:.04em;color:var(--dsw-alias-label-tertiary)}',
      '.__ss_group{border:1px solid var(--dsw-alias-border-l2);border-radius:10px;padding:12px 14px;display:flex;flex-direction:column;gap:11px}',
      '.__ss_groupTitle{font-size:11px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--dsw-alias-label-tertiary)}',
      '.__ss_field{display:flex;flex-direction:column;gap:5px}',
      '.__ss_label{font-size:12px;font-weight:600;color:var(--dsw-alias-label-primary)}',
      '.__ss_hint{font-size:11px;line-height:1.55;color:var(--dsw-alias-label-tertiary)}',
      '.__ss_row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}',
      '.__ss_input{border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-3);font:inherit;color:var(--dsw-alias-label-primary);border-radius:8px;padding:6px 10px;font-size:13px;box-sizing:border-box;width:100%;outline:none}',
      '.__ss_input:focus{border-color:var(--dsw-alias-state-business-primary)}',
      '.__ss_inputMono{font-family:ui-monospace,Consolas,monospace;font-size:12px;letter-spacing:.06em}',
      '.__ss_select{border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-3);color:var(--dsw-alias-label-primary);border-radius:8px;padding:6px 8px;font:inherit;font-size:13px;min-width:180px}',
      '.__ss_check{display:flex;align-items:flex-start;gap:8px;cursor:pointer}',
      '.__ss_check input{margin-top:2px;accent-color:var(--dsw-alias-state-business-primary)}',
      '.__ss_checkText{display:flex;flex-direction:column;gap:2px}',
      '.__ss_two{display:grid;grid-template-columns:1fr 1fr;gap:10px}',
      '.__ss_actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:2px}',
      '.__ss_btn{border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-3);color:var(--dsw-alias-label-primary);border-radius:8px;padding:6px 14px;font:inherit;font-size:13px;cursor:pointer}',
      '.__ss_btn:hover:not(:disabled){border-color:var(--dsw-alias-state-business-primary)}',
      '.__ss_btn:disabled{opacity:.5;cursor:default}',
      '.__ss_btnPrimary{border-color:var(--dsw-alias-state-business-primary,#3964fe);background:var(--dsw-alias-state-business-primary,#3964fe);color:#fff}',
      '.__ss_status{font-size:12px;color:var(--dsw-alias-label-tertiary)}',
      '.__ss_ok{font-size:12px;color:var(--dsw-alias-state-business-primary)}',
      '.__ss_link{font-size:12px;color:var(--dsw-alias-state-business-primary);text-decoration:none;border-bottom:1px dashed currentColor}',
      '.__ss_err{font-size:12px;color:var(--dsw-alias-state-error-primary,#f85149)}',
      '.__ss_swatch{width:38px;height:26px;padding:0;border:1px solid var(--dsw-alias-border-l2);border-radius:6px;background:transparent;cursor:pointer}',
      '.__ss_preview{margin-top:2px;border:1px dashed var(--dsw-alias-border-l2);border-radius:10px;padding:10px 12px;display:flex;align-items:center;justify-content:space-between;gap:12px}',
      '.__ss_previewText{font-size:12px;color:var(--dsw-alias-label-tertiary);line-height:1.5}',
      '.__ss_selectWrap{position:relative;display:inline-block;min-width:180px;max-width:100%}',
      '.__ss_select{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;cursor:pointer;text-align:left}',
      '.__ss_select.is-open{border-color:var(--dsw-alias-state-business-primary)}',
      '.__ss_selectLabel{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.__ss_selectCaret{flex:none;opacity:.7;font-size:11px}',
      '.__ss_selectMenu{position:absolute;left:0;right:0;top:calc(100% + 4px);z-index:40;display:flex;flex-direction:column;gap:0;padding:4px;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background-color:#1b1d22;background-image:linear-gradient(var(--dsw-alias-bg-overlay, rgba(22,23,27,.95)), var(--dsw-alias-bg-overlay, rgba(22,23,27,.95))),linear-gradient(var(--dsw-alias-bg-overlay, rgba(22,23,27,.95)), var(--dsw-alias-bg-overlay, rgba(22,23,27,.95)));backdrop-filter:blur(8px);box-shadow:0 10px 28px rgba(0,0,0,.45);max-height:280px;overflow:auto;box-sizing:border-box}',
      '.__ss_selectMenu.is-up{top:auto;bottom:calc(100% + 4px)}',
      '.__ss_selectItem{display:block;width:100%;text-align:left;border:none;background:transparent;color:var(--dsw-alias-label-primary);border-radius:6px;padding:6px 8px;font:inherit;font-size:13px;cursor:pointer}',
      '.__ss_selectItem:hover{background:var(--dsw-alias-interactive-bg-hover, rgba(255,255,255,.12))}',
      '.__ss_selectItem.is-on{color:var(--dsw-alias-state-business-primary, var(--dsw-alias-brand-primary, #e6762b));font-weight:600}',
      /* ── 手机适配：触控目标 ≥44px、窄屏铺满 ── */
      '@media (pointer:coarse){.__ss_btn{padding:10px 16px;min-height:44px}.__ss_select{padding:10px 12px;min-height:44px}.__ss_selectItem{padding:10px 12px;min-height:44px}.__ss_swatch{width:44px;height:32px}.__ss_input{padding:10px 12px;min-height:44px}}',
      '@media (max-width:480px){.__ss_root{max-width:100%;gap:10px}.__ss_group{padding:10px 12px}.__ss_select{min-width:0;width:100%}.__ss_selectWrap{min-width:0;width:100%}}'
    ].join('')
    var tagId = 'dsh-startup-screen/main.css'
    if (typeof document !== 'undefined' && document.querySelector('style[data-plugin-css="' + tagId + '"]') === null) {
      var tag = document.createElement('style')
      tag.dataset.plugin = 'dsh-startup-screen'
      tag.dataset.pluginCss = tagId
      tag.textContent = CSS
      document.head.appendChild(tag)
    }

    /* ── 表单原子 ────────────────────────────────────────────────────────── */
    function Field(props) {
      return h('div', { className: '__ss_field' },
        h('label', { className: '__ss_label' }, props.label),
        props.children,
        props.hint ? h('div', { className: '__ss_hint' }, props.hint) : null
      )
    }

    function TextInput(props) {
      return h('input', {
        className: '__ss_input' + (props.mono ? ' __ss_inputMono' : ''),
        type: 'text',
        value: props.value == null ? '' : String(props.value),
        placeholder: props.placeholder || '',
        maxLength: props.maxLength || 64,
        spellCheck: false,
        onChange: (e) => props.onChange(e.target.value)
      })
    }

    function Select(props) {
      var openState = react.useState(false)
      var open = openState[0]
      var setOpen = openState[1]
      var upState = react.useState(false)
      var openUp = upState[0]
      var setOpenUp = upState[1]
      var wrapRef = react.useRef(null)
      var btnRef = react.useRef(null)
      var opts = props.options || []
      var cur = opts.find(function (o) { return String(o[0]) === String(props.value) }) || opts[0] || ['', '']
      var label = cur[1]

      function measure() {
        var el = btnRef.current
        if (!el) return
        var r = el.getBoundingClientRect()
        var topLimit = 8
        var bottomLimit = (window.innerHeight || 800) - 8
        var node = el.parentNode
        while (node && node.nodeType === 1 && node !== document.body) {
          var st = window.getComputedStyle(node)
          if (/(auto|scroll)/.test(st.overflowY) && node.clientHeight > 0) {
            var nr = node.getBoundingClientRect()
            topLimit = Math.max(topLimit, nr.top + 2)
            bottomLimit = Math.min(bottomLimit, nr.bottom - 2)
            break
          }
          node = node.parentNode
        }
        var below = bottomLimit - r.bottom
        var above = r.top - topLimit
        var useUp = below < 280 && above > below
        setOpenUp(useUp)
        var maxH = Math.max(120, Math.min(280, (useUp ? above : below) - 8))
        if (wrapRef.current) {
          wrapRef.current.style.setProperty('--ss-menu-max', maxH + 'px')
          var menu = wrapRef.current.querySelector('.__ss_selectMenu')
          if (menu) menu.style.maxHeight = maxH + 'px'
        }
      }

      react.useEffect(function () {
        if (!open) return
        measure()
        function onDocDown(e) {
          if (!wrapRef.current) return
          if (!wrapRef.current.contains(e.target)) setOpen(false)
        }
        function onKey(e) {
          if (e.key === 'Escape') {
            setOpen(false)
            try { btnRef.current.focus() } catch (err) {}
          }
        }
        function onScroll(e) {
          if (!wrapRef.current) return
          if (!wrapRef.current.contains(e.target)) setOpen(false)
        }
        document.addEventListener('mousedown', onDocDown, true)
        document.addEventListener('keydown', onKey, true)
        window.addEventListener('scroll', onScroll, true)
        return function () {
          document.removeEventListener('mousedown', onDocDown, true)
          document.removeEventListener('keydown', onKey, true)
          window.removeEventListener('scroll', onScroll, true)
        }
      }, [open])

      return h('div', { className: '__ss_selectWrap' + (open ? ' is-open' : ''), ref: wrapRef },
        h('button', {
          className: '__ss_select' + (open ? ' is-open' : ''),
          type: 'button',
          ref: btnRef,
          'aria-haspopup': 'listbox',
          'aria-expanded': open ? 'true' : 'false',
          onClick: function () { setOpen(!open) }
        },
          h('span', { className: '__ss_selectLabel' }, label),
          h('span', { className: '__ss_selectCaret', 'aria-hidden': 'true' }, 'v')
        ),
        open ? h('div', {
          className: '__ss_selectMenu' + (openUp ? ' is-up' : ''),
          role: 'listbox',
          style: { maxHeight: 'var(--ss-menu-max, 280px)' }
        }, opts.map(function (o) {
          var on = String(o[0]) === String(props.value)
          return h('button', {
            key: o[0],
            type: 'button',
            role: 'option',
            'aria-selected': on ? 'true' : 'false',
            className: '__ss_selectItem' + (on ? ' is-on' : ''),
            onClick: function () {
              setOpen(false)
              if (on) return
              props.onChange(o[0])
            }
          }, o[1])
        })) : null
      )
    }


    function Check(props) {
      return h('label', { className: '__ss_check' },
        h('input', {
          type: 'checkbox',
          checked: !!props.checked,
          onChange: (e) => props.onChange(e.target.checked)
        }),
        h('span', { className: '__ss_checkText' },
          h('span', null, props.label),
          props.hint ? h('span', { className: '__ss_hint' }, props.hint) : null
        )
      )
    }

    function ColorInput(props) {
      return h('input', {
        className: '__ss_swatch',
        type: 'color',
        value: props.value,
        onChange: (e) => props.onChange(e.target.value)
      })
    }

    function Range(props) {
      return h('div', { className: '__ss_row' },
        h('input', {
          type: 'range',
          min: props.min, max: props.max, step: props.step || 0.05,
          value: props.value,
          style: { flex: '1 1 200px' },
          onChange: (e) => props.onChange(Number(e.target.value))
        }),
        h('span', { className: '__ss_status' }, props.display)
      )
    }

    /* ── 语音：读系统里可用的音色，女声排在前面 ─────────────────────────── */
    var NATURAL_HINTS = ['natural', 'neural', 'online', 'premium', 'enhanced', 'siri', 'google']
    var FEMALE_HINTS = [
      'aria', 'jenny', 'michelle', 'emma', 'ava', 'libby', 'sonia', 'maisie',
      'zira', 'samantha', 'karen', 'moira', 'tessa', 'victoria', 'serena', 'allison',
      'susan', 'fiona', 'hazel', 'female', 'woman',
      'xiaoxiao', 'xiaoyi', 'xiaomo', 'huihui', 'yaoyao', '晓晓', '晓伊', '女声'
    ]
    var MALE_HINTS = ['david', 'mark', 'guy', 'ryan', 'george', 'daniel', 'alex', 'fred',
      'male', 'yunxi', 'yunjian', 'kangkang']

    function hits(name, list) {
      for (var i = 0; i < list.length; i++) if (name.indexOf(list[i]) !== -1) return true
      return false
    }
    /** 神经网络音色优先，其次女声，最后剔掉男声 —— 和运行时 splash.js 的打分口径一致 */
    function scoreVoice(name, lang, want) {
      var sc = 0
      if (hits(name, NATURAL_HINTS)) sc += 60
      if (hits(name, FEMALE_HINTS)) sc += 40
      if (hits(name, MALE_HINTS)) sc -= 45
      if (String(lang || '').indexOf(want) === 0) sc += 25
      return sc
    }

    function readVoices() {
      try {
        var s = window.speechSynthesis
        if (!s || typeof s.getVoices !== 'function') return []
        var list = s.getVoices() || []
        var want = 'en'
        var scored = list.map(function (v, i) {
          var name = String(v.name || '').toLowerCase()
          return {
            v: v,
            natural: hits(name, NATURAL_HINTS),
            female: hits(name, FEMALE_HINTS),
            sc: scoreVoice(name, String(v.lang || '').toLowerCase(), want),
            i: i
          }
        })
        scored.sort(function (a, b) {
          if (a.sc !== b.sc) return b.sc - a.sc
          return a.i - b.i
        })
        return scored.map(function (x) { return x.v })
      } catch (e) { return [] }
    }

    function speakSample(text, draft) {
      try {
        var s = window.speechSynthesis
        if (!s) return false
        s.cancel()
        var u = new window.SpeechSynthesisUtterance(text || 'Access permission required.')
        var list = readVoices()
        var target = null
        for (var i = 0; i < list.length; i++) if (list[i].name === draft.voiceName) target = list[i]
        if (target) { u.voice = target; u.lang = target.lang }
        u.rate = Math.min(2, Math.max(0.5, Number(draft.voiceRate) || 1))
        u.pitch = Math.min(2, Math.max(0, Number(draft.voicePitch) || 1))
        u.volume = Math.min(1, Math.max(0, Number(draft.voiceVolume) || 0.9))
        if (draft.voiceLang === 'zh') { u.text = '需要访问许可，验证通过。'; u.lang = 'zh-CN' }
        s.speak(u)
        return true
      } catch (e) { return false }
    }

    function VoicePicker(props) {
      var [list, setList] = react.useState(readVoices)
      react.useEffect(function () {
        var s = window.speechSynthesis
        if (!s) return
        var on = function () { setList(readVoices()) }
        try { s.addEventListener('voiceschanged', on) } catch (e) {}
        var t = setTimeout(on, 400)
        return function () {
          try { s.removeEventListener('voiceschanged', on) } catch (e) {}
          clearTimeout(t)
        }
      }, [])
      var auto = window.__DSH_STARTUP_API__ && window.__DSH_STARTUP_API__.voice
      var opts = [['', '自动（优先神经网络女声）' + (auto ? ' → ' + auto : '')]].concat(
        list.map(function (v) {
          var name = String(v.name || '').toLowerCase()
          var mark = hits(name, NATURAL_HINTS) ? '★ ' : (hits(name, FEMALE_HINTS) ? '♀ ' : '')
          return [v.name, mark + v.name + ' · ' + (v.lang || '')]
        })
      )
      return h('div', { className: '__ss_field' },
        h('label', { className: '__ss_label' }, '音色'),
        h('div', { className: '__ss_row' },
          h(Select, { value: props.value || '', options: opts, onChange: props.onChange }),
          h('button', {
            className: '__ss_btn',
            type: 'button',
            onClick: props.onPreview
          }, '试听')
        ),
        h('div', { className: '__ss_hint' },
          list.length
            ? '★ = 神经网络音色（念长句自然，推荐）；♀ = 女声但多为老式拼接合成，念长句会发塑料。'
              + '共 ' + list.length + ' 个，已按"神经网络 → 女声 → 排除男声"排好序。'
            : '这台机器暂时读不到系统音色（浏览器可能要等 voiceschanged，或系统没装英语语音包）。'
        )
      )
    }

    /* ── 面板 ────────────────────────────────────────────────────────────── */
    /* 本地兜底默认值：Host 半侧若是旧版本（配置里还没有语音字段），
       面板也要能正常显示这些控件，而不是一片 undefined。 */
    var FALLBACK = {
      voice: true, voiceLang: 'en', voiceName: '', voiceRate: 0.88, voicePitch: 0.85,
      voiceVolume: 0.9, voiceCue: true, voiceLead: 240, welcomeDelay: 550, voiceSource: 'asset', voicePack: 'f', voiceFx: 'robot',
      sound: true, soundVolume: 0.5, bedNoise: false,
      transitionIn: 'dissolve', transitionJoin: 'dissolve', transitionOut: 'dissolve',
      transitionMs: 600, transitionDir: 'left',
      colorMode: 'color',
      bgmEnabled: false, bgmFile: '', bgmFile2: '', bgmVolume: 0.5, bgmBpm: 100, bgmBeats1: 16, bgmBeats2: 32,
      bgm1Start: 0, bgm2Start: 0, bgm1FadeIn: 1, bgm1FadeOut: 1, bgm2FadeIn: 1, bgm2FadeOut: 2,
      bgmCrossfade: 1200, bgmLoop: true, bgm2Loop: false, bgmDuck: true,
      act1VideoSound: false, act2VideoSound: false
    }
    function num(v, d) {
      var n = Number(v)
      return isFinite(n) ? n : d
    }

    /* 版本号的来源，按可靠性排序：
       1) 面板自己从 /dsh-startup/config 拿到的（Host 读的是它自己的 package.json）
       2) Host 往 index 里注入的 window.__DSH_STARTUP_VERSION__
          —— 桌面端走浏览器半侧自举时没有 1，就靠这一条
       3) 下面这个常量：两份都没拿到时的兜底，别让面板显示 undefined
       版本号本身只在 lib/index.js 里读一次，这里不重复维护。 */
    var FALLBACK_VERSION = '1.14.1'
    /* 手动选包成功后置 true：让还在后台跑的“浏览器下载监听”不要再弹第二次更新器 */
    var __manualUpdateApplied = false
    function readInjectedVersion() {
      try {
        var v = window.__DSH_STARTUP_VERSION__
        return v ? String(v) : ''
      } catch (e) { return '' }
    }

    /* ── v2.14.0：用户自备 BGM 的波形选段编辑器 ─────────────────────
       不拖左右边界：选段宽度 = 拍数 × 60 / BPM，整段左右拖动。
       音频只在本机读取；画布峰值由 Web Audio 解码后计算。 */
    var __waveCtx = null
    function waveCtx() {
      if (__waveCtx) return __waveCtx
      try {
        var AC = window.AudioContext || window.webkitAudioContext
        __waveCtx = AC ? new AC() : null
      } catch (e) { __waveCtx = null }
      return __waveCtx
    }
    function clampNum(v, lo, hi) { return Math.min(hi, Math.max(lo, Number(v) || 0)) }

    function WaveformEditor(props) {
      var canvasRef = react.useRef(null)
      var [peaks, setPeaks] = react.useState(null)
      var [dur, setDur] = react.useState(0)
      var [err, setErr] = react.useState('')
      var [drag, setDrag] = react.useState(null)
      var file = props.file || ''
      var bpm = clampNum(props.bpm, 40, 220)
      var beats = clampNum(props.beats, 4, 128)
      var winSec = beats * 60 / bpm

      react.useEffect(function () {
        var alive = true
        setPeaks(null); setDur(0); setErr('')
        if (!file) return function () { alive = false }
        fetch(withBase('/dsh-startup/music/file') + '?name=' + encodeURIComponent(file), { cache: 'no-store' })
          .then(function (r) { if (!r.ok) throw new Error('读取失败'); return r.arrayBuffer() })
          .then(function (ab) {
            var c = waveCtx()
            if (!c) throw new Error('浏览器不支持音频解码')
            return c.decodeAudioData(ab)
          })
          .then(function (buf) {
            if (!alive) return
            var data = buf.getChannelData(0)
            var n = 900
            var step = Math.max(1, Math.floor(data.length / n))
            var out = new Float32Array(n)
            var max = 0.0001
            for (var i = 0; i < n; i++) {
              var from = i * step
              var to = Math.min(data.length, from + step)
              var m = 0
              for (var j = from; j < to; j += 3) { var v = data[j] < 0 ? -data[j] : data[j]; if (v > m) m = v }
              out[i] = m; if (m > max) max = m
            }
            for (var k = 0; k < n; k++) out[k] = out[k] / max
            setPeaks(out); setDur(buf.duration)
          })
          .catch(function (e) { if (alive) setErr(String((e && e.message) || e)) })
        return function () { alive = false }
      }, [file])

      react.useEffect(function () {
        var cv = canvasRef.current
        if (!cv) return
        var W = 900, H = 110
        var dpr = window.devicePixelRatio || 1
        cv.width = W * dpr; cv.height = H * dpr
        var g = cv.getContext('2d')
        if (!g) return
        g.setTransform(dpr, 0, 0, dpr, 0, 0)
        g.clearRect(0, 0, W, H)
        g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(0, 0, W, H)
        if (!peaks || !dur) return
        var start = clampNum(props.start, 0, Math.max(0, dur - winSec))
        var x1 = start / dur * W
        var x2 = Math.min(W, (start + winSec) / dur * W)
        g.fillStyle = 'rgba(255,117,0,.16)'; g.fillRect(x1, 0, Math.max(2, x2 - x1), H)
        g.strokeStyle = '#ffb27a'; g.lineWidth = 2
        g.strokeRect(x1 + 1, 1, Math.max(2, x2 - x1) - 2, H - 2)
        g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1
        g.beginPath()
        for (var i = 0; i < peaks.length; i++) {
          var x = i / (peaks.length - 1) * W
          var h = Math.max(1, peaks[i] * (H - 16))
          g.moveTo(x, H / 2 - h / 2); g.lineTo(x, H / 2 + h / 2)
        }
        g.stroke()
        g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(0, 0, Math.max(0, Math.min(x1, W)), H)
        g.fillRect(Math.min(W, x2), 0, Math.max(0, W - x2), H)
      }, [peaks, dur, props.start, winSec])

      function onDown(e) {
        if (!peaks || !dur) return
        try { e.currentTarget.setPointerCapture(e.pointerId) } catch (e2) {}
        setDrag({ x: e.clientX, start: clampNum(props.start, 0, Math.max(0, dur - winSec)) })
      }
      function onMove(e) {
        if (!drag || !dur) return
        var rect = e.currentTarget.getBoundingClientRect()
        if (!rect.width) return
        var dxSec = (e.clientX - drag.x) / rect.width * dur
        var next = clampNum(drag.start + dxSec, 0, Math.max(0, dur - winSec))
        next = Math.round(next * 100) / 100
        if (next !== props.start) props.onChange(next)
      }
      function onUp() { setDrag(null) }

      var start = clampNum(props.start, 0, Math.max(0, dur - winSec))
      var fmt = function (t) { return (Math.round(t * 10) / 10).toFixed(1) + 's' }
      return h('div', { className: '__ss_wave' },
        h('canvas', {
          ref: canvasRef,
          style: { width: '100%', height: '110px', display: 'block', borderRadius: '8px', cursor: 'grab', touchAction: 'none' },
          onPointerDown: onDown, onPointerMove: onMove, onPointerUp: onUp, onPointerCancel: onUp
        }),
        h('div', { className: '__ss_hint', style: { marginTop: '6px' } },
          err ? ('波形读取失败：' + err)
            : (!peaks ? '正在读取波形…'
              : (props.label || '') + ' 选段 ' + fmt(start) + ' → ' + fmt(Math.min(dur, start + winSec)) +
                '（' + Math.round(winSec * 10) / 10 + 's · ' + beats + ' 拍 @ ' + bpm + ' BPM）；按住波形左右拖动选段')
        )
      )
    }

    function Panel() {
      var [draft, setDraft] = react.useState(null)
      var [defaults, setDefaults] = react.useState(null)
      var [file, setFile] = react.useState('')
      var [version, setVersion] = react.useState(readInjectedVersion)
      var [error, setError] = react.useState(null)
      var [notice, setNotice] = react.useState(null)
      var [busy, setBusy] = react.useState(false)
      var [templates, setTemplates] = react.useState([])
      var [hiddenTemplates, setHiddenTemplates] = react.useState([])
      var [voicePacks, setVoicePacks] = react.useState([])
      var [musicFiles, setMusicFiles] = react.useState([])
      var [update, setUpdate] = react.useState(null)
      var [checking, setChecking] = react.useState(false)
      var [updating, setUpdating] = react.useState(false)
      var [updateMsg, setUpdateMsg] = react.useState('')
      var [waitingDownload, setWaitingDownload] = react.useState(false)
      var [diagnosing, setDiagnosing] = react.useState(false)

      function load() {
        setError(null)
        return fetch(API, { headers: { Accept: 'application/json' } })
          .then((r) => r.json())
          .then((j) => {
            if (!j || j.ok !== true) throw new Error((j && j.error) || 'load failed')
            setDraft(Object.assign({}, FALLBACK, j.config))
            setDefaults(Object.assign({}, FALLBACK, j.defaults))
            setFile(j.file || '')
            if (j.version) setVersion(String(j.version))
          })
          .catch((e) => setError('读取配置失败：' + String(e && e.message ? e.message : e)))
      }

      react.useEffect(() => { load() }, [])

      /* 模板列表：宿主扫描 templates/ 与 ~/.dsh/startup-templates/
         导入/删除后要能立刻刷新，所以抽成函数 */
      function refreshTemplates() {
        return fetch(withBase('/dsh-startup/templates'), { headers: { Accept: 'application/json' }, cache: 'no-store' })
          .then((r) => r.json())
          .then((j) => {
            if (j && j.ok === true && Array.isArray(j.templates)) setTemplates(j.templates)
            if (j && j.ok === true) setHiddenTemplates(Array.isArray(j.hidden) ? j.hidden : [])
          })
          .catch(() => { /* 拉不到就只显示「内置」 */ })
      }
      react.useEffect(() => { refreshTemplates() }, [])

      /* 音色包列表：来自 lib/assets/voices/manifest.json，由宿主只读下发 */
      function refreshVoices() {
        return fetch(withBase('/dsh-startup/voices'), { headers: { Accept: 'application/json' }, cache: 'no-store' })
          .then((r) => r.json())
          .then((j) => { if (j && j.ok === true && Array.isArray(j.packs)) setVoicePacks(j.packs) })
          .catch(() => { /* 拉不到就只显示内置音色 */ })
      }
      react.useEffect(() => { refreshVoices() }, [])

      /* 背景音乐列表与导入（文件只写本机 ~/.dsh/startup-music） */
      function refreshMusic() {
        return fetch(STARTUP_ROUTE + '/music/list', { cache: 'no-store', headers: { Accept: 'application/json' } })
          .then(function (r) { return r.json() })
          .then(function (j) { if (j && j.ok === true && Array.isArray(j.files)) setMusicFiles(j.files) })
          .catch(function () { /* 拉不到就显示空 */ })
      }
      react.useEffect(function () { refreshMusic() }, [])

      function importMusic(which) {
        var inp = document.createElement('input')
        inp.type = 'file'
        inp.accept = '.mp3,.wav,.ogg,.m4a,.aac,.flac,audio/*'
        inp.onchange = function () {
          var f0 = inp.files && inp.files[0]
          if (!f0) return
          if (f0.size > 100 * 1024 * 1024) { setError('音乐文件不能超过 100MB'); return }
          setBusy(true); setError(null); setNotice(null)
          f0.arrayBuffer().then(function (ab) {
            return fetch(STARTUP_ROUTE + '/music/upload?name=' + encodeURIComponent(f0.name), {
              method: 'POST',
              headers: { 'Content-Type': 'application/octet-stream' },
              body: ab
            })
          }).then(function (r) { return r.json() }).then(function (j) {
            if (!j || j.ok !== true) throw new Error((j && j.error) || '导入失败')
            return refreshMusic().then(function () {
              set(which === 2 ? 'bgmFile2' : 'bgmFile', j.file)
              setNotice('音乐已导入到本机（不会上传）。选好选段后点「保存设置」。')
            })
          }).catch(function (e) {
            setError('导入音乐失败：' + String((e && e.message) || e))
          }).then(function () { setBusy(false) })
        }
        inp.click()
      }

      function deleteMusic(fileName) {
        if (!fileName) return
        if (!window.confirm('删除这首本地音乐？\n只删 ~/.dsh/startup-music 里的副本，不会动你原来的文件。')) return
        setBusy(true)
        fetch(STARTUP_ROUTE + '/music/delete', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ file: fileName })
        }).then(function (r) { return r.json() }).then(function (j) {
          if (!j || j.ok !== true) throw new Error((j && j.error) || '删除失败')
          return refreshMusic()
        }).catch(function (e) { setError('删除失败：' + String((e && e.message) || e)) })
          .then(function () { setBusy(false) })
      }

      function musicOptions() {
        var opts = [['', '同第一段']]
        for (var i = 0; i < musicFiles.length; i++) {
          var m = musicFiles[i]
          if (!m || !m.file) continue
          opts.push([m.file, String(m.name || m.file)])
        }
        return opts
      }

      function voiceOptions() {
        var opts = []
        for (var i = 0; i < voicePacks.length; i++) {
          var v = voicePacks[i]
          if (!v || !v.id) continue
          opts.push([v.id, String(v.name || v.id)])
        }
        return opts
      }

      function set(key, value) {
        setNotice(null)
        setDraft((d) => Object.assign({}, d, { [key]: value }))
      }

      function save() {
        if (!draft) return
        setBusy(true); setNotice(null); setError(null)
        fetch(API, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ patch: draft })
        })
          .then((r) => r.json())
          .then((j) => {
            if (!j || j.ok !== true) throw new Error((j && j.error) || 'save failed')
            setDraft(j.config)
            setNotice('已保存。下次打开 DSH 生效；点「立即预览」可以先看效果。')
          })
          .catch((e) => setError('保存失败：' + String(e && e.message ? e.message : e)))
          .then(() => setBusy(false))
      }

      function reset() {
        setBusy(true); setNotice(null); setError(null)
        fetch(API, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'reset' })
        })
          .then((r) => r.json())
          .then((j) => {
            if (!j || j.ok !== true) throw new Error((j && j.error) || 'reset failed')
            setDraft(j.config)
            setNotice('已恢复默认。')
          })
          .catch((e) => setError('恢复默认失败：' + String(e && e.message ? e.message : e)))
          .then(() => setBusy(false))
      }

      /** 一键诊断：让宿主写一份报告到桌面，用户直接发给作者。生成中按钮禁用，防止连点刷屏。 */
      function runDiagnose() {
        if (diagnosing) return
        setDiagnosing(true)
        setNotice('正在生成诊断报告，请稍等…')
        setError(null)
        fetch(STARTUP_ROUTE + '/diagnose', { method: 'POST' })
          .then(function (r) { return r.json() })
          .then(function (j) {
            if (!j || j.ok !== true) throw new Error((j && j.error) || '生成失败')
            setNotice('诊断报告已生成到桌面：' + j.file + '（报告里不含任何密钥/密码）')
          })
          .catch(function (e) {
            setNotice(null)
            setError('生成诊断报告失败：' + String((e && e.message) || e))
          })
          .then(function () { setDiagnosing(false) })
      }

      /** 检查更新：问宿主（宿主去读 GitHub latest release，避开浏览器 CORS）。 */
      function checkUpdate() {
        setChecking(true)
        fetch(STARTUP_ROUTE + '/update-check?refresh=1', { cache: 'no-store' })
          .then(function (r) { return r.json() })
          .then(function (j) { setUpdate(j || { ok: false }) })
          .catch(function (e) { setUpdate({ ok: false, error: String((e && e.message) || e) }) })
          .then(function () { setChecking(false) })
      }

      /** 下载完成/本地选择后：确认重启 -> 启动外部更新器 */
      function confirmAndApply(version) {
        var yes = window.confirm(
          '本次更新需要重启 DSH。' + String.fromCharCode(10) +
          '请确认没有正在进行的对话。' + String.fromCharCode(10, 10) +
          '是否现在重启？'
        )
        if (!yes) {
          setUpdating(false)
          setUpdateMsg('已准备好更新。想继续时，再点一次「立即更新」即可。')
          return
        }
        setUpdating(true)
        setUpdateMsg('更新器窗口已打开：请手动完全退出 DSH（窗口+托盘），退出后会自动安装并重新打开。')
        fetch(STARTUP_ROUTE + '/update-apply', { method: 'POST' })
          .then(function (r) { return r.json() })
          .then(function (k) {
            if (!k || k.ok !== true) throw new Error((k && k.error) || '启动更新器失败')

          })
          .catch(function (e) {
            setUpdating(false)
            setUpdateMsg('更新失败：' + String((e && e.message) || e))
          })
      }

      /** 立即更新：让系统浏览器下载（走浏览器自己的代理），插件监听 Downloads 自动接住 */
      function runUpdate() {
        if (!update || !update.latest || updating) return
        __manualUpdateApplied = false
        setUpdating(true)
        setWaitingDownload(true)
        setUpdateMsg('正在让浏览器下载 v' + update.latest + '（使用浏览器自己的代理）…')
        fetch(STARTUP_ROUTE + '/update-browser-download', { method: 'POST' })
          .then(function (r) { return r.json() })
          .then(function (j) {
            if (!j || j.ok !== true) throw new Error((j && j.error) || '无法启动浏览器下载')
            setUpdateMsg('已用 ' + (j.browser === 'chrome' ? 'Chrome' : '默认浏览器') + ' 打开下载，完成后会自动继续（最多等 30 分钟）。等太久可以点「打开下载文件夹」或「选择安装包」。')
            return fetch(STARTUP_ROUTE + '/update-watch-download?version=' + encodeURIComponent(update.latest))
          })
          .then(function (r) { return r.json() })
          .then(function (j) {
            setWaitingDownload(false)
            if (__manualUpdateApplied) return
            if (!j || j.ok !== true) throw new Error((j && j.error) || '没有等到下载文件')
            setUpdating(false)
            setUpdateMsg('已获取 v' + j.version + '（' + Math.round(j.size / 1048576) + ' MB）')
            confirmAndApply(j.version)
          })
          .catch(function (e) {
            setWaitingDownload(false)
            if (__manualUpdateApplied) return
            setUpdating(false)
            setUpdateMsg('浏览器下载没接住：' + String((e && e.message) || e) + '。可以点「打开下载文件夹」找到 zip 后点「选择安装包」。')
          })
      }

      /** 打开系统下载文件夹（等下载时的手动出口） */
      function openDownloads() {
        fetch(STARTUP_ROUTE + '/open-downloads', { method: 'POST' })
          .then(function (r) { return r.json() })
          .then(function (j) {
            if (!j || j.ok !== true) throw new Error((j && j.error) || '打不开文件夹')
            setUpdateMsg('已打开下载文件夹：' + j.dir + '。找到 dsh-boot-suite 的 zip 后，点「选择安装包」选它。')
          })
          .catch(function (e) { setUpdateMsg('打开下载文件夹失败：' + String((e && e.message) || e)) })
      }

      /** 浏览器下载好 zip 后，从本地选择文件（完全不依赖宿主联网） */
      function pickLocalPackage() {
        if (!update || !update.latest) return
        var inp = document.createElement('input')
        inp.type = 'file'
        inp.accept = '.zip'
        inp.onchange = function () {
          var f = inp.files && inp.files[0]
          if (!f) return
          setUpdating(true)
          setUpdateMsg('正在读取本地安装包…')
          f.arrayBuffer()
            .then(function (buf) {
              return fetch(STARTUP_ROUTE + '/update-upload?version=' + encodeURIComponent(update.latest), {
                method: 'POST',
                headers: { 'Content-Type': 'application/octet-stream' },
                body: buf
              })
            })
            .then(function (r) { return r.json() })
            .then(function (j) {
              if (!j || j.ok !== true) throw new Error((j && j.error) || '本地安装包无效')
              __manualUpdateApplied = true
              setWaitingDownload(false)
              setUpdating(false)
              setUpdateMsg('已载入本地安装包 v' + j.version + '（' + Math.round(j.size / 1048576) + ' MB）')
              confirmAndApply(j.version)
            })
            .catch(function (e) {
              setUpdating(false)
              setUpdateMsg('载入本地安装包失败：' + String((e && e.message) || e))
            })
        }
        inp.click()
      }

      /** 导入自定义动画（v2.12.0）：视频/动图/图片 → 宿主生成用户模板，第一幕/第二幕下拉都能选。
          文件只写进 ~/.dsh/startup-templates/，不碰安装目录、不上传。 */
      function importAnimation() {
        var inp = document.createElement('input')
        inp.type = 'file'
        inp.accept = 'video/mp4,video/webm,image/gif,image/png,image/jpeg,image/webp,.mp4,.webm,.gif,.png,.jpg,.jpeg,.webp'
        inp.onchange = function () {
          var f = inp.files && inp.files[0]
          if (!f) return
          setNotice(null)
          var ext = (String(f.name).match(/\.[a-z0-9]+$/i) || [''])[0].toLowerCase()
          var isVideo = ext === '.mp4' || ext === '.webm'
          var isImage = ['.gif', '.png', '.jpg', '.jpeg', '.webp'].indexOf(ext) >= 0
          if (!isVideo && !isImage) { setNotice('只支持 mp4 / webm / gif / png / jpg / webp'); return }
          if (f.size > 64 * 1024 * 1024) { setNotice('文件超过 64MB，请先压缩再导入'); return }
          setBusy(true)
          setNotice('正在导入「' + f.name + '」…')
          var duration = 6000, width = 0, height = 0
          function probe() {
            return new Promise(function (resolve) {
              var url = ''
              try { url = URL.createObjectURL(f) } catch (eU) { resolve(); return }
              function done() { try { URL.revokeObjectURL(url) } catch (eR) {}; resolve() }
              if (isVideo) {
                var v = document.createElement('video')
                v.preload = 'metadata'
                v.onloadedmetadata = function () {
                  var d = Number(v.duration)
                  if (isFinite(d) && d > 0.2) duration = Math.round(Math.min(60, d) * 1000)
                  done()
                }
                v.onerror = done
                v.src = url
              } else {
                var img = new Image()
                img.onload = function () { width = img.naturalWidth || 0; height = img.naturalHeight || 0; done() }
                img.onerror = done
                img.src = url
              }
            })
          }
          probe()
            .then(function () { return f.arrayBuffer() })
            .then(function (buf) {
              return fetch(STARTUP_ROUTE + '/import-animation?name=' + encodeURIComponent(f.name) +
                '&duration=' + duration + '&width=' + width + '&height=' + height, {
                method: 'POST',
                headers: { 'Content-Type': 'application/octet-stream' },
                body: buf
              })
            })
            .then(function (r) { return r.json() })
            .then(function (j) {
              if (!j || j.ok !== true) throw new Error((j && j.error) || '导入失败')
              setNotice('已导入「' + j.name + '」（' + Math.round(j.size / 1048576 * 10) / 10 + ' MB）：可在「启动动画第一幕 / 第二幕」下拉里选择它（标 · 本地）。')
              return fetch(withBase('/dsh-startup/templates'), { headers: { Accept: 'application/json' }, cache: 'no-store' })
                .then(function (r) { return r.json() })
                .then(function (t) { if (t && t.ok === true && Array.isArray(t.templates)) setTemplates(t.templates) })
                .catch(function () { /* 刷新列表失败不影响导入 */ })
            })
            .catch(function (e) { setNotice('导入失败：' + String((e && e.message) || e)) })
            .then(function () { setBusy(false) })
        }
        inp.click()
      }

      function findTemplate(id) {
        if (!id) return null
        for (var ti2 = 0; ti2 < templates.length; ti2++) {
          if (templates[ti2] && templates[ti2].id === id) return templates[ti2]
        }
        return null
      }

      /** 删除/隐藏模板（v2.12.4）：本地模板删文件（不可恢复）；内置模板写进 hiddenTemplates（可恢复）。
          如果它正被第一/第二幕引用，自动把配置切回默认，避免下一次开机找不到模板。 */
      function deleteTemplate(id) {
        if (!draft || !id) return
        var item = findTemplate(id)
        var name = (item && item.name) || id
        var isUser = !!(item && item.source === 'user')
        var ok = true
        try {
          ok = window.confirm(isUser
            ? '删除本地模板「' + name + '」？\n\n只删这个模板的文件，不会动你的其它动画；删除后无法恢复（需要的话重新导入即可）。'
            : '隐藏内置模板「' + name + '」？\n\n不会删除安装文件，之后可以在「模板」组底部点「恢复已隐藏的内置模板」找回。')
        } catch (e) { ok = true }
        if (!ok) return
        setBusy(true); setNotice(null); setError(null)
        var inUseAct1 = (draft.template || '') === id
        var inUseAct2 = (draft.act2 || '') === id
        fetch(STARTUP_ROUTE + '/templates/delete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: id })
        })
          .then((r) => r.json())
          .then((j) => {
            if (!j || j.ok !== true) throw new Error((j && j.error) || '删除失败')
            return refreshTemplates()
          })
          .then(function () {
            if (!inUseAct1 && !inUseAct2) return null
            var patch = {}
            if (inUseAct1) patch.template = ''
            if (inUseAct2) patch.act2 = ''
            return fetch(API, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ patch: patch })
            })
              .then((r) => r.json())
              .then((j2) => { if (j2 && j2.ok === true) setDraft(Object.assign({}, FALLBACK, j2.config)) })
              .catch(() => { /* 删模板成功，配置复位失败下轮保存再修 */ })
          })
          .then(function () {
            setNotice((isUser ? '已删除本地模板「' : '已隐藏内置模板「') + name + '」' + (inUseAct1 || inUseAct2 ? '；因为它正被引用，已切回默认。' : '。'))
          })
          .catch(function (e) { setError('删除模板失败：' + String((e && e.message) || e)) })
          .then(function () { setBusy(false) })
      }

      /** 恢复全部被隐藏的内置模板（v2.12.4） */
      function restoreHiddenTemplates() {
        setBusy(true); setNotice(null); setError(null)
        fetch(STARTUP_ROUTE + '/templates/unhide', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: '{}'
        })
          .then((r) => r.json())
          .then((j) => {
            if (!j || j.ok !== true) throw new Error((j && j.error) || '恢复失败')
            return refreshTemplates()
          })
          .then(function () { setNotice('已恢复全部被隐藏的内置模板。') })
          .catch(function (e) { setError('恢复内置模板失败：' + String((e && e.message) || e)) })
          .then(function () { setBusy(false) })
      }

      /** 立即预览：**先把宿主最新的配置和模板灌回 window，再让运行时重播**。
          只调 replay() 的话，运行时手里的还是首屏注入那会儿的旧配置/旧模板 ——
          表现就是「换了模板点预览还是老动画，非得重启」。 */
      function preview() {
        setBusy(true)
        setNotice(null)
        fetch(API, { headers: { Accept: 'application/json' }, cache: 'no-store' })
          .then((r) => r.json())
          .then((j) => {
            if (!j || j.ok !== true) return
            /* v2.13.15：预览必须带上「当前还没保存的修改」。
               原来只灌宿主已保存的配置：用户选完音色/效果直接点「立即预览」，
               运行时拿到的还是旧配置 —— 表现就是「选了日文音色，预览仍播英文」。 */
            if (j.config) window.__DSH_STARTUP__ = Object.assign({}, FALLBACK, j.config, draft || {})
            try {
              if (j.template) window.__DSH_STARTUP_TEMPLATE__ = j.template
              else delete window.__DSH_STARTUP_TEMPLATE__
              if (j.template2) window.__DSH_STARTUP_TEMPLATE2__ = j.template2
              else delete window.__DSH_STARTUP_TEMPLATE2__
              /* v2.17.0：竖屏那套 —— 没配就删掉，否则会一直沿用上一次预览的竖屏模板 */
              if (j.templateP) window.__DSH_STARTUP_TEMPLATE_P__ = j.templateP
              else delete window.__DSH_STARTUP_TEMPLATE_P__
              if (j.template2P) window.__DSH_STARTUP_TEMPLATE2_P__ = j.template2P
              else delete window.__DSH_STARTUP_TEMPLATE2_P__
            } catch (e) { /* 删不掉就让它回落内置 */ }
          })
          .catch(() => { /* 拿不到最新配置就用旧的，至少还能重播 */ })
          .then(function () {
            setBusy(false)
            /* v2.15.2：点「立即预览」后按钮仍保持焦点，播放时空格会再次触发按钮 click（看起来像重播）。
               重播前先失焦，空格才能交给模板自己的交互（切 tips / 彩蛋按钮）。 */
            try { var ae = document.activeElement; if (ae && typeof ae.blur === 'function') ae.blur() } catch (eBlur) { /* noop */ }
            var api = window.__DSH_STARTUP_API__
            if (api && typeof api.replay === 'function') { api.replay(); return }
            window.location.reload()
          })
      }

      /* 版本号常驻顶部，不进骨架屏 —— 它不依赖配置接口，
         接口挂了也该看得见当前装的是哪一版。 */
      var versionLine = h('div', { className: '__ss_version' }, '版本 v' + (version || FALLBACK_VERSION))

      if (!draft) {
        return h('div', { className: '__ss_root' },
          versionLine,
          h('div', { className: '__ss_status' }, error ? error : '读取配置中…'),
          error ? h('div', { className: '__ss_actions' },
            h('button', { className: '__ss_btn', onClick: load }, '重试')
          ) : null
        )
      }

      var modeOptions = [
        ['session', '每个浏览器会话一次'],
        ['daily', '每天一次'],
        ['always', '每次打开都播放']
      ]

      function isUserTemplate(id) {
        if (!id) return false
        for (var ti = 0; ti < templates.length; ti++) {
          if (templates[ti] && templates[ti].id === id) return templates[ti].source === 'user'
        }
        return false
      }
      /* v2.14.0：模板分类。正式下拉只放「正式模板」；其余归到「测试类模板」。
         默认：内置模板里只有 archive-warm（第一幕）与 whale-girl-scan / -4k（第二幕）算正式；
         用户本地导入的算正式；被手动「归类」或「移出」的以配置为准。 */
      var PROD_TEMPLATES = { template: { 'archive-warm': 1 }, act2: { 'whale-girl-scan': 1, 'whale-girl-reveal': 1, 'whale-girl-scan-4k': 1, 'whale-girl-scan-4k-h264': 1, 'bigfish-v5-act2': 1 } }
      function findTemplate(id) {
        for (var fi = 0; fi < (templates || []).length; fi++) if (templates[fi] && templates[fi].id === id) return templates[fi]
        return null
      }
      function templateLabel(t) { return t.name + (t.source === 'user' ? ' · 本地' : '') }
      function isTestTemplate(id, act) {
        if (!id) return false
        var tt = Array.isArray(draft.testTemplates) ? draft.testTemplates : []
        var pp = Array.isArray(draft.promotedTemplates) ? draft.promotedTemplates : []
        if (tt.indexOf(id) >= 0) return true
        if (pp.indexOf(id) >= 0) return false
        var t = findTemplate(id)
        if (t && t.source === 'user') return false
        var prod = PROD_TEMPLATES[act] || {}
        return !prod[id]
      }
      function testOptionsFor(act) {
        return (templates || []).filter(function (t) { return isTestTemplate(t.id, act) }).map(function (t) { return [t.id, templateLabel(t)] })
      }
      function toggleTest(id, act) {
        if (!id) return
        var now = isTestTemplate(id, act)
        var tt = (Array.isArray(draft.testTemplates) ? draft.testTemplates : []).slice()
        var pp = (Array.isArray(draft.promotedTemplates) ? draft.promotedTemplates : []).slice()
        if (now) { if (pp.indexOf(id) < 0) pp.push(id); tt = tt.filter(function (x) { return x !== id }) }
        else { if (tt.indexOf(id) < 0) tt.push(id); pp = pp.filter(function (x) { return x !== id }) }
        set('testTemplates', tt)
        set('promotedTemplates', pp)
      }
      var templateOptions = [['', '内置（档案暖白）']].concat(
        (templates || []).filter(function (t) { return !isTestTemplate(t.id, 'template') }).map(function (t) { return [t.id, templateLabel(t)] })
      )
      if (draft.template && isTestTemplate(draft.template, 'template')) {
        var curT = findTemplate(draft.template)
        templateOptions = [[draft.template, '【测试类】' + (curT ? templateLabel(curT) : draft.template)]].concat(templateOptions)
      }
      var act2Options = [['', '不播放（第一幕结束直接进聊天）']].concat(
        (templates || []).filter(function (t) { return !isTestTemplate(t.id, 'act2') }).map(function (t) { return [t.id, templateLabel(t)] })
      )
      if (draft.act2 && isTestTemplate(draft.act2, 'act2')) {
        var curT2 = findTemplate(draft.act2)
        act2Options = [[draft.act2, '【测试类】' + (curT2 ? templateLabel(curT2) : draft.act2)]].concat(act2Options)
      }
      var testOptions1 = testOptionsFor('template')
      var testOptions2 = testOptionsFor('act2')
      var transitionOptions = [
        ['dissolve', '交叉叠化（默认）'],
        ['flash', '闪白'],
        ['glitch', '故障'],
        ['scanline', '扫描线'],
        ['slide', '推移'],
        ['iris', '虹膜'],
        ['black', '黑场'],
        ['none', '硬切']
      ]
      var transitionDirOptions = [
        ['left', '从左往右'],
        ['right', '从右往左'],
        ['up', '从下往上'],
        ['down', '从上往下']
      ]

      /* 档案暖白专属设置组：只有第一幕选「档案暖白」（或内置空值）时才显示；
         其他模板（含新模板/用户导入）应由模板自己提供参数，而不是这套 */
      var isArchiveWarm = !draft.template || draft.template === 'archive-warm'
      var isBigfish = draft.template === 'division-bigfish-codex'
      var hasSecondAct = !!(draft.act2 && draft.act2 !== '')
      var musicLoop = draft.bgmLoop !== false

      return h('div', { className: '__ss_root' },
        versionLine,

        /* 开关 */
        h('div', { className: '__ss_group' },
          h('div', { className: '__ss_groupTitle' }, '播放'),
          h(Check, {
            label: '启用启动动画',
            hint: '关闭后直接进主界面，不再显示启动界面。',
            checked: draft.enabled,
            onChange: (v) => set('enabled', v)
          }),
          h(Field, { label: '播放时机' },
            h(Select, { value: draft.mode, options: modeOptions, onChange: (v) => set('mode', v) })
          ),
          h(Field, { label: '速度倍率', hint: '0.35 慢放 · 1 原速 · 3 快放；参考片时长约 27 秒，默认整套约 16 秒。' },
            h('div', { className: '__ss_row' },
              h('input', {
                type: 'range', min: 0.35, max: 3, step: 0.05,
                value: draft.speed,
                style: { flex: '1 1 240px' },
                onChange: (e) => set('speed', Number(e.target.value))
              }),
              h('span', { className: '__ss_status' }, Number(draft.speed).toFixed(2) + '×')
            )
          )
        ),

        /* 自定义动画（v2.12.0）：导入后自动生成用户模板，第一幕/第二幕下拉都能选 */
        h('div', { className: '__ss_group' },
          h('div', { className: '__ss_groupTitle' }, '自定义动画'),
          h('div', { className: '__ss_hint' }, '把你的视频 / 动图 / 图片导入成模板，再到下面的「模板」组里选它（第一幕 / 第二幕都行）。文件只存本机，不会上传。'),
          h('div', { className: '__ss_row' },
            h('button', {
              className: '__ss_btn',
              type: 'button',
              disabled: busy,
              onClick: function () { importAnimation() }
            }, busy ? '处理中…' : '📥 导入动画'),
            h('span', { className: '__ss_hint' }, '支持 mp4 / webm / gif / png / jpg / webp，单文件 ≤ 64MB')
          )
        ),

        /* 用户自备 BGM（v2.14.0；v2.15.9 不循环模式 + 无第二幕不出第二段） */
        h('div', { className: '__ss_group', style: (isArchiveWarm || isBigfish) ? null : { display: 'none' } },
          h('div', { className: '__ss_groupTitle' }, '背景音乐（用户自备）'),
          h('div', { className: '__ss_hint' },
            '导入你自己的音乐给开机动画配乐：只存本机、不上传、不内置。请确认你拥有该音乐的使用权。'
          ),
          isBigfish ? h('div', { className: '__ss_hint' }, '当前选的是「全景大肥鱼-含彩蛋版」：音乐从第一幕开始，到动画结束淡出；这个模板没有第二幕，第二段音乐不参与，音量、循环、淡入淡出、闪避有效。') : null,
          h(Check, {
            checked: draft.bgmEnabled === true,
            onChange: (v) => set('bgmEnabled', v),
            label: '启用背景音乐'
          }),
          h(Check, {
            checked: musicLoop,
            onChange: (v) => set('bgmLoop', v),
            label: '循环播放'
          }),
          !musicLoop ? h('div', { className: '__ss_hint' }, '已关闭循环：整首音乐只播一遍，拍速/拍数/选段自动隐藏；闪避仍然有效。') : null,
          h('div', { className: '__ss_row' },
            h('button', { className: '__ss_btn', type: 'button', disabled: busy, onClick: function () { importMusic(1) } }, '🎵 导入音乐'),
            h('span', { className: '__ss_hint' }, draft.bgmFile || '还没有导入音乐'),
            draft.bgmFile ? h('button', {
              className: '__ss_btn', type: 'button', disabled: busy,
              onClick: function () { deleteMusic(draft.bgmFile) }
            }, '删除') : null
          ),
          hasSecondAct ? h(Field, { label: '第二段换曲', hint: '默认与第一段同一首；第二段从「启动动画第二幕」开始，覆盖终幕欢迎语。' },
            h('div', { className: '__ss_row' },
              h(Select, { value: draft.bgmFile2 || '', options: musicOptions(), onChange: (v) => set('bgmFile2', v) }),
              h('button', { className: '__ss_btn', type: 'button', disabled: busy, onClick: function () { importMusic(2) } }, '导入第二首')
            )
          ) : null,
          musicLoop ? h('div', { className: '__ss_two' },
            h(Field, { label: '拍速（BPM）', hint: '只用来计算选段长度：时长 = 拍数 × 60 / BPM' },
              h(Select, {
                value: String(draft.bgmBpm || 100),
                options: [60, 70, 80, 90, 100, 110, 120, 130, 140, 160, 180].map(function (b) { return [String(b), b + ' BPM'] }),
                onChange: (v) => set('bgmBpm', Number(v))
              })),
            h(Field, { label: '第一幕拍数', hint: '至少 2 个八拍；默认 16 拍。' },
              h(Select, {
                value: String(draft.bgmBeats1 || 16),
                options: [8, 16, 24, 32, 48, 64, 96, 128].map(function (b) { return [String(b), b + ' 拍'] }),
                onChange: (v) => set('bgmBeats1', Number(v))
              }))
          ) : null,
          (musicLoop && draft.bgmFile) ? h(Field, { label: '第一段选段' },
            h(WaveformEditor, {
              file: draft.bgmFile, label: '第一幕',
              bpm: draft.bgmBpm, beats: draft.bgmBeats1,
              start: draft.bgm1Start, onChange: (v) => set('bgm1Start', v)
            })) : null,
          (hasSecondAct && musicLoop) ? h(Field, { label: '第二幕拍数', hint: '默认 32 拍；第二段结束直接进聊天。' },
            h(Select, {
              value: String(draft.bgmBeats2 || 32),
              options: [8, 16, 24, 32, 48, 64, 96, 128].map(function (b) { return [String(b), b + ' 拍'] }),
              onChange: (v) => set('bgmBeats2', Number(v))
            })) : null,
          (hasSecondAct && musicLoop && (draft.bgmFile2 || draft.bgmFile)) ? h(Field, { label: '第二段选段' },
            h(WaveformEditor, {
              file: draft.bgmFile2 || draft.bgmFile, label: '第二幕',
              bpm: draft.bgmBpm, beats: draft.bgmBeats2,
              start: draft.bgm2Start, onChange: (v) => set('bgm2Start', v)
            })) : null,
          h('div', { className: '__ss_two' },
            h(Field, { label: '第一段淡入 / 淡出', hint: '0–10 秒，可小数。' },
              h('div', { className: '__ss_row' },
                h(Range, {
                  min: 0, max: 10, step: 0.1, value: draft.bgm1FadeIn == null ? 1 : draft.bgm1FadeIn,
                  display: (draft.bgm1FadeIn == null ? 1 : draft.bgm1FadeIn).toFixed(1) + 's',
                  onChange: (v) => set('bgm1FadeIn', v)
                }),
                h(Range, {
                  min: 0, max: 10, step: 0.1, value: draft.bgm1FadeOut == null ? 1 : draft.bgm1FadeOut,
                  display: (draft.bgm1FadeOut == null ? 1 : draft.bgm1FadeOut).toFixed(1) + 's',
                  onChange: (v) => set('bgm1FadeOut', v)
                })
              )),
            hasSecondAct ? h(Field, { label: '第二段淡入 / 结束淡出', hint: '结束淡出 = 最后一段音乐收到 0 的时长。' },
              h('div', { className: '__ss_row' },
                h(Range, {
                  min: 0, max: 10, step: 0.1, value: draft.bgm2FadeIn == null ? 1 : draft.bgm2FadeIn,
                  display: (draft.bgm2FadeIn == null ? 1 : draft.bgm2FadeIn).toFixed(1) + 's',
                  onChange: (v) => set('bgm2FadeIn', v)
                }),
                h(Range, {
                  min: 0, max: 10, step: 0.1, value: draft.bgm2FadeOut == null ? 2 : draft.bgm2FadeOut,
                  display: (draft.bgm2FadeOut == null ? 2 : draft.bgm2FadeOut).toFixed(1) + 's',
                  onChange: (v) => set('bgm2FadeOut', v)
                })
              )) : null
          ),
          h('div', { className: '__ss_two' },
            h(Field, { label: '音乐音量', hint: '相对配音 0–100%，默认 50%。' },
              h(Range, {
                min: 0, max: 1, step: 0.05, value: draft.bgmVolume == null ? 0.5 : draft.bgmVolume,
                display: Math.round((draft.bgmVolume == null ? 0.5 : draft.bgmVolume) * 100) + '%',
                onChange: (v) => set('bgmVolume', v)
              })),
            hasSecondAct ? h(Field, { label: '两段交叉', hint: '换曲时旧曲淡出与新曲淡入重叠的时长。' },
              h(Range, {
                min: 0, max: 5000, step: 100, value: draft.bgmCrossfade == null ? 1200 : draft.bgmCrossfade,
                display: (draft.bgmCrossfade == null ? 1200 : draft.bgmCrossfade) + ' ms',
                onChange: (v) => set('bgmCrossfade', v)
              })) : null
          ),
          h('div', { className: '__ss_row' },
            (hasSecondAct && musicLoop) ? h(Check, { checked: draft.bgm2Loop === true, onChange: (v) => set('bgm2Loop', v), label: '第二段循环' }) : null,
            h(Check, { checked: draft.bgmDuck !== false, onChange: (v) => set('bgmDuck', v), label: '配音时自动闪避音乐' })
          ),
          h('div', { className: '__ss_hint' }, '提示：切歌/删歌后请点「保存设置」；冷启动生效，也可用「立即预览」试听。')
        ),

        /* 模板：第一幕 / 第二幕 分开选 */
        h('div', { className: '__ss_group' },
          h('div', { className: '__ss_groupTitle' }, '模板'),
          h(Field, {
            label: '启动动画第一幕',
            hint: '先播这一段。默认「档案暖白」，结尾是 WELCOME TO DEEPSEEK HARNESS。'
          },
            h('div', { className: '__ss_row', style: { flexWrap: 'nowrap', alignItems: 'center', justifyContent: 'space-between', gap: '24px' } },
              h(Select, {
                value: draft.template || '',
                options: templateOptions,
                onChange: (v) => set('template', v)
              }),
              h('button', {
                className: '__ss_btn',
                type: 'button',
                disabled: busy || !(draft.template || ''),
                title: isTestTemplate(draft.template, 'template') ? '把这个动画放回正式模板列表' : '把这个动画归到测试类模板',
                style: { marginLeft: 'auto', minWidth: '112px' },
                onClick: function () { toggleTest(draft.template, 'template') }
              }, isTestTemplate(draft.template, 'template') ? '移出测试类' : '归类该动画'),
              h('button', {
                className: '__ss_btn',
                type: 'button',
                disabled: busy || !(draft.template || ''),
                title: !draft.template ? '没有选择模板' : (isUserTemplate(draft.template) ? '删除这个本地动画' : '隐藏内置模板（可恢复）'),
                style: { marginLeft: '8px', minWidth: '112px' },
                onClick: function () { deleteTemplate(draft.template) }
              }, '删除该动画')
            )
          ),
          h(Field, {
            label: '第一幕视频原声',
            hint: '第一幕使用视频/导入动画时，是否播放视频自带的声音；默认静音。'
          },
            h(Check, { checked: draft.act1VideoSound === true, onChange: (v) => set('act1VideoSound', v), label: '播放第一幕视频原声' })
          ),
          h(Field, {
            label: '启动动画第二幕',
            hint: '第一幕播完接着播这一段；选「不播放」就第一幕结束直接进聊天。'
          },
            h('div', { className: '__ss_row', style: { flexWrap: 'nowrap', alignItems: 'center', justifyContent: 'space-between', gap: '24px' } },
              h(Select, {
                value: draft.act2 || '',
                options: act2Options,
                onChange: (v) => set('act2', v)
              }),
              h('button', {
                className: '__ss_btn',
                type: 'button',
                disabled: busy || !(draft.act2 || ''),
                title: isTestTemplate(draft.act2, 'act2') ? '把这个动画放回正式模板列表' : '把这个动画归到测试类模板',
                style: { marginLeft: 'auto', minWidth: '112px' },
                onClick: function () { toggleTest(draft.act2, 'act2') }
              }, isTestTemplate(draft.act2, 'act2') ? '移出测试类' : '归类该动画'),
              h('button', {
                className: '__ss_btn',
                type: 'button',
                disabled: busy || !(draft.act2 || ''),
                title: !draft.act2 ? '没有选择模板' : (isUserTemplate(draft.act2) ? '删除这个本地动画' : '隐藏内置模板（可恢复）'),
                style: { marginLeft: '8px', minWidth: '112px' },
                onClick: function () { deleteTemplate(draft.act2) }
              }, '删除该动画')
            )
          ),
          h(Field, {
            label: '第二幕视频原声',
            hint: '第二幕视频里自带配音/音乐时打开；默认静音。打开后会和背景音乐同时响。'
          },
            h(Check, { checked: draft.act2VideoSound === true, onChange: (v) => set('act2VideoSound', v), label: '播放第二幕视频原声' })
          ),
          /* v2.17.0：横竖屏分开配。空 = 跟横屏同一套（老用户升级后观感不变） */
          h(Field, {
            label: '竖屏第一幕',
            hint: '手机竖着开机时用这一幕；选「跟横屏相同」就完全按上面的第一幕播。'
          },
            h(Select, {
              value: draft.portraitTemplate || '',
              options: [['', '跟横屏相同']].concat(templateOptions.filter(function (o) { return o[0] !== '' })),
              onChange: (v) => set('portraitTemplate', v)
            })
          ),
          h(Field, {
            label: '竖屏第二幕',
            hint: '手机竖着开机时的第二幕；选「不播放」就竖屏只播第一幕。'
          },
            h(Select, {
              value: draft.portraitAct2 || '',
              options: [['', '跟横屏相同'], ['none', '竖屏只播第一幕']]
                .concat(act2Options.filter(function (o) { return o[0] !== '' })),
              onChange: (v) => set('portraitAct2', v)
            })
          ),
          h('div', { className: '__ss_row' },
            h('button', {
              className: '__ss_btn',
              type: 'button',
              onClick: function () { openTemplateEditor() }
            }, '打开模板编辑器'),
            h('span', { className: '__ss_hint' }, '在网页里改文案/配色/分幕，保存后回到这里选它')
          ),
          h('div', { className: '__ss_hint' }, '每一幕右侧的「删除该动画」：本地动画会删除文件；内置模板只是隐藏，可随时恢复。'),
          h('div', { className: '__ss_group', style: { marginTop: '18px' } },
            h('div', { className: '__ss_groupTitle' }, '测试类模板'),
            h('div', { className: '__ss_hint' }, '正式下拉只保留常用模板；其余模板归在这里。每幕右侧的「归类该动画 / 移出测试类」可以随时调整分类。'),
            h(Field, { label: '第一幕（测试类）', hint: '选中即切换第一幕；不会影响正式模板列表。' },
              h(Select, {
                value: draft.template && isTestTemplate(draft.template, 'template') ? draft.template : '',
                options: [['', testOptions1.length ? '选择测试类模板…' : '（暂无测试类模板）']].concat(testOptions1),
                onChange: function (v) { if (v) set('template', v) }
              })
            ),
            h(Field, { label: '第二幕（测试类）', hint: '选中即切换第二幕；选「不播放」请用上面的正式下拉。' },
              h(Select, {
                value: draft.act2 && isTestTemplate(draft.act2, 'act2') ? draft.act2 : '',
                options: [['', testOptions2.length ? '选择测试类模板…' : '（暂无测试类模板）']].concat(testOptions2),
                onChange: function (v) { if (v) set('act2', v) }
              })
            ),
            hiddenTemplates.length
              ? h('div', { className: '__ss_row' },
                  h('button', { className: '__ss_btn', type: 'button', disabled: busy, onClick: function () { restoreHiddenTemplates() } }, '恢复已隐藏的内置模板（' + hiddenTemplates.length + '）'),
                  h('span', { className: '__ss_hint' }, '恢复后会重新出现在上面的下拉里')
                )
              : null
          )
        ),

        /* 三段转场（v2.12.0）：第一幕入场 / 两幕衔接 / 第二幕退场 */
        h('div', { className: '__ss_group' },
          h('div', { className: '__ss_groupTitle' }, '转场'),
          h(Field, { label: '第一幕入场', hint: '黑屏进入第一幕的方式；默认交叉叠化（淡入）。' },
            h(Select, { value: draft.transitionIn || 'dissolve', options: transitionOptions, onChange: (v) => set('transitionIn', v) })
          ),
          h(Field, { label: '第一幕 → 第二幕', hint: '两幕之间的衔接；默认交叉叠化。' },
            h(Select, { value: draft.transitionJoin || 'dissolve', options: transitionOptions, onChange: (v) => set('transitionJoin', v) })
          ),
          h(Field, { label: '第二幕 → 桌面', hint: '第二幕结束退场的方式；默认交叉叠化（淡出）。' },
            h(Select, { value: draft.transitionOut || 'dissolve', options: transitionOptions, onChange: (v) => set('transitionOut', v) })
          ),
          h(Field, { label: '转场时长', hint: '200–2000ms；默认 600ms。' },
            h(Range, {
              min: 200, max: 2000, step: 50,
              value: draft.transitionMs == null ? 600 : draft.transitionMs,
              display: (draft.transitionMs == null ? 600 : draft.transitionMs) + ' ms',
              onChange: (v) => set('transitionMs', v)
            })
          ),
          h(Field, { label: '扫描线 / 推移方向', hint: '只对「扫描线」「推移」两种转场生效。' },
            h(Select, { value: draft.transitionDir || 'left', options: transitionDirOptions, onChange: (v) => set('transitionDir', v) })
          )
        ),

        /* v2.15.0：iframe 启动模板「全境大肥鱼」的专属文案（只在选中它时出现） */
        draft.template === 'division-bigfish-codex'
          ? h('div', { className: '__ss_group' },
              h('div', { className: '__ss_groupTitle' }, '全景大肥鱼-含彩蛋版 · 专属文案'),
              h('div', { className: '__ss_hint' }, '只对第一幕「全景大肥鱼-含彩蛋版」生效；留空则用模板自带默认值。'),
              h(Field, { label: '连接用户名', hint: '动画提示条和登录动画里的用户名；最多 20 个字符，\\ / : * ? " < > | 等特殊符号会被忽略。' },
                h(TextInput, { value: draft.bigfishUsername || '', maxLength: 20, onChange: (v) => set('bigfishUsername', Array.from(String(v || '').replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, ' ').trim()).slice(0, 20).join('')) })
              ),
              h(Field, { label: '提示条标题' },
                h(TextInput, { value: draft.bigfishTitle || '', maxLength: 60, onChange: (v) => set('bigfishTitle', v) })
              ),
              h(Field, { label: '提示条正文' },
                h(TextInput, { value: draft.bigfishDesc || '', maxLength: 120, onChange: (v) => set('bigfishDesc', v) })
              ),
              h(Field, { label: '强制掉线彩蛋', hint: '只影响这一次启动，方便测试；测试完请关掉。' },
                h(Check, { checked: draft.bigfishForceEgg === true, onChange: (v) => set('bigfishForceEgg', v) })
              ),
              h(Field, { label: '配音效果', hint: '与全局「声音效果」同一套参数，只作用于这个模板自带的五句配音。' },
                h(Select, {
                  value: draft.bigfishVoiceFx || 'none',
                  options: [
                    ['none', '无（原声）'],
                    ['ai-mech', 'AI 机械音'],
                    ['robot', '机器人'],
                    ['radio', '无线电'],
                    ['oldtv', '老电视'],
                    ['dark', '低沉']
                  ],
                  onChange: (v) => set('bigfishVoiceFx', v)
                })
              ),
              h(Field, { label: '配音音量', hint: '只作用于这个模板自带的五句配音；默认 50%，可随时调。' },
                h(Range, {
                  min: 0, max: 100, step: 5,
                  value: draft.bigfishVoiceVolume == null ? 50 : draft.bigfishVoiceVolume,
                  display: (draft.bigfishVoiceVolume == null ? 50 : draft.bigfishVoiceVolume) + '%',
                  onChange: (v) => set('bigfishVoiceVolume', Number(v))
                })
              )
            )
          : null,

        /* 聊天背景引导（另一个窗口的设置） */
        h('div', { className: '__ss_group' },
          h('div', { className: '__ss_groupTitle' }, '聊天背景'),
          h('div', { className: '__ss_hint', style: { lineHeight: '1.9' } },
            '聊天背景是另一个窗口的设置：打开 DSH 设置 →「聊天背景」，',
            '可以选聊天底图 / 大字横幅。',
            h('br'),
            '把图片丢进 ~/.dsh/chat-wallpaper 即可换底图。'
          )
        ),

        /* 身份 */
        h('div', { className: '__ss_group', style: isArchiveWarm ? null : { display: 'none' } },
          h('div', { className: '__ss_groupTitle' }, '身份资料'),
          h(Field, {
            label: '身份名称',
            hint: '终幕「欢迎 xxx 访问 / WELCOME, XXX」里的 xxx，也出现在第二步的身份卡上。'
          }, h(TextInput, { value: draft.identity, placeholder: '例如：JOYCE MOORE', onChange: (v) => set('identity', v) })),
          h('div', { className: '__ss_two' },
            h(Field, { label: '身份编号', hint: '显示在第二步身份卡上，建议用数字（如 0087）。' },
              h(TextInput, { value: draft.identityId, mono: true, onChange: (v) => set('identityId', v) })),
            h(Field, { label: '权限等级' },
              h(TextInput, { value: draft.accessLevel, mono: true, onChange: (v) => set('accessLevel', v) }))
          )
        ),

        /* 交互 */
        h('div', { className: '__ss_group', style: isArchiveWarm ? null : { display: 'none' } },
          h('div', { className: '__ss_groupTitle' }, '交互'),
          h(Check, {
            label: '需要人工确认',
            hint: '第 1、2 步停下来等按钮 / Enter / 空格；关闭则整段自动播放。',
            checked: draft.requireInteraction,
            onChange: (v) => set('requireInteraction', v)
          }),
          h(Check, {
            label: '允许跳过',
            hint: '右上角显示 SKIP，按 Esc 也能直接进主界面。',
            checked: draft.allowSkip,
            onChange: (v) => set('allowSkip', v)
          }),
          h(Check, {
            label: '音效',
            hint: '默认关闭；开启后在交互确认时有轻微电子音（浏览器需先有一次用户操作）。',
            checked: draft.sound,
            onChange: (v) => set('sound', v)
          }),
          h(Check, {
            label: '背景底噪（硬盘嗡鸣 / 老电视沙沙声）',
            hint: '默认关闭。开启后整段开机铺一层很轻的低频底噪，像机器通电；觉得吵就关掉。',
            checked: draft.bedNoise === true,
            onChange: (v) => set('bedNoise', v)
          })
        ),

        /* 语音与音效 */
        h('div', { className: '__ss_group', style: isArchiveWarm ? null : { display: 'none' } },
          h('div', { className: '__ss_groupTitle' }, '语音与音效'),
          h(Check, {
            label: '启用配音播报',
            hint: '每一行的台词都在文字出现的同一时刻念出来，动画等这句话念完再走下一步。',
            checked: draft.voice,
            onChange: (v) => set('voice', v)
          }),
          draft.voice ? h(Field, {
            label: '配音音色',
            hint: '6 套完整干音：英文 1 套（音色F·默认）+ 日文 5 套（日文音色1–5）；可再叠声音效果。'
              + '选完音色后，下面的「声音效果」可以再叠一层处理，或选「无」保留原声。'
          },
            h(Select, {
              value: draft.voicePack || 'f',
              options: voiceOptions(),
              onChange: (v) => set('voicePack', v)
            })
          ) : null,
          draft.voice ? h(Field, {
            label: '声音效果',
            hint: '默认「机器人」；5 个音效都来自模板编辑器里的同一套参数，实时叠加在所选音色上。'
              + '选「无（原声）」就是干净人声；只影响全局配音素材，模板自带的配音不受影响。'
          },
            h(Select, {
              value: draft.voiceFx || 'none',
              options: [
                ['none', '无（原声）'],
                ['ai-mech', 'AI 机械音'],
                ['robot', '机器人（默认）'],
                ['radio', '无线电'],
                ['oldtv', '老电视'],
                ['dark', '低沉']
              ],
              onChange: (v) => set('voiceFx', v)
            })
          ) : null,
          draft.voice ? h(Field, { label: '开口前留白', hint: '提示音响过之后停多久再开口。电影旁白/机场广播都有这一拍，240ms 起最像"系统在播报"。' },
            h(Range, {
              value: num(draft.voiceLead, 240), min: 0, max: 800, step: 20,
              display: Math.round(num(draft.voiceLead, 240)) + ' ms',
              onChange: (v) => set('voiceLead', v)
            })
          ) : null,
          draft.voice ? h(Field, { label: '终幕语音延迟', hint: '05→06 的过场和声钟约 1.5 秒；默认等它收尾再进最后一句。觉得欢迎语进得太早/太晚，就调这里。' },
            h(Range, {
              value: num(draft.welcomeDelay, 550), min: 0, max: 3000, step: 50,
              display: Math.round(num(draft.welcomeDelay, 550)) + ' ms',
              onChange: (v) => set('welcomeDelay', v)
            })
          ) : null,
          draft.voice ? h(Check, {
            label: '说终幕那句欢迎语',
            hint: '最后那句「Descent complete. Welcome aboard.」（欢迎登舰）。关掉就静音收尾，其余播报照旧，等待时间也不会拖。',
            checked: draft.welcomeVoice !== false,
            onChange: (v) => set('welcomeVoice', v)
          }) : null,
          draft.voice ? h(Field, { label: '音量' },
            h(Range, { value: num(draft.voiceVolume, 0.9), min: 0, max: 1, display: Math.round(num(draft.voiceVolume, 0.9) * 100) + '%', onChange: (v) => set('voiceVolume', v) })
          ) : null,
          draft.voice ? h(Check, {
            label: '播报前提示音',
            hint: '念台词之前先响两声轻提示 —— 这一笔让 TTS 从「浏览器念字」变成「系统播报」，是 AI 感的关键。',
            checked: draft.voiceCue,
            onChange: (v) => set('voiceCue', v)
          }) : null,
          h(Check, {
            label: '界面音效',
            hint: '咔哒 / 双音确认 / 过场噪声扫频 / 结尾和声钟，全部 WebAudio 现场合成，不含音频文件。',
            checked: draft.sound,
            onChange: (v) => set('sound', v)
          }),
          draft.sound ? h(Field, { label: '音效音量' },
            h(Range, { value: num(draft.soundVolume, 0.5), min: 0, max: 1, display: Math.round(num(draft.soundVolume, 0.5) * 100) + '%', onChange: (v) => set('soundVolume', v) })
          ) : null
        ),

        /* 视觉 */
        h('div', { className: '__ss_group', style: isArchiveWarm ? null : { display: 'none' } },
          h('div', { className: '__ss_groupTitle' }, '视觉'),
          h(Field, { label: '主题' },
            h(Select, {
              value: draft.theme,
              options: [['light', '浅色 · 暖白档案底板（参考片原色）'], ['dark', '深色 · 暗底板']],
              onChange: (v) => set('theme', v)
            })
          ),
          h('div', { className: '__ss_two' },
            h(Field, { label: '强调色 · 橙' },
              h('div', { className: '__ss_row' },
                h(ColorInput, { value: draft.accent, onChange: (v) => set('accent', v) }),
                h('span', { className: '__ss_status' }, draft.accent)
              )
            ),
            h(Field, { label: '故障色 · 蓝' },
              h('div', { className: '__ss_row' },
                h(ColorInput, { value: draft.glitchB, onChange: (v) => set('glitchB', v) }),
                h('span', { className: '__ss_status' }, draft.glitchB)
              )
            )
          )
        ),

        /* 文案 */
        h('div', { className: '__ss_group', style: isArchiveWarm ? null : { display: 'none' } },
          h('div', { className: '__ss_groupTitle' }, '文案'),
          h('div', { className: '__ss_two' },
            h(Field, { label: '左上 · 主标题' }, h(TextInput, { value: draft.brand1, onChange: (v) => set('brand1', v) })),
            h(Field, { label: '左上 · 产品行' },
              h('div', { className: '__ss_row' },
                h(TextInput, { value: draft.brand3a, onChange: (v) => set('brand3a', v) }),
                h('span', { className: '__ss_status' }, '+'),
                h(TextInput, { value: draft.brand3b, onChange: (v) => set('brand3b', v) })
              )
            )
          ),
          h(Field, { label: '左上 · 副标题' }, h(TextInput, { value: draft.brand2, maxLength: 40, onChange: (v) => set('brand2', v) })),
          h('div', { className: '__ss_two' },
            h(Field, { label: '黑幕 · 中文' }, h(TextInput, { value: draft.orgZh, onChange: (v) => set('orgZh', v) })),
            h(Field, { label: '黑幕 · 英文' }, h(TextInput, { value: draft.orgEn, mono: true, onChange: (v) => set('orgEn', v) }))
          ),
          h('div', { className: '__ss_two' },
            h(Field, { label: '黑幕 · 小字' }, h(TextInput, { value: draft.orgSub, mono: true, onChange: (v) => set('orgSub', v) })),
            h(Field, { label: '终幕 · 黑框' }, h(TextInput, { value: draft.welcomeBox, onChange: (v) => set('welcomeBox', v) }))
          ),
          h(Field, { label: '右下 · 页脚' }, h(TextInput, { value: draft.footer, mono: true, onChange: (v) => set('footer', v) }))
        ),

        /* 预览 + 操作 */
        h('div', { className: '__ss_preview' },
          h('div', { className: '__ss_previewText' },
            '预览会按当前「已保存」的配置重播一次。想先看新配置，先点保存再预览。',
            file ? h('div', { style: { marginTop: '4px', opacity: 0.75 } }, '配置文件：' + file) : null
          ),
          h('button', { className: '__ss_btn', onClick: preview }, '立即预览')
        ),

        /* 版本与更新 */
        h('div', { className: '__ss_row', style: { marginTop: '10px' } },
          h('button', { className: '__ss_btn', disabled: checking, onClick: checkUpdate }, checking ? '检查中…' : '检查更新'),
          h('button', { className: '__ss_btn', disabled: diagnosing, onClick: runDiagnose }, diagnosing ? '生成中…' : '生成诊断报告'),
          h('span', {
            className: (update && update.ok && update.hasUpdate) ? '__ss_ok' : '__ss_hint'
          }, (function () {
            if (checking) return '正在读取 GitHub 最新版本…'
            if (!update) return '当前版本 v' + (version || FALLBACK_VERSION)
            if (update.ok === false) return '检查失败：' + (update.error || '未知') + '（不影响使用）'
            if (update.hasUpdate) return '有新版本 v' + update.latest + '（当前 v' + update.current + '）'
            return '已是最新（v' + (update.current || version) + '）'
          })()),
          (update && update.ok && update.hasUpdate && update.url)
            ? h('a', { className: '__ss_link', href: update.url, target: '_blank', rel: 'noreferrer' }, '打开下载页')
            : null,
          (update && update.ok && update.hasUpdate)
            ? h('button', { className: '__ss_btn __ss_btnPrimary', disabled: updating, onClick: runUpdate }, updating ? '更新中…' : '立即更新')
            : null,
          (update && update.ok && update.hasUpdate)
            ? h('button', { className: '__ss_btn', disabled: updating && !waitingDownload, onClick: pickLocalPackage }, '选择安装包')
            : null,
          (update && update.ok && update.hasUpdate && waitingDownload)
            ? h('button', { className: '__ss_btn', onClick: openDownloads }, '打开下载文件夹')
            : null
        ),
        (update && update.ok && update.hasUpdate)
          ? h('div', { className: '__ss_hint', style: { marginTop: '6px', lineHeight: '1.8' } },
              '下载会优先用 Chrome（Edge + IDM 可能拦下载）。如果没自动继续，点「打开下载文件夹」找到 zip，再点「选择安装包」。')
          : null,
        waitingDownload
          ? h('div', { className: '__ss_hint', style: { marginTop: '6px', lineHeight: '1.8', color: '#c98a2b' } },
              '正在等浏览器下载（最多 30 分钟）。下载完成后会自动继续；如果已经下好，点「打开下载文件夹」看看，或直接点「选择安装包」选那个 zip。')
          : null,
        h('div', { className: '__ss_hint', style: { marginTop: '6px', lineHeight: '1.8' } },
          '回滚保护：安装新版本前，桌面会自动多一个「紧急回滚-V当前版本」按钮。新版装不上、或装完 DSH 打不开时，完全退出 DSH（窗口+托盘）后双击它，就能回到更新前的版本；它只换插件版本，不动你的设置。更新成功后旧按钮会被自动替换，不会越积越多——确认新版正常后也不用手动删。'),
        updateMsg ? h('div', { className: '__ss_hint', style: { marginTop: '6px', lineHeight: '1.8' } }, updateMsg) : null,

        /* 鸣谢 */
        h('div', { className: '__ss_group', style: { marginTop: '10px' } },
          h('div', { className: '__ss_groupTitle' }, '鸣谢（原动画版权归原作者）'),
          h('div', { className: '__ss_hint', style: { lineHeight: '1.9' } },
            '片头（档案暖白）参考：沈宏宏（@6shenhonghong9） · ',
            h('a', { className: '__ss_link', href: 'https://github.com/6shenhonghong9/dsh-startup-screen', target: '_blank', rel: 'noreferrer' }, 'dsh-startup-screen'),
            h('br'),
            '鲸鱼娘素材：NativeDog1/dsh-boot-animation 内置片库「DeepSeek娘扫描睁眼」（BSD-3-Clause）；随包提供 2K/4K 两版可选；8K 版请自行下载（桌面端有内存崩溃风险，仅建议网页端/收藏）：https://github.com/1catmint1/dsh-boot-animation-8k（8K 超分：1catmint1，BSD-3-Clause） · ',
            h('a', { className: '__ss_link', href: 'https://github.com/NativeDog1/dsh-boot-animation', target: '_blank', rel: 'noreferrer' }, 'dsh-boot-animation'),
            h('br'),
            '皮肤「封锁橙」原作者：之一ONETHING（B 站） · ',
            h('a', { className: '__ss_link', href: 'https://github.com/oenthing/blockade-orange-dsh-skin', target: '_blank', rel: 'noreferrer' }, 'blockade-orange-dsh-skin'),
            h('br'),
            '余额表盘原作者：胡萨尔cC（B 站）/ @goooooooeg · ',
            h('a', { className: '__ss_link', href: 'https://github.com/goooooooeg/dsh-balance-hud', target: '_blank', rel: 'noreferrer' }, 'dsh-balance-hud'),
            h('br'),
            '配音：DeepSeek · 语音包与台词由作者提供'
          )
        ),

        h('div', { className: '__ss_actions' },
          h('button', {
            className: '__ss_btn __ss_btnPrimary',
            disabled: busy,
            onClick: save
          }, busy ? '处理中…' : '保存'),
          h('button', { className: '__ss_btn', disabled: busy, onClick: reset }, '恢复默认'),
          h('button', { className: '__ss_btn', disabled: busy, onClick: load }, '放弃修改'),
          notice ? h('span', { className: '__ss_ok' }, notice) : null,
          error ? h('span', { className: '__ss_err' }, error) : null
        )
      )
    }

    /* ── 桌面端自举 ──────────────────────────────────────────────────────── */
    /* Host 半侧靠 ctx.webServer.tapIndex 往 index.html 里注入启动界面。
       web profile 一定走这条路；但 Electron 也可能改用 file:// + IPC 直接下发
       前端（dsh-host-webserver 的注释就写着 "Electron uses file:// plus IPC
       instead"），那时 index 注入整条不生效。所以浏览器半侧自己兜一层：
       没被 Host 接管时，由本侧建根节点 + 拉 splash.css/splash.js 自举。

       判定全在 window 上，不去猜宿主类型：
         __DSH_STARTUP_BOOT__  Host 已经注入过（index）/ 本侧已经自举过（client）
         __DSH_STARTUP_SKIP__  Host 侧的兜底脚本已判定"这次不播"
         __DSH_STARTUP__       配置已就位（Host 注入的）
       Host 判定失效时不该被静默吃掉，所以这里在拦到 SKIP 之前，还要看一眼
       Host 侧根本没跑过（BOOT 标记为空）这种情况：把兜底脚本的同款判定补做一遍。 */
    var BOOT_ROUTE = withBase('/dsh-startup')

    function readFlag(store, key) {
      try {
        var s = window[store]
        return s ? s.getItem(key) : null
      } catch (e) { return null }
    }

    function writeFlag(store, key, value) {
      try {
        var s = window[store]
        if (s) s.setItem(key, value)
      } catch (e) { /* 隐私模式下可能抛，忽略 */ }
    }

    /* ── 桌面窗口的原生按钮条 ────────────────────────────────────────────
       Electron 的 titleBarOverlay 画在页面之上，任何 z-index 都盖不住。
       DSH 的 preload 会测量 body 里一个探针 span 的 background-color/color，
       再 setTitleBarOverlay() 画那条带子，并在 <head> 变动时重新测量。
       所以片头期间把探针改成透明：三个按钮就浮在动画上，而不是压在一条实心条上。
       片头结束移除样式，head 变动本身触发重新测量，DSH 恢复自己的颜色。 */
    /* 让 DSH preload 重新测一次探针颜色：往 head 塞一个空 style 再撤掉。
       preload 监听的是 head 的 childList，所以这样能强制它重发 titleBarOverlay。 */
    function syncCaptionProbe() {
      try {
        var s = document.createElement('style')
        s.textContent = '/*dsh-cw-caption-sync*/'
        ;(document.head || document.documentElement).appendChild(s)
        setTimeout(function () {
          try { if (s.parentNode) s.parentNode.removeChild(s) } catch (e) { /* 忽略 */ }
        }, 0)
      } catch (e) { /* 纯装饰，失败不影响功能 */ }
    }
    try { window.__DSH_CW_SYNC_CAPTION__ = syncCaptionProbe } catch (e) { /* 忽略 */ }

    function adaptCaption(on) {
      try {
        var ID = 'dsh-startup-caption'
        var old = document.getElementById(ID)
        /* data-dsh-caption 是给壁纸样式用的开关：片头期间探针必须保持透明，
           壁纸里那对「窗口按钮固定色」规则看到这个属性就不生效。 */
        try {
          if (on) document.documentElement.setAttribute('data-dsh-caption', '1')
          else document.documentElement.removeAttribute('data-dsh-caption')
        } catch (eAttr) { /* 忽略 */ }
        if (!on) {
          if (old && old.parentNode) old.parentNode.removeChild(old)
          /* 片头结束 / 真正移除探针样式后，强制 preload 重测一次，
             让窗口按钮带换上壁纸样式里那对固定色。 */
          syncCaptionProbe()
          return
        }
        if (old) return
        /* mac 没有 titleBarOverlay；其余平台一律尝试（没有探针时这条样式是空操作）。
           早期版本还额外要求 html[data-platform] 存在，实测某些桌面版本该属性为空，
           那条 gate 反而把功能挡掉了。 */
        var platform = document.documentElement && document.documentElement.dataset
          ? document.documentElement.dataset.platform : ''
        if (platform === 'darwin') return
        var st = document.createElement('style')
        st.id = ID
        /* 探针选择器照抄 DSH Desktop preload 的测量对象，另附两种兜底写法 */
        st.textContent = [
          'body>span[style*="dsw-specific-sidebar-fill"]',
          'body span[style*="dsw-specific-sidebar-fill"]',
          'body>span[style*="sidebar-fill"]'
        ].join(',') + '{background-color:transparent !important;color:#dfe7f3 !important}'
        ;(document.head || document.documentElement).appendChild(st)
      } catch (e) { /* 纯装饰，失败不影响任何功能 */ }
    }

    /* 一次性探针：标题栏那条带子到底由什么控制？把现场事实写回诊断日志，
       比反复猜选择器可靠。启动后 1.5 秒跑一次，开销可忽略。 */
    function probeCaption() {
      try {
        var out = {
          dataset: Object.assign({}, document.documentElement.dataset || {}),
          applied: !!document.getElementById('dsh-startup-caption'),
          rootPresent: !!document.getElementById('dsh-startup-root'),
          bootFlag: String(window.__DSH_STARTUP_BOOT__ || ''),
          skipFlag: window.__DSH_STARTUP_SKIP__ === true,
          probes: [],
          corner: '',
          cornerStack: [],
          frameEls: []
        }
        var spans = document.querySelectorAll('body > span, body span')
        for (var i = 0; i < spans.length && out.probes.length < 6; i++) {
          var st = String(spans[i].getAttribute('style') || '')
          if (st.indexOf('sidebar-fill') !== -1) {
            out.probes.push({
              tag: spans[i].tagName,
              parent: spans[i].parentNode ? spans[i].parentNode.tagName : '',
              style: st.slice(0, 140)
            })
          }
        }
        try {
          var el = document.elementFromPoint(window.innerWidth - 40, 18)
          out.corner = el ? (el.tagName + '#' + (el.id || '') + '.' + String(el.className || '').slice(0, 60)) : ''
          /* 记录右上角 6 层堆栈：新 DSH 的标题栏探针可能换了容器，单看一层不够 */
          var node = el
          for (var d = 0; node && d < 6; d++) {
            var cs = null
            try { cs = window.getComputedStyle(node) } catch (e3) { cs = null }
            out.cornerStack.push({
              tag: node.tagName,
              id: node.id || '',
              cls: String(node.className || '').slice(0, 80),
              bg: cs ? cs.backgroundColor : '',
              pe: cs ? cs.pointerEvents : ''
            })
            node = node.parentNode
          }
        } catch (e2) { /* noop */ }
        try {
          var frames = document.querySelectorAll('[class*="frame"], [class*="Frame"]')
          for (var fi = 0; fi < frames.length && out.frameEls.length < 8; fi++) {
            var fe = frames[fi]
            var fcs = null
            try { fcs = window.getComputedStyle(fe) } catch (e4) { fcs = null }
            out.frameEls.push({
              tag: fe.tagName,
              id: fe.id || '',
              cls: String(fe.className || '').slice(0, 80),
              bg: fcs ? fcs.backgroundColor : '',
              rect: (function () { try { var r = fe.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] } catch (e5) { return null } })()
            })
          }
        } catch (e6) { /* noop */ }
        fetch(BOOT_ROUTE + '/diag', {
          method: 'POST',
          headers: { 'content-type': 'text/plain' },
          body: 'caption-probe ' + JSON.stringify(out)
        }).catch(function () { /* 诊断失败不影响启动 */ })
      } catch (e) { /* noop */ }
    }

    function markBooted() {
      try { window.__DSH_STARTUP_BOOT__ = 'client' } catch (e) { /* noop */ }
    }

    /* 片头结束后把标题栏还给 DSH；再兜一个 40 秒的上限，防止动画异常时一直透明 */
    try {
      window.addEventListener('dsh-startup:done', function () { adaptCaption(false) })
      setTimeout(function () { adaptCaption(false) }, 40000)
    } catch (e) { /* noop */ }

    /** 挂一个 <script src>；失败时调 fail(err)。 */
    function loadScript(src, fail) {
      var s = document.createElement('script')
      s.src = src
      s.async = false
      if (typeof fail === 'function') {
        s.addEventListener('load', function () { fail(null) })
        s.addEventListener('error', function () { fail(new Error('script load failed: ' + src)) })
      }
      ;(document.head || document.documentElement).appendChild(s)
    }

    /** 挂一份 <link rel=stylesheet>；失败时调 fail(err)。 */
    function loadCss(href, fail) {
      var link = document.createElement('link')
      link.rel = 'stylesheet'
      link.href = href
      if (typeof fail === 'function') {
        link.addEventListener('load', function () { fail(null) })
        link.addEventListener('error', function () { fail(new Error('css load failed: ' + href)) })
      }
      ;(document.head || document.documentElement).appendChild(link)
    }

    /** 移除根节点、解开滚动锁定 —— 自举任何一步失败都要把页面还回去。 */
    function release(ok) {
      if (ok) return
      adaptCaption(false)
      try {
        var r = document.getElementById('dsh-startup-root')
        if (r && r.parentNode) r.parentNode.removeChild(r)
        if (document.documentElement.classList) document.documentElement.classList.remove('dsu-lock')
        if (document.body && document.body.style) document.body.style.overflow = ''
        window.__DSH_STARTUP_FAILED__ = true
      } catch (e) { /* 兜底不再抛 */ }
    }

    function injectRoot(cfg) {
      var root = document.getElementById('dsh-startup-root')
      if (!root) {
        root = document.createElement('div')
        root.id = 'dsh-startup-root'
        document.body.appendChild(root)
      }
      root.className = 'dsu-root dsu-boot'
      adaptCaption(true)
      setTimeout(probeCaption, 1500)
      setTimeout(probeCaption, 4200)
      if (document.documentElement.classList) document.documentElement.classList.add('dsu-lock')
      if (document.body && document.body.style) document.body.style.overflow = 'hidden'

      /* 样式与运行时都从 Host 路由取 —— 同一份文件，不额外维护内联副本 */
      var failed = false
      var cssReady = false
      var scriptReady = false
      function guard(err) {
        if (err) {
          if (!failed && typeof console !== 'undefined' && console.warn) {
            console.warn('[dsh-startup-screen] 启动界面自举失败，已放开页面：', err.message)
            reportDiag('injectRoot 失败: ' + err.message)
          }
          failed = true
          release(false)
          return
        }
        if (cssReady && scriptReady) release(true)
      }

      /* v2.16.26：CSS 也必须带缓存戳。之前只有 splash.js 带 ?t=，
         手机 WebView 会把 splash.css 缓存住 —— 改了样式重启还是旧版，
         表现成"改了没生效"（本次竖屏欢迎页错位就是这么被放大的）。
         路由本身已发 Cache-Control: no-store，这里再加时间戳双保险。 */
      loadCss(BOOT_ROUTE + '/splash.css?t=' + Date.now(), function (err) {
        if (err) { guard(err); return }
        cssReady = true
        guard(null)
      })

      /* 配置先落 window：splash.js 载入时直接读它 */
      window.__DSH_STARTUP__ = cfg || {}
      try {
        delete window.__DSH_STARTUP_LOADED__
      } catch (e) { window.__DSH_STARTUP_LOADED__ = undefined }
      loadScript(BOOT_ROUTE + '/splash.js?t=' + Date.now(), function (err) {
        if (err) { guard(err); return }
        scriptReady = true
        guard(null)
      })

      /* 自愈：样式与脚本都拿到了、这个标记还在，就说明动画没接管，放行 */
      setTimeout(function () {
        try {
          var r = document.getElementById('dsh-startup-root')
          if (r && r.className && r.className.indexOf('dsu-boot') !== -1) release(false)
        } catch (e) { /* 兜底不再抛 */ }
      }, 9000)
    }

    function selfBoot() {
      try {
        if (typeof window === 'undefined' || typeof document === 'undefined') return
        if (!document.body) return
        if (window.__DSH_STARTUP_BOOT__) return          /* 已被 Host 或本侧接管 */
        if (window.__DSH_STARTUP__) return               /* 配置已在页面上：Host 注入过 */
        if (document.getElementById('dsh-startup-root')) return
        /* 已经出过错的地方不要再扑一次 */
        if (window.__DSH_STARTUP_FAILED__ === true) return
        markBooted()
        fetch(API, { headers: { Accept: 'application/json' } })
          .then(function (r) { return r.json() })
          .then(function (j) { return j && j.ok === true ? j.config : null })
          .catch(function () { return null })
          .then(function (cfg) {
            cfg = cfg || { enabled: true, mode: 'session', speed: 1 }
            if (cfg.enabled === false) return
            var today = new Date().toISOString().slice(0, 10)
            if (cfg.mode === 'session' && readFlag('sessionStorage', 'dsh-startup-screen:shown') === '1') return
            if (cfg.mode === 'daily' && readFlag('localStorage', 'dsh-startup-screen:day') === today) return
            /* 回填判定标记，保证与 Host 侧同款语义（splash.js 会读这两个键） */
            if (cfg.mode === 'session') writeFlag('sessionStorage', 'dsh-startup-screen:shown', '1')
            if (cfg.mode === 'daily') writeFlag('localStorage', 'dsh-startup-screen:day', today)
            return injectRoot(cfg)
          })
          .catch(function () { /* 自举失败就算了，页面本来就是好的 */ })
      } catch (e) { /* 自举是兜底，绝不许把宿主带崩 */ }
    }

    /* ── 启动期取证 + 黑屏自愈 ────────────────────────────────────────────── */

    /** 把启动期异常回传宿主（POST /dsh-startup/diag）。最多 8 条，失败静默。 */
    var diagSent = 0
    function reportDiag(msg) {
      if (diagSent >= 8) return
      diagSent++
      try {
        fetch(API.replace('/config', '/diag'), {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain' },
          body: String(msg).slice(0, 900)
        }).catch(function () { /* 取证失败不影响启动 */ })
      } catch (e) { /* 同上 */ }
    }

    /* 黑屏自愈：Host 那侧把黑幕（根节点 + CSS）注进来了，但运行时没起来。
       成因可能是 splash.js 被栅栏拦下、加载后抛错，或者注入行里的外部脚本
       被页面侧解释器丢掉了。判据：800ms 后根节点仍带 dsu-boot、运行时既没
       加载过也没挂出 API —— 那就自己把 CSS/JS 补上。800ms 足够让正常的
       script-src 行跑完；跑不完说明它压根没执行，这时候补注入是唯一出路。
       宁可多闪一下，也不能停在一块纯黑屏上干等 9 秒兜底。 */
    var healDone = false
    function healBlackScreen() {
      try {
        setTimeout(function () {
          try {
            if (typeof window === 'undefined' || typeof document === 'undefined') return
            if (window.__DSH_STARTUP_FAILED__ === true) return
            if (window.__DSH_STARTUP_LOADED__) return
            if (window.__DSH_STARTUP_API__) return
            var root = document.getElementById('dsh-startup-root')
            if (!root) return
            if ((root.className || '').indexOf('dsu-boot') === -1) return
            /* 注意：判据只看"运行时有没有真的跑起来"，不看"文档里有没有 script 标签"。
               2.1.1 就是栽在这上面 —— 标签在文档里但被当成 innerHTML 插进去、永远
               不执行，于是自愈以为"只等就好"，动画彻底不出现。
               这里直接补一次 DOM 注入的 loadScript（这条路实测一定能执行），
               splash.js 自身的 __DSH_STARTUP_LOADED__ 单例守卫会挡住第二次初始化。 */
            healDone = true
            reportDiag('heal: 800ms 运行时未起来，自行注入（boot=' + String(window.__DSH_STARTUP_BOOT__) + '）')
            markBooted()
            injectRoot(window.__DSH_STARTUP__ || {})
          } catch (e) { /* 自愈失败也不能带崩宿主 */ }
        }, 800)
      } catch (e) { /* noop */ }
    }

    /* 启动期错误回传：只关心来自 /dsh-startup/ 的脚本错误 */
    try {
      window.addEventListener('error', function (ev) {
        try {
          var file = (ev && ev.filename) || ''
          if (file.indexOf('/dsh-startup/') === -1) return
          reportDiag('onerror: ' + String((ev && ev.message) || '') + ' @ ' + file + ':' + String((ev && ev.lineno) || 0))
        } catch (e) { /* noop */ }
      })
      window.addEventListener('unhandledrejection', function (ev) {
        try {
          var r = ev && ev.reason
          reportDiag('unhandledrejection: ' + String((r && r.message) || r))
        } catch (e) { /* noop */ }
      })
    } catch (e) { /* noop */ }

    /* ── 模板编辑器：在应用内嵌一层全屏面板打开 ─────────────────────────────
       不能用 window.open —— Electron 渲染进程通常不允许新开窗口，点了没反应。
       这里直接在 body 上盖一个 iframe，同源、带会话，编辑器里的接口都能用。 */
    function openTemplateEditor() {
      try {
        var old = document.getElementById('dsu-editor-overlay')
        if (old && old.parentNode) old.parentNode.removeChild(old)

        var wrap = document.createElement('div')
        wrap.id = 'dsu-editor-overlay'
        wrap.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:#0b0d11;display:flex;flex-direction:column'

        var bar = document.createElement('div')
        bar.style.cssText = 'flex:0 0 auto;display:flex;align-items:center;gap:12px;padding:10px 14px;background:#14161a;color:#e8ecf2;font:14px/1.6 Segoe UI,Microsoft YaHei,sans-serif;border-bottom:1px solid #2a2f38'

        var title = document.createElement('span')
        title.style.cssText = 'font-weight:600;letter-spacing:.02em'
        title.textContent = '启动动画 · 模板编辑器'

        var msg = document.createElement('span')
        msg.style.cssText = 'color:#9aa4b2;font-size:12px;flex:1'
        msg.textContent = '正在加载编辑器…'

        var close = document.createElement('button')
        close.textContent = '✕ 关闭（Esc）'
        /* 关闭是中性操作，不用危险红（红只留给「删除模板」这类真破坏性动作，§2.8.1） */
        close.style.cssText = 'flex:0 0 auto;background:#2a2f38;color:#e8ecf2;border:1px solid #3d4654;border-radius:8px;padding:8px 16px;cursor:pointer;font:inherit;font-weight:600'
        function closeIt() {
          try { if (wrap.parentNode) wrap.parentNode.removeChild(wrap) } catch (e) {}
          try { document.removeEventListener('keydown', onKey, true) } catch (e) {}
        }
        close.onclick = closeIt

        var onKey = function (ev) { if (ev && ev.key === 'Escape') { closeIt() } }
        try { document.addEventListener('keydown', onKey, true) } catch (e) {}

        /* 关闭按钮放最左边：右上角被客户端窗口的最小化/最大化/关闭压着，放那儿点不到 */
        var spacerRight = document.createElement('span')
        spacerRight.style.cssText = 'flex:0 0 150px'
        bar.appendChild(close); bar.appendChild(title); bar.appendChild(msg); bar.appendChild(spacerRight)

        var frame = document.createElement('iframe')
        frame.style.cssText = 'flex:1;border:0;width:100%;height:100%;background:#0b0d11'
        frame.setAttribute('allow', 'clipboard-write')

        wrap.appendChild(bar); wrap.appendChild(frame)
        document.body.appendChild(wrap)

        /* 不走 iframe 导航 —— 那一步会被宿主的信任栅栏挡成空白页。
           先把编辑器页面源码取回来（和设置面板同一个 fetch 通道，能过栅栏），
           再塞进 srcdoc，页面就不用再发一次导航请求了。 */
        fetch(BOOT_ROUTE + '/editor', { headers: { Accept: 'text/html' }, cache: 'no-store' })
          .then(function (r) {
            if (!r.ok) throw new Error('HTTP ' + r.status)
            return r.text()
          })
          .then(function (html) {
            if (!html || html.length < 500) throw new Error('页面内容异常（' + html.length + ' 字节）')
            msg.textContent = '按 Esc 或右上角关闭'
            frame.srcdoc = html
            /* 自检：编辑器脚本跑起来的话左侧表单会被填满；没填满就是被 CSP 拦了 */
            setTimeout(function () {
              try {
                var doc = frame.contentDocument
                var sideEl = doc && doc.getElementById('side')
                if (sideEl && sideEl.children.length > 0) { msg.textContent = '按 Esc 或右上角关闭'; return }
                msg.textContent = '编辑器脚本没跑起来（可能被页面 CSP 拦了内联脚本）—— 把这句话告诉大肥鱼'
              } catch (e) {
                msg.textContent = '读不到编辑器内容：' + String((e && e.message) || e)
              }
            }, 1500)
          })
          .catch(function (e) {
            msg.textContent = '编辑器没加载出来：' + String((e && e.message) || e) + ' —— 把这句话告诉大肥鱼'
          })
      } catch (e) {
        try { console.warn('[dsh-startup-screen] 打不开模板编辑器：', String((e && e.message) || e)) } catch (e2) { /* noop */ }
      }
    }

    /* ── 插件 ────────────────────────────────────────────────────────────── */
    var inject = ['slots']

    function apply(ctx) {
      /* 桌面端兜底：Host 的 index 注入不生效时，由这里自举启动界面。
         正常 web 流程下 __DSH_STARTUP__/__DSH_STARTUP_BOOT__ 已就位，本调用直接返回。 */
      selfBoot()
      /* 标题栏适配不能只放在 injectRoot 里：宿主注入成功时 selfBoot 会提前返回，
         injectRoot 根本不会执行 —— 这就是 2.5.0 里那条没生效的根因。
         这里再补一次（幂等），并挂上一次性探针。 */
      try {
        var bootCfg = window.__DSH_STARTUP__ || null
        if (!bootCfg || bootCfg.enabled !== false) {
          adaptCaption(true)
          setTimeout(probeCaption, 1800)
          setTimeout(probeCaption, 4500)
        }
      } catch (e) { /* noop */ }
      healBlackScreen()
      ctx.slots.inject('settings.section', function () {
        return ctx.slots.register(
          { name: 'settings.section', id: 'startup-screen', order: 26, label: '启动动画' },
          function () { return h(Panel, {}) }
        )
      })
    }

    exports.apply = apply
    exports.inject = inject
    return module.exports
    })()

    /* 第二段执行：聊天壁纸（原 dsh-chat-wallpaper）*/
    var __wallHalf = (function () {
    var module = { exports: {} }
    var exports = module.exports
    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' })

    var TAG_ID = 'dsh-chat-wallpaper/main.css'
    var BG_ID = 'dsh-cw-bg'              /* 聊天底图层（用户自己定的那张图 + 纱；视频也放这一层）*/
    var VIDEO_ID = 'dsh-cw-video'        /* 循环视频元素 */
    var BANNER_ID = 'dsh-cw-banner'      /* 大字横幅层（铺满窗口的那行字，z-index:-1）*/
    var API = withBase('/chat-wallpaper')
    /* v2.13.1：插件自带默认背景图的两个哨兵值（与 host-wallpaper.js 一一对应） */
    var BUILTIN_IMAGE_ID = '__default__'
    var NO_IMAGE_ID = '__none__'
    /* 每次改客户端就把这个号 +1。
       有了它在控制台一眼就能判断"浏览器里跑的是不是最新那份" ——
       排查问题时，分不清是代码问题还是旧包，会白猜一轮。 */
    /* cw-137：内存泄漏修复版。见 CHANGELOG 1.13.0 —— 观察者必须「先断后建」，
       teardown 必须全回收。
       cw-138/139/140 见 CHANGELOG 1.14.0：侧栏透明（miss 冷却降级 + 宽口径补扫
       + 几何漂移守卫 + 右栏全屏不再升级实底）与 header 幂等挂载（卡顿）。 */
    var BUILD = 'cw-140'

    function log() {
      try {
        var a = ['[chat-wallpaper]']
        for (var i = 0; i < arguments.length; i++) a.push(arguments[i])
        console.log.apply(console, a)
      } catch (e) { /* console 不可用就算了 */ }
    }

    /* ── 主题判定 ───────────────────────────────────────────────────────── */

    /**
     * 扫 html/body 上所有属性的名字与值，以及 className，找 "dark"。
     *
     * v2.13.5 修复：必须忽略**我们自己写的** dsh-cw-* 类。
     * v2.13.8 补刀：光忽略 dsh-cw-dark/light 不够——壁纸模式还会写
     * dsh-cw-bg-dark（暗壁纸），里面同样含 "dark"。结果浅色外观 + 暗壁纸时
     * 仍被误判成深色外观，侧边栏/输入框继续刷白字。
     * 现在一律剥掉整个 dsh-cw-* 命名空间。
     */
    function markerSaysDark() {
      var els = [document.documentElement, document.body]
      for (var i = 0; i < els.length; i++) {
        var el = els[i]
        if (!el) continue
        var cls = String(el.className || '').replace(/dsh-cw-[a-z0-9-]+/gi, '')
        if (/dark/i.test(cls)) return true
        var attrs = el.attributes || []
        for (var j = 0; j < attrs.length; j++) {
          var a = attrs[j]
          if (/^dsh-cw-/i.test(String(a.value || ''))) continue
          if (/^data-dsh-cw/i.test(String(a.name || ''))) continue
          if (/dark/i.test(a.name) || /dark/i.test(String(a.value))) return true
        }
      }
      return false
    }

    /**
     * v2.13.5：直接读 DSH 主题插件写的文字 token，判断当前是深色还是浅色。
     * v2.13.8：同时支持 #rrggbb / #rgb / rgb()/rgba()，并检查 html 与 body，
     * 因为主题插件到底把变量写在哪一层并不保证。
     * 返回 true=深色主题，false=浅色主题，null=读不到（退回旧判定）。
     */
    function tokenSaysDark() {
      var toLum = function (raw) {
        var s = String(raw || '').trim()
        if (!s) return null
        var m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(s)
        if (m) {
          var h = m[1]
          if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2]
          var r3 = parseInt(h.slice(0, 2), 16), g3 = parseInt(h.slice(2, 4), 16), b3 = parseInt(h.slice(4, 6), 16)
          return (0.2126 * r3 + 0.7152 * g3 + 0.0722 * b3) / 255
        }
        var m2 = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?/.exec(s)
        if (!m2) return null
        if (m2[4] !== undefined && parseFloat(m2[4]) === 0) return null
        return (0.2126 * +m2[1] + 0.7152 * +m2[2] + 0.0722 * +m2[3]) / 255
      }
      try {
        if (typeof getComputedStyle !== 'function') return null
        var els = [document.body, document.documentElement]
        for (var i = 0; i < els.length; i++) {
          if (!els[i]) continue
          var lum = toLum(getComputedStyle(els[i]).getPropertyValue('--dsw-alias-label-primary'))
          if (lum !== null) return lum > 0.55
        }
        return null
      } catch (e) { return null }
    }

    /** 兜底：量一下外壳的实心底色亮度（必须在注入我们自己的 CSS 之前调用） */
    function bgLuminance() {
      try {
        var el = document.getElementById('root') || document.body
        var c = getComputedStyle(el).backgroundColor
        var m = /rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:[,\s/]+([\d.]+))?/.exec(c || '')
        if (!m) return -1
        var alpha = m[4] === undefined ? 1 : parseFloat(m[4])
        // 透明底 = 判断不了，必须返回"未知"。
        // 否则会把 rgba(0,0,0,0) 当成纯黑判成深色 —— 而我们的 CSS 恰恰把外壳变透明，
        // 于是主题一变，壁纸就自己判自己深色、把自己撤掉（自杀式回归）。
        if (!(alpha > 0)) return -1
        return (0.299 * +m[1] + 0.587 * +m[2] + 0.114 * +m[3]) / 255
      } catch (e) { return -1 }
    }

    /**
     * 主题判定。
     *
     * 亮度只在**第一次**判定时量，之后缓存 —— 因为一旦我们的 CSS 生效，
     * 外壳底色就变透明了，再量只会得到"未知"（见 bgLuminance 的注释）。
     * 之后的主题变化靠标记判定（MutationObserver 会在属性变化时重跑）。
     */
    var measuredLum = null

    function looksDark() {
      var tok = tokenSaysDark()
      if (tok !== null) return tok
      if (markerSaysDark()) return true
      if (measuredLum === null) measuredLum = bgLuminance()
      return measuredLum >= 0 && measuredLum < 0.45
    }

    /* ── 背景亮度采样 / 文字自适应（v2.13.5）────────────────────────────────
       目的：壁纸暗就白字、壁纸亮就黑字，跟 DSH 外观是浅色还是深色无关。
       之前"纱"只跟外观走：浅色外观 + 深色壁纸 → 白纱把暗图盖亮，或反过来
       深色外观 + 亮图 → 深纱盖暗。用户想保留的暗背景经常被洗掉。
       现在：纱和兜底色都改跟壁纸原始亮度走；文字颜色只覆盖聊天区根节点。 */

    var BG_DARK = 'dsh-cw-bg-dark'     /* 壁纸偏暗：压深纱 */
    var BG_LIGHT = 'dsh-cw-bg-light'   /* 壁纸偏亮：压白纱 */
    var TXT_LIGHT = 'dsh-cw-txt-light' /* 暗背景 → 文字提亮 */
    var TXT_DARK = 'dsh-cw-txt-dark'   /* 亮背景 → 文字压深 */
    var PANEL_LIGHT = 'dsh-cw-panel-light' /* 暗背景 → 侧边栏/输入框深色面板 */
    var PANEL_DARK = 'dsh-cw-panel-dark'   /* 亮背景 → 侧边栏/输入框浅色面板 */
    /* v2.16.56：整页阅读视图（文件预览 / markdown / 设置整页）专用 —— 这类页面
       是「整屏盖在聊天页上」，跟着 panelOpacity 走半透会让底下的聊天文字透上来
       和正文叠字，必须几乎全不透明。 */
    var PAGE_LIGHT = 'dsh-cw-page-light'
    var PAGE_DARK = 'dsh-cw-page-dark'
    var INPUT_DARK = 'dsh-cw-input-dark'   /* 手机窄屏：输入框卡片半透明（暗）*/
    var INPUT_LIGHT = 'dsh-cw-input-light' /* 手机窄屏：输入框卡片半透明（亮）*/
    var INPUT_CLEAR = 'dsh-cw-input-clear' /* 输入框外层包装：清成透明，别挡壁纸 */
    var bgMode = null                  /* 'dark' | 'light' | null */
    var txtTargets = []                /* v2.13.6：聊天区 + 侧边栏 + 输入框多个根节点 */
    var lastTxtTargets = []            /* v2.16.14（#11）：上一次真正挂上的目标；没变化就不重挂 */
    var lastTxtClasses = []            /* 与 lastTxtTargets 一一对应的 class 名 */
    var sideRootCache = null           /* v2.16.14（#11）：侧栏根节点；找到后缓存，断开才重找 */
    var headerRootCache = null         /* v2.16.14（#11）：标题栏根节点 */
    var sideRootMissAt = 0             /* 上次没找到的时间；连续没找到时退避，避免每 1.5s 扫全页 */
    var headerRootMissAt = 0
    var rightRootCache = null
    var lastRightPainted = null          /* v2.16.27（手机适配）：右侧面板（文件/预览/缩略图） */
    var rightRootMissAt = 0
    var ROOT_MISS_COOLDOWN = 3000
    var lastTxtMode = null             /* v2.16.27：上一次的文字模式，用于跳过无谓的全量重扫 */
    var lastDiscoverAt = 0             /* v2.16.27：上一次真正做目标发现的时间 */
    var DISCOVER_INTERVAL = 800
    var lastPanelSig = ''
    var layoutDumped = false
    var chatSeen = false
    var chatRootCache = null
    var sideExtraTargets = []          /* v2.16.32：左侧几何候选（最多 3 个）全部上色 */
    var rightExtraTargets = []         /* v2.16.32：右侧几何候选（最多 3 个）全部上色 */       /* 目标发现节流：DOM 没变化就别每 1.5s 找一遍 */
    var lumTimer = null
    var contrastDoneBound = false      /* v2.16.14（#11）：片头结束事件只绑一次 */
    var contrastOrientBound = false   /* v2.16.19（手机适配）：旋转/resize 事件只绑一次 */
    /* cw-137：cw-* 三部观察者/定时器的模块级引用 —— 允许 disconnect/clear，
       否则重建一次就多一个活着的实例（内存与 CPU 双泄漏）。 */
    var layoutWatch = null            /* 布局失效观察者（startContrast 内创建） */
    var bgWatch = null                /* body 重建观察者（watchTheme 内创建） */
    var hdrTargets = []               /* cw-140：header 幂等挂载登记（只加不摘，断开时清理） */
    var imgLumCache = {}

    /** v2.16.27（手机适配）：竖屏判定用「高 > 宽」——手机 webview 的 CSS 宽度
     *  可能是 912 这类桌面尺寸，用宽度阈值判不出来，结果 3000 节点兜底扫描
     *  每 3 秒还在白跑（这是竖屏卡顿的主要来源之一）。 */
    function isPortraitPhone() {
      try {
        var w = window.innerWidth || 1200
        var h = window.innerHeight || 800
        return h > w * 1.05
      } catch (e) { return false }
    }

    /** 只在找候选时用的轻量矩形：不读 computed style（扫描循环里最贵的一步） */
    function rectFast(el) {
      try {
        if (!el || !el.getBoundingClientRect) return null
        var r = el.getBoundingClientRect()
        if (!(r.width > 2 && r.height > 2)) return null
        return r
      } catch (e) { return null }
    }

    function relLum(r, g, b) { return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 }

    /** 把一个 <img>/<video> 缩到 24×24 画到画布上，取**中间区域**平均亮度（透明处按黑算）
     *  v2.13.9：不再平均整张图——聊天文字主要压在画面中间，整图平均会被四角带偏
     *  （比如中间亮、四周暗的壁纸会误判成暗背景，白字压亮处就看不清）。 */
    function sampleLum(el) {
      try {
        if (!el) return -1
        var c = document.createElement('canvas')
        c.width = 24; c.height = 24
        var ctx = c.getContext('2d', { willReadFrequently: true })
        if (!ctx) return -1
        ctx.fillStyle = '#000'
        ctx.fillRect(0, 0, 24, 24)
        ctx.drawImage(el, 0, 0, 24, 24)
        var d = ctx.getImageData(0, 0, 24, 24).data
        var sum = 0, n = 0
        for (var y = 6; y < 18; y++) {
          for (var x = 6; x < 18; x++) {
            var i = (y * 24 + x) * 4
            if (d[i + 3] < 16) continue
            sum += relLum(d[i], d[i + 1], d[i + 2]); n++
          }
        }
        return n ? sum / n : -1
      } catch (e) { return -1 }
    }

    /** 当前壁纸的原始亮度（不含纱）。-1 = 还没准备好 */
    function rawLum() {
      var v = document.getElementById(VIDEO_ID)
      if (v && v.readyState >= 2) return sampleLum(v)
      var img = document.querySelector('#' + BG_ID + ' > img')
      if (img && img.complete && img.naturalWidth) {
        var k = img.currentSrc || img.src || ''
        if (imgLumCache[k] == null) imgLumCache[k] = sampleLum(img)
        return imgLumCache[k]
      }
      return -1
    }

    /**
     * v2.13.9：读「纱」的实际深浅（颜色 + 透明度）。
     *
     * 纱现在只跟 DSH 外观走（浅色外观用浅色纱、深色外观用深色纱），
     * 用户在设置页拖的浓度滑块直接改的就是这个。文字颜色必须按
     * 「壁纸 + 纱」叠完后的真实亮度来定，否则纱很浓时白字会压在亮底上。
     */
    function veilBlend() {
      try {
        var v = document.querySelector('#' + BG_ID + ' > .dsh-cw-veil')
        if (!v || typeof getComputedStyle !== 'function') return null
        var bg = String(getComputedStyle(v).backgroundImage || '')
        var re = /rgba?\(([^)]+)\)/g
        var m, sumA = 0, sumL = 0, n = 0
        while ((m = re.exec(bg))) {
          var p = m[1].split(/[,/]/)
          var r = parseFloat(p[0]), g = parseFloat(p[1]), b = parseFloat(p[2])
          var a = p.length > 3 ? parseFloat(p[3]) : 1
          if (!isFinite(r) || !isFinite(g) || !isFinite(b) || !isFinite(a)) continue
          sumA += a; sumL += relLum(r, g, b); n++
        }
        if (!n) return null
        return { alpha: sumA / n, lum: sumL / n }
      } catch (e) { return null }
    }

    /** 壁纸 + 纱 叠完之后的实际亮度（-1 = 还没准备好） */
    function effectiveLum() {
      var raw = rawLum()
      if (!(raw >= 0)) return -1
      var veil = veilBlend()
      if (!veil || !(veil.alpha > 0)) return raw
      var a = Math.max(0, Math.min(1, veil.alpha))
      return raw * (1 - a) + veil.lum * a
    }

    function setBgClass(mode) {
      if (bgMode === mode) return
      bgMode = mode
      try {
        document.documentElement.classList.remove(BG_DARK, BG_LIGHT)
        if (mode) document.documentElement.classList.add(mode === 'dark' ? BG_DARK : BG_LIGHT)
      } catch (e) { /* 忽略 */ }
    }

    /** 元素可见 + 有尺寸才返回 rect，否则 null */
    function rectOf(el) {
      try {
        if (!el || !el.getBoundingClientRect) return null
        var r = el.getBoundingClientRect()
        if (!(r.width > 2 && r.height > 2)) return null
        var s = window.getComputedStyle ? window.getComputedStyle(el) : null
        if (s && (s.display === 'none' || s.visibility === 'hidden')) return null
        return r
      } catch (e) { return null }
    }

    function findMarkdown() {
      try {
        var list = document.querySelectorAll('[class*="markdown"]')
        for (var i = list.length - 1; i >= 0; i--) {
          if (rectOf(list[i])) return list[i]
        }
      } catch (e) { /* 忽略 */ }
      return null
    }

    /** 聊天输入框（textarea / contenteditable / role=textbox），取最靠下、可见的一个 */
    function findComposer() {
      try {
        var list = document.querySelectorAll('textarea, [contenteditable="true"], [contenteditable=""], [role="textbox"]')
        var best = null, bestArea = 0
        for (var i = 0; i < list.length; i++) {
          var r = rectOf(list[i])
          if (!r || r.width < 120 || r.height < 16) continue
          if (r.top < (window.innerHeight || 800) * 0.35) continue
          var area = r.width * r.height
          if (area > bestArea) { bestArea = area; best = list[i] }
        }
        return best
      } catch (e) { return null }
    }

    function commonAncestor(a, b) {
      var set = []
      for (var n = a; n; n = n.parentElement) set.push(n)
      for (var m = b; m; m = m.parentElement) {
        if (set.indexOf(m) !== -1) return m
      }
      return null
    }

    /**
     * 找「聊天正文」根节点：从 markdown 往上爬，取**不含输入框**的最高一层。
     *
     * v2.13.8 关键修正：2.13.6/2.13.7 用的是 markdown 与输入框的公共祖先，
     * 那个节点把输入框也包了进去，于是给聊天正文刷的白字 token 传进了输入框，
     * 浅色外观下出现「白底白字」。现在刻意停在输入框外面，输入框完全交给
     * DSH 自己的主题 token（浅色外观深字、深色外观浅字，它本来是对的）。
     * 只在聊天页有效（没有 markdown 就返回 null，设置页不会被改）。
     */
    function findChatRoot() {
      try {
        var md = findMarkdown()
        if (!md) return null
        var comp = findComposer()
        var vw = (typeof window !== 'undefined' && window.innerWidth) || 1200
        var el = md
        var best = null
        var guard = 0
        while (el && guard++ < 14) {
          if (comp && el.contains(comp)) break
          var r = rectOf(el)
          if (r && r.width <= vw * 0.92 && r.width >= 320 && r.height >= 160) best = el
          var p = el.parentElement
          if (!p || p === document.body || p === document.documentElement) break
          el = p
        }
        return best
      } catch (e) { return null }
    }

    /**
     * 找侧边栏容器（会话列表）。优先按 class 里的 sidebar 命中；
     * 找不到再退化为「贴左边、窄、全高」的布局判断。
     */
    /** v2.16.28（手机适配）：左右侧栏/抽屉的通用几何扫描。
     *
     * 只走 body 起 4 层内的容器（手机外壳层级很浅，节点数是几十到几百），
     * 不做全页描边扫描；命中条件放宽到「贴边 + 够高」，滑入动画中途也能认出来。 */
    function scanEdgePanels() {
      var res = { left: null, leftArea: 0, right: null, rightArea: 0, leftList: [], rightList: [] }
      try {
        var vw = window.innerWidth || 1200
        var vh = window.innerHeight || 800
        var visited = 0
        var skip = function (el) {
          try {
            if (!el || el.nodeType !== 1) return true
            if (el.id === BG_ID || el.id === BANNER_ID || el.id === 'dsh-startup-root') return true
            var cn = String(el.className || '')
            if (cn.indexOf('dsh-cw-') === 0 || cn.indexOf('__ss_') !== -1) return true
            return false
          } catch (e) { return true }
        }
        var walk = function (el, depth) {
          if (!el || depth > 8 || visited > 1500) return
          var kids = el.children
          for (var i = 0; i < kids.length; i++) {
            var c = kids[i]
            if (skip(c)) continue
            visited++
            var r = rectFast(c)
            var isChatish = false
            var hasText = false
            var isScrim = false
            try {
              /* v2.16.36：只把「含输入框」当作聊天区标志（聊天页必带 textarea/
                 contenteditable，文件页没有）。 */
              isChatish = !!(c.querySelector && c.querySelector('textarea, [contenteditable="true"]'))
              hasText = String(c.textContent || '').trim().length > 20
              /* 遮罩层（drawerMask / scrim / backdrop）涂实会盖住整个界面：
                 按类名 + 无文字双重识别。日志里见到的是 pI_x6G_drawerMask。 */
              var cn2 = String(c.className || '')
              isScrim = !hasText && /mask|scrim|backdrop|veil|shade/i.test(cn2)
            } catch (eChat) { isChatish = false; hasText = false; isScrim = false }
            if (!isChatish && !isScrim && r && r.height > vh * 0.3 && r.width >= 100) {
              var area = r.width * r.height
              var fullPage = (r.width >= vw * 0.9 && r.height >= vh * 0.8)
              /* v2.16.34：独立整页（右侧文件/预览页）面积≈100% 视口，也要能认出来；
                 普通侧栏则要求不是整屏（否则会把外壳涂实）。 */
              if (fullPage || area < vw * vh * 0.95) {
                if (r.left < 40 && r.right < vw * 0.9) {
                  res.leftList.push({ el: c, area: area })
                  if (area > res.leftArea) { res.leftArea = area; res.left = c }
                }
                /* 贴右即可（含全宽整页） */
                if (vw - r.right < 60) {
                  res.rightList.push({ el: c, area: area })
                  if (area > res.rightArea) { res.rightArea = area; res.right = c }
                }
              }
            }
            walk(c, depth + 1)
          }
        }
        if (document.body) walk(document.body, 0)
        var trim = function (list) {
          list.sort(function (a, b) { return b.area - a.area })
          return list.slice(0, 3).map(function (x) { return x.el })
        }
        res.leftAll = trim(res.leftList)
        res.rightAll = trim(res.rightList)
      } catch (e) { /* 忽略 */ }
      return res
    }

    /**
     * cw-136（回滚实验）：**必须保留这份窄口径版本，它会覆盖上面那份**。
     *
     * 上面那份（含 leftAll/rightAll、宽到全屏、depth 8）从 v2.16.32 起就是
     * **死代码** —— 因为函数声明会被下面这份同名函数覆盖。cw-135 我把它当
     * 「重复定义」删了，结果那份全屏扫描活了过来：
     *   它把 `width ≥ vw*0.9 && height ≥ vh*0.8` 的容器也算「右侧面板」
     *   （fullPage 分支），于是一定会命中**整个应用外壳**；
     *   外壳随后被当右页涂上 chromePanel（暗色 rgba(8,11,18,.72)），
     *   因为外壳铺满全窗，观感就是「整个程序完全变黑，只剩输入框还有底」，
     *   而且任何交互触发一次重扫就再黑一次。
     *
     * 教训：这份文件里同名函数是「后面的赢」，不要按「重复定义」去删。
     * 现在原样恢复，行为回到 cw-132 基线。
     */
    function scanEdgePanels() {
      var res = { left: null, leftArea: 0, right: null, rightArea: 0 }
      try {
        var vw = window.innerWidth || 1200
        var vh = window.innerHeight || 800
        var skip = function (el) {
          try {
            if (!el || el.nodeType !== 1) return true
            if (el.id === BG_ID || el.id === BANNER_ID || el.id === 'dsh-startup-root') return true
            var cn = String(el.className || '')
            if (cn.indexOf('dsh-cw-') === 0 || cn.indexOf('__ss_') !== -1) return true
            return false
          } catch (e) { return true }
        }
        var walk = function (el, depth) {
          if (!el || depth > 4) return
          var kids = el.children
          for (var i = 0; i < kids.length; i++) {
            var c = kids[i]
            if (skip(c)) continue
            var r = rectFast(c)
            /* 宽度上限压到 75% 视口：聊天主列是全宽容器，绝不能被我当成侧栏涂上面板底 */
            if (r && r.height > vh * 0.4 && r.width >= 120 && r.width <= Math.min(vw * 0.75, 520)) {
              var area = r.width * r.height
              if (area > vw * vh * 0.75) { walk(c, depth + 1); continue }
              /* 贴左：左边界 < 24px，且右边界不进到视口 70% 以右 */
              if (r.left < 24 && r.right < vw * 0.7 && area > res.leftArea) { res.leftArea = area; res.left = c }
              /* 贴右：右边界离视口右边 < 24px */
              if (vw - r.right < 24 && r.left > vw * 0.25 && area > res.rightArea) { res.rightArea = area; res.right = c }
            }
            walk(c, depth + 1)
          }
        }
        if (document.body) walk(document.body, 0)
      } catch (e) { /* 忽略 */ }
      return res
    }

    /**
     * cw-136：外壳保护 —— 这个元素绝不能被当成「面板/右页」涂底。
     *
     * 不管几何扫描怎么改，「涂满整个窗口」这个结果永远是错的：它就是用户看到的
     * 「整个程序变黑」。所以除了修扫描口径，再加一道结果侧的硬闸：
     *   · 含聊天输入框（composer）→ 是外壳，不涂；
     *   · 含侧栏根 → 是外壳，不涂；
     *   · 面积 ≥ 95% 视口且不是真阅读页 → 不涂。
     */
    function isShellLike(el) {
      if (!el || !el.querySelector) return false
      try {
        if (el.querySelector('textarea, [contenteditable="true"], [role="textbox"]')) return true
        if (el.querySelector('[class*="sidebarCol"], [class*="centerCol"], [class*="mainPanel"]')) return true
        var r = rectFast(el)
        var vw = window.innerWidth || 1200
        var vh = window.innerHeight || 800
        if (r && r.width >= vw * 0.95 && r.height >= vh * 0.95 && !looksLikeReadingPage(el)) return true
        return false
      } catch (e) { return false }
    }

    /**
     * 找侧边栏容器（会话列表）。
     * 先按 class 命中（最准）；没有就退到贴左几何扫描。
     */
    function findSidebarRoot() {
      try {
        if (sideRootCache) {
          if (sideRootCache.isConnected !== false) return sideRootCache
          sideRootCache = null
        }
        var now = Date.now()
        /* cw-138：冷却只挡贵的几何扫描（同 findRightPanel 的修法）。
           关闭侧栏记下 miss 后 3 秒内再打开，旧逻辑连类名查询都不跑 →
           侧栏零涂色全透明，有时一直无法恢复。 */
        var cooled = sideRootMissAt && now - sideRootMissAt < ROOT_MISS_COOLDOWN
        var vw = window.innerWidth || 1200
        var vh = window.innerHeight || 800
        var cands = document.querySelectorAll('[class*="sidebar"], [class*="Sidebar"], [class*="drawer"], [class*="Drawer"]')
        var best = null, bestArea = 0
        for (var i = 0; i < cands.length; i++) {
          var r = rectFast(cands[i])
          if (!r) continue
          /* 抽屉滑入时可能还在动画中途：阈值放宽，别把"正在滑"判成没有 */
          if (r.left > vw * 0.45 || r.width < 120 || r.width > Math.min(vw * 0.96, 620)) continue
          if (r.height < vh * 0.3) continue
          var area = r.width * r.height
          if (area > bestArea) { bestArea = area; best = cands[i] }
        }
        if (best) { sideRootCache = best; sideRootMissAt = 0; return best }
        if (cooled) return null
        var scan = scanEdgePanels()
        if (scan.left) {
          sideRootCache = scan.left
          sideRootMissAt = 0
          sideExtraTargets = scan.leftAll || []
          return scan.left
        }
        sideRootMissAt = Date.now()
        scheduleContrast(220)
        return null
      } catch (e) { sideRootMissAt = Date.now(); scheduleContrast(220); return null }
    }

    /**
     * 找顶部标题栏（logo / 窗口控制按钮所在的一条）。
     * 布局特征：贴顶、很矮、横跨聊天区大半宽度。
     */
    function findHeaderRoot() {
      try {
        if (headerRootCache) {
          if (headerRootCache.isConnected !== false) return headerRootCache
          headerRootCache = null
        }
        var now = Date.now()
        if (headerRootMissAt && now - headerRootMissAt < ROOT_MISS_COOLDOWN) return null
        var vw = (typeof window !== 'undefined' && window.innerWidth) || 1200
        var cands = document.querySelectorAll('header, [class*="titlebar"], [class*="title-bar"], [class*="titleBar"], [class*="header"]')
        var best = null, bestArea = 0
        for (var i = 0; i < cands.length; i++) {
          var r = rectOf(cands[i])
          if (!r) continue
          if (r.top > 24 || r.height < 24 || r.height > 110) continue
          if (r.left > vw * 0.25 || r.width < vw * 0.35) continue
          var area = r.width * r.height
          if (area > bestArea) { bestArea = area; best = cands[i] }
        }
        if (best) { headerRootCache = best; headerRootMissAt = 0; return best }
        /* v2.16.26（手机适配）：竖屏兜底扫描同样跳过（理由同 findSidebarRoot；
           顶部条在手机布局下宽度不足 vw*0.35，class 命中就够用，扫不到就算了）。 */
        if (isPortraitPhone()) { headerRootMissAt = Date.now(); return null }
        /* 兜底：扫贴顶的矮条 */
        var all = document.querySelectorAll('body *')
        var limit = Math.min(all.length, 600)
        for (var j = 0; j < limit; j++) {
          var rr = rectFast(all[j])
          if (!rr) continue
          if (rr.top > 20 || rr.height < 26 || rr.height > 90) continue
          if (rr.left > vw * 0.2 || rr.width < vw * 0.4) continue
          var ar = rr.width * rr.height
          if (ar > bestArea) { bestArea = ar; best = all[j] }
        }
        if (best) { headerRootCache = best; headerRootMissAt = 0 } else { headerRootMissAt = Date.now() }
        return best
      } catch (e) { headerRootMissAt = Date.now(); return null }
    }

    /**
     * v2.16.27（手机适配）：右侧面板（查看文件 / 预览 / 缩略图那一栏）。
     *
     * 左侧侧栏有 findSidebarRoot 兜住，右侧一直是裸的：壁纸透上来，
     * 白字压亮图直接看不清。这里按"贴右边缘、够高、够宽"找最外层容器。
     * 只查几个 class 候选，不做全页扫描（竖屏卡顿的前车之鉴）。
     */
    /**
     * cw-135：这个容器是不是「真正的阅读页」（文件树 / 预览 / markdown 阅读）。
     *
     * 只有阅读页才配得上几乎全不透明的 PAGE_* 底色。设置页、弹层、抽屉、
     * 遮罩都不算 —— 把它们涂成 0.985 黑，就是用户看到的
     * 「打开设置后除设置窗口外整片全黑」「偶尔闪一下皮肤又立刻被盖掉」。
     *
     * 判据（任一成立即算阅读页）：
     *   · 内部有 markdown / 文件树 / 预览节点；
     *   · 自身带 page/stage/reader/preview 之类语义类名，且确有正文文字。
     * 遮罩（无文字且类名含 mask/scrim/backdrop/overlay/drawer/dialog/modal）一律否决。
     */
    function looksLikeReadingPage(el) {
      if (!el || !el.querySelector) return false
      try {
        var cn = String(el.className || '')
        var txt = String(el.textContent || '').trim()
        var isScrim = !txt && /mask|scrim|backdrop|veil|shade|overlay|Overlay|drawerMask/i.test(cn)
        if (isScrim) return false
        /* 弹层/对话框/抽屉：整块盖上来但内容只有一两个控件，不是阅读页 */
        if (/dialog|Dialog|modal|Modal|popover|Popover|sheet|Sheet/i.test(cn) && txt.length < 400) return false
        if (el.querySelector('[class*="markdown"], [class*="Markdown"], [class*="fileTree"], [class*="file-tree"], [class*="_stage_"], [class*="-stage"]')) return true
        if (/page|Page|reader|Reader|preview|Preview|stage|Stage/i.test(cn) && txt.length > 400) return true
        return false
      } catch (e) { return false }
    }

    function findRightPanel() {
      try {
        if (rightRootCache) {
          if (rightRootCache.isConnected !== false) {
            /* cw-138：缓存命中的面板可能刚从窄栏展开成全屏（或反向）。
               rect 与缓存时相比变化显著 → 判缓存失效，重新走一遍发现，
               rightExtraTargets / lastRightPainted 才能跟上新几何，
               否则全屏后只有旧窄栏范围有底色（「一半透明一半有底」）。 */
            var cachedR = null
            try { cachedR = rectFast(rightRootCache) } catch (eCR) { cachedR = null }
            if (cachedR && cachedR.width !== (rightRootCache.__cwLastW || 0)) {
              rightRootCache.__cwLastW = cachedR.width
              if (rightRootCache.__cwLastWInit) {
                rightRootCache = null
                rightExtraTargets = []
              } else {
                rightRootCache.__cwLastWInit = true
              }
            }
          }
          if (rightRootCache) {
            if (rightRootCache.isConnected !== false) return rightRootCache
            rightRootCache = null
          }
        }

        var now = Date.now()
        /* cw-138：冷却只挡「贵的几何扫描」，不挡便宜的类名候选查询。
           旧逻辑冷却期内直接 return null —— 关闭侧栏记下 miss，3 秒内再打开
           侧栏就零涂色（用户看到的「偶然完全透明」）。类名查询只是
           querySelectorAll + 逐个 rectFast，放行代价可忽略。 */
        var cooled = rightRootMissAt && now - rightRootMissAt < ROOT_MISS_COOLDOWN
        var vw = (typeof window !== 'undefined' && window.innerWidth) || 1200
        var vh = (typeof window !== 'undefined' && window.innerHeight) || 800
        var cands = document.querySelectorAll(
          'aside, [class*="artifact"], [class*="Artifact"], [class*="preview"], [class*="Preview"],' +
          ' [class*="thumbnail"], [class*="Thumbnail"], [class*="fileTree"], [class*="file-tree"],' +
          ' [class*="rightPanel"], [class*="right-panel"], [class*="RightPanel"], [class*="sidePanel"], [class*="side-panel"],' +
          ' [class*="_stage_"], [class*="-stage"], [class*="Stage"]'
        )
        var best = null, bestArea = 0
        for (var i = 0; i < cands.length; i++) {
          var r = rectFast(cands[i])
          if (!r) continue
          /* v2.16.56：整屏阅读页宽度正好等于视口（391x913），旧上限 vw*0.98
             会把它排除掉 —— 放宽到视口宽度本身。 */
          if (r.width < 120 || r.width > Math.min(vw + 2, 980)) continue
          if (r.height < vh * 0.3) continue
          if (vw - r.right > 60 && r.right < vw * 0.6) continue
          /* 全宽浮层也认：只要贴右 */
          var area = r.width * r.height
          if (area > bestArea) { bestArea = area; best = cands[i] }
        }
        if (best) { rightRootCache = best; rightRootMissAt = 0; return best }
        /* 类名猜不到（DSH 外壳换过好几次命名）→ 按几何找贴右的那块。
           cw-138：只有这段贵的扫描才受 miss 冷却限制。 */
        if (cooled) return null
        var scan = scanEdgePanels()
        if (!scan.right && !layoutDumped) {
          layoutDumped = true
          try {
            var vw2 = window.innerWidth || 1200, vh2 = window.innerHeight || 800
            var lines = []
            var budget = 14
            var walk2 = function (el, depth) {
              if (!el || depth > 8 || budget <= 0) return
              var kids = el.children
              for (var i = 0; i < kids.length && budget > 0; i++) {
                var c = kids[i]
                if (!c || c.nodeType !== 1) continue
                if (c.id === BG_ID || c.id === BANNER_ID || c.id === 'dsh-startup-root') continue
                var r2 = rectFast(c)
                if (r2 && r2.width >= 150 && r2.height >= 250 && r2.width * r2.height > vw2 * vh2 * 0.03) {
                  budget--
                  lines.push(c.tagName + '.' + String(c.className || '').slice(0, 46) +
                    ' @' + Math.round(r2.left) + ',' + Math.round(r2.top) + ' ' + Math.round(r2.width) + 'x' + Math.round(r2.height) +
                    (c.querySelector && c.querySelector('textarea,[contenteditable="true"],[class*="markdown"]') ? ' [chat]' : ''))
                }
                walk2(c, depth + 1)
              }
            }
            if (document.body) walk2(document.body, 0)
            /* 顺手记下 iframe / shadow host：整页若是它们渲染的，主文档怎么涂都够不到 */
            try {
              var ifr = document.querySelectorAll('iframe')
              for (var fi = 0; fi < ifr.length && fi < 4; fi++) {
                var rr2 = rectFast(ifr[fi])
                lines.push('IFRAME ' + (ifr[fi].getAttribute('src') || '-').slice(0, 60) + ' ' +
                  (rr2 ? Math.round(rr2.width) + 'x' + Math.round(rr2.height) : '0x0'))
              }
              var hosts = []
              var walkS = function (el, d) {
                if (!el || d > 6 || hosts.length > 4) return
                var kids = el.children
                for (var i2 = 0; i2 < kids.length; i2++) {
                  if (kids[i2].shadowRoot) hosts.push(kids[i2].tagName + '.' + String(kids[i2].className || '').slice(0, 40))
                  walkS(kids[i2], d + 1)
                }
              }
              if (document.body) walkS(document.body, 0)
              if (hosts.length) lines.push('SHADOW ' + hosts.join(','))
            } catch (eIf) { /* 忽略 */ }
            pdiag('LAYOUT vw=' + vw2 + ' vh=' + vh2 + ' >> ' + lines.join(' || '))
          } catch (eDump) { /* 忽略 */ }
        }
        if (scan.right) {
          rightRootCache = scan.right
          rightRootMissAt = 0
          rightExtraTargets = scan.rightAll || []
          return scan.right
        }
        /* cw-138：窄扫描认不出（右栏全屏展开 > 520px）→ 宽口径补扫 */
        var wide = scanWideRightPanel()
        if (wide.best) {
          rightRootCache = wide.best
          rightRootMissAt = 0
          rightExtraTargets = wide.extras || []
          return wide.best
        }
        rightRootMissAt = Date.now()
        return null
      } catch (e) { rightRootMissAt = Date.now(); return null }
    }

    /**
     * cw-138：右侧面板的「宽口径」几何扫描。
     *
     * 生效的 scanEdgePanels 是窄口径（宽 ≤ min(vw*0.75, 520)）—— 那是为了
     * 不把聊天主列误当侧栏。但右栏全屏展开时宽度远超 520px，窄扫描认不出，
     * 只剩外层 aside 类名候选，动画中途内层没涂 → 「一半透明一半有底」。
     * 这里只扫贴右的大容器（≥40% 视口宽），与窄扫描互补：
     *   · 命中容器必须贴右（右边界距视口右 < 24px）；
     *   · 高度 ≥ 60% 视口（全屏/半屏右栏都认）；
     *   · 过 isShellLike 硬闸，聊天外壳永不被涂。
     */
    function scanWideRightPanel() {
      var res = { best: null, extras: [] }
      try {
        var vw = window.innerWidth || 1200
        var vh = window.innerHeight || 800
        var candidates = []
        var walk = function (el, depth) {
          if (!el || depth > 6 || candidates.length > 60) return
          var kids = el.children
          for (var i = 0; i < kids.length; i++) {
            var c = kids[i]
            try {
              if (!c || c.nodeType !== 1) continue
              if (c.id === BG_ID || c.id === BANNER_ID || c.id === 'dsh-startup-root') continue
              var cn = String(c.className || '')
              if (cn.indexOf('dsh-cw-') === 0 || cn.indexOf('__ss_') !== -1) continue
              var r = rectFast(c)
              if (!r) continue
              if (r.height >= vh * 0.6 && r.width >= vw * 0.4 && (vw - r.right) < 24) {
                if (!isShellLike(c)) candidates.push({ el: c, area: r.width * r.height })
              }
            } catch (eW) { /* 忽略单节点 */ }
            walk(c, depth + 1)
          }
        }
        if (document.body) walk(document.body, 0)
        candidates.sort(function (a, b) { return b.area - a.area })
        if (candidates.length) {
          res.best = candidates[0].el
          /* 最外层到内层取前 3 个包装层一并涂，全屏动画中途也不留缝 */
          var picked = [res.best]
          for (var k = 0; k < candidates.length && picked.length < 3; k++) {
            if (picked.indexOf(candidates[k].el) === -1) picked.push(candidates[k].el)
          }
          res.extras = picked.slice(1)
        }
      } catch (e) { /* 忽略 */ }
      return res
    }

    /** 输入框外面那层「面板」（圆角卡片）——给它加面板底色，输入的文字才看得见 */
    function findInputBox(input) {
      try {
        if (!input) return null
        var el = input, best = null
        var vh = (typeof window !== 'undefined' && window.innerHeight) || 900
        for (var i = 0; i < 8 && el && el !== document.body; i++) {
          var r = rectOf(el)
          if (!r) break
          if (r.width > (window.innerWidth || 1200) * 0.22 && r.height > 36 && r.height < vh * 0.55) best = el
          if (r.width > (window.innerWidth || 1200) * 0.9) break
          el = el.parentElement
        }
        return best || (input.parentElement || input)
      } catch (e) { return null }
    }

    /**
     * v2.16.20（横屏适配）：从输入框往上找「有实底背景」的祖先层。
     *
     * 老办法 findInputBox 靠宽度启发式挑卡片 —— 手机横屏时输入框卡片几乎
     * 占满全宽，第一层就命中 `r.width > innerWidth * 0.9` 的 break 条件，
     * 真正的包装层永远轮不到挂类，于是「竖屏透明、横屏又变实心」。
     * 改成不看宽度、只看有没有不透明背景/背景图：与横竖屏无关。
     */
    function findPaintedAncestors(input) {
      var out = []
      try {
        /* v2.16.23：爬到「同时包住聊天正文」的共享外壳就停——那是回复区和
           输入区共用的容器，把它清透明会连带改变回复窗口的观感（变暗/变透）。
           输入框自己的包装层一定不含聊天正文。 */
        var chatRoot = findChatRoot()
        var el = input
        for (var i = 0; i < 10 && el && el !== document.body && el !== document.documentElement; i++) {
          if (chatRoot && chatRoot !== el && chatRoot.contains(el)) break
          /* v2.16.21：先看有没有我们自己的类。挂上 INPUT_CLEAR 后这层的背景
             已经变透明，如果还按 computed alpha 判定，下一轮就会认不出来 →
             摘类 → 又变实心 → 再认出来，形成 1.5s 一次的透明/不透明闪烁。
             已经挂过的层无条件继续算作「热层」，切断这个自反馈环。 */
          var mine = false
          try {
            mine = el.classList && (
              el.classList.contains(INPUT_CLEAR) ||
              el.classList.contains(INPUT_DARK) ||
              el.classList.contains(INPUT_LIGHT)
            )
          } catch (e0) { mine = false }
          if (mine) { out.push(el); el = el.parentElement; continue }
          var cs = null
          try { cs = window.getComputedStyle ? window.getComputedStyle(el) : null } catch (e1) { cs = null }
          if (cs) {
            var bg = String(cs.backgroundColor || '')
            var alpha = 1
            if (/transparent/.test(bg)) {
              alpha = 0
            } else {
              var m = bg.match(/rgba?\(([^)]+)\)/)
              if (m) {
                var parts = m[1].split(',')
                alpha = parts.length >= 4 ? parseFloat(parts[3]) : 1
                if (isNaN(alpha)) alpha = 1
              }
            }
            var hasImg = cs.backgroundImage && String(cs.backgroundImage) !== 'none'
            if (alpha > 0.45 || hasImg) out.push(el)
          }
          el = el.parentElement
        }
      } catch (e) { /* 忽略 */ }
      return out
    }

    function clearTxtTargets() {
      for (var i = 0; i < txtTargets.length; i++) {
        try {
          txtTargets[i].classList.remove(TXT_DARK, TXT_LIGHT, PANEL_LIGHT, PANEL_DARK, PAGE_LIGHT, PAGE_DARK, INPUT_DARK, INPUT_LIGHT, INPUT_CLEAR)
        } catch (e) { /* 忽略 */ }
      }
      /* cw-140：hdrTargets 全摘（清场/撤色用；运行期 header 只加不摘） */
      for (var h = 0; h < hdrTargets.length; h++) {
        try {
          hdrTargets[h].classList.remove(TXT_DARK, TXT_LIGHT, PANEL_LIGHT, PANEL_DARK, PAGE_LIGHT, PAGE_DARK)
        } catch (eH) { /* 忽略 */ }
      }
      hdrTargets = []
      txtTargets = []
      lastTxtTargets = []
      lastTxtClasses = []
    }

    function setTxtMode(mode) {
      try {
        if (!mode) { clearTxtTargets(); return }
        /* v2.13.8：
           - 聊天正文：跟壁纸亮度走（暗壁纸白字 / 亮壁纸黑字），只作用在不含输入框的正文容器；
           - 侧边栏 / 顶部标题栏：**只垫一块跟 DSH 外壳同深浅的面板**，不碰文字/图标 token。
             DSH 自己的按钮、图标、徽标在浅色外观下本来就是深色，在深色外观下本来就是浅色，
             之前硬刷 token 才把「新会话」「收起侧边栏」「完全权限」刷成白底白图标；
           - 输入框：文字仍交给 DSH 原生主题，但**输入框卡片本身垫半透明底**，
             v2.16.19（手机适配）：老版本（≤2.13.11）里 sidebar-fill 半透明值会让
             输入框卡片透出壁纸；v2.16.12 把它改成 transparent 后，DSH 0.2.2 外壳的
             ._editor_/包装卡片从 bg-base 拿到不透明底色，输入框区域完全挡住壁纸。
             现在给 findInputBox() 找到的卡片直接挂半透明面板类恢复老行为。 */
        var appDark = looksDark()
        var chatTxt = mode === 'dark' ? TXT_LIGHT : TXT_DARK
        var chromePanel = appDark ? PANEL_LIGHT : PANEL_DARK
        var inputPanel = mode === 'dark' ? INPUT_DARK : INPUT_LIGHT
        /* v2.16.27（手机适配·卡顿）：目标发现是整条链路里最贵的（多次 querySelectorAll
           + getBoundingClientRect + getComputedStyle）。模式没变、目标都还连着、
           而且距上次发现不到 DISCOVER_INTERVAL 时直接返回，不再 1.5s 一轮重扫。 */
        var nowMs = Date.now()
        if (mode === lastTxtMode && txtTargets.length && nowMs - lastDiscoverAt < DISCOVER_INTERVAL) {
          var allAlive = true
          for (var q = 0; q < txtTargets.length; q++) {
            if (txtTargets[q].isConnected === false || !txtTargets[q].classList.contains(lastTxtClasses[q])) { allAlive = false; break }
          }
          if (allAlive) {
            /* cw-139：几何漂移守卫 —— 右栏/侧栏展开收起是纯 CSS 动画（无 childList），
               layoutWatch 不触发、目标与 class 都没变，same 短路会一直 return，
               展开后的新区域永远轮不到涂色（「一半有底一半透明」）。
               采样已涂目标的 rect：宽度与上次记录差 > 48px 或脱离视口，强制走全量重扫。
               每轮最多 3 个 rectFast（不读 computedStyle），代价可忽略。 */
            var drifted = false
            for (var q2 = 0; q2 < txtTargets.length && !drifted; q2++) {
              try {
                var r2d = rectFast(txtTargets[q2])
                if (!r2d) { drifted = true; break }
                var lastW = txtTargets[q2].__cwPaintW || 0
                if (lastW && Math.abs(r2d.width - lastW) > 48) drifted = true
                else if (!lastW) txtTargets[q2].__cwPaintW = r2d.width
              } catch (eD) { /* 忽略单节点 */ }
            }
            if (!drifted) return
            /* 漂移了：清掉记录值，让重挂后重新采样 */
            for (var q3 = 0; q3 < txtTargets.length; q3++) {
              try { txtTargets[q3].__cwPaintW = 0 } catch (eD2) { /* 忽略 */ }
            }
          }
        }
        var chat = findChatRoot()
        if (chat) chatRootCache = chat
        var side = findSidebarRoot()
        var hdr = findHeaderRoot()
        var right = findRightPanel()
        if (!right && rightRootCache && rightRootCache.isConnected !== false) {
          /* v2.16.49 桥接：chatOnTop 几何法锁定的右页容器（类名猜不到时唯一来源） */
          right = rightRootCache
        }
        /* v2.16.55：终端页修复 —— _stage_19zw2_9 涂上后一帧就摘（R 漂移 null），
           用户看到「涂了又透明」。right 暂时找不到时，保留最后已知右页的涂色，
           直到出现替代目标才换。 */
        if (!right && lastRightPainted && lastRightPainted.isConnected !== false) {
          right = lastRightPainted
        }
        if (right && right !== lastRightPainted) lastRightPainted = right
        else if (!right) { /* 全无 → 保持 lastRightPainted 供下次 */ }
        var comp = findComposer()
        var inputBox = findInputBox(comp)
        var rightFullPage = false
        var targets = []
        var classes = []
        if (chat) { targets.push(chat); classes.push(chatTxt) }
        /* cw-136：side / hdr 也过一道外壳闸（几何兜底可能把整窗当侧栏）。 */
        if (side && !isShellLike(side)) { targets.push(side); classes.push(chromePanel) }
        /* cw-140：header 移出 targets 重组 —— 取证（02:45:10~02:45:18）DSH 在两个
           header（_header_l4nv8_16 / _header_1mqf1_10）之间切换，每轮 findHeaderRoot
           选中的元素不同 → same=false → 全量摘挂 8 个目标/秒，这就是卡顿主因。
           header 改为幂等挂载：类加上后不再参与 same 比较；旧 header 元素留着类
           无害（被 DSH 隐藏不显示），元素断开时由 clearTxtTargets 清理。
           hdrTargets 单独登记，teardown/清场时全摘。 */
        if (hdr && !isShellLike(hdr)) {
          try {
            hdr.classList.add(chromePanel)
            if (hdrTargets.indexOf(hdr) === -1) hdrTargets.push(hdr)
            if (hdrTargets.length > 6) hdrTargets = hdrTargets.filter(function (h) { return h.isConnected !== false })
          } catch (eH) { /* 忽略 */ }
        }
        if (right && right !== side) {
          /* v2.16.56：右页若是整屏（文件预览 / markdown / 设置整页），用近乎
             不透明的整页类，否则半透面板会让底下的聊天文字透上来叠字。
             cw-135：整页类只给「真阅读页」——设置页/全屏遮罩以前也满足
             ≥90%×80% 的几何条件，被涂成 0.985 黑，于是「除设置窗口外全黑」。
             现在必须同时过 looksLikeReadingPage()，否则只给半透面板底。
             cw-136：再加 isShellLike() 硬闸 —— 涂满整个应用外壳（含 composer /
             侧栏 / 面积≈整窗）永远不是「面板」，那是「整个程序变黑」。
             命中外壳时直接放弃这个 right 目标，宁可右页没底色也不能整窗黑。 */
          var rr = null
          try { rr = rectFast(right) } catch (eR) { rr = null }
          var vpw = window.innerWidth || 1200
          var vph = window.innerHeight || 800
          /* cw-139：右栏全屏展开不再升级 PAGE 类（0.985 实底）。
             取证：_4EiRdG_wholePage / _3R73eq_preview 全屏后宽 ≥ vw*0.9 且带
             stage/page 语义类名，looksLikeReadingPage 命中 → 涂 0.985 实底
             → 壁纸被盖死 = 用户看到的「全屏状态背景消失只剩纯黑」；
             且全屏宽 1535 超出类名候选 980 上限，下一轮又落回 PANEL
             → 1.5s 一次 panel/page 抖动（也是卡顿感来源）。
             现在 DSH 外壳的右栏全屏本质还是「面板」：统一给半透 PANEL，
             壁纸透出来，不再有 PAGE 升级与抖动。PAGE 类只留给
             chatOnTop 几何法锁定的真正独立页（右栏 targets 不再升级）。 */
          rightFullPage = false
          if (isShellLike(right)) {
            /* 抽掉这个右页目标，也让缓存失效，下一轮重新找 */
            right = null
            lastRightPainted = null
            rightRootCache = null
            rightRootMissAt = Date.now()
            rightExtraTargets = []
          } else {
            targets.push(right)
            classes.push(rightFullPage ? (appDark ? PAGE_LIGHT : PAGE_DARK) : chromePanel)
          }
        }
        /* v2.16.32（手机适配）：面板结构常在包装层里再套一层，只涂最外层有时挡不住
           内层的透明底；几何扫描保留的候选（每侧最多 3 个）一并上色。 */
        var extra = function (list, cls) {
          for (var e = 0; e < list.length; e++) {
            var el2 = list[e]
            if (!el2 || el2 === side || el2 === right || el2 === hdr || el2 === chat) continue
            if (targets.indexOf(el2) !== -1) continue
            /* cw-136：几何候选同样过外壳闸 —— 这里是「整个程序变黑」最容易
               漏进来的地方（候选来自扫描，可能直接是外壳容器）。 */
            if (isShellLike(el2)) continue
            targets.push(el2); classes.push(cls || chromePanel)
          }
        }
        extra(sideExtraTargets)
        /* v2.16.56：整页右页的包装层也用整页类，否则外层半透包装会把上面
           刚涂实的整页挡回半透。 */
        extra(rightExtraTargets, rightFullPage ? (appDark ? PAGE_LIGHT : PAGE_DARK) : chromePanel)
        /* v2.16.20（横屏适配）：按「有没有实底背景」逐层处理输入框区域：
           - 最近的一层小面积卡片（< 半屏）垫半透明毛玻璃，输入文字有底可读；
           - 其余有实底的包装层一律清成透明，壁纸才能透出来。
           判定与宽度/方向无关，横屏竖屏同一套逻辑。 */
        var surfaces = comp ? findPaintedAncestors(comp) : []
        var vpArea = ((window.innerWidth || 1200) * (window.innerHeight || 800)) || 1
        var glassPlaced = false
        for (var si = 0; si < surfaces.length; si++) {
          var se = surfaces[si]
          if (targets.indexOf(se) !== -1) continue
          var sr = rectOf(se)
          var sArea = sr ? sr.width * sr.height : 0
          var isCard = sArea > 0 && sArea < vpArea * 0.5
          if (isCard && !glassPlaced) {
            glassPlaced = true
            targets.push(se); classes.push(inputPanel)
          } else {
            targets.push(se); classes.push(INPUT_CLEAR)
          }
        }
        /* 兜底：一个实底层都没找到时，仍按老办法给卡片垫玻璃 */
        if (!surfaces.length && inputBox && targets.indexOf(inputBox) === -1) {
          targets.push(inputBox); classes.push(inputPanel)
        }

        /* v2.16.14（#11）：refreshContrast 每 1.5 秒跑一次。以前每次都对聊天区/侧栏
           整棵子树 remove+add class，长对话时会造成周期性样式重算和掉帧。目标和
           class 都没变、且 class 还在元素上时直接返回，只有真的变了才重挂。 */
        /* cw-129：软键盘弹出/收起的 resize 会让 composer rect 变化 →
           findInputBox 选到不同层 → 目标集重组 → 输入框透明类全摘重挂，
           键盘态下部分层 rectOf 为 null 挂不上 → 透明效果丢失（"变回原生"）。
           键盘态下跳过目标重组，保持现有涂色不动。 */
        if (keyboardUp() && txtTargets.length && mode === lastTxtMode) return
        var same = targets.length === lastTxtTargets.length
        if (same) {
          for (var j = 0; j < targets.length; j++) {
            if (targets[j] !== lastTxtTargets[j] || classes[j] !== lastTxtClasses[j] ||
                targets[j].isConnected === false ||
                !targets[j].classList.contains(classes[j])) { same = false; break }
          }
        }
        if (same) return

        clearTxtTargets()
        for (var k = 0; k < targets.length; k++) {
          targets[k].classList.add(classes[k])
          txtTargets.push(targets[k])
        }
        lastTxtTargets = targets
        lastTxtClasses = classes
        lastTxtMode = mode
        lastDiscoverAt = nowMs
        /* cw-139：重挂后立刻采样宽度基线，供下一轮几何漂移守卫比对 */
        for (var kW = 0; kW < targets.length; kW++) {
          try {
            var rW = rectFast(targets[kW])
            targets[kW].__cwPaintW = rW ? rW.width : 0
          } catch (eW2) { try { targets[kW].__cwPaintW = 0 } catch (eW3) { /* 忽略 */ } }
        }
        /* 面板取证：只在这几个目标真的变化时打一行（同一行文本只发一次由预算兜） */
        try {
          var sig = descEl(side) + ' || ' + descEl(right) + ' || ' + descEl(hdr)
          if (sig !== lastPanelSig) {
            lastPanelSig = sig
            /* v2.16.52 右页取证：类挂上 ≠ 底色生效 —— 读 computedStyle 实际值 */
            var csR = ''
            try {
              if (right && right.getBoundingClientRect) {
                var csr = getComputedStyle(right)
                csR = ' bg=' + csr.backgroundColor + ' bim=' + (csr.backgroundImage || 'none').slice(0, 40) +
                  ' cls=' + String(right.className || '').split(/\s+/).filter(function (c) { return c.indexOf('dsh-cw') === 0 }).join(',')
                /* 祖先链采样：中心点向上 8 层，每层记录底色 —— 找视觉路径上的实底 */
                var anc = right.parentElement
                var chain = []
                for (var ai = 0; ai < 8 && anc && anc !== document.body; ai++) {
                  try {
                    var ca = getComputedStyle(anc)
                    if (ca.backgroundColor && ca.backgroundColor !== 'rgba(0, 0, 0, 0)') {
                      chain.push(descEl(anc).slice(0, 40) + '=' + ca.backgroundColor)
                    }
                  } catch (eA) {}
                  anc = anc.parentElement
                }
                if (chain.length) csR += ' anc[' + chain.join(' ; ').slice(0, 160) + ']'
              }
            } catch (eCS) { csR = ' bg=?' }
            pdiag('mode=' + mode + ' vw=' + (window.innerWidth || 0) + ' vh=' + (window.innerHeight || 0) +
              ' | L=' + descEl(side) + ' | R=' + descEl(right) + csR + ' | H=' + descEl(hdr))
          }
        } catch (e) { /* 忽略 */ }
      } catch (e) { /* 忽略 */ }
    }

    var pendingContrast = null
    /** v2.16.28：立刻安排一次对比度复核（去抖 60ms）。
     *  侧栏/抽屉是点了才挂出来的，等 2.5s 定时器太久 —— 用户看到的就是
     *  「先透明、片刻后才变深色」。 */
    function scheduleContrast(delay) {
      try {
        if (pendingContrast) return
        pendingContrast = setTimeout(function () {
          pendingContrast = null
          try { refreshContrast() } catch (e) { /* 忽略 */ }
          /* 子页开合也走同一次回调：DOM 一变就立刻判一次，不必等 400ms 定时器 */
          try { if (visTimer) tickChatVisibility() } catch (e) { /* 忽略 */ }
        }, delay || 60)
      } catch (e) { /* 忽略 */ }
    }

    /* v2.16.35（换思路）：不再猜右栏是哪个容器 —— 直接判断「聊天页是否在最上层」。
       不是（打开了文件/预览/设置等独立页、或有整页浮层盖住）就把壁纸层收起来、
       把外壳底色还原成实色，任何页面都立刻可读。
       命中测试用 elementFromPoint（一次调用，几乎零成本），比遍历 DOM 可靠。 */
    /* cw-128：软键盘是否弹出（visualViewport 被压扁即算）。键盘弹出的 resize
       会让窗口高度骤降，整页几何判定（vh*0.8）在新窗口尺寸下会意外命中，
       把聊天页误判成右侧子页 → 壁纸被收。键盘态下聊天判定一律放行。 */
    function keyboardUp() {
      try {
        var vv = window.visualViewport
        if (vv && window.innerHeight && vv.height < window.innerHeight * 0.75) return true
        /* cw-134：底部弹层（模型选择等）也会压缩 visualViewport
           （取证 06:16:35：vh=712/913≈0.78，不到 0.75 阈值）。
           弹层压掉 ≥ 15% 视口且偏移贴底 = 弹层在下面占位，
           按键盘同款处理：绝不在弹层打开期间收壁纸。 */
        if (vv && window.innerHeight && vv.height < window.innerHeight * 0.85 &&
            (vv.offsetTop || 0) > 0) return true
      } catch (eK) { /* 忽略 */ }
      return false
    }

    /* cw-128：body 是否刚被整体重建（切模型 / 开新会话 / 换窗口时 dsh-go
       整块替换 body 内容）。body.childList 刚变更后的短窗口内 composer 与
       markdown 都短暂查不到 → chatOnTop 返回 false → 壁纸被收、露出深色
       实底 = 用户看到的「纯黑」。过渡期内一律按聊天页处理。 */
    var bodyRebuiltAt = 0
    /* cw-129：body 重建保护窗放宽到 4s —— 切模型/开新会话后 composer 实际
       重建完成要 1~2s+，1.5s 窗口一过、composer 还没就位就误判子页，
       壁纸被收（用户看到的「一秒后吞壁纸」就是这个窗口到期）。 */
    function inBodyRebuild() {
      return bodyRebuiltAt && (Date.now() - bodyRebuiltAt) < 4000
    }

    function chatOnTop() {
      try {
        if (keyboardUp() || inBodyRebuild()) { chatSeen = true; return true }
        var comp = findComposer()
        /* v2.16.39：判定失败一律按聊天页 —— 宁可壁纸留在子页底下，也不能把
           聊天页的壁纸收走（切会话/长文输入时 composer 短暂查不到，之前就
           因此闪掉壁纸）。
           cw-133：这里曾是早退 return !!md0 —— 设置/插件页没有聊天输入框，
           comp=null 直接短路 return false，后面所有白名单（输入控件/
           cardTitle/设置页/drawerMask……cw-131/132 加的全部）永远走不到，
           设置页必然收壁纸。改成记下 noComp 后继续走 hit 白名单链，
           全部没接住才回落 !!md0。 */
        var noComp = !comp
        var md0 = noComp ? findMarkdown() : null
        var w = window.innerWidth || 1200
        var h = window.innerHeight || 800
        var hit = document.elementFromPoint ? document.elementFromPoint(w / 2, h / 2) : null
        if (!hit) return true                    /* 拿不到命中信息时按聊天页处理，别误收起壁纸 */
        /* cw-131：命中点是任何可见的输入控件（含弹层/选模型界面里的搜索框）
           → 用户只是在页面上操作，绝不是「打开子页」，壁纸不该收。
           之前 hit=INPUT._input_…（选模型弹层的搜索框）不落在任何已知类别里
           → return false → 连续 miss → 收壁纸，这就是「选模型界面停留吞壁纸」
           的根因（cw-130 取证日志定案）。 */
        try {
          if (hit.tagName === 'INPUT' || hit.tagName === 'TEXTAREA' ||
              (hit.isContentEditable) ||
              (hit.closest && hit.closest('input, textarea, [contenteditable="true"], [role="textbox"]'))) {
            chatSeen = true; return true
          }
        } catch (eI) { /* 忽略 */ }
        /* cw-132：设置/插件管理界面不收壁纸。
           取证（05:56:12）：hit=BUTTON.X_2TxG_cardTitle（dsh-go 插件管理卡片）
           → comp=null md=n → return false → 连续 miss → 收壁纸 → 露深色
           html 实底 = 用户看到的「插件界面壁纸加载失败、大概率纯黑」。
           设置页整页本来就有半透面板底（v2.16.56 findRightPanel 几何兜底），
           收壁纸反而把它打回纯黑。判定：命中自家设置根 / 插件管理卡片 /
           设置页整屏容器 → 按聊天页处理，壁纸留着，面板底照常垫。 */
        try {
          if (hit.closest && hit.closest(
              '.__ss_root, [class*="cardTitle"], [class*="cardOpen"], [class*="_setting"], [class*="Setting"], [class*="plugin"], [class*="Plugin"]')) {
            chatSeen = true; return true
          }
        } catch (eS) { /* 忽略 */ }
        /* cw-134：模型选择弹层（取证 06:17:12/22：hit=SPAN._7KE1Ra_modelName，
           comp 在但弹层盖住中心点，SPAN 不在任何白名单 → 收壁纸）。
           弹层/抽屉/菜单/选择器是「在聊天页上的临时浮层」，壁纸不该收；
           加通用浮层词表。 */
        try {
          if (hit.closest && hit.closest(
              '[class*="model"], [class*="Model"], [class*="sheet"], [class*="Sheet"], [class*="menu"], [class*="Menu"], [class*="picker"], [class*="Picker"], [class*="popup"], [class*="Popup"], [class*="modal"], [class*="Modal"], [class*="popover"], [class*="dropdown"], [class*="Dropdown"]')) {
            chatSeen = true; return true
          }
        } catch (eP) { /* 忽略 */ }
        if (comp && (comp.contains(hit) || hit.contains(comp))) { chatSeen = true; return true }
        /* 用发现阶段缓存的 chat root：快速通道每 400ms 跑一次，不能每次都
           重新 querySelectorAll('markdown') 再逐层量矩形（那是毫秒级开销）。 */
        var chat = chatRootCache || findChatRoot()
        if (chat) chatRootCache = chat
        if (chat && (chat.contains(hit) || hit.contains(chat))) { chatSeen = true; return true }
        /* 命中点落在我们自己的层（底图/横幅/纱）上也算聊天页 */
        var own = hit.closest && hit.closest('#' + BG_ID + ', #' + BANNER_ID)
        if (own) return true
        /* v2.16.48（切会话黑屏根因）：过渡态里中心点命中 loading 元素，
           不匹配任何已知类别 → 误判子页 → 壁纸被收 2-3 秒。
           DSH 的聊天布局外壳（frame/centerCol/mainPanel）常驻 DOM，
           命中点落在里面 = 一定是聊天页，无论内容渲染到哪一步。 */
        try {
          var frameHit = hit.closest && hit.closest(
            '[class*="frame"], [class*="centerCol"], [class*="mainPanel"], [class*="sidebarCol"]')
          if (frameHit) { chatSeen = true; return true }
        } catch (eF) { /* 忽略 */ }
        /* v2.16.38：左侧抽屉/遮罩一律按"仍在聊天页"处理 —— 左栏的可读性由面板底
           （chromePanel）负责，壁纸不该跟着消失。只有右侧整页才收起壁纸，
           左右两套逻辑由此彻底分开。 */
        try {
          var hc = String((hit.className || ''))
          if (/mask|scrim|backdrop|veil|shade/i.test(hc)) return true
          var sideNow = sideRootCache
          if (sideNow && (sideNow.contains(hit) || hit.contains(sideNow))) return true
          if (hit.closest && hit.closest('[class*="sidebarCol"], [class*="sidebar"], [class*="drawer"], [class*="Drawer"]')) return true
        } catch (eM) { /* 忽略 */ }
        /* v2.16.39：命中点落在某个全宽/贴右的大容器上 → 那就是右侧整页，
           涂面板底（同左栏 chromePanel：隐约透明不糊字）。
           cw-135：加两道否决，否则「设置页遮罩」会被当成阅读页涂成 0.985 黑：
             · 无文字的纯遮罩（scrim/backdrop/drawerMask/overlay）不算整页；
             · 面积≈整窗但中心点下面那层才是真内容时，也别把它当整页。
           设置页打开后除设置窗口外整片全黑，就是遮罩被涂了整页实底。 */
        try {
          var el = hit
          for (var i2 = 0; i2 < 6 && el && el !== document.body; i2++) {
            var r2 = rectFast(el)
            var vw3 = window.innerWidth || 1200
            var vh3 = window.innerHeight || 800
            var cn3 = String((el.className || ''))
            var isScrim3 = !String(el.textContent || '').trim() &&
              /mask|scrim|backdrop|drawer|veil|shade|overlay|Overlay/i.test(cn3)
            /* cw-131：排除条件从「含任意 textarea」收紧为「含聊天输入框」——
               选模型等弹层自带搜索框（textarea），旧条件把整条整页分支全跳过，
               命中弹层搜索框时落到 return false → 误收壁纸。 */
            if (!isScrim3 && r2 && r2.width >= vw3 * 0.9 && r2.height >= vh3 * 0.8 &&
                !(comp && el.contains(comp))) {
              rightRootCache = el
              rightRootMissAt = 0
              scheduleContrast(30)
              return true
            }
            el = el.parentElement
          }
        } catch (eR) { /* 忽略 */ }
        /* cw-133：白名单全没接住。无 composer 时回落旧口径（有正文=聊天页）；
           有 composer 时维持 false（真子页）。 */
        if (noComp) { chatSeen = !!md0; return !!md0 }
        return false
      } catch (e) { return true }
    }

    var visTimer = null
    var onTopStreak = 0
    /* cw-135：⚠️ 性能 —— 这里以前是最贵的热路径。
       它每 400ms 跑一次 chatOnTop()，而 chatOnTop 里是：
         findComposer() → 全文档 querySelectorAll + 每个候选 getBoundingClientRect
                          + getComputedStyle（rectOf 每次两个 CSSOM 读）
         findMarkdown() → 再一次全文档 querySelectorAll + 逐个 rectOf
         elementFromPoint + closest 链若干次
       桌面端长会话（几百条 markdown 节点）下，光这一条等于每秒 2.5 次
       强制样式重算 + 布局读取 —— 用户感觉到的「程序有点卡」主要就是它，
       而且流式输出时（DOM 一直在变）最明显。

       现在 offchat 收起机制已经退役（见 setOffChat 注释），这套检测的结果
       不再影响任何渲染。所以：
         · 有 offchat 残留类 → 立刻清掉（O(1)，不查 DOM）；
         · 没有残留 → 什么都不做（不再调用 chatOnTop）。
       间隔也从 400ms 放宽到 1500ms —— 清残留不需要那么高频。 */
    function tickChatVisibility() {
      try {
        if (document.hidden) return
        var el = document.documentElement
        if (el && el.classList && el.classList.contains('dsh-cw-offchat')) {
          setOffChat(false)
          onTopStreak = 0
        }
      } catch (e) { /* 忽略 */ }
    }
    function startChatVisibility() {
      stopChatVisibility()
      visTimer = setInterval(tickChatVisibility, 1500)
      tickChatVisibility()
    }
    function stopChatVisibility() {
      if (visTimer) { try { clearInterval(visTimer) } catch (e) {} visTimer = null }
      onTopStreak = 0
    }

    /* cw-130：offchat 专用取证通道（独立预算 20 条），不占 wdiag 名额 */
    var odiagSent = 0
    function odiag(msg) {
      if (odiagSent >= 20) return
      odiagSent++
      try {
        fetch(withBase('/dsh-startup/diag'), {
          method: 'POST',
          headers: { 'content-type': 'text/plain' },
          body: 'offchat: ' + String(msg).slice(0, 800)
        }).catch(function () { /* 取证失败不影响运行 */ })
      } catch (e) { /* noop */ }
    }

    function setOffChat(off) {
      try {
        var el = document.documentElement
        if (!el) return
        var has = el.classList.contains('dsh-cw-offchat')
        if (off === has) return
        el.classList.toggle('dsh-cw-offchat', !!off)
        /* cw-130：取证落盘 —— console.log 在真机上看不到，之前 offchat 收起
           全靠猜；现在每次真实收起/恢复都写一行带原因（独立预算 20 条，
           不占 wdiag 的 10 条）。 */
        odiag('非聊天页 → ' + (off ? '收起壁纸、还原实底' : '恢复壁纸'))
        log('非聊天页 → ' + (off ? '收起壁纸、还原实底' : '恢复壁纸'))
      } catch (e) { /* 忽略 */ }
    }

    /* cw-135：收起壁纸这条路正式退役（只保留函数与 CSS 兼容，不再由判定链调用）。
       实机三类症状全部出自这里：
         · 打开设置 → 命中白名单失败 → 连续 miss → 收起壁纸 → html/body 透明
           → 除设置窗口外整片全黑；
         · 右侧侧边栏全屏展开 → 同一路径 → 窗口偶现全透明（DSH Desktop 的窗口
           本来就是透明材质，html 一旦透明就直接看到桌面）；
         · 手机端 → 收起后再没恢复（chatSeen 之后一直判不回来）→ 用户看到的
           就是「壁纸不生效」。
       结论：壁纸永远不主动收起。子页可读性交给「整页实底类」（PAGE_*，0.985）
       与面板底（PANEL_*）——它们只涂那一块，不会波及整窗。 */
    function collectWallpaper() { /* no-op：见上，收起机制已退役 */ }

    function refreshContrast() {
      /* v2.16.14（#11）：窗口在后台时不做亮度复核。
         getComputedStyle/querySelectorAll 会强制样式重算；后台聊天页没必要跟着跑。 */
      if (!current || document.hidden) return
      /* v2.16.14（#11）：片头还在放时不做整页对比度扫描。
         壁纸的 1.5s 复核会查聊天区/侧栏/标题栏，长会话下可能和开机动画抢主线程；
         片头期间这些界面本来就被盖住，等 #dsh-startup-root 移除后再补一次即可。 */
      if (document.getElementById('dsh-startup-root')) return
      /* 主题可能只改 CSS 变量、不改 html/body 属性，MutationObserver 抓不到；
         每次亮度复核时顺带重判一次主题，保证浅色/深色切换跟手。 */
      var darkNow = looksDark()
      var wantClass = darkNow ? 'dsh-cw-dark' : 'dsh-cw-light'
      if (themeClass !== wantClass) setThemeClass(darkNow)
      /* cw-135（性能）：这里以前每轮都调 chatOnTop() —— 那是全文档
         querySelectorAll ×2 + 每个候选 rect + computedStyle + elementFromPoint。
         它的唯一用途是「决定要不要收壁纸」，而收起机制已经退役，所以整段
         删掉：省下的就是每秒一到两次强制布局。 */
      if (document.documentElement.classList.contains('dsh-cw-offchat')) setOffChat(false)
      var lum = effectiveLum()
      if (!(lum >= 0)) {
        /* 壁纸还没画出来（或视频未就绪）：先按外观主题给文字一个初值，
           别让侧边栏/输入框在加载空档里没有对比色 */
        setTxtMode(looksDark() ? 'dark' : 'light')
        return
      }
      var mode = lum < 0.45 ? 'dark' : 'light'
      setBgClass(mode)
      setTxtMode(mode)
    }

    function startContrast() {
      stopContrast()
      /* cw-137：拆成两道闸 ——
         · contrastDoneBound 只守「window 上的一次性监听」，它确实只能绑一次
           （重复绑会在每次事件里重复跑 refreshContrast）；
         · layoutWatch 是观察者，必须每轮「先断后建」，不能靠闸门只建一次
           （旧实现就是只建一次且从不 disconnect，teardown 后旧实例还挂着）。
         混用一道闸会两边都错：既留下永不回收的观察者，又让重新启用失效。 */
      if (!contrastDoneBound) {
        contrastDoneBound = true
        try {
          window.addEventListener('dsh-startup:done', function () {
            try { refreshContrast() } catch (e) { /* 忽略 */ }
          })
        } catch (e) { /* 忽略 */ }
      }
      {
        /* v2.16.27（手机适配）：右侧面板/侧栏是点了才挂出来的，节流的 6s 会让人
           先看到一瞬透明。用 childList 观察者把「过期时间」归零，下一轮 1.5s 复核
           立刻重新发现；只置标志、不读布局，并且 800ms 去抖，不给流式输出添负担。 */
        try {
          if (typeof MutationObserver !== 'undefined' && document.body) {
            /* 只在「聊天区之外」多出/少了元素时才算布局变了：流式输出每来一个字
               都是一次 childList 变更，若照单全收，等于又回到了每轮全量重扫。 */
            var inChatArea = function (node) {
              try {
                var el = node && (node.nodeType === 1 ? node : node.parentElement)
                if (!el || !el.closest) return false
                return !!(el.closest('[class*="markdown"]') || el.closest('[class*="Markdown"]'))
              } catch (e) { return false }
            }
            var invalidate = function (records) {
              if (Date.now() - lastDiscoverAt < 300) return
              for (var i = 0; i < records.length; i++) {
                var rec = records[i]
                if (rec.type !== 'childList') continue
                var n, relevant = false
                for (n = 0; n < rec.addedNodes.length; n++) {
                  var a = rec.addedNodes[n]
                  if (a.nodeType === 1 && !inChatArea(a)) { relevant = true; break }
                }
                if (!relevant) for (n = 0; n < rec.removedNodes.length; n++) {
                  var d = rec.removedNodes[n]
                  if (d.nodeType === 1 && !inChatArea(d)) { relevant = true; break }
                }
                if (!relevant) continue
                lastDiscoverAt = 0
                lastTxtMode = null
                sideRootCache = null
                headerRootCache = null
                rightRootCache = null
                sideRootMissAt = 0
                headerRootMissAt = 0
                rightRootMissAt = 0
                scheduleContrast(60)
                return
              }
            }
            /* cw-137（内存泄漏）：这个观察者以前是 `new ...observe(...)` 裸创建，
               没有任何变量接住它，于是永远无法 disconnect。挂在文档级
               childList+subtree 上，每次 DOM 变更都跑一遍 invalidate。
               现在存进模块级引用，由 stopContrast 释放，「先断后建」保证最多一个活着。 */
            if (layoutWatch) { try { layoutWatch.disconnect() } catch (eLW) { /* 忽略 */ } }
            layoutWatch = new MutationObserver(invalidate)
            layoutWatch.observe(document.body, { childList: true, subtree: true })
          }
        } catch (e) { /* 忽略 */ }
      }
      /* v2.16.19（手机适配）：旋转屏幕（竖↔横）后 DSH 会重排 DOM，输入框卡片 /
         侧栏可能换到别的节点上，sideRootCache 等惰性缓存还在指旧节点，
         lastTxtTargets 的 same 短路也认旧目标 → 透明面板「消失」。
         旋转/缩放时清掉缓存 + 已挂的类，立刻重扫一次（延时等布局稳定）。 */
      if (!contrastOrientBound) {
        contrastOrientBound = true
        /* v2.16.22：只有「真正的横竖屏切换」才清缓存重扫。
           之前的版本把 resize 也接了同一个处理器 —— 手机 webview 上软键盘
           弹出/收起、地址栏伸缩都是 resize：每一下都把输入框的类全摘掉，
           150ms 后再挂回去 → 输入框在透明/实心之间反复闪。
           resize 走轻路径：缓存不清、类不摘，只重算亮度（跟 1.5s 复核一样）。 */
        var onOrient = function () {
          try {
            sideRootCache = null
            headerRootCache = null
            sideRootMissAt = 0
            headerRootMissAt = 0
            clearTxtTargets()
            setTimeout(function () {
              try { refreshContrast() } catch (e) { /* 忽略 */ }
            }, 150)
          } catch (e) { /* 忽略 */ }
        }
        var onResizeLight = function () {
          try { refreshContrast() } catch (e) { /* 忽略 */ }
        }
        /* v2.16.49：转屏 → 换对应方向的壁纸（debounce 250ms，键盘弹出不动它：
           只有宽高关系真正翻转才换图） */
        var lastPortraitWall = null
        var orientWallTimer = null
        var applyOrientWall = function () {
          try {
            if (!current || !current.__imageOk || current.__videoOk) return
            var portrait = (window.innerHeight || 800) >= (window.innerWidth || 1200)
            /* cw-135：首帧不再「记下方向就 return」—— 那会让第一次转屏白跑一趟；
               现在只在方向真的没变时早退，并且换图后把方向记下来。 */
            if (lastPortraitWall === portrait) return
            lastPortraitWall = portrait
            var bg2 = document.getElementById(BG_ID)
            if (!bg2) return
            var im2 = bg2.querySelector('img')
            var want2 = currentOrientUrl(current)
            if (im2 && want2 && im2.getAttribute('src') !== want2) {
              im2.setAttribute('src', want2)
              scheduleContrast(150)
              wdiag('转屏换壁纸 → ' + want2.slice(-30))
            }
          } catch (eO) { /* 忽略 */ }
        }
        var onOrientWall = function () {
          try {
            if (orientWallTimer) clearTimeout(orientWallTimer)
            orientWallTimer = setTimeout(applyOrientWall, 250)
          } catch (eT) { /* 忽略 */ }
        }
        try { window.addEventListener('orientationchange', onOrientWall) } catch (eOw) {}
        try { window.addEventListener('resize', onOrientWall) } catch (eOw2) {}
        try { document.addEventListener('visibilitychange', function () { if (!document.hidden) scheduleContrast(30) }) } catch (e) { /* 忽略 */ }
        try { window.addEventListener('orientationchange', onOrient) } catch (e) { /* 忽略 */ }
        try { window.addEventListener('resize', onResizeLight) } catch (e) { /* 忽略 */ }
      }
      refreshContrast()
      /* v2.16.30（性能）：静态图的亮度不会自己变，没必要 2.5s 复核一次 ——
         拉到 8s；有视频（画面亮度会变）才用 2.5s 跟手。换图/换配置由
         applyNow → scheduleContrast 立刻触发，不依赖这个定时器。 */
      var tick = (current && current.bgMode === 'video') ? 2500 : 8000
      lumTimer = setInterval(refreshContrast, tick)
    }

    function stopContrast() {
      if (lumTimer) { try { clearInterval(lumTimer) } catch (e) {} lumTimer = null }
      /* cw-137（内存泄漏）：布局失效观察者在这里释放。
         它以前是裸创建、只靠 contrastDoneBound 闸门「只建一次」——
         而那个闸门永不复位，等于整个生命周期只建一次、从不回收；
         teardown / 重新启用后旧实例还挂在 document.body 上持有整块闭包。
         ⚠️ 这里**不要**复位 contrastDoneBound：那道闸守的是 window 上的
         一次性监听，跟着复位会让它每次重新累加。 */
      if (layoutWatch) {
        try { layoutWatch.disconnect() } catch (eLW) { /* 忽略 */ }
        layoutWatch = null
      }
      try { stopChatVisibility() } catch (e) { /* 忽略 */ }
      try { document.documentElement.classList.remove('dsh-cw-offchat') } catch (e) { /* 忽略 */ }
      setBgClass(null)
      setTxtMode(null)
    }

    /* ── CSS ─────────────────────────────────────────────────────────────── */

    /**
     * 生成注入的 CSS。
     *
     * 所有规则都挂在 JS 写上去的 .dsh-cw-dark / .dsh-cw-light 上，
     * 不依赖 DSH 内部的主题标记叫什么名字。
     *
     * 两个层：
     *   #dsh-cw-bg      聊天底图 + 纱   z-index:-2（只有配了图才有）
     *   #dsh-cw-banner  大字横幅        z-index:-1（只有配了横幅才有）
     * "外壳让开"（--dsw-alias-bg-base: transparent）只在"背后有东西要看"时才做。
     */
    function buildCss(cfg) {
      var B = '#' + BG_ID
      var N = '#' + BANNER_ID
      var V = '.dsh-cw-veil'
      var hasImage = !!cfg.__imageOk
      var hasVideo = !!cfg.__videoOk
      var hasVisual = hasImage || hasVideo
      var hasBanner = !!(cfg.banner && String(cfg.banner).trim())
      var L = []

      /* ── 外壳让开：只要"背后有东西要看"（底图 / 视频 / 大字）── */
      if (hasVisual || hasBanner) {
        /* v2.16.46（终解）：不再做「透明↔实底」时序切换 —— 那条路上任何
           空档帧都是黑。html/body 永久垫主题实底，壁纸层永久 opacity:1
           常驻：图片没就位时看到主题底色，就位后壁纸直接盖上来。 */
        /* v2.16.47 修正：实底只垫在 <html> 上 —— body 必须保持透明。
           绘制顺序：html 背景（最底）→ 负 z-index 的壁纸层 → body 背景 →
           body 内容。body 一旦有实底就会把壁纸层盖死（cw-114 全黑崩因）；
           html 实底则是壁纸层之下的永久兜底，空档帧看到的是它，永远不黑。 */
        L.push('html.dsh-cw-light { background: ' + (cfg.fallbackLight || '#f3f4f6') + ' !important; }')
        L.push('html.dsh-cw-dark { background: ' + (cfg.fallbackDark || '#14171c') + ' !important; }')
        L.push('html.dsh-cw-light body, html.dsh-cw-dark body { background: transparent !important; }')
        L.push(B + ', ' + N + ' { opacity: 1; }')
        L.push('html.dsh-cw-light body {')
        L.push('  --dsw-alias-bg-base: transparent;')
        /* v2.16.12：这个变量在 DSH 0.2.2 外壳里被当成整窗底色用（不只是侧栏），
           填 sidebarLight/Dark 会变成覆盖整个壁纸的一层膜。侧栏填充改由
           .dsh-cw-panel-* 类负责，这里必须让外壳真正透明。 */
        L.push('  --dsw-specific-sidebar-fill: transparent !important;')
        L.push('}')
        L.push('html.dsh-cw-dark body {')
        L.push('  --dsw-alias-bg-base: transparent;')
        L.push('  --dsw-specific-sidebar-fill: transparent !important;')
        L.push('}')
        /* ── Windows 右上角：最小化 / 最大化 / 关闭 ────────────────────────
           DSH Desktop 的 preload 在 body 里放一个隐藏 span 探针，用它的
           background-color(--dsw-specific-sidebar-fill) 与 color(--dsw-alias-label-primary)
           通过 IPC 调 Electron 的 titleBarOverlay。我们给外壳换过半透明底色后，
           探针算出的那对颜色可能变成「半透明底色 + 和背景同色的图标」，
           表现就是按钮还在、但白底白图标 / 黑底黑图标。
           这里直接给探针一对固定高对比色，不依赖 DSH token，也不受半透明影响。
           data-dsh-caption 存在时（片头播放中）不生效，保证片头期间标题栏仍是透明的。 */
        L.push('html:not([data-dsh-caption]).dsh-cw-light body>span[style*="dsw-specific-sidebar-fill"],')
        L.push('html:not([data-dsh-caption]).dsh-cw-light body span[style*="dsw-specific-sidebar-fill"] { background-color: #f9fafb !important; color: #0f1115 !important; }')
        L.push('html:not([data-dsh-caption]).dsh-cw-dark body>span[style*="dsw-specific-sidebar-fill"],')
        L.push('html:not([data-dsh-caption]).dsh-cw-dark body span[style*="dsw-specific-sidebar-fill"] { background-color: #1b1b1c !important; color: #f9fafb !important; }')
      }

      /* ── 聊天底图层（最底，z-index:-2）：静态图 / 循环视频 + 纱 ── */
      if (hasVisual) {
        L.push('/* 聊天底图层：最底层、不拦点击 */')
        L.push(B + ' {')
        L.push('  position: fixed; inset: 0; z-index: -2;')
        L.push('  pointer-events: none; overflow: hidden;')
        L.push('}')
        /* v2.16.35：非聊天页（文件/预览/设置等独立页）→ 壁纸层收起、外壳还原实底。
           放在这里是为了和底图层同一条规则块，优先级靠后即可覆盖透明设置。 */
        /* v2.16.38：改成淡入淡出（0.24s），不再硬切 —— 硬切在手机上像闪光 */
        L.push('#' + BG_ID + ', #' + BANNER_ID + ' { transition: opacity .24s ease; }')
        L.push('html.dsh-cw-offchat #' + BG_ID + ', html.dsh-cw-offchat #' + BANNER_ID + ' { opacity: 0 !important; }')
        L.push('html.dsh-cw-light, html.dsh-cw-light body, html.dsh-cw-dark, html.dsh-cw-dark body { transition: background-color .24s ease; }')
        /* cw-135：offchat 兜底 —— 壁纸层收起时必须回落「实底」，绝不是透明。
           旧规则把 html/body 一起刷成 transparent，而 DSH Desktop 的窗口本身
           是透明材质（renderer/assets/window-material.css），于是一旦 offchat
           触发就等于「整窗透视桌面 / 整屏发黑」：
             · 打开设置页 → 除设置窗口外整片全黑；
             · 右侧侧边栏全屏展开 → 窗口偶现全透明；
             · 手机端 → 壁纸被收起后再也没回来（表现为「壁纸不生效」）。
           下面把兜底改成不透明底色，即便这条类被别处点亮，也只会「没有壁纸」，
           不会透出窗口底色。 */
        L.push('html.dsh-cw-offchat.dsh-cw-light, html.dsh-cw-offchat.dsh-cw-light body { background: ' + (cfg.fallbackLight || '#f3f4f6') + ' !important; }')
        L.push('html.dsh-cw-offchat.dsh-cw-dark, html.dsh-cw-offchat.dsh-cw-dark body { background: ' + (cfg.fallbackDark || '#14171c') + ' !important; }')
        L.push('html.dsh-cw-offchat body { --dsw-alias-bg-base: ' + cfg.fallbackDark + '; }')
        L.push('html.dsh-cw-offchat.dsh-cw-light body { --dsw-alias-bg-base: ' + cfg.fallbackLight + '; }')
        L.push('html.dsh-cw-offchat body { --dsw-specific-sidebar-fill: rgba(0,0,0,.04) !important; }')
        L.push('html.dsh-cw-light ' + B + ' { background: ' + cfg.fallbackLight + '; }')
        L.push('html.dsh-cw-dark ' + B + ' { background: ' + cfg.fallbackDark + '; }')
        if (hasImage) {
          L.push(B + ' > img {')
          L.push('  position: absolute; inset: 0;')
          L.push('  width: 100%; height: 100%; display: block;')
          L.push('  object-fit: ' + (cfg.imageFit || 'cover') + '; object-position: center;')
          L.push('}')
          /* v2.16.18（手机适配）：竖屏黑边修复。横图配 contain 在竖屏窗口上下
             会留大片底色；手机上聊天窗口几乎总是竖屏，这里直接在窄窗下强制
             cover 铺满（允许裁切），横屏窗口不受影响，仍按用户的 imageFit。 */
          L.push('@media (max-aspect-ratio: 1/1) {')
          L.push('  ' + B + ' > img { object-fit: cover !important; }')
          L.push('}')
        }
        if (hasVideo) {
          L.push('/* 循环视频：铺满窗口，静音自动循环；在静态图之上、纱之下 */')
          L.push(B + ' > video {')
          L.push('  position: absolute; inset: 0;')
          L.push('  width: 100%; height: 100%; display: block;')
          L.push('  object-fit: cover; object-position: center;')
          L.push('  transition: opacity 300ms ease;')
          L.push('}')
        }
        L.push('/* 纱：底图/视频上的文字靠它撑对比度。浅色压白纱、深色压深纱 */')
        L.push(B + ' > ' + V + ' { position: absolute; inset: 0; }')
        L.push('html.dsh-cw-light ' + B + ' > ' + V + ' { background: linear-gradient(' + cfg.veilLightA + ', ' + cfg.veilLightB + '); }')
        L.push('html.dsh-cw-dark ' + B + ' > ' + V + ' { background: linear-gradient(' + cfg.veilDarkA + ', ' + cfg.veilDarkB + '); }')
      /* v2.13.17：黑白原版素材模式 —— 不染色，直接关掉主题色纱（模糊仍可单独调） */
      L.push('html.dsh-cw-mono ' + B + ' > ' + V + ' { background: transparent !important; }')
        /* v2.13.11 镜头模糊：只模糊纱后面的壁纸/视频，纱上的聊天文字不受影响。
           0 = 不生成规则（完全不动）；100 = 约 24px。 */
        if (Number(cfg.veilBlur) > 0) {
          var blurPx = Math.round(Number(cfg.veilBlur) / 100 * 240) / 10
          L.push(B + ' > ' + V + ' { -webkit-backdrop-filter: blur(' + blurPx + 'px); backdrop-filter: blur(' + blurPx + 'px); }')
        }
        /* v2.13.5：兜底底色跟「壁纸实际亮度」走（后写，优先级更高）。
           v2.13.9：**纱不再跟壁纸亮度走**——纱是用户按外观主题手动调的
           （浅色主题一个滑块、深色主题一个滑块），若这里再按壁纸亮度强塞
           另一种纱，用户拖滑块就会「看起来没反应」。纱只保留上面两条主题规则。 */
        L.push('html.' + BG_DARK + ' ' + B + ' { background: ' + cfg.fallbackDark + '; }')
        L.push('html.' + BG_LIGHT + ' ' + B + ' { background: ' + cfg.fallbackLight + '; }')
        /* 文字自适应：只给聊天区根节点加 class，覆盖文字/边框/卡片 token。
           浅色文字版（暗背景）与深色文字版（亮背景）互斥。 */
        L.push('.' + TXT_LIGHT + ' {')
        L.push('  --dsw-alias-label-primary: #f5f7fa !important;')
        L.push('  --dsw-alias-label-secondary: #d7dbe2 !important;')
        L.push('  --dsw-alias-label-tertiary: #b9bec7 !important;')
        L.push('  --dsw-alias-label-caption: #a8adb6 !important;')
        L.push('  --dsw-alias-label-dimmed: #8e939c !important;')
        L.push('  --dsw-alias-link: #8ec5ff !important;')
        L.push('  --dsw-alias-border-l1: rgba(255,255,255,.18) !important;')
        L.push('  --dsw-alias-border-l2: rgba(255,255,255,.12) !important;')
        L.push('  --dsw-alias-bg-layer-1: rgba(18,20,26,.72) !important;')
        L.push('  --dsw-alias-bg-layer-2: rgba(26,29,36,.78) !important;')
        L.push('  --dsw-alias-bg-overlay: rgba(10,12,17,.85) !important;')
        L.push('}')
        L.push('.' + TXT_DARK + ' {')
        L.push('  --dsw-alias-label-primary: #111418 !important;')
        L.push('  --dsw-alias-label-secondary: #4b5058 !important;')
        L.push('  --dsw-alias-label-tertiary: #6c727b !important;')
        L.push('  --dsw-alias-label-caption: #7b828b !important;')
        L.push('  --dsw-alias-label-dimmed: #8c939c !important;')
        L.push('  --dsw-alias-link: #1668c4 !important;')
        L.push('  --dsw-alias-border-l1: rgba(0,0,0,.14) !important;')
        L.push('  --dsw-alias-border-l2: rgba(0,0,0,.10) !important;')
        L.push('  --dsw-alias-bg-layer-1: rgba(255,255,255,.66) !important;')
        L.push('  --dsw-alias-bg-layer-2: rgba(255,255,255,.78) !important;')
        L.push('  --dsw-alias-bg-overlay: rgba(255,255,255,.86) !important;')
        L.push('}')
        /* v2.13.6：文字兜底色（没走 token 的节点也能继承到正确颜色）
           v2.13.9：可选一层很轻的文字阴影，背景明暗不均/网格极密的区域也能读。
           v2.16.14（#11）：阴影默认关闭，且最多只留 1px 低成本层；
           原来的 0 0 10px 模糊会让每个字多算一遍模糊，长中文段落移动光标明显卡顿。 */
        L.push('.' + TXT_LIGHT + ' { color: #eef2f8 !important;' + (cfg.textShadow === true ? ' text-shadow: 0 1px 2px rgba(0,0,0,.55);' : '') + ' }')
        L.push('.' + TXT_DARK + ' { color: #10141a !important;' + (cfg.textShadow === true ? ' text-shadow: 0 1px 2px rgba(255,255,255,.7);' : '') + ' }')
        /* v2.13.8：侧边栏 / 顶部标题栏只垫一块跟 DSH 外观同深浅的面板。
           不再覆盖它们的文字/图标 token —— 原生按钮在浅色外观下就是浅底深字，
           深色外观下就是深底浅字，硬刷只会刷出白底白图标。 */
        /* v2.16.44：面板透明度由设置滑杆控制（panelOpacity 0~100，默认 72）。
           色相保持跟壁纸亮度走：暗壁纸半透黑、亮壁纸半透白。 */
        var poA = Math.max(0, Math.min(1, (Number(cfg.panelOpacity) == null || isNaN(Number(cfg.panelOpacity)) ? 72 : Number(cfg.panelOpacity)) / 100))
        L.push('.' + PANEL_LIGHT + ' { background-color: rgba(8,11,18,' + poA.toFixed(3) + ') !important; }')
        L.push('.' + PANEL_DARK + ' { background-color: rgba(248,250,253,' + Math.min(1, poA + 0.21).toFixed(3) + ') !important; }')
        /* v2.16.56：整页阅读视图 —— 几乎全实底（0.985），不让聊天文字透上来叠字。
           色相跟壁纸明暗走，和面板一致。 */
        L.push('.' + PAGE_LIGHT + ' { background-color: rgba(10,13,20,0.985) !important; }')
        L.push('.' + PAGE_DARK + ' { background-color: rgba(250,252,255,0.985) !important; }')
        /* v2.16.54：右栏 terminal（xterm.js）底色 —— 若右栏与聊天页共用 web 应用
           则生效：跟随面板浓度；独立层则规则无害。 */
        L.push('.xterm .xterm-viewport, .xterm .xterm-screen { background-color: rgba(8,11,18,' + poA.toFixed(3) + ') !important; }')
        L.push('.xterm-viewport { background-color: rgba(8,11,18,' + poA.toFixed(3) + ') !important; }')
        /* v2.16.26（手机适配）：竖屏毛玻璃。竖屏时侧栏/设置页是透明面板压在
           壁纸上，白字压亮壁纸/黑字压暗壁纸会直接穿透叠字没法看。
           性能口径（proot 手机 webview 实测）：backdrop-filter 压在**常驻**
           面板上（侧栏/标题栏）会跟着壁纸逐帧重算模糊，是持续掉帧的大头 ——
           常驻面板只用更实的底色、不加 blur；blur 只给设置页的分组卡片
           （打开设置时才存在，不参与滚动重绘）。 */
        L.push('@media (max-aspect-ratio: 1/1) {')
        L.push('  .' + PANEL_LIGHT + ' { background-color: rgba(12,15,22,' + Math.min(1, poA + 0.16).toFixed(3) + ') !important; }')
        L.push('  .' + PANEL_DARK + ' { background-color: rgba(248,250,253,' + Math.min(1, poA + 0.22).toFixed(3) + ') !important; }')
        L.push('  .__ss_root .__ss_group { background-color: rgba(16,19,26,.72); -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px); }')
        L.push('  html.dsh-cw-light .__ss_root .__ss_group, html.dsh-cw-dark .__ss_root .__ss_group { color: #eef2f8; }')
        L.push('  .__ss_root .__ss_group .__ss_hint, .__ss_root .__ss_group .__ss_status, .__ss_root .__ss_group .__ss_groupTitle { color: rgba(238,242,248,.72); }')
        L.push('  .__ss_root .__ss_group .__ss_btn { background: rgba(255,255,255,.10); border-color: rgba(255,255,255,.22); color: #eef2f8; }')
        L.push('  .__ss_root .__ss_group .__ss_input, .__ss_root .__ss_group .__ss_select { background: rgba(255,255,255,.08); border-color: rgba(255,255,255,.22); color: #eef2f8; }')
        L.push('}')
        /* v2.16.19（手机适配）：输入框卡片垫半透明底——比侧栏面板更透，
           老版本（≤2.13.11）输入框透出壁纸的手感，同时保住输入文字的可读性。
           壁纸暗 → 半透黑卡；壁纸亮 → 半透白卡。跟壁纸亮度走，不跟外观主题。
           inputOpacity（0~100）由设置面板滑杆控制，默认 55。 */
        var ioA = Math.max(0, Math.min(1, (Number(cfg.inputOpacity) == null || isNaN(Number(cfg.inputOpacity)) ? 55 : Number(cfg.inputOpacity)) / 100))
        /* v2.16.20：输入框外面那些有实底的包装层全部清透明（含背景图），
           否则横屏时外壳重排出的实心容器会把壁纸挡死。 */
        L.push('.' + INPUT_CLEAR + ' { background-color: transparent !important; background-image: none !important; }')
        /* v2.16.25 兜底：从「直接父级」扩到「输入框的 1~4 层祖先」。
           横屏进入时 DSH 的输入区包装深达 3~4 层实底容器，只清直接父级
           不够 —— 外层实底要等 JS findPaintedAncestors 跑完才清，
           中间几百毫秒输入框区域是实心的，用户看到「闪一下才透明」。
           纯 CSS 首帧即透明，JS 之后细化（玻璃层挂谁、要不要毛玻璃）。
           :not() 排除玻璃类防止覆盖半透明底。 */
        /* v2.16.29（性能）：去掉 4 层 `:has(> ... textarea)` 选择器。
           :has() 在任何 DOM 变化时都要重新匹配 body 下的全部元素，流式输出
           每来一个字就是一次样式重算 —— 手机上是明显的持续掉帧来源。
           首帧的"实心闪一下"改由 JS 兜：applyNow 里立刻跑一次对比度复核，
           之后面板/输入框的透明由 INPUT_CLEAR 类负责（逻辑不变）。 */
        if (ioA <= 0) {
          /* 完全透明：不垫底色，只留毛玻璃保文字可读 */
          L.push('.' + INPUT_DARK + ' { background-color: transparent !important; }')
          L.push('.' + INPUT_LIGHT + ' { background-color: transparent !important; }')
        } else {
          L.push('.' + INPUT_DARK + ' { background-color: rgba(10,13,20,' + ioA.toFixed(2) + ') !important; }')
          L.push('.' + INPUT_LIGHT + ' { background-color: rgba(252,250,254,' + ioA.toFixed(2) + ') !important; }')
        }
        /* 行内代码 / 文件名 chip */
        L.push('.' + TXT_LIGHT + ' :not(pre) > code { background: rgba(255,255,255,.16) !important; color: #f3f6fb !important; }')
        L.push('.' + TXT_DARK + ' :not(pre) > code { background: rgba(0,0,0,.07) !important; color: #10141a !important; }')
      }

      if (hasBanner) {
        L.push('/* 大字横幅：铺满窗口的那行字（矢量文字，不是拉伸的图片）*/')
        L.push(N + ' {')
        L.push('  position: fixed; inset: 0; z-index: -1;')
        L.push('  pointer-events: none; overflow: hidden;')
        L.push('  display: flex; align-items: center; justify-content: center;')
        L.push('}')
        L.push(N + ' > span {')
        L.push('  display: block; white-space: nowrap;')
        L.push('  line-height: 1; letter-spacing: 0.02em; font-weight: 800;')
        L.push('  font-family: "Microsoft YaHei", "PingFang SC", "Hiragino Sans GB", "HarmonyOS Sans SC", "Noto Sans SC", system-ui, sans-serif;')
        L.push('}')
        L.push('html.dsh-cw-light ' + N + ' > span { color: rgba(18,20,28, var(--cw-banner-a, ' + (cfg.bannerOpacity == null ? 0.12 : cfg.bannerOpacity) + ')); }')
        L.push('html.dsh-cw-dark ' + N + ' > span { color: rgba(255,255,255, var(--cw-banner-a, ' + (cfg.bannerOpacity == null ? 0.12 : cfg.bannerOpacity) + ')); }')
      }

      return L.join('\n')
    }

    function styleTag() {
      return document.querySelector('style[data-plugin-css="' + TAG_ID + '"]')
    }

    function injectCss(cfg) {
      var existing = styleTag()
      if (existing) existing.remove()
      var tag = document.createElement('style')
      tag.dataset.plugin = 'dsh-chat-wallpaper'
      tag.dataset.pluginCss = TAG_ID
      tag.textContent = buildCss(cfg)
      document.head.appendChild(tag)
    }

    function removeCss() {
      var existing = styleTag()
      if (existing) existing.remove()
    }

    /* ── DOM ─────────────────────────────────────────────────────────────── */

    /** 撤掉聊天底图层（最底那层）*/
    function removeBg() {
      var el = document.getElementById(BG_ID)
      if (el) el.remove()
    }

    /* ── 大字横幅 ────────────────────────────────────────────────────────
       用户要的是"进聊天后一眼看到铺满窗口的大字"。
       聊天消息里的字最大也就十几像素，永远做不到 —— 所以必须做成背景层。
       用**真文字**而不是图片：矢量，放多大都不糊。 */

    var bannerResize = null

    /**
     * 把字号调到"铺满窗口"。
     *
     * 不猜公式（中英混排宽度不一样：中文 1em，拉丁字母约 0.5em）——
     * 而是**量一次**：先把字号设成 100px，量出实际宽度，再按窗口宽度等比放大。
     * 这样对任意长度、任意中英混排的文字都成立。
     */
    function fitBanner() {
      var el = document.getElementById(BANNER_ID)
      if (!el) return
      var span = el.querySelector('span')
      if (!span) return
      try {
        span.style.fontSize = '100px'
        var w = span.getBoundingClientRect().width || span.scrollWidth || 0
        if (!(w > 0)) return                    /* 量不到就先不设，等下一次 resize */
        var vw = (typeof window !== 'undefined' && window.innerWidth) || document.documentElement.clientWidth || 1200
        var size = Math.max(20, Math.floor(100 * (vw * 0.96) / w))
        span.style.fontSize = size + 'px'
      } catch (e) { /* 忽略 */ }
    }

    function mountBanner(cfg) {
      var text = cfg.banner == null ? '' : String(cfg.banner).trim()
      var existing = document.getElementById(BANNER_ID)
      if (!text) { if (existing) existing.remove(); return null }
      if (existing) {
        /* 已经在了：只更新文字/透明度，不重建 */
        var s = existing.querySelector('span')
        if (s) s.textContent = text
        existing.style.setProperty('--cw-banner-a', String(cfg.bannerOpacity == null ? 0.12 : cfg.bannerOpacity))
        fitBanner()
        return existing
      }

      var el = document.createElement('div')
      el.id = BANNER_ID
      el.setAttribute('aria-hidden', 'true')
      el.style.setProperty('--cw-banner-a', String(cfg.bannerOpacity == null ? 0.12 : cfg.bannerOpacity))
      el.appendChild(document.createElement('span')).textContent = text
      /* 同底图：挂 html 级，切会话不拆 */
      var htmlNow2 = document.documentElement || document.body
      htmlNow2.insertBefore(el, htmlNow2.firstChild)

      /* 插进 DOM 之后量一次；窗口尺寸变了再量 */
      requestAnimationFrame(fitBanner)
      if (!bannerResize) {
        bannerResize = function () { fitBanner() }
        try { window.addEventListener('resize', bannerResize) } catch (e) {}
      }
      log('挂载大字横幅', { text: text, size: '按窗口自动' })
      return el
    }

    function removeBanner() {
      var el = document.getElementById(BANNER_ID)
      if (el) el.remove()
      if (bannerResize) {
        try { window.removeEventListener('resize', bannerResize) } catch (e) {}
        bannerResize = null
      }
    }

    /**
     * 聊天底图层：用户自己定的那张图 + 纱。**在最底下。**
     * 有图就挂、没图就什么都不挂；和上面的大字横幅互相独立。
     */
    var visibilityBound = false
    function bindVisibilityPause() {
      if (visibilityBound || typeof document === 'undefined') return
      visibilityBound = true
      try {
        document.addEventListener('visibilitychange', function () {
          var v = document.getElementById(VIDEO_ID)
          if (!v) return
          try {
            if (document.hidden) v.pause()
            else { var p = v.play(); if (p && p.catch) p.catch(function () {}) }
          } catch (e) { /* 忽略 */ }
        })
      } catch (e) { /* 忽略 */ }
    }

    /**
     * 聊天底图层：静态图 / 循环视频 + 纱。**在最底下。**
     * 有图/视频就挂、都没有就什么都不挂；和上面的大字横幅互相独立。
     */
    /* v2.16.49：横竖屏双壁纸。landscapeImage 为空 → 两方向共用主图。 */
    /* v2.16.50：横屏优先内置图（服务端 ?ls=1：用户横屏图 → 内置默认 → 主图）。
       只要有横屏值（含空串 = 服务端内置回落）就切 ?ls=1；纯视频模式除外。 */
    /* cw-135：三处真 bug 一起修 ——
       ① boot() 从来没给 cfg 填 __landscapeImage / __landscapeImageVal，于是
          桌面（宽窗）一走横屏分支就拿到 'builtin'，URL 永远是内置默认图：
          「桌面无论怎么设置都只有一张内置壁纸生效」的根因就在这。
       ② 原逻辑「横屏一律 ?ls=1」（哪怕用户根本没配横屏图），等于把主图选择
          彻底旁路掉；现在只有真配了横屏令牌才切 ls=1，否则老老实实用主图。
       ③ 缓存键带上主图的 basename + mtime，换图后 URL 必变（配合服务端
          no-cache，双保险绕掉 1 小时强缓存）。 */
    function imageTokenOf(cfg) {
      var v = String((cfg && (cfg.__image || '')) || '')
      if (!v) return ''
      try {
        var base = v.split('/').pop() || v.split('\\').pop() || v
        return base
      } catch (e) { return v }
    }

    function landscapeTokenOf(cfg) {
      var v = String((cfg && cfg.__landscapeImage) || '')
      if (!v) return ''
      if (v.indexOf('__') === 0) return v
      try { return v.split('/').pop() || v.split('\\').pop() || v } catch (e) { return v }
    }

    function currentOrientUrl(cfg) {
      try {
        var portrait = (window.innerHeight || 800) >= (window.innerWidth || 1200)
        var lsTok = landscapeTokenOf(cfg)
        if (!portrait && lsTok && cfg.__imageOk && !cfg.__videoOk) {
          return API + '/image?ls=1&v=' + encodeURIComponent(lsTok)
        }
      } catch (e) { /* 忽略 */ }
      /* 主图：带 basename 做缓存键（空 = 内置默认，服务端自己解析） */
      return API + '/image?v=' + encodeURIComponent(imageTokenOf(cfg))
    }

    function mountBg(cfg) {
      if (!cfg.__imageOk && !cfg.__videoOk) return null
      var already = document.getElementById(BG_ID)
      if (already) {
        /* 层已在（换配置/转屏复挂）：只换 src，浏览器缓存即时切换 */
        try {
          var im = already.querySelector('img')
          var want = currentOrientUrl(cfg)
          if (im && want && im.getAttribute('src') !== want) im.setAttribute('src', want)
        } catch (eS) { /* 忽略 */ }
        return already
      }
      var bg = document.createElement('div')
      bg.id = BG_ID
      bg.setAttribute('aria-hidden', 'true')

      if (cfg.__imageOk) {
        var img = document.createElement('img')
        img.alt = ''
        img.setAttribute('aria-hidden', 'true')
        img.addEventListener('error', function () {
          /* cw-135：以前这里是「加载失败 → 直接把 img 从 DOM 里删掉」。
             一次瞬时失败（服务端刚重启、图刚被删、横屏图 404）就等于
             「壁纸永久消失，直到重启 App」——手机端「壁纸不生效」有一部分
             就是这条路径打死的。现在三级兜底：
               ① 横屏图失败 → 立刻退回主图（?v=）；
               ② 主图也失败 → 2s 后重试一次原 URL；
               ③ 仍失败 → 才撤掉 img（保留纱与兜底底色，绝不整窗黑）。 */
          try {
            var srcNow = String(img.getAttribute('src') || '')
            var triedMain = String(img.getAttribute('data-cw-fallback') || '') === '1'
            log('聊天底图加载失败', srcNow.slice(-40), 'fallback=' + triedMain)
            if (!triedMain && srcNow.indexOf('ls=1') !== -1) {
              img.setAttribute('data-cw-fallback', '1')
              img.setAttribute('src', API + '/image?v=' + encodeURIComponent(imageTokenOf(current || {})))
              return
            }
            if (!img.getAttribute('data-cw-retried')) {
              img.setAttribute('data-cw-retried', '1')
              setTimeout(function () {
                try {
                  var again = String(img.getAttribute('src') || '')
                  if (!again) return
                  img.setAttribute('src', again + (again.indexOf('?') >= 0 ? '&' : '?') + 'r=' + Date.now())
                } catch (eR3) { /* 忽略 */ }
              }, 2000)
              return
            }
            if (img.parentNode) img.parentNode.removeChild(img)
          } catch (eE) { /* 忽略 */ }
        })
        img.decoding = 'async'
        img.fetchPriority = 'high'
        /* v2.16.40：URL 不再带时间戳 —— 同一张图走浏览器缓存，切会话重挂时
           不用重新下载 200KB+， instant 显示。 */
        img.src = currentOrientUrl(cfg)
        /* v2.16.46：ready 机制退役。底层常驻实底 + 壁纸层常驻可见，
           图片加载只是自己悄悄完成，不需要任何状态门。 */
        if (img.decode) { try { img.decode().then(function () { scheduleContrast(0) }).catch(function () {}) } catch (eDec) {} }
        img.addEventListener('load', function () { scheduleContrast(0) })
        bg.appendChild(img)
      }

      if (cfg.__videoOk && cfg.__video) {
        var video = document.createElement('video')
        video.id = VIDEO_ID
        video.setAttribute('aria-hidden', 'true')
        video.muted = true
        video.defaultMuted = true
        video.loop = true
        video.autoplay = true
        video.playsInline = true
        video.preload = 'auto'
        video.addEventListener('error', function () {
          log('循环视频加载失败 → 回落静态底图')
          try { if (video.parentNode) video.parentNode.removeChild(video) } catch (e) {}
        })
        video.setAttribute('data-id', cfg.__video.id)
        video.src = withBase(cfg.__video.videoUrl) + (cfg.__video.videoUrl.indexOf('?') >= 0 ? '&' : '?') + 't=' + Date.now()
        bg.appendChild(video)
        try { var p = video.play(); if (p && p.catch) p.catch(function () {}) } catch (e) {}
        bindVisibilityPause()
      }

      var veil = document.createElement('div')
      veil.className = 'dsh-cw-veil'

      bg.appendChild(veil)
      /* v2.16.43（一劳永逸）：挂到 <html> 下而不是 body —— 手机端切会话整块
         替换 body 内容时拆不到它，壁纸从此**始终在线**，不再消失重挂。
         fixed 定位 + z-index:-2 在 html 下同样成立。 */
      var htmlNow = document.documentElement || document.body
      htmlNow.insertBefore(bg, htmlNow.firstChild)
      log('挂载聊天底图层（html 级，会话切换不再拆）', { image: cfg.__imageOk, video: cfg.__videoOk, cached: !!(img && img.complete) })
      return bg
    }

    /* ── 随机轮换（shuffle）──────────────────────────────────────────────── */
    var shuffleTimer = null
    function stopShuffle() {
      if (shuffleTimer) { try { clearInterval(shuffleTimer) } catch (e) {} shuffleTimer = null }
    }
    function startShuffle(cfg) {
      stopShuffle()
      if (!cfg.__videoOk || cfg.videoMode !== 'shuffle') return
      var minutes = Number(cfg.videoShuffleMinutes)
      if (!(minutes > 0)) return          /* 0 = 每次启动随机，host 已随机，无需定时器 */
      var ms = Math.max(1, Math.min(1440, minutes)) * 60000
      shuffleTimer = setInterval(function () {
        fetch(API + '/config', { cache: 'no-store' })
          .then(function (r) { return r.json() })
          .then(function (data) {
            var v = data && data.video && data.video.current
            if (!v) return
            var el = document.getElementById(VIDEO_ID)
            if (!el) return
            if (el.getAttribute('data-id') === v.id) return
            el.setAttribute('data-id', v.id)
            el.style.opacity = '0'
            setTimeout(function () {
              el.src = withBase(v.videoUrl) + (v.videoUrl.indexOf('?') >= 0 ? '&' : '?') + 't=' + Date.now()
              try { var p2 = el.play(); if (p2 && p2.catch) p2.catch(function () {}) } catch (e) {}
              el.style.opacity = '1'
            }, 300)
          })
          .catch(function () { /* 换片失败就继续放当前这段 */ })
      }, ms)
    }

    /* ── 生命周期 ───────────────────────────────────────────────────────── */

    var current = null         // 当前生效的配置
    var observer = null
    var themeClass = null      // 当前写到 <html> 上的主题 class

    /** 把主题判定结果写到 <html> 的 class 上 —— CSS 全部读它，不读 DSH 的标记 */
    function setThemeClass(dark) {
      var next = dark ? 'dsh-cw-dark' : 'dsh-cw-light'
      if (themeClass === next) return
      document.documentElement.classList.remove('dsh-cw-dark', 'dsh-cw-light')
      document.documentElement.classList.add(next)
      themeClass = next
      /* 主题真正变了才让 preload 重测窗口按钮颜色。绝不能挂在 html/body 的
         任意属性变化上——别的插件每次写 :root 变量都会把这里变成死循环
         （v2.16.18 修复：与 dsh-any-background 同开卡死）。 */
      try { if (window.__DSH_CW_SYNC_CAPTION__) window.__DSH_CW_SYNC_CAPTION__() } catch (e) { /* 忽略 */ }
    }

    function applyNow(cfg) {
      current = cfg
      var dark = looksDark()
      setThemeClass(dark)
      /* v2.13.17：黑白（原版素材）模式 → 关掉主题色纱，保留原画面 */
      try { document.documentElement.classList.toggle('dsh-cw-mono', cfg.colorMode === 'mono') } catch (e) { /* 忽略 */ }
      log('套用壁纸', { image: cfg.__image, theme: dark ? 'dark' : 'light' })
      injectCss(cfg)
      mountBg(cfg)            /* 最底：聊天底图（用户自己定的那张，可选）*/
      mountBanner(cfg)        /* 其上：铺满窗口的大字（可选）*/
      /* v2.13.5：先按主题给个初值避免闪一下，再按壁纸实际亮度校正 */
      if (cfg.__imageOk || cfg.__videoOk) {
        setBgClass(dark ? 'dark' : 'light')
        setTxtMode(dark ? 'dark' : 'light')
        startContrast()
        startChatVisibility()      /* v2.16.37：子页开合的快速判定（400ms） */
      } else {
        stopContrast()
        stopChatVisibility()
      }
    }

    /**
     * 撤场：把 CSS / 底图 / 横幅全部收回，页面回到原样（测试清场原语；运行期不再调用）。
     *
     * ★★ 必须同时清掉 `current` 并断开主题观察者 ★★
     * 否则会"复活"：撤场后 current 还留着 → 下一次 html/body 属性变化把观察者叫醒
     * → 它发现"没挂载" → applyNow(current) → 把壁纸重新挂起来 → 无限循环。
     */
    function teardown() {
      current = null
      sideRootCache = null
      headerRootCache = null
      sideRootMissAt = 0
      headerRootMissAt = 0
      stopShuffle()
      stopContrast()
      if (observer) {
        try { observer.disconnect() } catch (e) { /* 忽略 */ }
        observer = null
      }
      /* cw-137（内存泄漏）：两个新增的观察者也必须一起断开 —— 以前只断
         observer，layoutWatch / bgWatch 断了后仍在跑，且它们各自捕获了
         整个 client 作用域的闭包（含缓存与定时器引用），不释放就永远活着。 */
      if (layoutWatch) {
        try { layoutWatch.disconnect() } catch (eLW) { /* 忽略 */ }
        layoutWatch = null
      }
      if (bgWatch) {
        try { bgWatch.disconnect() } catch (eBW) { /* 忽略 */ }
        bgWatch = null
      }
      removeCss()
      removeBg()
      removeBanner()
      try {
        document.documentElement.classList.remove('dsh-cw-dark', 'dsh-cw-light', 'dsh-cw-mono')
        themeClass = null
      } catch (e) { /* 忽略 */ }
    }

    /** 主题变化时只换主题 class（换纱换色）。观察者**只改 class**，绝不挂载/重挂任何层。 */
    function watchTheme(cfg) {
      if (observer || typeof MutationObserver === 'undefined') return
      observer = new MutationObserver(function () {
        if (!current) return
        var dark = looksDark()
        var want = dark ? 'dsh-cw-dark' : 'dsh-cw-light'
        /* v2.16.18：主题没变就直接 return。别在这里写 head/style 或扫全页，
           否则每次任意属性变化都会吵醒别的插件的全局观察者（同开卡死根因）。 */
        if (themeClass === want) return
        log('主题切换 →', dark ? '深色纱' : '白纱')
        setThemeClass(dark)
        /* 外观变了文字 token 也变；壁纸亮度和文字模式可能得跟着重算一次 */
        refreshContrast()
      })
      /* 只盯真正能表示外观的属性；style 等高频写入一律忽略。 */
      /* v2.16.42：手机端切会话会整块替换聊天容器。若壁纸层被顺手拆掉，
         下一帧重挂（用 current 配置，图走缓存，instant）。 */
      if (typeof MutationObserver !== 'undefined' && document.body) {
        try {
          /* cw-137（内存泄漏）：以前每次 watchTheme 都新建一个 bgWatch，
             只有 observer 有 `if (observer) return` 这道闸，bgWatch 没有。
             于是每调一次 watchTheme 就在 body 上多挂一个 childList 观察者，
             全部常驻 —— 切 body 时每个都跑一遍 mountBg。现在先断开旧的。 */
          if (bgWatch) { try { bgWatch.disconnect() } catch (eBW) {} }
          bgWatch = new MutationObserver(function () {
            if (!current) return
            /* cw-128：body 直接子节点被整块替换 = 切模型 / 开新窗口，记时间戳，
               过渡窗口内 chatOnTop 不收壁纸 */
            bodyRebuiltAt = Date.now()
            try {
              if (!document.getElementById(BG_ID)) {
                log('壁纸层丢失（会话切换拆掉了它）→ 重挂')
                mountBg(current)
              }
              if (!document.getElementById(BG_ID)) return
            } catch (eR2) { /* 忽略 */ }
          })
          bgWatch.observe(document.body, { childList: true, subtree: false })
        } catch (eW) { /* 忽略 */ }
      }
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-ds-theme-source', 'data-ds-dark-theme'] })
      if (document.body) observer.observe(document.body, { attributes: true, attributeFilter: ['class', 'data-ds-dark-theme'] })
    }

    /** 调宿主接口，拿 JSON（失败一律返回 null，绝不抛） */
    function api(path, opts) {
      return fetch(API + path, opts)
        .then(function (r) { return r.json() })
        .catch(function (e) { log('设置面板请求失败', path, String(e && e.message)); return null })
    }

    /* ── 启动 ───────────────────────────────────────────────────────────── */

    var booted = false

    /**
     * 自举。**只跑一次** —— 重复自举会重复 fetch + 重复注 CSS，没必要。
     * 需要重新读配置就刷新页面。壁纸不再等开机动画、不再有「解析到视频」这道门：
     * 拿到底图/横幅配置就直接挂上。
     */
    function boot() {
      if (booted) { log('已自举过 → 跳过重复自举（要重读配置请刷新页面）'); return }
      booted = true
      wdiag('boot 开始 build=' + BUILD)
      log('client build ' + BUILD + ' 已加载')
      try {
        fetch(API + '/config', { cache: 'no-store' })
          .then(function (r) { return r.json() })
          .then(function (data) {
            var cfg = data && data.config ? data.config : null
            if (!cfg) { log('拿不到配置，放弃'); return }
            /* 背景图/循环视频：宿主已经解析好了，这里只拿"有没有" */
            cfg.__imageOk = !!data.imageOk
            cfg.__image = data.image
            /* cw-135：横屏壁纸令牌必须在这里也补上 —— 老代码只有「设置页
               保存」那条路径会填 __landscapeImage，boot 不填，于是宽窗口
               （桌面）永远走 ?ls=1 且令牌为空 → 永远内置默认图。 */
            cfg.__landscapeImage = data.landscapeImage || ''
            cfg.__landscapeImageVal = landscapeTokenOf(cfg)
            cfg.__videoOk = !!(data.video && data.video.enabled && data.video.current)
            cfg.__video = data.video && data.video.current ? data.video.current : null
            wdiag('config ok image=' + String(data.imageOk) + ' video=' + String(data.video && data.video.count || 0))
            applyNow(cfg)
            startShuffle(cfg)
            watchTheme(cfg)
          })
          .catch(function (e) { log('请求配置失败，放弃', String(e && e.message)) })
      } catch (e) {
        wdiag('boot 失败: ' + String((e && e.message) || e))
        log('自举失败，放弃（绝不能把宿主带崩）', String(e && e.message))
      }
    }

    /* v2.16.31（排障）：面板发现取证。独立预算 30 条，避免占掉 wdiag 的 10 条。
       只记 tag/class/rect，不记内容 —— 用来确认"右侧面板到底扫到了谁"。 */
    var pdiagSent = 0
    function pdiag(msg) {
      if (pdiagSent >= 30) return
      pdiagSent++
      try {
        fetch(withBase('/dsh-startup/diag'), {
          method: 'POST',
          headers: { 'content-type': 'text/plain' },
          body: 'panel: ' + String(msg).slice(0, 700)
        }).catch(function () { /* 取证失败不影响运行 */ })
      } catch (e) { /* noop */ }
    }
    function descEl(el) {
      if (!el) return 'null'
      try {
        var r = el.getBoundingClientRect()
        var cn = String(el.className || '')
        return el.tagName + '#' + (el.id || '-') + '.' + cn.slice(0, 80) +
          ' @' + Math.round(r.left) + ',' + Math.round(r.top) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)
      } catch (e) { return 'err' }
    }

    /* 壁纸半侧的诊断：回传给 /dsh-startup/diag，最多 10 条。
       "壁纸那半边到底跑没跑" 这个问题，光看控制台是看不到的 —— 落进日志里。 */
    var wdiagSent = 0
    function wdiag(msg) {
      if (wdiagSent >= 10) return
      wdiagSent++
      try {
        fetch(withBase('/dsh-startup/diag'), {
          method: 'POST',
          headers: { 'content-type': 'text/plain' },
          body: 'wall: ' + String(msg).slice(0, 800)
        }).catch(function () { /* 取证失败不影响运行 */ })
      } catch (e) { /* noop */ }
    }

    function apply(ctx) {
      /* 设置页入口：与「启动动画」并列的「聊天背景」（order 27）。 */
      try {
        if (ctx && ctx.slots && typeof ctx.slots.inject === 'function') {
          ctx.slots.inject('settings.section', function () {
            return ctx.slots.register(
              { name: 'settings.section', id: 'chat-wallpaper', order: 27, label: '聊天背景' },
              function () { return cwH(WallpaperPanel, {}) }
            )
          })
          wdiag('settings.section 已注册（聊天背景）')
        } else {
          wdiag('没有 ctx.slots，设置页入口跳过')
        }
      } catch (e) { wdiag('设置节注册失败: ' + String((e && e.message) || e)) }

      if (typeof document === 'undefined') { wdiag('没有 document，放弃自举'); return }
      wdiag('apply: readyState=' + document.readyState)
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot, { once: true })
        /* 保险：DOMContentLoaded 万一在 apply 之前就烧掉了（客户端模块晚于它加载），
           监听器永远不触发，壁纸就整块死掉。2 秒后自己补一次。 */
        setTimeout(function () {
          try { if (!booted) { wdiag('DOMContentLoaded 没等到，强制自举'); boot() } } catch (e) { /* noop */ }
        }, 2000)
      } else {
        boot()
      }
    }

    /* ══ 设置页「聊天背景」面板（React）══════════════════════════════════════
       与「启动动画」并列（order 26 → 27）。数据走宿主自带的 HTTP 接口（/chat-wallpaper/*）。 */
    var cwReact = require('react')
    var cwH = cwReact.createElement
    /* v2.16.3：自绘下拉（跟随设置面板的 3D 平面；原生 <select> 的系统弹层无法被 CSS 变换） */
    function CwSelect(props) {
      var openState = cwReact.useState(false)
      var open = openState[0]
      var setOpen = openState[1]
      var upState = cwReact.useState(false)
      var openUp = upState[0]
      var setOpenUp = upState[1]
      var wrapRef = cwReact.useRef(null)
      var btnRef = cwReact.useRef(null)
      var opts = props.options || []
      var cur = opts.find(function (o) { return String(o[0]) === String(props.value) }) || opts[0] || ['', '']

      function measure() {
        var el = btnRef.current
        if (!el) return
        var r = el.getBoundingClientRect()
        var topLimit = 8
        var bottomLimit = (window.innerHeight || 800) - 8
        var node = el.parentNode
        while (node && node.nodeType === 1 && node !== document.body) {
          var st = window.getComputedStyle(node)
          if (/(auto|scroll)/.test(st.overflowY) && node.clientHeight > 0) {
            var nr = node.getBoundingClientRect()
            topLimit = Math.max(topLimit, nr.top + 2)
            bottomLimit = Math.min(bottomLimit, nr.bottom - 2)
            break
          }
          node = node.parentNode
        }
        var below = bottomLimit - r.bottom
        var above = r.top - topLimit
        var useUp = below < 280 && above > below
        setOpenUp(useUp)
        var maxH = Math.max(120, Math.min(280, (useUp ? above : below) - 8))
        if (wrapRef.current) {
          var menu = wrapRef.current.querySelector('.__ss_selectMenu')
          if (menu) menu.style.maxHeight = maxH + 'px'
        }
      }

      cwReact.useEffect(function () {
        if (!open) return
        measure()
        function onDocDown(e) {
          if (!wrapRef.current) return
          if (!wrapRef.current.contains(e.target)) setOpen(false)
        }
        function onKey(e) {
          if (e.key === 'Escape') {
            setOpen(false)
            try { btnRef.current.focus() } catch (err) {}
          }
        }
        function onScroll(e) {
          if (!wrapRef.current) return
          if (!wrapRef.current.contains(e.target)) setOpen(false)
        }
        document.addEventListener('mousedown', onDocDown, true)
        document.addEventListener('keydown', onKey, true)
        window.addEventListener('scroll', onScroll, true)
        return function () {
          document.removeEventListener('mousedown', onDocDown, true)
          document.removeEventListener('keydown', onKey, true)
          window.removeEventListener('scroll', onScroll, true)
        }
      }, [open])

      return cwH('div', { className: '__ss_selectWrap' + (open ? ' is-open' : ''), ref: wrapRef },
        cwH('button', {
          className: '__ss_select' + (open ? ' is-open' : ''),
          type: 'button',
          ref: btnRef,
          disabled: !!props.disabled,
          'aria-haspopup': 'listbox',
          'aria-expanded': open ? 'true' : 'false',
          onClick: function () { if (!props.disabled) setOpen(!open) }
        },
          cwH('span', { className: '__ss_selectLabel' }, cur[1]),
          cwH('span', { className: '__ss_selectCaret', 'aria-hidden': 'true' }, 'v')
        ),
        open ? cwH('div', { className: '__ss_selectMenu' + (openUp ? ' is-up' : ''), role: 'listbox' },
          opts.map(function (o) {
            var on = String(o[0]) === String(props.value)
            return cwH('button', {
              key: o[0],
              type: 'button',
              role: 'option',
              'aria-selected': on ? 'true' : 'false',
              className: '__ss_selectItem' + (on ? ' is-on' : ''),
              onClick: function () {
                setOpen(false)
                if (on) return
                props.onChange(o[0])
              }
            }, o[1])
          })
        ) : null
      )
    }


    /* 聊天背景面板自己的复选框（Check 组件在启动动画面板的闭包里，这里不能复用）。 */
    function CwCheck(props) {
      return cwH('label', { className: '__ss_check' },
        cwH('input', {
          type: 'checkbox',
          checked: !!props.checked,
          onChange: function (e) { props.onChange(e.target.checked) }
        }),
        cwH('span', { className: '__ss_checkText' },
          cwH('span', null, props.label),
          props.hint ? cwH('span', { className: '__ss_hint' }, props.hint) : null
        )
      )
    }

    /** 把 rgba(...) 里的 alpha 换掉，保留 RGB。 */
    function withAlpha(color, a) {
      var s = String(color || '')
      var m = /^rgba?\(\s*([0-9.]+)\s*,\s*([0-9.]+)\s*,\s*([0-9.]+)\s*(?:,\s*[0-9.]+\s*)?\)$/.exec(s)
      if (!m) return 'rgba(0,0,0,' + Number(a).toFixed(2) + ')'
      return 'rgba(' + m[1] + ',' + m[2] + ',' + m[3] + ',' + Number(a).toFixed(2) + ')'
    }

    function WallpaperPanel() {
      var [data, setData] = cwReact.useState(null)
      var [draft, setDraft] = cwReact.useState(null)
      var [busy, setBusy] = cwReact.useState(false)
      var [error, setError] = cwReact.useState(null)
      var [notice, setNotice] = cwReact.useState(null)
      var [refreshing, setRefreshing] = cwReact.useState(false)

      function load(manual) {
        setError(null)
        if (manual) { setNotice(null); setRefreshing(true) }
        return Promise.all([api('/images'), api('/config', { cache: 'no-store' }), api('/videos')])
          .then(function (arr) {
            var images = arr[0] || {}
            var conf = arr[1] || {}
            var vids = arr[2] || {}
            var cfg = conf.config || {}
            var next = {
              images: images.images || [],
              current: images.current || null,
              imageSource: images.imageSource || '',
              builtinId: images.builtinId || '',
              builtinName: images.builtinName || '',
              dropDir: images.dropDir || '',
              dropDirExists: !!images.dropDirExists,
              veil: images.veil || { light: 0.8, dark: 0.5 },
              banner: cfg.banner || '',
              bannerOpacity: cfg.bannerOpacity == null ? 0.12 : cfg.bannerOpacity,
              veilLightA: cfg.veilLightA || 'rgba(253,250,254,.80)',
              veilLightB: cfg.veilLightB || 'rgba(250,247,253,.68)',
              veilDarkA: cfg.veilDarkA || 'rgba(8,10,16,.74)',
              veilDarkB: cfg.veilDarkB || 'rgba(6,8,14,.62)',
              veilBlur: cfg.veilBlur == null ? 0 : Math.max(0, Math.min(100, Number(cfg.veilBlur) || 0)),
              textShadow: cfg.textShadow === true,
              inputOpacity: cfg.inputOpacity == null ? 55 : Math.max(0, Math.min(100, Number(cfg.inputOpacity) || 0)),
              panelOpacity: cfg.panelOpacity == null ? 72 : Math.max(0, Math.min(100, Number(cfg.panelOpacity) || 0)),
              landscapeImage: conf.landscapeImage || null,
              image: conf.image || null,
              imageFit: cfg.imageFit === 'contain' ? 'contain' : 'cover',
              colorMode: cfg.colorMode === 'mono' ? 'mono' : 'color',
              video: {
                bgMode: vids.bgMode || 'image',
                videoMode: vids.videoMode || 'single',
                selectedId: vids.selectedId || '',
                currentId: vids.currentId || '',
                shuffleMinutes: Number(vids.shuffleMinutes) || 0,
                roots: Array.isArray(vids.roots) ? vids.roots : [],
                items: Array.isArray(vids.items) ? vids.items : []
              }
            }
            setData(next)
            setDraft({ banner: next.banner, bannerOpacity: next.bannerOpacity, dark: looksDark(), newRoot: '', shuffleMin: next.video.shuffleMinutes })
            if (manual) {
              setNotice('已重新读取：图片 ' + next.images.length + ' 张 / 视频 ' + next.video.items.length + ' 个'
                + (next.dropDirExists ? '' : '（丢图目录还不存在，点「打开图片文件夹」会创建）'))
            }
          })
          .catch(function (e) { setError('读取失败：' + String((e && e.message) || e)) })
          .then(function () { if (manual) setRefreshing(false) })
      }
      cwReact.useEffect(function () { load() }, [])

      function apply(patch, full) {
        setBusy(true); setNotice(null); setError(null)
        return api('/set', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(patch)
        })
          .then(function (r) {
            if (!r || !r.ok) throw new Error((r && r.error) || '写入失败')
            return api('/config', { cache: 'no-store' })
          })
          .then(function (conf) {
            var cfg = conf && conf.config ? conf.config : null
            if (!cfg) return null
            cfg.__imageOk = !!conf.imageOk
            /* v2.16.49：横屏专属壁纸存在性（无则两方向共用主图） */
            cfg.__landscapeImage = conf.landscapeImage || ''
            /* v2.16.51：缓存键 —— 内置哨兵原样，文件取 basename
               cw-135：统一走 landscapeTokenOf，避免两条路径算出两种键。 */
            cfg.__landscapeImageVal = landscapeTokenOf(cfg)
            cfg.__image = conf.image
            cfg.__videoOk = !!(conf.video && conf.video.enabled && conf.video.current)
            cfg.__video = conf.video && conf.video.current ? conf.video.current : null
            if (full) { removeBg(); removeCss(); applyNow(cfg) }
            else { current = cfg; injectCss(cfg) }
            if (full) startShuffle(cfg)
            setNotice('已保存并生效')
            return load()
          })
          .catch(function (e) { setError('保存失败：' + String((e && e.message) || e)) })
          .then(function () { setBusy(false) })
      }

      function postVideos(payload) {
        return api('/videos/roots', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) })
      }
      function deleteVideo(item) {
        var ok = true
        try { ok = window.confirm('删除视频「' + item.title + '」？\n\n' + (item.kind === 'project' ? '这是壁纸引擎项目，会删除整个文件夹（含 project.json、预览图和视频文件），无法恢复。' : '会删除这个视频文件，无法恢复。')) } catch (e) { ok = true }
        if (!ok) return
        setBusy(true); setNotice(null); setError(null)
        api('/videos/delete', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: item.id }) })
          .then(function (r) { if (!r || !r.ok) throw new Error((r && r.error) || '删除失败'); return load() })
          .then(function () { setNotice('已删除视频「' + item.title + '」') })
          .catch(function (e) { setError('删除视频失败：' + String((e && e.message) || e)) })
          .then(function () { setBusy(false) })
      }
      function addVideoRoot() {
        var p = String(draft.newRoot || '').trim()
        if (!p) { setNotice('先在输入框里填一个目录路径'); return }
        setBusy(true); setNotice(null); setError(null)
        postVideos({ action: 'add', path: p })
          .then(function (r) { if (!r || !r.ok) throw new Error((r && r.error) || '添加失败'); return load() })
          .then(function () { setNotice('已添加视频目录') })
          .catch(function (e) { setError('添加目录失败：' + String((e && e.message) || e)) })
          .then(function () { setBusy(false) })
      }
      function rootAction(action, root) {
        setBusy(true); setNotice(null); setError(null)
        postVideos({ action: action, path: root.path })
          .then(function (r) { if (!r || !r.ok) throw new Error((r && r.error) || '操作失败'); return load() })
          .then(function () { setNotice(action === 'remove' ? '已移除视频目录（文件不会被删）' : '已打开目录') })
          .catch(function (e) { setError('目录操作失败：' + String((e && e.message) || e)) })
          .then(function () { setBusy(false) })
      }

      if (!data || !draft) return cwH('div', { className: '__ss_root' }, '读取中…')

      var dark = !!draft.dark
      var veilNow = dark ? data.veilDarkA : data.veilLightA
      var veilAlpha = dark ? data.veil.dark : data.veil.light

      var thumb = function (im) {
        var selected = im.builtin
          ? (im.builtinId ? data.builtinId === im.builtinId : (im.selected != null ? im.selected : data.imageSource === 'builtin'))
          : (data.current && data.current.split(/[\\/]/).pop() === im.name)
        return cwH('button', {
          key: im.name,
          type: 'button',
          title: im.builtin ? ('内置背景：' + im.name + '（随插件安装；删不掉）') : (im.name + ' · ' + im.sizeKB + ' KB · ' + im.mtime),
          disabled: busy,
          onClick: function () { apply({ image: im.builtin ? (im.builtinId || BUILTIN_IMAGE_ID) : im.name }, true) },
          style: {
            position: 'relative', padding: 0, border: '2px solid ' + (selected ? 'var(--dsw-alias-state-business-primary,#3964fe)' : 'var(--dsw-alias-border-l2)'),
            borderRadius: 8, background: 'var(--dsw-alias-bg-layer-3)', cursor: 'pointer', overflow: 'hidden', width: 132, height: 76
          }
        },
          cwH('img', { src: withBase(im.url), alt: '', style: { width: '100%', height: '100%', objectFit: 'cover', display: 'block' } }),
          cwH('span', {
            style: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: '2px 4px', fontSize: 10, background: 'rgba(0,0,0,.55)', color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }
          }, im.name),
          !im.builtin && cwH('span', {
            key: 'del',
            title: '删除这张图',
            onClick: function (ev) {
              ev.stopPropagation()
              if (!window.confirm('删除「' + im.name + '」？文件会被删掉，无法恢复。')) return
              setBusy(true); setNotice(null); setError(null)
              api('/images/delete', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: im.name }) })
                .then(function (j) {
                  if (j && j.ok) { setNotice('已删除「' + im.name + '」' + (j.fellBack ? '，背景已回落内置默认图' : '')); return apply({ image: '__default__' }, true).then(function () { return load(true) }) }
                  setError('删除失败：' + ((j && j.error) || '宿主没有返回'))
                })
                .catch(function (e) { setError('删除失败：' + String((e && e.message) || e)) })
                .then(function () { setBusy(false) })
            },
            style: { position: 'absolute', top: 2, right: 2, width: 22, height: 22, lineHeight: '20px', textAlign: 'center', borderRadius: '50%', background: 'rgba(0,0,0,.6)', color: '#fff', fontSize: 13, cursor: 'pointer' }
          }, '×')
        )
      }

      return cwH('div', { className: '__ss_root' },
        cwH('div', { className: '__ss_group' },
          cwH('div', { className: '__ss_groupTitle' }, '当前状态'),
          cwH('div', { className: '__ss_hint' },
            '背景图：' + (data.imageSource === 'builtin'
              ? (data.builtinName || '默认背景（内置）')
              : (data.image ? data.image.split(/[\\/]/).pop() : '（没有背景图，使用 DSH 默认底色）')),
            cwH('br'),
            '循环视频：' + (data.video && data.video.items.length ? ('已扫描 ' + data.video.items.length + ' 段' + (data.video.bgMode === 'video' && data.video.currentId ? '，正在播放' : '，未启用')) : '（视频目录里还没有视频）'),
            cwH('br'),
            '丢图目录：' + (data.dropDir || '（尚未创建，点「打开图片文件夹」会自动创建）')
          ),
          cwH('div', { className: '__ss_row' },
            cwH('button', {
              className: '__ss_btn', type: 'button', disabled: busy,
              onClick: function () {
                setNotice(null); setError(null)
                api('/open-dir', { method: 'POST' }).then(function (j) {
                  if (j && j.ok) setNotice('已打开图片文件夹：' + (j.opened || data.dropDir))
                  else setError('打开图片文件夹失败：' + ((j && j.error) || '宿主没有返回'))
                })
              }
            }, '打开图片文件夹'),
            cwH('button', { className: '__ss_btn', type: 'button', disabled: busy || refreshing, onClick: function () { load(true) } }, refreshing ? '刷新中…' : '刷新')
          )
        ),

        cwH('div', { className: '__ss_group' },
          cwH('div', { className: '__ss_groupTitle' }, '背景图'),
          cwH('div', { className: '__ss_hint' }, '点一下立刻换。前两张是插件自带的内置背景（默认 / 黑发雪夜战术少女），开箱就有；把图丢进上面的目录也会出现在这里，按修改时间取最新那张。'),
          data.images.length
            ? cwH('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 8 } }, data.images.map(thumb))
            : cwH('div', { className: '__ss_hint' }, '目录里还没有图。点「打开图片文件夹」，把 jpg / png / webp 丢进去，再点刷新。只扫描这一层，子文件夹里的不算（支持 jpg/png/webp/gif/avif/bmp）。'),
          cwH('div', { className: '__ss_row', style: { marginTop: 8 } },
            cwH('span', { className: '__ss_status' }, '图片适配'),
            cwH(CwSelect, { value: data.imageFit, disabled: busy, options: [['cover', '铺满窗口（裁切多余部分）'], ['contain', '完整显示（不裁切，留底色边）']], onChange: function (v) { apply({ imageFit: v }, true) } })
          ),
          cwH('div', { className: '__ss_row' },
            cwH('button', { className: '__ss_btn', type: 'button', disabled: busy, onClick: function () { apply({ image: NO_IMAGE_ID }, true) } }, '不用背景图'),
            /* v2.16.18（手机适配）：手机上没有文件管理器可往丢图目录丢图，
               用系统文件选择器（相册/下载都能选）直接上传。 */
            cwH('input', {
              id: 'dsh-cw-upload-input', type: 'file', accept: 'image/*',
              style: { display: 'none' },
              onChange: function (ev) {
                var file = ev.target.files && ev.target.files[0]
                ev.target.value = ''
                if (!file) return
                setNotice(null); setError(null)
                /* 回归历史模式（music/upload 同款）：文件名放 URL query
                   （URL 原生支持 UTF-8 编码），不放 HTTP 头（头只允许
                   ISO-8859-1，中文名直接抛错）。 */
                fetch(API + '/upload-image?name=' + encodeURIComponent(file.name || 'wallpaper-upload.jpg'), {
                  method: 'POST',
                  headers: { 'content-type': 'application/octet-stream' },
                  body: file
                }).then(function (r) { return r.json() }).then(function (j) {
                  if (j && j.ok) {
                    setNotice('已导入背景图：' + (j.name || '') + '，正在启用…')
                    return apply({ image: j.name }, true)
                  }
                  setError('上传失败：' + ((j && j.error) || '宿主没有返回'))
                }).catch(function (e) {
                  setError('上传失败：' + String((e && e.message) || e))
                })
              }
            }),
            cwH('button', {
              className: '__ss_btn', type: 'button', disabled: busy,
              onClick: function () { var el = document.getElementById('dsh-cw-upload-input'); if (el) el.click() }
            }, '从手机选图')
          ),
          /* v2.16.49：横屏专属壁纸 —— 横屏时自动换这张，竖屏用上面的主图 */
          cwH('div', { style: { marginTop: 10, fontWeight: 600 } }, '横屏壁纸（可选）'),
          cwH('div', { className: '__ss_hint' },
            '转横屏时自动加载这张图，竖屏用上面的主图。留空 = 横屏自动用内置默认背景。'),
          cwH('div', { className: '__ss_row' },
            cwH('span', { className: '__ss_status' },
              data.landscapeImage
                ? (String(data.landscapeImage).indexOf('__') === 0 ? '横屏内置图' : '当前横屏图：' + String(data.landscapeImage).split(/[\\/]/).pop())
                : '未设置（横屏用内置默认背景）'),
            cwH('input', {
              id: 'dsh-cw-upload-landscape', type: 'file', accept: 'image/*',
              style: { display: 'none' },
              onChange: function (ev) {
                var file = ev.target.files && ev.target.files[0]
                ev.target.value = ''
                if (!file) return
                setNotice(null); setError(null)
                fetch(API + '/upload-image?name=' + encodeURIComponent(file.name || 'wallpaper-landscape.jpg'), {
                  method: 'POST',
                  headers: { 'content-type': 'application/octet-stream' },
                  body: file
                }).then(function (r) { return r.json() }).then(function (j) {
                  if (j && j.ok) {
                    setNotice('已导入横屏图：' + (j.name || '') + '，正在启用…')
                    return apply({ landscapeImage: j.name }, true)
                  }
                  setError('上传失败：' + ((j && j.error) || '宿主没有返回'))
                }).catch(function (e) {
                  setError('上传失败：' + String((e && e.message) || e))
                })
              }
            }),
            cwH('button', {
              className: '__ss_btn', type: 'button', disabled: busy,
              onClick: function () { var el = document.getElementById('dsh-cw-upload-landscape'); if (el) el.click() }
            }, '从手机选横屏图'),
            data.landscapeImage
              ? cwH('button', {
                  className: '__ss_btn', type: 'button', disabled: busy,
                  onClick: function () { apply({ landscapeImage: '' }, true) }
                }, '清除（横屏用内置图）')
              : null
          )
        ),

        cwH('div', { className: '__ss_group' },
          cwH('div', { className: '__ss_groupTitle' }, '循环视频'),
          cwH('div', { className: '__ss_hint' },
            '默认静音、自动循环、铺满窗口。视频只读取本机目录、不会上传；支持壁纸引擎项目文件夹（自动读取 project.json 的标题/预览图）。'
          ),
          cwH('div', { className: '__ss_row', style: { marginTop: 8 } },
            cwH('span', { className: '__ss_status' }, '背景类型'),
            cwH(CwSelect, { value: data.video.bgMode, disabled: busy, options: [['image', '静态底图'], ['video', '循环视频']], onChange: function (v) { apply({ bgMode: v }, true) } }),
            cwH('span', { className: '__ss_status', style: { marginLeft: 16 } }, '播放模式'),
            cwH(CwSelect, { value: data.video.videoMode, disabled: busy, options: [['single', '手动选择'], ['shuffle', '随机轮换']], onChange: function (v) { apply({ videoMode: v }, true) } })
          ),
          cwH('div', { className: '__ss_row', style: { marginTop: 8 } },
            cwH('span', { className: '__ss_status' }, '色彩模式'),
            cwH(CwSelect, { value: data.colorMode, disabled: busy, options: [['color', '彩色（默认）'], ['mono', '黑白（原版素材，不染色）']], onChange: function (v) { apply({ colorMode: v }, true) } })
          ),
          cwH('div', { className: '__ss_hint' }, '黑白模式会关掉主题色纱、保留原画面颜色，适合本身就是黑白的动态壁纸；彩色模式不做任何调色。'),
          data.video.videoMode === 'shuffle'
            ? cwH('div', { className: '__ss_row' },
                cwH('span', { className: '__ss_status' }, '轮换间隔（分钟，0 = 每次启动随机）'),
                cwH('input', {
                  className: '__ss_input', type: 'number', min: 0, max: 1440, value: draft.shuffleMin, disabled: busy,
                  style: { width: 96 },
                  onChange: function (ev) { var d = Object.assign({}, draft); d.shuffleMin = ev.target.value; setDraft(d) }
                }),
                cwH('button', {
                  className: '__ss_btn', type: 'button', disabled: busy,
                  onClick: function () { apply({ videoShuffleMinutes: Math.max(0, Math.min(1440, Math.round(Number(draft.shuffleMin) || 0))) }, false) }
                }, '保存间隔')
              )
            : null,
          cwH('div', { className: '__ss_hint', style: { marginTop: 8, fontWeight: 600 } }, '视频目录（可添加自定义目录，避免占满某个分区）'),
          (data.video.roots || []).map(function (root) {
            return cwH('div', { key: root.path, className: '__ss_row', style: { marginTop: 4 } },
              cwH('span', { className: '__ss_status', style: { flex: '1 1 auto', textAlign: 'left', wordBreak: 'break-all' } }, root.path + (root.exists ? '' : '（不存在）')),
              cwH('button', { className: '__ss_btn', type: 'button', disabled: busy, onClick: function () { rootAction('open', root) } }, '打开'),
              root.removable
                ? cwH('button', { className: '__ss_btn', type: 'button', disabled: busy, onClick: function () { rootAction('remove', root) } }, '移除')
                : cwH('span', { className: '__ss_hint' }, '默认目录')
            )
          }),
          cwH('div', { className: '__ss_row', style: { marginTop: 6 } },
            cwH('input', {
              className: '__ss_input', type: 'text', placeholder: '例如 D:\wallpapers\loops', value: draft.newRoot, disabled: busy,
              style: { flex: '1 1 260px' },
              onChange: function (ev) { var d = Object.assign({}, draft); d.newRoot = ev.target.value; setDraft(d) }
            }),
            cwH('button', { className: '__ss_btn', type: 'button', disabled: busy, onClick: function () { addVideoRoot() } }, '添加目录')
          ),
          cwH('div', { className: '__ss_hint', style: { marginTop: 8, fontWeight: 600 } }, '视频列表（' + data.video.items.length + '）'),
          data.video.items.length
            ? cwH('div', null, data.video.items.map(function (it) {
                return cwH('div', { key: it.id, className: '__ss_row', style: { marginTop: 6, alignItems: 'center', gap: 10 } },
                  it.previewUrl
                    ? cwH('img', { src: withBase(it.previewUrl), alt: '', style: { width: 96, height: 54, objectFit: 'cover', borderRadius: 6, flex: '0 0 auto' } })
                    : cwH('div', { style: { width: 96, height: 54, borderRadius: 6, background: 'rgba(127,127,127,.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: '0 0 auto' } }, '🎬'),
                  cwH('div', { style: { flex: '1 1 auto', minWidth: 0 } },
                    cwH('div', { style: { fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, it.title + (it.kind === 'project' ? '（壁纸引擎）' : '')),
                    cwH('div', { className: '__ss_hint', style: { marginTop: 2 } }, it.folder + ' · ' + it.sizeMB + ' MB' + (it.id === data.video.currentId ? ' · 正在播放' : ''))
                  ),
                  cwH('button', { className: '__ss_btn', type: 'button', disabled: busy, onClick: function () { apply({ videoId: it.id, bgMode: 'video' }, true) } }, it.id === data.video.currentId ? '重播' : '使用'),
                  cwH('button', { className: '__ss_btn', type: 'button', disabled: busy, onClick: function () { deleteVideo(it) } }, '删除')
                )
              }))
            : cwH('div', { className: '__ss_hint' }, '还没有视频。把 mp4/webm 或壁纸引擎的项目文件夹放进上面的目录，再点下方「刷新」。'),
          cwH('div', { className: '__ss_row', style: { marginTop: 8 } },
            cwH('button', { className: '__ss_btn', type: 'button', disabled: busy || !(data.video.roots && data.video.roots.length), onClick: function () { if (data.video.roots && data.video.roots.length) rootAction('open', data.video.roots[0]) } }, '打开视频文件夹'),
            cwH('button', { className: '__ss_btn', type: 'button', disabled: busy || refreshing, onClick: function () { load(true) } }, refreshing ? '刷新中…' : '刷新')
          )
        ),

        cwH('div', { className: '__ss_group' },
          cwH('div', { className: '__ss_groupTitle' }, '纱的浓度（' + (dark ? '深色主题' : '浅色主题') + '）'),
          cwH('div', { className: '__ss_hint' }, '盖在背景图上的那层纱，越浓字越清楚、背景越淡。'),
          cwH('div', { className: '__ss_row' },
            cwH('input', {
              type: 'range', min: 0, max: 100, step: 1,
              value: Math.round(veilAlpha * 100), disabled: busy,
              style: { flex: 1 },
              onChange: function (ev) {
                var v = Number(ev.target.value) / 100
                var patch = {}
                /* 滑块是“整体强度”，两端一起缩放；否则只改 A，0% 仍会剩 B 的半层纱。
                   基准取默认渐变（浅 .80/.68，深 .74/.62）：80% 保持默认观感，0% 两端全透明。 */
                var BASE = dark ? { a: 0.74, b: 0.62 } : { a: 0.80, b: 0.68 }
                var k = BASE.a > 0 ? v / BASE.a : 0
                patch[dark ? 'veilDarkA' : 'veilLightA'] = withAlpha(veilNow, Math.min(1, BASE.a * k))
                patch[dark ? 'veilDarkB' : 'veilLightB'] = withAlpha(dark ? data.veilDarkB : data.veilLightB, Math.min(1, BASE.b * k))
                apply(patch, false)
                var d = Object.assign({}, data); d.veil[dark ? 'dark' : 'light'] = v; setData(d)
              }
            }),
            cwH('span', { className: '__ss_status' }, Math.round(veilAlpha * 100) + '%')
          ),
          cwH('div', { style: { marginTop: 10, fontWeight: 600 } }, '镜头模糊'),
          cwH('div', { className: '__ss_hint' }, '让背景图/视频变模糊，聊天文字保持清晰。0 = 完全不模糊，100 = 最模糊。'),
          cwH('div', { className: '__ss_row' },
            cwH('input', {
              type: 'range', min: 0, max: 100, step: 5,
              value: Math.round(data.veilBlur), disabled: busy,
              style: { flex: 1 },
              onChange: function (ev) {
                var v = Number(ev.target.value)
                apply({ veilBlur: v }, false)
                var d = Object.assign({}, data); d.veilBlur = v; setData(d)
              }
            }),
            cwH('span', { className: '__ss_status' }, Math.round(data.veilBlur) + '%')
          ),
          cwH('div', { style: { marginTop: 12 } },
            cwH(CwCheck, {
              checked: data.textShadow === true,
              label: '文字阴影',
              hint: '增强可读性；长文本输入卡顿可关闭。默认关闭。',
              onChange: function (v) {
                apply({ textShadow: !!v }, false)
                var d = Object.assign({}, data); d.textShadow = !!v; setData(d)
              }
            })
          ),
          cwH('div', { style: { marginTop: 12, fontWeight: 600 } }, '输入框透明度'),
          cwH('div', { className: '__ss_hint' }, '0 = 完全透明（壁纸直接透出）；100 = 不透明（挡住壁纸）。默认 55。'),
          cwH('div', { className: '__ss_row' },
            cwH('input', {
              type: 'range', min: 0, max: 100, step: 5,
              value: Math.round(data.inputOpacity == null ? 55 : data.inputOpacity), disabled: busy,
              style: { flex: 1 },
              onChange: function (ev) {
                var v = Number(ev.target.value)
                apply({ inputOpacity: v }, false)
                var d = Object.assign({}, data); d.inputOpacity = v; setData(d)
              }
            }),
            cwH('span', { className: '__ss_status' }, Math.round(data.inputOpacity == null ? 55 : data.inputOpacity) + '%')
          )
        ),

        cwH('div', { className: '__ss_group' },
          cwH('div', { style: { marginTop: 12, fontWeight: 600 } }, '侧栏/面板透明度'),
          cwH('div', { className: '__ss_hint' }, '左侧抽屉和右侧整页的面板底。0 = 完全透明；100 = 不透明。默认 72。'),
          cwH('div', { className: '__ss_row' },
            cwH('input', {
              type: 'range', min: 0, max: 100, step: 5,
              value: Math.round(data.panelOpacity == null ? 72 : data.panelOpacity), disabled: busy,
              style: { flex: 1 },
              onChange: function (ev) {
                var v = Number(ev.target.value)
                apply({ panelOpacity: v }, false)
                var d = Object.assign({}, data); d.panelOpacity = v; setData(d)
              }
            }),
            cwH('span', { className: '__ss_status' }, Math.round(data.panelOpacity == null ? 72 : data.panelOpacity) + '%')
          )
        ),

        cwH('div', { className: '__ss_group' },
          cwH('div', { className: '__ss_groupTitle' }, '大字横幅'),
          cwH('div', { className: '__ss_hint' }, '铺满窗口的一行字（矢量文字，不会糊）。留空 = 不要横幅。'),
          cwH('input', {
            className: '__ss_input', type: 'text', value: draft.banner, disabled: busy,
            placeholder: '例如：DEEPSEEK HARNESS',
            onChange: function (ev) { var d = Object.assign({}, draft); d.banner = ev.target.value; setDraft(d) }
          }),
          cwH('div', { className: '__ss_row' },
            cwH('input', {
              type: 'range', min: 0, max: 40, step: 1, value: Math.round(draft.bannerOpacity * 100), disabled: busy,
              style: { flex: 1 },
              onChange: function (ev) { var d = Object.assign({}, draft); d.bannerOpacity = Number(ev.target.value) / 100; setDraft(d) }
            }),
            cwH('span', { className: '__ss_status' }, Math.round(draft.bannerOpacity * 100) + '%')
          )
        ),

        cwH('div', { className: '__ss_actions' },
          cwH('button', {
            className: '__ss_btn __ss_btnPrimary', type: 'button', disabled: busy,
            onClick: function () { apply({ banner: draft.banner, bannerOpacity: draft.bannerOpacity }, true) }
          }, busy ? '保存中…' : '保存'),
          error ? cwH('span', { className: '__ss_err' }, error) : null,
          notice ? cwH('span', { className: '__ss_ok' }, notice) : null
        )
      )
    }

    exports.apply = apply
    exports.inject = []       // 不需要任何客户端服务

    /* 测试钩子：只给 node:vm 冒烟测试用，不参与运行时逻辑。
       有了它们就能在不启动 DSH 的情况下验证 CSS 生成、主题判定、挂载/撤场。 */
    exports.__buildCss = buildCss
    exports.__looksDark = looksDark
    exports.__markerSaysDark = markerSaysDark
    exports.__tokenSaysDark = tokenSaysDark
    exports.__TAG_ID = TAG_ID
    exports.__BG_ID = BG_ID
    exports.__BANNER_ID = BANNER_ID
    exports.__VIDEO_ID = VIDEO_ID
    exports.__startShuffle = startShuffle
    exports.__stopShuffle = stopShuffle
    exports.__THEME_CLASSES = ['dsh-cw-dark', 'dsh-cw-light']
    exports.__BG_CLASSES = [BG_DARK, BG_LIGHT]
    exports.__TEXT_CLASSES = [TXT_DARK, TXT_LIGHT]
    exports.__PANEL_CLASSES = [PANEL_DARK, PANEL_LIGHT, PAGE_DARK, PAGE_LIGHT]
    exports.__findChatRoot = findChatRoot
    exports.__findSidebarRoot = findSidebarRoot
    exports.__findHeaderRoot = findHeaderRoot
    exports.__findComposer = findComposer
    exports.__findInputBox = findInputBox
    exports.__setTxtMode = setTxtMode
    exports.__resetLum = function () { measuredLum = null }
    exports.__mountBg = mountBg
    exports.__mountBanner = mountBanner
    exports.__fitBanner = fitBanner
    exports.__applyNow = applyNow
    exports.__watchTheme = watchTheme
    exports.__teardown = teardown
    exports.__hasCurrent = function () { return !!current }
    exports.__BUILD = BUILD

    return module.exports
    })()

    /* 测试钩子：两半的 __* 全量合并（两套冒烟测试的唯一入口） */
    Object.assign(module.exports, __wallHalf, __bootHalf)

    /* 受管入口：ModuleLoader 只会调这一个 apply。
       壁纸半侧先起（它只碰 DOM + HTTP，不依赖 slots），坏了也不能影响开机动画；
       开机动画半侧最后起，它的 inject: [slots] 是设置页要的契约。 */
    module.exports.apply = function (ctx) {
      try { __wallHalf.apply(ctx) } catch (e) {
        try { console.warn("[dsh-boot-suite] 聊天壁纸半侧启动失败，已跳过：", String((e && e.message) || e)) } catch (e2) { /* noop */ }
      }
      return __bootHalf.apply(ctx)
    }
    module.exports.inject = __bootHalf.inject

    /* 反代前缀测试钩子（test/smoke-prefix.mjs） */
    module.exports.__mountPrefix = mountPrefix
    module.exports.__withBase = withBase

    return module.exports
  }
})

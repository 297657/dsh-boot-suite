/**
 * 真 HTTP 冒烟：起一个最小 http server，把 host-wallpaper 的路由挂上去，
 * 用真实 fetch 走完整链路（含 createReadStream → res.pipe）。
 *
 * cw-137：本测试**自造夹具**，不依赖用户机器上恰好有什么图。
 * 早先它硬编码了某台机器里的真实文件名（20261124130710_141Aicy.jpeg），
 * 换了机器/清过 ~/.dsh 之后就会误报 3 项失败 —— 测试不许依赖环境。
 */
import { createServer } from 'node:http'
import { mkdirSync, cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { homedir, tmpdir } from 'node:os'

const REAL = process.env.DSH_HOME ?? join(homedir(), '.dsh')
const TMP = join(tmpdir(), 'cw-http-' + Date.now())
const DROP = join(TMP, 'chat-wallpaper')
mkdirSync(DROP, { recursive: true })
/* 复制真实用户的图（如果有）—— 但从下面开始不再假设它存在 */
if (existsSync(join(REAL, 'chat-wallpaper'))) {
  try { cpSync(join(REAL, 'chat-wallpaper'), DROP, { recursive: true }) } catch { /* 忽略 */ }
}
if (existsSync(join(REAL, 'chat-wallpaper.json'))) {
  try { cpSync(join(REAL, 'chat-wallpaper.json'), join(TMP, 'chat-wallpaper.json')) } catch { /* 忽略 */ }
}
process.env.DSH_HOME = TMP

/* ── 自造夹具：一张 2×2 的合法 PNG，够大（>4KB 门槛）+ 合法 MIME ── */
const FIXTURE_NAME = 'zz-fixture-user-wallpaper.png'
const FIXTURE_PATH = join(DROP, FIXTURE_NAME)
{
  /* 手工拼一个 PNG：签名 + IHDR + IDAT(粉噪声) + IEND。
     不引第三方库；用足够多的 IDAT 行把体积撑过 listImages 的 4KB 门槛。 */
  const zlib = await import('node:zlib')
  const crcTable = (() => {
    const t = new Int32Array(256)
    for (let n = 0; n < 256; n++) {
      let c = n
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
      t[n] = c
    }
    return t
  })()
  const crc32 = (buf) => {
    let c = 0xffffffff
    for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8)
    return (c ^ 0xffffffff) >>> 0
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
    const td = Buffer.concat([Buffer.from(type, 'ascii'), data])
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td))
    return Buffer.concat([len, td, crc])
  }
  const W = 64, H = 64
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4)
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0
  const raw = Buffer.alloc(H * (1 + W * 3))
  for (let y = 0; y < H; y++) {
    const off = y * (1 + W * 3)
    raw[off] = 0
    for (let x = 0; x < W; x++) {
      const p = off + 1 + x * 3
      raw[p] = (x * 4) & 0xff; raw[p + 1] = (y * 4) & 0xff; raw[p + 2] = 0x80
    }
  }
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ])
  /* listImages 丢弃 <=4KB 的文件：塞一段无害的尾部注释块把它撑大 */
  const pad = Buffer.concat([png, chunk('tEXt', Buffer.from('pad\0' + 'x'.repeat(5000), 'ascii'))])
  writeFileSync(FIXTURE_PATH, pad)
}

const mod = await import(new URL('../lib/host-wallpaper.js', import.meta.url).href)
const routes = []
const ctx = {
  get: (n) => (n === 'webServer' ? { register: (r) => routes.push(r) } : undefined),
  effect: (fn) => fn(),
}
mod.default.apply(ctx)

const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://x').pathname
  const r = routes.find((x) => x.kind === 'exact' && x.path === path)
  if (!r) { res.writeHead(404); res.end('no route'); return }
  r.handler(req, res)
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const base = 'http://127.0.0.1:' + server.address().port
const J = async (p, opt) => (await fetch(base + p, opt)).json()
const post = (p, body) => J(p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })

let pass = 0, fail = 0
const ok = (cond, label) => { if (cond) { pass++; console.log('  ok  ' + label) } else { fail++; console.log('  FAIL ' + label) } }

console.log('\n=== 1. /config 初始 ===')
let cfg = await J('/chat-wallpaper/config')
ok(cfg.ok === true, 'config ok')
ok('landscapeImage' in cfg, 'landscapeImage 字段存在')
console.log('  image =', cfg.image, '| landscapeImage =', JSON.stringify(cfg.landscapeImage))

console.log('\n=== 2. /status 带 landscape 段 ===')
const st = await J('/chat-wallpaper/status')
ok(st.landscape && typeof st.landscape.token === 'string', 'status.landscape.token 存在')
console.log('  landscape =', JSON.stringify(st.landscape))

console.log('\n=== 3. 主图：?v=<basename> 必须 200（桌面换图的核心路径）===')
let r = await fetch(base + '/chat-wallpaper/image?v=' + encodeURIComponent(FIXTURE_NAME))
let buf = Buffer.from(await r.arrayBuffer())
ok(r.status === 200, 'v=<用户图 basename> → ' + r.status)
ok(buf.length > 1000, '收到图片字节 ' + buf.length)
ok(String(r.headers.get('cache-control') || '').includes('no-cache'), 'Cache-Control = no-cache（不吃 1h 强缓存）')
const etag1 = r.headers.get('etag')

console.log('\n=== 4. 主图：?v=<绝对路径>（/config 的 image 字段原样回传）===')
r = await fetch(base + '/chat-wallpaper/image?v=' + encodeURIComponent(cfg.image || ''))
const buf2 = Buffer.from(await r.arrayBuffer())
ok(r.status === 200, 'v=<绝对路径> → ' + r.status)
ok(buf2.length > 1000, '收到图片字节 ' + buf2.length)

console.log('\n=== 5. 内置哨兵 ===')
for (const id of ['__default__', '__snowgirl__']) {
  const rr = await fetch(base + '/chat-wallpaper/image?v=' + encodeURIComponent(id))
  const bb = Buffer.from(await rr.arrayBuffer())
  ok(rr.status === 200 && bb.length > 1000, 'v=' + id + ' → ' + rr.status + ' ' + bb.length + 'B ' + rr.headers.get('content-type'))
}

console.log('\n=== 6. 横屏 ls=1，未配横屏图 → 回落主图（不是 404）===')
r = await fetch(base + '/chat-wallpaper/image?ls=1&v=')
buf = Buffer.from(await r.arrayBuffer())
ok(r.status === 200, 'ls=1 未配 → ' + r.status)
console.log('  contentType =', r.headers.get('content-type'), '| bytes =', buf.length, '| X-CW-Landscape =', JSON.stringify(r.headers.get('x-cw-landscape')))

console.log('\n=== 7. /set 设横屏图 → 读回必须是令牌不是绝对路径 ===')
const userImgs = (await J('/chat-wallpaper/images')).images.filter((i) => !i.builtin)
if (userImgs.length) {
  const name = userImgs[0].name
  let w = await post('/chat-wallpaper/set', { landscapeImage: name })
  ok(w.ok === true, 'set landscapeImage=' + name)
  cfg = await J('/chat-wallpaper/config')
  ok(cfg.landscapeImage === name, 'config.landscapeImage 回传令牌 = ' + JSON.stringify(cfg.landscapeImage) + '（不是绝对路径）')
  const st2 = await J('/chat-wallpaper/status')
  ok(st2.landscape.token === name, 'status.landscape.token = ' + st2.landscape.token)
  ok(!!st2.landscape.file, 'status.landscape.file 已解析 = ' + st2.landscape.file)
  r = await fetch(base + '/chat-wallpaper/image?ls=1&v=' + encodeURIComponent(name))
  buf = Buffer.from(await r.arrayBuffer())
  ok(r.status === 200 && buf.length > 1000, 'ls=1 配了横屏图 → ' + r.status + ' ' + buf.length + 'B')
  const imgs = await J('/chat-wallpaper/images')
  ok(imgs.images.some((i) => i.landscapeSelected && i.name === name), '面板能标出「横屏用的是这张」')
}

console.log('\n=== 8. 换图后 ETag / 内容真的变（强缓存不再骗人）===')
const a = await fetch(base + '/chat-wallpaper/image?v=__default__')
const ea = a.headers.get('etag'); const la = a.headers.get('last-modified')
await a.arrayBuffer()
const b = await fetch(base + '/chat-wallpaper/image?v=__snowgirl__')
const eb = b.headers.get('etag')
await b.arrayBuffer()
ok(ea !== eb, '两张不同图 ETag 不同 → 浏览器会重新取')

console.log('\n=== 9. 安全：路径穿越 / 任意文件读取 ===')
for (const bad of ['/etc/passwd', 'C:/Windows/win.ini', '../../windows/win.ini']) {
  const rr = await fetch(base + '/chat-wallpaper/image?v=' + encodeURIComponent(bad))
  ok(rr.status === 404, 'v=' + bad + ' → ' + rr.status + '（拒绝）')
}
let w = await post('/chat-wallpaper/set', { landscapeImage: 'C:/Windows/win.ini' })
ok(!w.applied || !w.applied.landscapeImage, 'set landscapeImage 越界路径被拒')

console.log('\n=== 10. 配置持久化：landscapeImage 不再被 readConfig 丢掉 ===')
const raw = JSON.parse(readFileSync(join(TMP, 'chat-wallpaper.json'), 'utf8'))
ok('landscapeImage' in raw, '磁盘配置里有 landscapeImage 键')
console.log('  磁盘 landscapeImage =', JSON.stringify(raw.landscapeImage))

console.log('\n---------------------------')
console.log('通过 ' + pass + ' / 失败 ' + fail)
server.close()
process.exit(fail ? 1 : 0)

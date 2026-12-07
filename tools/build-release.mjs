import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, execSync } from 'node:child_process';

const root = process.cwd();
const stage = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-release-'));
/* 输出目录可用 DSH_RELEASE_OUT 覆盖：历史版本常常要从 worktree 里补发，
   默认的 `../03-发布包` 会撞到当前版本的产物上。 */
const outBase = process.env.DSH_RELEASE_OUT
  ? path.resolve(process.env.DSH_RELEASE_OUT)
  : path.join(root, '..', '03-发布包');
const out = path.join(outBase, 'dsh-boot-suite-win.zip');
/* code-motion：另一条工作线（动效研究/验证）的文档与媒体，不属于插件本体，发布包不打包 */
/* docs：主线（编辑器重制/风格库/演示素材）文档与媒体，体积可能非常大（GB 级），不属于插件运行必需，发布包不打包 */
const skip = new Set(['.git', 'node_modules', '08-备份', 'code-motion', 'docs', '02-文档', '03-发布包']);
function copy(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    if (skip.has(e.name)) continue;
    if (e.name.endsWith('.zip') || e.name.endsWith('.tgz')) continue;
    const s = path.join(src, e.name);
    const d = path.join(dst, e.name);
    if (e.isDirectory()) copy(s, d); else fs.copyFileSync(s, d);
  }
}
function validatePackageJson(file, label) {
  const buf = fs.readFileSync(file);
  if (buf.length >= 3 && buf[0] === 0xEF && buf[1] === 0xBB && buf[2] === 0xFF) {
    throw new Error(label + ' 的 package.json 带 UTF-8 BOM，DSH 会拒绝加载');
  }
  const pkg = JSON.parse(buf.toString('utf8'));
  if (!pkg.version) throw new Error(label + ' 的 package.json 缺少 version');
  return pkg;
}

/* ── 压缩/解压一律走 System32\tar.exe（bsdtar 3.x，Win10 1803+ 自带）────────
   2026-12-07：原来用 powershell.exe -Command Compress-Archive/Expand-Archive。
   打包能过，但自检那步 Expand-Archive 直接静默失败（exit 0 + 目标目录空），
   于是读 verify/package.json 抛 ENOENT，整个发版脚本卡死在这个假阳性上。
   根因：本机 `powershell.exe` 解析到了 PowerShell 7 的安装目录，
   PS7 的 Microsoft.PowerShell.Archive 模块在提 zip 时抛
   “Cannot find an overload for ExtractToDirectory and the argument count: 3”，
   而 Expand-Archive 在 PS5.1 里是非终止错误 —— 退出码仍是 0。
   tar.exe 不依赖 PowerShell 模块，也不受 ExecutionPolicy/PATH 解析影响。 */
function tarBin() {
  const cand = [path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe'), 'tar'];
  for (const c of cand) {
    try { execFileSync(c, ['--version'], { stdio: 'ignore' }); return c } catch (e) { /* 试下一个 */ }
  }
  throw new Error('找不到 tar.exe（bsdtar）—— 发版脚本需要它来打/校验 zip');
}
const TAR = tarBin();
const zipCreate = (dir, file) => execFileSync(TAR, ['-a', '-c', '-f', file, '-C', dir, '.'], { stdio: 'inherit' });
const zipList = (file) => execFileSync(TAR, ['-tf', file], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const zipExtract = (file, dir) => execFileSync(TAR, ['-xf', file, '-C', dir], { stdio: 'inherit' });

copy(root, stage);
const pkg = validatePackageJson(path.join(stage, 'package.json'), '源目录');
for (const f of ['lib/index.js', 'lib/splash.js', 'lib/client.js', 'lib/assets/default-background.jpg', 'templates', '安装.cmd', 'tools/install.ps1', 'tools/update-apply.ps1']) {
  if (!fs.existsSync(path.join(stage, f))) throw new Error('发布包缺少 ' + f);
}
fs.mkdirSync(path.dirname(out), { recursive: true });
if (fs.existsSync(out)) fs.renameSync(out, out.replace(/\.zip$/, '') + '-bak-' + Date.now() + '.zip');
zipCreate(stage, out);
/* 自检：先看条目清单（轻量），再解出来核对版本号（重量但一次就够） */
const entries = zipList(out).split(/\r?\n/).filter(Boolean);
if (!entries.length) throw new Error('zip 条目为空 —— 打包没成功');
for (const must of ['package.json', 'lib/client.js', 'tools/install.ps1']) {
  if (!entries.some((e) => e.replace(/^\.\//, '') === must)) throw new Error('zip 里缺少 ' + must);
}
const verify = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-verify-'));
zipExtract(out, verify);
const vpkg = validatePackageJson(path.join(verify, 'package.json'), 'zip 内');
if (vpkg.version !== pkg.version) throw new Error('zip 内版本 ' + vpkg.version + ' 与源目录 ' + pkg.version + ' 不一致');
console.log('ZIP OK version=' + vpkg.version + ' entries=' + entries.length + ' size=' + fs.statSync(out).size + ' bytes -> ' + out);
fs.rmSync(stage, { recursive: true, force: true });
fs.rmSync(verify, { recursive: true, force: true });

/* 硬性规定（2026-10-28）：每次发版必须带 dsh-boot-suite.tgz ——
   插件市场的安装链接固定指向 latest/download/dsh-boot-suite.tgz，
   少了它市场里的“安装”按钮就会指向旧版。所以打包脚本自己产，不靠手打。 */
const outDir = path.dirname(out);
const tgz = path.join(outDir, 'dsh-boot-suite.tgz');
/* 对称性保护：zip 会跳过 02-文档/03-发布包/备份，而 npm pack 只按 package.json files 打包。
   若 lib/tools/test/templates 里夹带了 zip/tgz，两产物会不对称；发布前直接失败。 */
for (const relDir of ['lib', 'tools', 'test', 'templates']) {
  const absDir = path.join(root, relDir);
  if (!fs.existsSync(absDir)) continue;
  const stack = [absDir];
  while (stack.length) {
    const dir = stack.pop();
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, ent.name);
      if (ent.isDirectory()) stack.push(p);
      else if (/\.(zip|tgz)$/i.test(ent.name)) throw new Error('打包内容里夹带了归档文件（会导致 zip/tgz 不对称）：' + p);
    }
  }
}
if (fs.existsSync(tgz)) fs.renameSync(tgz, tgz.replace(/\.tgz$/, '-bak-' + Date.now() + '.tgz'));
/* Node 24 在 Windows 上不允许直接 spawn .cmd（CVE 修复），所以直接找 npm-cli.js
   用当前 node 执行；找不到才退回 shell 调 npm。 */
const npmCli = path.join(path.dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js');
let packOut;
if (fs.existsSync(npmCli)) {
  packOut = execFileSync(process.execPath, [npmCli, 'pack', '--silent', '--pack-destination', outDir], { cwd: root, encoding: 'utf8' }).trim();
} else {
  packOut = execSync('npm pack --silent --pack-destination "' + outDir + '"', { cwd: root, encoding: 'utf8' }).trim();
}
const packName = packOut.split(/\r?\n/).filter(Boolean).pop();
const packed = path.join(outDir, packName);
if (!fs.existsSync(packed)) throw new Error('npm pack 没有产出 tgz: ' + packName);
fs.renameSync(packed, tgz);
const tbuf = fs.readFileSync(tgz);
if (tbuf.length < 3 || tbuf[0] !== 0x1f || tbuf[1] !== 0x8b) throw new Error('dsh-boot-suite.tgz 不是合法的 gzip');
if (tbuf.length < 1024 * 1024) throw new Error('dsh-boot-suite.tgz 太小（' + tbuf.length + ' B），疑似打包不完整');
console.log('TGZ OK version=' + vpkg.version + ' size=' + tbuf.length + ' bytes -> ' + tgz);
const sha = (p) => execFileSync(process.execPath, ['-e', "const c=require('node:crypto'),f=require('node:fs');const b=f.readFileSync(process.argv[1]);process.stdout.write(c.createHash('sha256').update(b).digest('hex'))", p], { encoding: 'utf8' }).trim()
const sumFile = path.join(outDir, 'SHA256SUMS.txt')
const sumLines = [sha(out) + '  ' + path.basename(out), sha(tgz) + '  ' + path.basename(tgz)].join('\n') + '\n'
fs.writeFileSync(sumFile, sumLines, 'utf8')
console.log('SHA256SUMS OK -> ' + sumFile)
console.log(sumLines.trim())
console.log('RELEASE OK version=' + vpkg.version + ' size=' + fs.statSync(out).size + ' bytes -> ' + out);

/* ── 可选：直接建 Release 并传三个资产 ───────────────────────────────────────
   用法（不传 token 就只打包，不发网，保持原行为）：
     $env:GITHUB_TOKEN = '<PAT>'          # 或 GH_TOKEN
     node tools/build-release.mjs --publish
   仓库坐标只在这里写一次：297657/dsh-boot-suite。
   注意 releases/latest 按**创建时间**算，补发旧版本会让 latest 指到旧那条上 ——
   脚本会检测并提示，不会自动删别人的 Release。 */
const REPO = '297657/dsh-boot-suite';
const wantPublish = process.argv.includes('--publish');
if (wantPublish) {
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '';
  if (!token) throw new Error('--publish 需要 GITHUB_TOKEN（或 GH_TOKEN）环境变量');
  const tag = 'v' + vpkg.version;
  const api = 'https://api.github.com/repos/' + REPO;
  const proxy = process.env.HTTPS_PROXY || process.env.HTTP_PROXY || '';

  async function gh(method, url, init) {
    const opt = Object.assign({ method, headers: Object.assign({
      authorization: 'token ' + token,
      accept: 'application/vnd.github+json',
      'user-agent': 'dsh-boot-suite-release',
      'content-type': 'application/json'
    }, (init && init.headers) || {}) }, init || {});
    if (proxy) opt.dispatcher = undefined; /* Node 22+ 走 --use-env-proxy；下面用 tar 之外的 fetch 由 undici 读 env */
    const r = await fetch(url, opt);
    const text = await r.text();
    let body = null;
    try { body = text ? JSON.parse(text) : null } catch (e) { body = text }
    if (!r.ok) throw new Error('GitHub API ' + r.status + ' ' + method + ' ' + url + ' :: ' + String(text).slice(0, 300));
    return body;
  }

  const bodyArg = process.argv.find((a) => a.startsWith('--body='));
  const bodyFile = bodyArg ? path.resolve(bodyArg.slice('--body='.length)) : '';
  if (bodyFile && !fs.existsSync(bodyFile)) throw new Error('--body 指向的文件不存在：' + bodyFile);
  const bodyMd = bodyFile ? fs.readFileSync(bodyFile, 'utf8') : [
    '## ' + vpkg.version,
    '',
    '本仓库（' + REPO + '）自动发布。资产三件套：`dsh-boot-suite-win.zip`、`dsh-boot-suite.tgz`、`SHA256SUMS.txt`。',
    '',
    '```',
    sumLines.trim(),
    '```'
  ].join('\n');

  /* tag 必须先存在于远端，否则 create release 会 422 */
  try {
    const rc = execFileSync('git', ['rev-parse', tag], { cwd: root, encoding: 'utf8' }).trim();
    console.log('tag ' + tag + ' -> ' + rc);
  } catch (e) {
    throw new Error('本地没有 tag ' + tag + '，先 git tag -a ' + tag + ' -m "..." 再发布');
  }

  const releases = await gh('GET', api + '/releases?per_page=20');
  const same = Array.isArray(releases) ? releases.find((r) => r.tag_name === tag) : null;
  let rel = same;
  if (rel) {
    /* 已有 Release：只在显式给了 --body 时才动正文。
       否则会把手写的发版说明（含「未实机测试」声明）冲掉 —— 这个坑已经踩过一次。 */
    if (bodyFile) {
      console.log('已存在 Release ' + tag + '，按 --body 覆盖正文');
      await gh('PATCH', api + '/releases/' + rel.id, { body: JSON.stringify({ body: bodyMd }) });
    } else {
      console.log('已存在 Release ' + tag + '，保留原正文（要改正文请加 --body=<文件>）');
    }
  } else {
    rel = await gh('POST', api + '/releases', { body: JSON.stringify({ tag_name: tag, name: vpkg.version, body: bodyMd, draft: false, prerelease: false }) });
    console.log('已创建 Release ' + tag + ' id=' + rel.id);
  }

  const assets = [
    { file: sumFile, name: 'SHA256SUMS.txt', type: 'text/plain' },
    { file: tgz, name: 'dsh-boot-suite.tgz', type: 'application/gzip' },
    { file: out, name: 'dsh-boot-suite-win.zip', type: 'application/zip' }
  ];
  const existing = await gh('GET', api + '/releases/' + rel.id + '/assets');
  for (const a of assets) {
    const old = Array.isArray(existing) ? existing.find((x) => x.name === a.name) : null;
    if (old) {
      await gh('DELETE', api + '/releases/assets/' + old.id);
      console.log('删掉旧资产 ' + a.name);
    }
    const buf = fs.readFileSync(a.file);
    const r = await fetch('https://uploads.github.com/repos/' + REPO + '/releases/' + rel.id +
      '/assets?name=' + encodeURIComponent(a.name), {
      method: 'POST',
      headers: {
        authorization: 'token ' + token,
        accept: 'application/vnd.github+json',
        'user-agent': 'dsh-boot-suite-release',
        'content-type': a.type
      },
      body: buf
    });
    if (!r.ok) throw new Error('上传失败 ' + a.name + ' HTTP ' + r.status + ' :: ' + (await r.text()).slice(0, 300));
    const up = await r.json();
    console.log('上传 OK ' + up.name + ' ' + up.size + ' B');
  }

  /* latest 是不是本版本？ */
  const latest = await gh('GET', api + '/releases/latest');
  if (latest && latest.tag_name !== tag) {
    console.log('⚠️  releases/latest 当前是 ' + latest.tag_name + '，不是 ' + tag +
      '（GitHub 按创建时间算 latest；补发旧版本后需要删掉新版本 Release 重建）');
  } else {
    console.log('latest = ' + tag + ' ✔');
  }
  console.log('PUBLISH OK -> https://github.com/' + REPO + '/releases/tag/' + tag);
}

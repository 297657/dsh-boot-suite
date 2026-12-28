# AGENTS.md · 工作规范（每个会话开始先读这份）

> 这份文件是给"下一个我"看的：上下文被压缩、换了会话、换了模型，先读这里，别重新摸索。
> **最后核对：2026-12-07 · 版本 1.14.0**
>
> ⚠️ 历史教训：这份文件以前抄的是上游作者的版本，里面写的仓库、盘符、npm 账号全是别人的。
> 结果有会话按它去「检索/提交」，一路对着上游仓库操作，而用户要推的其实是自己的仓库。
> **下面这些坐标是实测过的，与上游无关，不要再照上游那套改回来。**

## 一、项目坐标（唯一事实来源）

| 东西 | 实际情况 |
|---|---|
| **本仓库（唯一推送目标）** | `https://github.com/297657/dsh-boot-suite` |
| 远端名 | `origin` → 同上。**不要**设置成 `LeeRolling/...` |
| 当前分支 | `main`，跟踪 `origin/main` |
| 上游（只作基线与署名） | `https://github.com/LeeRolling/dsh-boot-suite` —— **不 push、不覆盖、不当发布渠道** |
| 本地仓库副本 | `D:\dsh-boot-suite-repo`（提交从这里做） |
| **DSH 实际加载的插件源码** | `D:\dsh-boot-suite` —— 通过 junction 挂进 profile：<br>`C:\Users\jxwl\.dsh\profiles\desktop\node_modules\dsh-boot-suite` → `D:\dsh-boot-suite` |
| 发布产物 | `D:\03-发布包\`（`dsh-boot-suite-win.zip`、`dsh-boot-suite.tgz`、`SHA256SUMS.txt`） |
| 历史版本产物 | `D:\03-发布包-<版本>\`（补发时用） |
| 诊断日志 | `C:\Users\jxwl\.dsh\boot-suite-diag.log` |
| 用户配置 | `C:\Users\jxwl\.dsh\dsh-startup.json`、`C:\Users\jxwl\.dsh\chat-wallpaper.json` |
| 壁纸素材 | `C:\Users\jxwl\.dsh\chat-wallpaper\` |
| 版本号规则 | 自己编号，当前 `1.x`，**不跟随上游 2.17.x**；`package.json.upstreamVersion` 只记录基线，不参与更新比较 |

**GitHub 访问**：直连 443 不通，必须走代理 `http://127.0.0.1:10808`
（`1890/7897/10809/1080/8888` 历史上都不通，别浪费时间逐个试）：

```powershell
$env:HTTPS_PROXY='http://127.0.0.1:10808'
```

凭据存在于 Windows 凭据管理器（GCM `wincredman`，账号 `297657`）。**push 前不要**设
`GIT_TERMINAL_PROMPT=0` / `GCM_INTERACTIVE=never`，那会让本可成功的推送直接失败；
后台跑 `git push` 时若弹出 "Connect to GitHub" 窗口，是要用户点一下授权，属于正常流程。
API 调用可直接取回该 token：`"protocol=https`nhost=github.com`n`n" | git-credential-manager get`。

## 二、绝对不要做错的事（踩过，代价很大）

1. **别把仓库认成上游**。任何 `git clone/push/pull`、任何"去仓库里查一下"的动作，先确认路径是
   `D:\dsh-boot-suite-repo` 或 `D:\dsh-boot-suite`，远端是 `297657/dsh-boot-suite`。
   代码里写死的仓库名只有一处：`lib/host-startup.js` 的 `UPDATE_REPO`。
2. **别用上游历史当基线做 diff**。上游 `lib/client.js` 只有 1400 多行，本仓库 5100 多行，
   拿 2.16.18 去对照会得出"凭空多出三千行"的假结论。
3. **DSH 加载的是 `D:\dsh-boot-suite`**。改仓库副本（`-repo`）后要同步到这份，否则用户重启看到的还是旧代码。
   每次改完必须核对哈希：
   ```powershell
   (Get-FileHash D:\dsh-boot-suite\lib\client.js).Hash -eq (Get-FileHash D:\dsh-boot-suite-repo\lib\client.js).Hash
   ```
4. **改客户端代码必须升 `BUILD`**（`lib/client.js` 顶部 `var BUILD = 'cw-xxx'`）。
   用户靠控制台 `wall: boot 开始 build=cw-xxx` 判断"浏览器里是不是最新那份"，不升号等于没法排查。
5. **插件版本号有四处**，改一处就要改全：`package.json.version`、`lib/client.js` 的
   `FALLBACK_VERSION`、CHANGELOG 顶部小节、tag 名。`smoke-desktop-boot` / `smoke-merge`
   会检查前两者是否一致，漏了直接红。
6. **别私自发版**。发版 = tag + Release + 三个资产，用户要明确说"发布"才做。
   用户说过："先不更新，我还要进行测试，等后面我叫更新再更新"——测试没过就不发。
7. **手机侧改动要标"未实机测试"**。用户原话："手机侧也可以进行修改，只是后续提交时需标注未实机测试"。
   改动涉及竖屏 / 移动 webview 时，Release 正文顶部必须有醒目声明，说明只做过脚本级校验。
8. **`smoke-coords` 认画布中心，不是认 `[640,360]`**。带 `stage` 的模板（如 `whale-girl-reveal`
   的 720×1683）中心是 `[360, 841.5]`，奇数边长会落到 `.5`，别四舍五入也别硬改成横屏基准。
9. **`scanEdgePanels()` 声明了两次，后一个生效**（窄口径）。历史上的宽口径版本是"看起来重复"的死代码，
   **不要删**，删了右栏全屏识别就废。任何几何扫描都要继续调用 `isShellLike()` 兜底，
   否则可能把整个应用外壳涂成底色 = 整屏黑。
10. **插件绝不能把界面弄黑**：缺模板/缺素材/字段坏了，一律回落默认。宿主侧代码不许抛。
11. **`.cmd` 必须纯 ASCII**，交付前读回逐行核对（历史事故：版本号被拆成独立行，用户双击后
    `'2.13.9' is not recognized`）。生成器：`node tools/make-upgrade-helper.mjs <版本>`。
12. **PowerShell 5.1 读 UTF-8 文件**用 `[System.IO.File]::ReadAllText`，不要 `Get-Content`。
13. **测试隔离**：任何需要 `DSH_HOME` 的测试显式设 `$env:DSH_HOME='<临时目录>'` 并在启动前 `Test-Path` 校验。
    禁止用 `$home`/`$HOME` 当变量名（只读自动变量，赋值被静默忽略，会污染真实 `~/.dsh`）。

## 三、发版流程（实测可用的那条）

```powershell
cd D:\dsh-boot-suite-repo
$env:HTTPS_PROXY='http://127.0.0.1:10808'

# 1) 全量冒烟（Windows 上 mock 掉网络，不碰真实 profile）
node test/smoke-coords.mjs; node test/smoke-client.mjs; node test/smoke-host.mjs
node test/smoke-wallpaper-host.mjs; node test/smoke-wallpaper-panel.mjs
node test/smoke-security.mjs; node test/smoke-splash.mjs; node test/smoke-merge.mjs
# 出红先修，别带着红去发版

# 2) 打产物（zip + tgz + SHA256SUMS，自检失败会直接抛错）
npm run release            # = node tools/build-release.mjs

# 3) 提交 + tag + 推送，然后立刻核对远端（网络会 reset，"看起来成功"不算数）
git add -A; git commit -m "..."; git tag -a v1.x.y -m "..."
git push origin main; git push origin v1.x.y
git ls-remote origin refs/heads/main refs/tags/v1.x.y

# 4) 建 Release 并传三个资产 —— 有两条路：
#    a) 全自动（推荐）：先 export token，再让脚本自己建 Release/覆盖资产/核对 latest
#       $env:GITHUB_TOKEN = <PAT>; npm run release -- --publish
#       要自定义发版说明：npm run release -- --publish --body=C:\path\to\body.md
#       （没有 --body 时，已存在的 Release 正文会被**保留**，不会冲掉手写的"未实机测试"声明）
#    b) 手动：GitHub 网页建 Release 拖三个文件上去
```

**Release 必须带三个资产**：`dsh-boot-suite-win.zip`、`dsh-boot-suite.tgz`、`SHA256SUMS.txt`。
`dsh-boot-suite.tgz` 少一个，插件市场的安装按钮就会指向旧版。

**`releases/latest` 是按 Release 创建时间算的，不是按版本号**。补发旧版本会让 latest 指到旧的那条上，
处理办法：删掉最新版本的 Release 再重建（会重新占"创建时间"）。判断是否正常：

```powershell
curl.exe -sSI -L "https://github.com/297657/dsh-boot-suite/releases/latest/download/dsh-boot-suite.tgz" |
  Select-String "releases/download/"
```

**npm 不发**。npm 上的 `dsh-boot-suite` 是上游作者的包，本仓库没有发布权，也没有 npm 令牌。
上游 AGENTS.md 里那些 `npm publish` / `leerolling` 账号的规则**不适用于本仓库**。

## 四、回滚链（用户能从哪退回去）

| tag | 内容 | 备注 |
|---|---|---|
| `v1.14.3` | `/video` 与 `/videos/delete` 跨平台路径修复（Linux/macOS 播不了、删不了） | 当前 latest |
| `v1.14.0` | 侧栏透明修复 cw-138~140 + 壁纸上传 ASCII 落盘 + 坐标规范 | |
| `v1.13.0` | 壁纸换不了修复 + 侧栏透明初修 cw-135~137 | **补发**：此前只有 `package.json` 没有 tag，导致用户无处回滚 |
| `v1.11.0` | 更早的独立编号版本 | |

发新版前先确认上一个版本**有 tag 和 Release**，否则用户出问题只能退回 `v2.16.18`
（那是上游版本，壁纸面板功能都还没有）。这是 1.13.0 补发的原因。

## 五、常用命令

| 用途 | 命令 |
|---|---|
| 打包 + 自检 | `npm run release`（输出到 `..\03-发布包`，可用 `$env:DSH_RELEASE_OUT` 改） |
| 打包 + 直接发网 | `$env:GITHUB_TOKEN=<PAT>; npm run release -- --publish [--body=<md>]` |
| 单条冒烟 | `node test/smoke-<名字>.mjs` |
| 动效检查 | `node tools/motion-check.mjs --template=deep-sonar --speed=2` |
| DSH 诊断日志 | `Get-Content C:\Users\jxwl\.dsh\boot-suite-diag.log -Tail 50` |
| 插件 junction | `Get-Item C:\Users\jxwl\.dsh\profiles\desktop\node_modules\dsh-boot-suite \| Select LinkType,Target` |

**测试文件在哪边**：`D:\dsh-boot-suite`（插件实装目录）只有壁纸相关的一部分冒烟；
`splash-*`、`desktop-boot`、`import`、`coords`、`update-dryrun` 这些只在
`D:\dsh-boot-suite-repo` 里。跑全量请去 `-repo` 目录。

## 六、验证套路（别靠"应该没问题"）

- **客户端 UI/面板类**：`test/smoke-wallpaper-panel.mjs` + `smoke-client.mjs`（假 DOM，断言类名与请求）
- **宿主路由**：`test/smoke-host.mjs` 里 stub `globalThis.fetch`，不碰真网络
- **升级/回滚链**：`test/smoke-update-dryrun.mjs`（真跑 `tools/update-apply.ps1 -DryRun`）
- **模板坐标**：`test/smoke-coords.mjs`（214 层，按各自 `stage` 算中心）
- **真机效果**：只能用户自己看。给明确的 human gate 清单（看什么、期望什么、不对反馈什么）

## 七、踩过的坑（重复率很高）

| 坑 | 表现 | 修法 |
|---|---|---|
| **仓库认错** | 按旧 AGENTS.md 去上游仓库检索/提交 | 认 `297657`；远端不对先 `git remote -v` 核对 |
| **把仓库副本和实装目录搞混** | 改了 `-repo`，用户重启看不到变化 | 改完 `Copy-Item` 到 `D:\dsh-boot-suite` 并核对哈希 |
| **`Expand-Archive` 静默失败** | 退出码 0，目标目录空，随后 ENOENT | `powershell.exe` 解析到了 PS7，Archive 模块抛 `Cannot find an overload for ExtractToDirectory...`。改用 `System32\tar.exe`（`-a -c -f` / `-tf` / `-xf`） |
| **Release 创建顺序颠倒** | 补发旧版本后 `latest` 指向旧版 | 删掉新版 Release 重建 |
| **壁纸上传中文名** | `fetch` 报 `String contains non ISO-8859-1 code point` | 文件名走 `?name=` query，宿主强制 ASCII 落盘名 |
| **壁纸换不了 / 全屏变黑** | 传图成功但显示纯黑 | `?v=` 缓存戳与 `landscapeImage` 两处；见 CHANGELOG 1.12.0 |
| **侧栏整块透明** | 开关右栏后一片全透，有时不恢复 | `ROOT_MISS_COOLDOWN` 的早退挡掉了类名查询；见 CHANGELOG 1.14.0 |
| **全屏右栏一半透明** | 底色铺开不完整 | 窄口径扫描认不出 >520px 的面板 + 缓存不校验几何；见 cw-138 |
| **DSH 双 header 每秒重挂** | 界面卡顿 | header 改幂等挂载，移出 targets 重组；见 cw-140 |
| **观察者泄漏** | 越用越卡 | 观察者「先断后建」，`teardown()` 全回收；见 CHANGELOG 1.13.0 |
| **`.cmd` 被拆行** | 双击报版本号不是命令 | 用生成器模板产出，写后读回校验 |

## 八、文档索引

| 想知道 | 读 |
|---|---|
| 这次改了什么、为什么 | `CHANGELOG.md`（1.x 各节，含根因与取舍） |
| 怎么装 | `INSTALL.md`、`README.md`（安装节） |
| 桌面端细节 | `DESKTOP.md` |
| 音频字段 | `AUDIO-FIELDS.md` |
| 署名与来源 | `CREDITS.md` |
| 模板 JSON 格式 | `docs/模板格式.md`、`docs/引擎能力清单.md` |

## 九、人机协作

- 用户是创作者不是程序员：**能点就别让他打字，能预览就别让他重启**。
- 结论先行；改动小而集中；不做顺手重构；Windows 下用绝对路径。
- 破坏性操作（提交、覆盖、发布、删文件）先列清单再执行。
- 不确定就说不确定，并给出可验证的办法，别用猜测填空。
- 有任何没解决的问题，直接讲明，别藏在结论后面。
- 子智能体：觉得需要就自由开，数量 < 10，不必每次请示（用户 2026-10-25 授权）。

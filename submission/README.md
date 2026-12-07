# 市场提交材料

> **归属说明（2026-12-07 核对）**：本目录里的两条数据是**上游** `LeeRolling/dsh-boot-suite`
> 当初的市场登记记录，保留作历史档案，**不要**把它们当成"本仓库的发布配置"。
> 本仓库（`297657/dsh-boot-suite`）自己的发布渠道是它的 Release，
> 发版脚本只认 `tools/build-release.mjs` 里写死的 `REPO = '297657/dsh-boot-suite'`。
> 如果要给本仓库单独上架市场，请新增 `data/plugins/297657__dsh-boot-suite.yml`，
> 不要就地改上游那份（会把上游的登记条目改坏）。

给 DSH 插件市场用的两条数据，格式照 `yannicksong0106/dsh-550c-boot` 的 `submission/` 目录：

- `data/plugins/LeeRolling__dsh-boot-suite.yml` —— 登记条目（含 tarball 直链）
- `data/community/dsh-boot-suite.json` —— 社区展示条目

tarball 约定：release 里挂一个固定名字的资源

    https://github.com/LeeRolling/dsh-boot-suite/releases/latest/download/dsh-boot-suite.tgz

发布新版本时：改 `package.json` 版本 → `npm pack` → 把产物重命名为 `dsh-boot-suite.tgz` → 挂到对应 release。

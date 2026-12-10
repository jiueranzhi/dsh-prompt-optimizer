# prompt-optimizer 本地部署（E 盘）

上游：https://github.com/linshenkx/prompt-optimizer · 版本 2.19.0 · commit `878f6fda44dc09fa094f89329fa2d55e5c818248` · AGPL-3.0。

## 当前状态

| 项目 | 结果 |
|---|---|
| 源码目录 | `E:\workspace\prompt-optimizer`（codeload tarball 解压，无 .git） |
| 依赖 | `pnpm install` 成功，1041 个包（必须用 Node 24：`engines.node ^24.22.1`） |
| 构建 | core / ui / web 均退出码 0 |
| 单元测试 | `vitest run tests/unit`：1365 passed / 20 skipped，0 failed |
| 本地预览 | `http://127.0.0.1:5180/` 返回 200（`pnpm -F @prompt-optimizer/web preview`） |
| 启动脚本 | `start-preview.cmd`、`start-dev.cmd`（双击可用，支持 `--check`） |

证据见同目录 `VERIFICATION.md`（命令、退出码、日志尾部、端口与 HTTP 记录）。

## 复现

```bat
set PATH=E:\tools\node-v24.24.0-win-x64;%PATH%
cd /d E:\workspace\prompt-optimizer
pnpm.cmd install
pnpm.cmd -F @prompt-optimizer/core build
pnpm.cmd -F @prompt-optimizer/ui build
pnpm.cmd -F @prompt-optimizer/web build
pnpm.cmd -F @prompt-optimizer/core exec vitest run tests/unit
pnpm.cmd -F @prompt-optimizer/web preview --host 127.0.0.1 --port 5180 --strictPort
```

## 已知限制

- 系统 Node v26 不满足上游 engines 约束，必须使用便携 Node 24。
- 本机 PowerShell 执行策略禁止 `.ps1`，因此全部使用 `.cmd`。
- 预览服务器不是 API 代理；模型 Key 在页面内配置，保存在浏览器本地。
- `pnpm dev` 会清理 dist，运行前先停掉 preview。

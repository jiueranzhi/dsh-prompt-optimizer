# VERIFICATION — dsh-prompt-optimizer 0.1.0

日期：2026-12-11 · 环境：Windows，Node v26.13.0（测试）/ 便携 Node 24.24.0（prompt-optimizer 部署）

## 1. 自动化测试

命令（插件目录）：`node --test test/`

```
ℹ tests 16
ℹ pass 16
ℹ fail 0
ℹ duration_ms 434
```

覆盖：

| 文件 | 断言 |
|---|---|
| `test/engine.test.mjs` | 路由枚举；显式/默认选路；system+user 双层模板；block-end 覆盖增量；max-tokens 标记 truncated；空提示词/超长/未知模式/半路由的错误码 |
| `test/desktop.test.mjs` | 注册 POST `/api/dsh-prompt-optimizer/invoke` 与工具 `prompt_optimizer`；415/400 拒绝；`server-response` 信封；失败以 `{ok:false,error.code}` 返回；工具复用同一控制器 |
| `test/go.test.mjs` | DSH Go 面板 v2 + form 提交 id；data 快照与路由选项；optimize 动作写入结果与状态；空提示词直接拒绝 |
| `test/client.test.mjs` | `client.js` 可被 `__ModuleLoader__` 加载；inject 列表；注册 `settings.section` 与 `settings.section.icon` 两个插槽 |

## 2. 结构自检

- `package.json`：`dsh.bundle.patch` → `cordis.patch.yml`；`dsh.client` platform=web、immediately、inject 三个客户端包；`dshGo` v1 清单含 composer.actions 与 panels。
- `cordis.patch.yml`：插入 `dsh-prompt-optimizer`。
- 非法输入路径均返回结构化错误，不抛到宿主。

## 3. 尚未在本机引擎中热加载

本会话使用的 DSH 引擎正被当前会话占用，安装插件需要重载引擎；为避免中断正在进行的会话，本次交付未自动写入 profile。安装步骤见 README（插件管理器本地安装，或在桌面 profile 里加 link 依赖 + bundles 后 `pnpm install` 并重启引擎）。

## 4. 已知限制

- 优化会发起真实模型请求并计费；§ 面板与设置页均有提示。
- 输出上限 4096 token、读取上限 32000 字符；达到上限时标记 truncated。
- 桌面设置页的「复制结果」依赖 `navigator.clipboard`（安全上下文）；失败会提示手动复制。
- DSH Go 面板为 v2 视图，需要宿主支持 v2（DSH Go 现行版本）；预算内（<32KiB）。
- 模板来自 linshenkx/prompt-optimizer（AGPL-3.0），本仓库整体按 AGPL-3.0 发布。

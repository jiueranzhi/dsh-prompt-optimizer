# dsh-prompt-optimizer

用 **DSH 已配置的模型** 优化提示词：消除模糊表达、补齐关键信息、保留原始意图。一个包同时支持 **DSH 桌面版**（设置页）与 **DSH Go**（会话面板 + 输入框动作）。

- 不接入第三方站点，不内置 API Key，复用 设置 → 模型 中已启用的渠道。
- 不写入对话历史；每次「开始优化」会发起一次真实模型请求，可能计费。
- 两种模式移植自 [linshenkx/prompt-optimizer](https://github.com/linshenkx/prompt-optimizer)（AGPL-3.0）：
  - `basic` 基础优化：快速消除歧义、补充必要信息。
  - `professional` 专业精准化：把泛泛而谈的提示词改写为具体、有针对性的描述，并保留 `{{变量}}` 占位符。

## 安装

### 桌面版

在 DSH 的插件管理器中选择「从本地安装」，指向本目录（或打包后的 `.tgz`）。也可以直接运行安装脚本（先 `--dry` 预览改动）：

```bash
node scripts/install.mjs --dry
node scripts/install.mjs
```

脚本会向 `~/.dsh/profiles/desktop/package.json` 写入 link 依赖并把包名加入 `dsh.profile.bundles`，然后在 profile 目录执行 `pnpm install`；之后重启 DSH 桌面端。

手动方式等价于：

```json
// ~/.dsh/profiles/desktop/package.json
"dependencies": { "dsh-prompt-optimizer": "link:E:/workspace/dsh-prompt-optimizer" },
"dsh": { "profile": { "bundles": [ "...", "dsh-prompt-optimizer" ] } }
```

安装后：设置 → 提示词优化。卸载：`node scripts/install.mjs --uninstall` 后再执行一次 `pnpm install`。

### DSH Go

移动端读取同一份 `package.json` 的 `dshGo` 清单：会话输入框上方出现「提示词优化」动作，面板内填写提示词、选择模式与模型即可。

## Agent 工具

桌面版注册工具 `prompt_optimizer`：

- `action: "routes"`：只读列出可用渠道与模型。
- `action: "optimize"`：`prompt`（≤ 12000 字）、`mode`（basic/professional）、可选 `provider`/`model`。

## 开发

```bash
node --test test/
```

本仓库还包含 prompt-optimizer 上游应用在本机的部署记录与启动脚本，见 `deployment/`。

- `lib/engine.js`：模板、路由解析、流式调用与截断处理。
- `lib/desktop.js`：宿主 RPC 路由 `/api/dsh-prompt-optimizer/invoke` 与工具注册。
- `lib/go.js`：DSH Go v2 面板（form / textField / segmented / select / codeBlock）。
- `client.js`：桌面设置页 UI。

## 许可

AGPL-3.0。优化模板来自 linshenkx/prompt-optimizer，版权归其作者所有；本仓库仅做 DSH 集成。

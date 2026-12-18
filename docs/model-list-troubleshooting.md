# 选了 Claude Code 或 Codex，模型菜单一直只有 CLI 名字

在 DSH 新建会话，选择有问题的 CLI，打开输入框右侧的模型菜单。插件会启动 ACP 适配器，用临时会话读取模型，整个过程无需发送聊天消息。首次使用可能要下载适配器。v1.0.6 默认等待 120 秒，当前源码默认等待 180 秒。如果超过配置的启动时限仍然只有 CLI 名字，记下时间和时区，把下面这段发给能在 **DSH 后端所在电脑**上运行终端命令的本地 AI。

## Windows 上出现 npm ENOENT 或 -4058

一位使用 Windows 10、DSH 0.2.2-rc.5 和插件 1.0.6 的用户，在首次下载适配器期间禁用了插件。npm 日志显示，Claude 和 Codex 各自的 `_npx/<hash>/package.json` 都已缺失。仅移除这两个不完整目录后，相同版本的适配器重新下载成功。Claude 的 `session/new` 返回 4 项 configOptions 和 6 个模型，Codex 返回 3 项 configOptions 和 7 个模型。

1. 在运行 DSH 的系统账号下执行 `npm config get cache`，打开该目录的 `_logs` 子目录。按复现时间找日志，核对 `ENOENT` 对应的具体 `path` 是否以 `_npx/<hash>/package.json` 结尾。只有退出码时，先找到路径再操作。
2. 完全退出 DSH，等待正在安装该适配器的 npx 进程结束。如果日志指向的目录存在且缺少顶层 `package.json`，仅把这个 hash 目录移到缓存外备份。两个 CLI 分别按各自的日志核对。
3. 打开 DSH，新建会话，选择该 CLI，让第一次下载完成。这位用户报告的冷启动耗时约为 Claude 96 秒、Codex 127 秒。使用 v1.0.6 的用户可在插件现有配置中将 `startTimeoutMs` 设为 `180000`，保留原有 `agents`。
4. 如果新会话的左侧已经选中了目标 CLI，先切到另一个 CLI 再切回来，以便触发新的探测。右侧菜单出现真实模型名即为复验通过。ACP 返回的是原始数量，菜单会合并默认项及别名。

## 复制给本地 AI

```text
请帮我实际排查 DeepSeek Harness 的 dsh-ccgui 插件。选择 Claude Code 或 Codex 后，右侧菜单一直只有 CLI 名字。请先定位问题，再给针对这台电脑的修复步骤。

1. 确认受影响的 CLI、操作系统及架构、DSH 和已加载插件的版本，以及 DSH 用的是 desktop 还是 web profile。找到实际 DSH 主目录和该 profile 生效的 agents 配置，记录目标 CLI 的 command、args 和适配器版本。自定义 agents 会覆盖默认配置。只记录与启动有关的信息，隐藏私有路径和敏感参数。
2. 对照复现时间，在 DSH 后端运行日志（dsh web 可看启动它的终端）搜索 "ccgui: could not list models for cli-claude" 或 "ccgui: could not list models for cli-codex"，摘取第一条相关错误、退出码和脱敏后的 stderr 关键行。若 DSH 日志未落盘且使用 npx，请查 npm config get cache 返回目录下 _logs 中同一时刻的 debug 日志。再检查 <DSH 主目录>/ccgui/models.json 中对应 lists 条目、选项数量和文件修改时间。缓存可能来自上一次运行，缺失的证据标记“未取得”。
3. 检查 Node、npm、npx 的版本和可执行路径，以及目标 CLI 的安装和登录状态。macOS/Linux 用 command -v，Windows 用 Get-Command 或 where.exe。比较 DSH 进程和终端实际能找到的程序。终端能运行 claude/codex --version 只证明该命令能启动，还要验证插件使用的 ACP 适配器。
4. 若日志不足以定位，在空目录按实际 command 和 args 做一次有超时的 ACP stdio 探测。默认配置用 npx -y @agentclientprotocol/claude-agent-acp@0.118.1 或 npx -y @agentclientprotocol/codex-acp@2.16.1，以本机已加载配置为准。通过 JSON-RPC 依次发 initialize（protocolVersion 1、clientCapabilities {}），成功后发 session/new（cwd 用绝对路径、mcpServers []）。记录哪一步失败，或返回的 configOptions 中 model 类 select 的选项数量及 currentValue 是否存在。也检查无 category 但 id 为 model 的 select。若只有旧式 models 字段，单独注明。探测完成后按能力删除或关闭临时会话并退出进程。不要发 session/prompt。直接启动适配器后它等待 stdin 是正常现象。
5. 只修已被证据定位的环节。若是找不到程序，给出 DSH 能用的路径。若缺包，核对固定版本、网络和报错的具体缓存条目。若返回认证错误，让我通过该 CLI 的正常登录入口处理。若 ACP 已返回有效列表而界面仍为空，比较本次探测、DSH 端的模型缓存和界面刷新结果。需要修改配置或移动缓存时先说明具体改动，保留可恢复的副本。

最后请用一段话汇总这些信息给维护者。系统与版本｜CLI 与适配器版本｜复现时间和等待时长｜DSH 日志关键行｜ACP initialize / session/new 结果与模型数｜同一次复现后缓存和菜单的结果｜修复及复验结果。请标明哪些是实测、哪些待确认。不要输出密钥、Token、Cookie、完整环境变量、登录文件或完整日志。
```

## 按结果处理

| 本机证据 | 下一步 |
| --- | --- |
| DSH 报 `spawn ENOENT`、`env: node: No such file`，相同适配器在终端能启动 | 对照 DSH 使用的 PATH，修正目标 agent 的启动命令或 PATH，完全退出并重开 DSH。Windows 使用旧插件时，v1.0.3 已修复 Node 自带的 `npx.cmd` 启动问题。 |
| npm 报网络、代理或证书错误 | 检查 DSH 启动环境访问**配置的 npm registry**是否成功，修复对应网络配置后再试。 |
| stderr 同时出现缺少包文件和具体的 `_npx/<hash>` 目录 | 退出占用该目录的进程，只将报错指向的那一个缓存目录移作备份，然后用原来的固定版本重试。 |
| ACP 明确报需要认证 | 在同一系统账号下，按该 CLI 当前使用的登录方式完成认证，再复测 ACP。 |
| `session/new` 成功，但没有有效模型选项 | 核对实际适配器版本和返回字段。仅有旧式 `models`、模型选项为空或缺少当前值时，记录差异交给维护者。 |
| 终端 ACP 返回有效选项，DSH 仍为空 | 对照同一时间、同一 profile 和适配器。若 DSH 本次也已把有效列表写入缓存，完全退出重开后再观察菜单，把前后结果发给维护者。 |

复验时新建会话，选择同一个 CLI，打开右侧模型菜单。如果使用 v1.0.6，而且第一次探测成功建立了会话却没有读到模型选项，先完全退出再打开 DSH。这个版本会把空结果记到进程退出，单纯重新打开菜单无法触发探测。

恢复后，第一项应显示 CLI 报告的模型名并带有「默认」，其余选项以该 CLI 的实际报告为准。如果只有重启后才能看到，反馈里也写上这一点。

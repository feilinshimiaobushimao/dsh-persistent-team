# Persistent Team

**DeepSeek Harness（DSH）的持续任务插件。** 在已有会话里继续工作，自己决定谁来执行、谁来验收。

主模型准备结束任务时，Persistent Team 会核对验收证据，提醒它补做遗漏的检查。遇到可修复的问题，可以在时间和轮次上限内再试一轮。你可以随时追问进度、补充要求或暂停。

[安装包 v2.0.0](dsh-persistent-team/downloads/dsh-persistent-team-2.0.0.tgz) · [手册](dsh-persistent-team/docs/guide.md) · [试跑示例](dsh-persistent-team/examples/README.md) · [兼容性](dsh-persistent-team/docs/verification.md) · [MIT](LICENSE)

## 安装与快速开始

1. 下载 [`dsh-persistent-team-2.0.0.tgz`](dsh-persistent-team/downloads/dsh-persistent-team-2.0.0.tgz)。如果打开的是 GitHub 文件页，点 **Download raw file**。请保留安装包，无需解压。
2. 打开 DSH 的 **插件 → 添加插件 → 安装第三方插件**，填入安装包的绝对路径。安装后按提示应用变更或重启 DSH。
3. 打开已有的标准模式会话，选一个支持工具调用的模型，单独发送下面的命令。

```text
/pt on 30
```

看到「已就绪」后，直接发送任务。假设上一轮讨论的是导出错误，可以这样接着说。

```text
请先复现刚才讨论的导出错误。
按之前的方案修复，确认最后一行不再丢失。
运行回归测试，列出改动、命令和结果。
如果没能复现，请说明还缺什么信息。
```

`/pt on 30` 只用当前主模型，最多 3 轮、30 分钟，从启用时开始计时。**每次启用只跟进一项任务。** 一轮可能多次调用模型，实际费用取决于供应商和用量。

> [!NOTE]
> 从 1.1.0 升级前，请先暂停任务、导出报告并备份。升级后可在原会话确认进度再继续。旧版无法读取新版任务记录。详见[升级说明](dsh-persistent-team/docs/guide.md#upgrade)。

## 选择协作方式

想让多个模型协作，直接打开输入框下方的 **∞ 持续任务** 面板，无需先执行命令。插件自带模型选择器，规划、执行和验收可以分别指定供应商、型号和推理强度，无需 Max。

| 你的需求 | 在「持续任务」里选择 |
| --- | --- |
| 接着当前讨论做，由同一个模型执行和自检 | 对话续跑 → 仅主模型 |
| 主模型负责实现，另一个模型独立检查 | 对话续跑 → 主模型执行 · 指定独立验收模型 |
| 保留原对话，让主模型按你的分工派发任务、汇总结果 | 对话续跑 → 主模型统筹 |
| 已经有明确的任务清单，想逐项指定执行者 | 分工执行 |

分工时可安排 **1 至 8 项执行任务**。开启并行后，最多可同时进行两项相邻的只读调查，写入任务依次执行。独立验收默认开启盲审，验收模型根据目标、标准和实际产物做判断，插件不会预先提供执行者的结论。

<details>
<summary>查看分工面板与模型选择器</summary>

![主模型统筹分工，分别设置规划、执行和验收模型](dsh-persistent-team/docs/images/collab.png)

![按供应商和型号选择模型，为每个角色设置推理强度](dsh-persistent-team/docs/images/picker.png)

</details>

**型号在列表里，却选不了？** 点击灰色型号旁的「如何授权」，按窗口提示为对应供应商和型号添加授权，然后点「重新检查」。已授权的型号可以直接在原会话使用。部分旧版 DSH 会固定会话创建时的权限，新增型号时可点「关联并留在当前会话」，由你确认创建配套会话。插件不会自行修改授权。

<details>
<summary>查看授权指引与旧会话关联窗口</summary>

![授权窗口显示供应商、模型 ID 和设置步骤](dsh-persistent-team/docs/images/guide.png)

![固定授权的旧会话可关联一个配套会话](dsh-persistent-team/docs/images/legacy.png)

</details>

## 用一份报告试试验收

假设你要求至少 60 个样本。模型说已经达标，报告里却只有 45 个，任务会怎样？

把仓库里的 [`examples`](dsh-persistent-team/examples/) 目录作为 DSH 工作区打开，单独发送 `/pt on 5`。就绪后，把下面的内容作为**同一条消息**发送。

```text
只读 reports/shortfall.json，禁止修改。
样本不足时说明差多少，等待我处理。
验收:reports/shortfall.json#sampleCount≥60
```

插件从 DSH 原生 `read` 工具读到的完整报告里提取 `sampleCount`，验收时再核对文件版本。实际值为 **45，差 15**，即使模型说已经达标，插件也会拦下这次提交。下图将轮次上限设为 1，便于观察暂停状态。

![未达标的验收记录，实际 45，要求至少 60，相差 15](dsh-persistent-team/docs/images/below.png)

想看通过的情况，可以结束这次试跑，点「沿用模型新建任务」，再把两处文件名改成 [`run.json`](dsh-persistent-team/examples/reports/run.json)。这份报告的实际值为 **62**。[查看通过时的面板](dsh-persistent-team/docs/images/done.png) · [配置多个指标](dsh-persistent-team/docs/guide.md#metrics)

支持顶层 JSON 数字和独占一行的 `字段名: 数值`，可比较至少、至多和等于。文件内容达标仍需结合报告的生成过程判断，插件无法单凭一份报告核实原始数据。

## 控制任务

| 命令 | 作用 |
| --- | --- |
| `/pt on` 或 `/pt on 30` | 启用主模型续跑，等待下一条任务。可设置 1 至 1440 分钟 |
| `/pt status` | 查看进度和截止时间，不调用模型 |
| `/pt pause` | 暂停并保留进度 |
| `/pt resume` | 恢复对话续跑。分工执行请在面板点「继续运行」 |
| `/pt off` 或 `/pt stop` | 结束当前任务，保留报告。结束后无法恢复这项任务 |

- **中途追加要求**　对话续跑会处理新要求。分工执行收到新要求时会先暂停，避免并发修改。只查进度可用 `/pt status`。
- **再次使用原会话**　先导出需要的报告和候选文本，再点「沿用模型新建任务」。这会清除上一项插件记录，原聊天保留。
- **中断与恢复**　关闭面板后任务仍会运行。重启 DSH 后需要人工确认恢复，未提交的阶段可能重跑。每轮最多提醒主模型补验两次，仍缺证据就暂停。
- **跨供应商协作**　插件不会自动转发整段原聊天。其他模型可能收到任务说明、必要的上下文摘要和工作区内容。请先确认这些数据可以交给所选供应商。

同一会话请只启用一套任务调度。若已启用 SSR，等当前任务结束后先执行 `/persistent off`。暂停、停止或卸载插件都不会撤销已经写入的文件。

## 兼容性与开发

2.0.0 已在 **18 个 DSH Web 构建**及 **0.2.2-rc.1 桌面宿主**上测试，最高实测 Web 版本为 `0.4.0-rc.1`。测试使用真实 DSH 和文件工具，模型回复由本地模拟供应商提供。受测版本、已知例外和测试边界见[验证报告](dsh-persistent-team/docs/verification.md)。

在仓库根目录使用 Node.js 24.9.0 或更高版本运行测试和打包。

```sh
npm install
npm test
npm pack
```

[任务调度](dsh-persistent-team/engine.js) · [对话续跑](dsh-persistent-team/conversation.js) · [文件验收](dsh-persistent-team/evidence.js) · [版本适配](dsh-persistent-team/compat.js) · [插件界面](dsh-persistent-team/client.js)

## 许可与致谢

本项目采用 [MIT 许可证](LICENSE)，是独立开发的第三方 DSH 插件。主会话续跑与反例检查的设计参考了 [DSH Persistent SSR](https://github.com/EuronSSR-01/DSH-Persistent-SSR)。使用 Persistent Team 无需安装 SSR 或登录 Codex。


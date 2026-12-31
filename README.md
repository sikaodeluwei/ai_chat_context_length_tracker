# Context Meter

[English](#english) · [中文](#中文)

## English

Context Meter is a Chrome extension for **ChatGPT, Claude and Gemini**. It counts or estimates visible conversation text locally and helps you prepare a handoff. [Accuracy tests and limitations](docs/accuracy.md) explain why the percentage cannot tell you exactly how much room remains.

![Text estimate with a partial count](docs/text.png)

### Read the meter

- **Text ≈ 22%** means the estimated text is about 22% of the selected model's total window. Hidden context and output space also use that window. You cannot infer that 78% remains.
- **Partial** means a full scan hasn't finished. **Count whole chat** scrolls up and back down to find older messages. Use **Cancel** or the mouse wheel to stop. Recount after editing, deleting or branching. A completed scan can still miss content the site never displayed.
- **ChatGPT** uses your plan and mode. Auto tries to read the model label. If it can't, the meter uses Instant and says so. Free reasoning shows tokens because its window varies.
- **Claude** starts with a token estimate for 4.7 and newer. Choose **Claude 4.6** for that model family. Select 200K, 500K or 1M only if you know your [window size](https://support.claude.com/en/articles/8606394-how-large-is-the-context-window-on-paid-claude-plans). Check it again when changing models. Claude can summarize old turns while keeping them visible.
- **Gemini** defaults to Free. Select your [plan](https://support.google.com/gemini/answer/16275805?hl=en) for a 32K, 128K or 1M reference window.
- **Loaded messages only** with a fraction means Gemini has empty message placeholders. The meter hides the percentage until those gaps are filled. Without stable message IDs the meter counts only the current view and disables scanning and marking. **No messages detected** means the page is loading or the layout is unrecognized.
- The bar turns yellow at 60% and red at 80%. **Handoff prompt** appends a request for a summary to your draft. Review it and press Send yourself.

### Files and connected apps

![File or app mode with unknown total usage and early handoff](docs/mixed.png)

A [connected app can fill a chat](https://help.openai.com/en/articles/20001639-why-does-chatgpt-say-context-window-full-or-chat-memory-full) even with a short visible reply. Tick **Files or apps** for uploads, images or app activity. The percentage disappears and handoff becomes available immediately. The meter can also tick the box when it recognizes an attachment or tool element. This detection is experimental. Check it yourself if you used an app. Clearing the box overrides detection for that chat.

Open **Details** to see which inputs were detected.

- **Files** shows the number of file cards and how many have a known size. For recognized plain-text formats, the example assumes the entire file was read at the same UTF-8 bytes per token as the visible conversation. PDF, Office and archive sizes do not tell us their token counts. The extension never opens uploads.
- **Images** gives two reference scenarios for loaded previews. These use [GPT-6 Astra detail settings](https://developers.openai.com/api/docs/guides/images-vision), [Claude standard and high resolution](https://platform.claude.com/docs/en/build-with-claude/vision) or [Gemini low and high budgets](https://ai.google.dev/gemini-api/docs/media-resolution). The websites may use different settings.
- **Text plus these estimates** adds the visible text, sized text files and measured images under those assumptions. An early reminder appears if the higher example reaches 60% of a known window. The range describes two scenarios. Actual usage can fall outside both.
- **Tool indicators** counts visible tool elements. One element may represent several operations. The meter assigns no token cost to hidden results.

### Use past chats for earlier warnings

When the website reports that one conversation has reached its maximum length, verify the plan or window, click **Count whole chat**, then **Details → Mark chat as full**. Use **Undo full mark** to remove an example. Plan quotas and temporary rate limits do not qualify.

The meter compares other chats with the same plan setting, mode and mix of files, images and tool indicators. It suggests handoff when either visible text or tool indicators reach 60% of the smallest corresponding count you recorded. Details shows the sample count and observed range. A single example can trigger an early reminder. This is an experimental warning, with no statistical confidence guarantee. No sample data is preloaded.

### Install from source

1. Use **Code → Download ZIP** on GitHub and extract it. The older `context-meter_v0.2.1.zip` inside the repository is a historical build.
2. Open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and select the extracted folder containing the current `manifest.json`.
3. Refresh each chat website. Pick your settings separately on each site. If updating an unpacked copy in place, click **Reload** on the extension first and review the new site permissions. For upgrades from 0.4 or earlier, recount each chat once.

### How the estimate works

[content.js](content.js) checks rendered turns once a second. [tokens.js](tokens.js) uses local `o200k_base` counts for ChatGPT, a script and text-format adjustment for Claude, and an approximation using the Gemma 4 vocabulary for Gemini. The sites can use other models and include hidden instructions, tools or memory. See the [test report](docs/accuracy.md) for method, references and reproduction instructions.

[limits.js](limits.js) lists [ChatGPT's published total context windows](https://chatgpt.com/pricing/). These are separate from subscription usage quotas. There is no server, API key or build step.

### Privacy and terms

The extension makes no network requests. Each site's settings, chat and turn IDs, numeric measurements, scan state, timestamps and files/apps choices are stored locally for up to 200 chats per site. It separately keeps up to 200 optional full-chat examples per site. Message text and file names stay out of persistent storage. If the draft cannot be filled, the handoff prompt is copied to the clipboard.

This extension reads page text programmatically and optionally scrolls it. [OpenAI](https://openai.com/policies/terms-of-use/) restricts programmatic extraction. [Anthropic](https://www.anthropic.com/legal/consumer-terms) restricts automated access and harvesting. [Google](https://policies.google.com/terms) restricts certain forms of automated access. Review the applicable terms before use. This project is independent of these providers.

### Contributing

For a bug report, include your Chrome and extension versions, language, selected plan and mode, what you expected and what happened. Use a synthetic example or redact private details. Please keep the extension local and usable without a build step.

The bundled tokenizer includes [gpt-tokenizer's license](vendor/gpt-tokenizer.LICENSE) and [tiktoken's license](vendor/tiktoken.LICENSE). To reproduce the browser bundle from its upstream source, run these commands in a clean checkout. Users do not need npm.

```sh
npm install --no-save --package-lock=false --ignore-scripts gpt-tokenizer@4.1.2 esbuild@0.27.3
npx esbuild node_modules/gpt-tokenizer/esm/encoding/o200k_base.js --bundle --charset=utf8 --global-name=MeterBPE --outfile=vendor/o200k_base.js
```

The optional [browser test](tests/extension.cjs) loads the unpacked extension in a temporary profile. Requests are intercepted locally. With Node.js 22+ and Playwright available, run the following from the repository root.

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node --test tests/extension.cjs
```

The screenshots above and below use synthetic test pages. Live site markup can change.

## 中文

Context Meter 是一款支持 **ChatGPT、Claude 和 Gemini** 的 Chrome 扩展。它在浏览器本地估算对话文字量，帮助你提前准备交接摘要。详见[准确度测试及局限](docs/accuracy.md)。

![部分对话的文字估算](docs/zhtext.png)

### 使用方法

- **文字约 22%** 表示已统计的文字约占所选模型总上下文窗口的 22%。隐藏内容和生成回复也会占用空间，不能据此推算还剩 78%。
- **仅部分** 表示尚未完成整段对话的扫描。点击 **统计整个对话**，页面会自动向上再向下滚动。点击 **取消** 或滚动鼠标滚轮即可中止。编辑、删除或切换分支后建议重新统计。扫描完成也可能遗漏网页未显示的内容。
- ChatGPT 按套餐和模式估算。自动识别失败时按即时模式估算并提示。免费套餐思考模式仅显示文字 token 数。
- Claude 默认按 4.7 及更新版本估算。使用 4.6 时请选择 **Claude 4.6**。确认[模型窗口](https://support.claude.com/en/articles/8606394-how-large-is-the-context-window-on-paid-claude-plans)后可选 200K、500K 或 1M。切换模型后请重新核对。
- Gemini 默认使用免费套餐。可按[套餐](https://support.google.com/gemini/answer/16275805?hl=en)选择 32K、128K 或 1M。
- **仅统计已加载的消息** 后若显示条数，说明 Gemini 还有空白消息，补齐前会隐藏百分比。若网页没有提供稳定的消息 ID，扩展只统计当前页面的消息，无法扫描整段对话或标记已满。
- 60% 变黄，80% 变红。点击 **生成交接提示** 会在草稿末尾追加一段提示词。请自行检查并发送。

### 文件和应用操作

![使用文件或应用时提示总用量未知，并可提前交接](docs/zhmixed.png)

即使回复很短，[应用返回的数据也可能占满对话](https://help.openai.com/en/articles/20001639-why-does-chatgpt-say-context-window-full-or-chat-memory-full)。使用文件、图片或连接的应用时，请勾选 **有文件或应用操作**。此时百分比会隐藏，可立即生成交接提示。扩展会尝试识别部分附件和工具界面，识别功能仍在试验中，可能漏检。手动取消勾选后，该对话将不再自动勾选。

打开 **明细** 可查看识别结果。

- **文件** 显示附件数量和已知大小。纯文本文件按当前对话每个 token 对应的 UTF-8 字节数估算，假设文件被完整读取。PDF、Office 文档和压缩包只统计可见大小。扩展不会打开文件。
- **图片** 根据预览图及各平台 API 的两种分辨率或预算举例。网页版实际使用的模型、分辨率和精度可能不同。
- **文字加上述估算值** 包括已统计的文字、已知大小的纯文本文件和已知尺寸的图片。若较高的估算值达到已知窗口的 60%，会提前提示交接。两个示例之间的范围不代表实际用量的上下限。
- **工具活动标记** 统计页面上可识别的工具元素。一个标记可能对应多次操作。隐藏的工具返回内容无法计量。

### 用已满对话提前提醒

当网站明确提示某个对话已达到长度上限时，核对套餐和模式，点击 **统计整个对话**，再点击 **明细 → 标记已达对话上限**。误标后可点击 **撤销标记**。套餐额度耗尽或临时限流不适用于此标记。

扩展只比较套餐设置、模式和文件、图片、工具标记组合相同的其他对话。文字量或工具标记数达到对应历史最小值的 60% 时，扩展会提示交接。明细中显示样本数量和历史范围。一个样本就可能触发提醒，预测效果尚未经过真实对话验证。扩展不预置样本。

### 安装

1. 在 GitHub 点击 **Code → Download ZIP** 并解压。仓库内的 `context-meter_v0.2.1.zip` 是旧版本。
2. 打开 `chrome://extensions`，开启 **开发者模式**，点击 **加载已解压的扩展程序**，选择包含当前 `manifest.json` 的文件夹。
3. 刷新各网站，分别选择套餐和语言。原地更新扩展时请重新加载并核对新增的网站权限。从 0.4 或更早版本升级时，旧对话需要各重新统计一次。

### 估算、隐私与风险

ChatGPT 使用 `o200k_base` 编码，Claude 根据文字类型和语言进行修正，Gemini 使用 Gemma 4 词表近似计算。实际编码、保留的消息和隐藏内容可能不同，无法据此准确推算剩余空间。

扩展不发起网络请求，不将消息正文或文件名写入持久存储。设置、对话与消息段落 ID、估算值、扫描状态、上次使用时间及文件与应用标记仅保存在本地，每个网站最多保留 200 个对话。每个网站另可保存最多 200 条手动标记的已满对话记录，包括对话 ID、分组和统计数值。无法填入输入框时会将交接提示词复制到剪贴板。

本扩展通过脚本读取页面，并可按需自动滚动。使用前请阅读 [OpenAI](https://openai.com/policies/terms-of-use/)、[Anthropic](https://www.anthropic.com/legal/consumer-terms) 和 [Google](https://policies.google.com/terms) 关于自动访问及数据提取的限制。本项目与上述公司无关联。

<details>
<summary>Earlier screenshots · 历史版本截图</summary>


<img width="816" height="236" alt="屏幕截图 2026-12-23 054756" src="https://github.com/user-attachments/assets/0c9316fe-c9f3-428c-9bbb-d101c6a78f79" />

<img width="876" height="220" alt="image" src="https://github.com/user-attachments/assets/8470d6de-9bf2-4591-bf54-e0f3ecd414e5" />

<img width="1096" height="224" alt="image" src="https://github.com/user-attachments/assets/245e7b3b-ae39-424f-bd16-de7e949d3494" />

<img width="964" height="212" alt="image" src="https://github.com/user-attachments/assets/dde4ae9a-d133-4644-8c02-1d59852062e4" />

<img width="776" height="232" alt="image" src="https://github.com/user-attachments/assets/e9ed5c3f-bee9-4053-98b5-2d96e079b883" />

<img width="868" height="238" alt="image" src="https://github.com/user-attachments/assets/78f52c13-9a95-4cf8-afa9-13195054bbb4" />
<img width="1612" height="394" alt="image" src="https://github.com/user-attachments/assets/41915819-7ef0-4c6a-98bf-33eaec7566ff" />
<img width="1582" height="508" alt="image" src="https://github.com/user-attachments/assets/b6dc807e-a33e-4427-b601-c9295ecd9bf6" />
<img width="900" height="220" alt="image" src="https://github.com/user-attachments/assets/6e02a507-3fbc-4eed-9c76-eb21da2b2e4e" />
<img width="1016" height="226" alt="image" src="https://github.com/user-attachments/assets/edd69215-916b-4f0b-a2e4-7aaf0f65d5e6" />

</details>

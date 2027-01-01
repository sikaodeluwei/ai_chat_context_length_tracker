# Context Meter

[English](#english) · [中文](#中文)

## English

Context Meter is a local browser extension for **ChatGPT, Claude and Gemini**. It counts or estimates visible conversation text locally and helps you prepare a handoff. [Accuracy tests and limitations](docs/accuracy.md) explain why the percentage cannot tell you exactly how much room remains.

![Text estimate with a partial count](docs/text.png)

### Read the meter

- **Text ≈ 22%** means the estimated text is about 22% of the selected model's total window. Hidden context and output space also use that window. You cannot infer that 78% remains.
- **Partial** means a full scan hasn't finished. **Count whole chat** scrolls up and back down to find older messages. Use **Cancel** or the mouse wheel to stop. Recount after editing, deleting or branching. A completed scan can still miss content the site never displayed.
- **ChatGPT** uses your plan and mode. Auto tries to read the model label. If it can't, the meter uses Instant and says so. Free reasoning shows tokens because its window varies.
- **Claude** starts in Auto mode. It looks for a visible model selector and uses the 4.7+ estimate if the model is unclear. On a paid plan, select **Paid · Auto** to look up a known [chat window](https://support.claude.com/en/articles/8606394-how-large-is-the-context-window-on-paid-claude-plans). Sonnet 5.5 and 5.6 can vary with Cowork settings, so pick the window manually. Claude can summarize older turns while keeping them visible.
- **Gemini** defaults to Free. Pick your [plan](https://support.google.com/gemini/answer/16275805?hl=en) or try **Auto**. Auto requires an explicit AI subscription badge. A Pro model name alone cannot establish your plan.
- **Loaded messages only** with a fraction means Gemini has empty message placeholders. The meter hides the percentage until those gaps are filled. Without stable message IDs the meter counts only the current view and disables scanning and marking. **No messages detected** means the page is loading or the layout is unrecognized.
- The meter turns yellow at 60% and red at 80%. Use **−** to minimize or **+** to reopen the controls. Open **Details** to check the reference window, see a breakdown or prepare a handoff at any time. **Handoff prompt** appends a request for a summary to your draft. Review it and press Send yourself.
- Turn on **Estimate draft** in Details to preview the effect of a long message before sending. Preview runs locally while Details is open. The draft stays separate from the conversation count. Its text and count are never saved.

### Files and connected apps

![File or app mode with unknown total usage and early handoff](docs/mixed.png)

A [connected app can fill a chat](https://help.openai.com/en/articles/20001639-why-does-chatgpt-say-context-window-full-or-chat-memory-full) even with a short visible reply. Tick **Files or apps** for uploads, images or app activity. The percentage disappears and handoff becomes available immediately. The meter can also tick the box when it recognizes an attachment or tool element. This detection is experimental. Check it yourself if you used an app. Clearing the box overrides detection for that chat.

Open **Details** to see which inputs were detected.

- **Files** shows how many attachments have a visible size. For supported text files, the meter estimates what it would take to read them in full, even when the message has no other text. It uses different UTF-8 bytes per token for prose, code and structured data. The range reflects [80 calibration samples](docs/accuracy.md#file-size-estimates) and can miss unusual files. PDFs, Office documents, archives and files without a size are listed as unestimated. The extension never opens uploads.
- When the site hides a size, open **Details → File and reasoning calculator**. Enter the size and choose the units and type. This standalone preview leaves the recorded count unchanged.
- **Images** gives two reference scenarios for loaded previews. These use [GPT-6 Astra detail settings](https://developers.openai.com/api/docs/guides/images-vision), [Claude standard and high resolution](https://platform.claude.com/docs/en/build-with-claude/vision) or [Gemini low and high budgets](https://ai.google.dev/gemini-api/docs/media-resolution). The websites may use different settings.
- **Text plus these estimates** adds the visible text, sized text files and measured images under those assumptions. An early reminder appears if the higher example reaches 60% of a known window. The range describes two scenarios. Actual usage can fall outside both.
- **Tool indicators** counts visible tool elements. One element may represent several operations. The meter assigns no token cost to hidden results.

### Model and reasoning prices

**Details** shows the model and effort when an explicit label is visible. Generic labels such as Auto or Pro do not identify an API model. In **File and reasoning calculator** you can choose a model for comparison and change the example reasoning token count. These choices reset when you switch chats and do not change the selected context window.

The meter prices the counted conversation as one uncached text input at [standard API rates](pricing.js). The file scenario includes text files with known sizes when **Files or apps** is active. Drafts, images, tools, hidden instructions, cache discounts and prior requests are excluded. Longer inputs can cross a price threshold. A range can span two price tiers.

Thinking tokens use the output rate. Effort, elapsed time and prices cannot reveal the actual reasoning count. The example starts at 1,000 tokens and never changes the context meter. These prices are hypothetical API comparisons. Web subscription fees and usage limits are separate.

Rates were checked on 2027-01-01 against [OpenAI](https://developers.openai.com/api/docs/pricing), [Claude](https://platform.claude.com/docs/en/about-claude/pricing) and [Gemini](https://aistudio.google.com/docs/pricing). See [OpenAI reasoning](https://developers.openai.com/api/docs/guides/reasoning) and [Claude thinking](https://platform.claude.com/docs/en/build-with-claude/thinking/pricing) for billing details. The table is bundled locally. Changes to pricing require a new version.

### Use past chats for earlier warnings

When the website reports that one conversation has reached its maximum length, verify the plan or window, click **Count whole chat**, then **Details → Mark chat as full**. Use **Undo full mark** to remove an example. Plan quotas and temporary rate limits do not qualify.

The meter compares chats on the same site with the same plan or window, mode and mix of files, images and tool indicators. It suggests handoff when text or tool activity reaches 60% of the corresponding baseline. With one or two examples the baseline is the smaller value. With three or more it uses the median so one unusually short chat has less influence. Details shows the sample count, range and reminder threshold. A single example can trigger an early reminder. This is an experimental warning, with no statistical confidence guarantee. No sample data is preloaded.

### Install from source

1. Use **Code → Download ZIP** on GitHub and extract it. The older `context-meter_v0.2.1.zip` inside the repository is a historical build.
2. In Chrome or Edge open the extensions page, turn on **Developer mode** and choose **Load unpacked**. Select the folder containing the top-level `manifest.json`. In Firefox use `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on** and select that manifest. Temporary installs last until restart.
3. Reload the extension and refresh the chat tabs. Check the settings separately on each site. When upgrading from an earlier version, run **Count whole chat** again. The new message filters invalidate older measurements. Manual full-chat examples and file choices carry over.

### How the estimate works

[content.js](content.js) reacts to page changes and batches streaming updates. [tokens.js](tokens.js) uses local `o200k_base` counts for ChatGPT, a script and text-format adjustment for Claude, and an approximation using the Gemma 4 vocabulary for Gemini. The sites can use other models and include hidden instructions, tools or memory. See the [test report](docs/accuracy.md) for methods, references and reproduction instructions.

[limits.js](limits.js) lists [ChatGPT's published total context windows](https://chatgpt.com/pricing/). These are separate from subscription usage quotas. There is no server, API key or build step.

### Privacy and terms

The extension makes no network requests. It reads loaded chat messages and visible attachment metadata on the three supported sites. It uses the browser’s local extension storage. Each site's settings, chat and turn IDs, numeric measurements, scan state, timestamps and files/apps choices are stored locally for up to 200 chats per site. It separately keeps up to 200 optional full-chat examples per site. Message text and file names stay out of persistent storage. If the draft cannot be filled, the extension tries to copy the handoff prompt to the clipboard. If copying fails, the prompt appears in Details.

This extension reads page text programmatically and optionally scrolls it. [OpenAI](https://openai.com/policies/terms-of-use/) restricts programmatic extraction. [Anthropic](https://www.anthropic.com/legal/consumer-terms) restricts automated access and harvesting. [Google](https://policies.google.com/terms) restricts certain forms of automated access. Review the applicable terms before use. This project is independent of these providers.

### Contributing

See [Contributing](CONTRIBUTING.md) for setup, testing, packaging and safe bug reports. Context Meter code is available under the [MIT License](LICENSE). Third-party components keep their own licenses, including the [Gemma vocabulary](vendor/gemma4.LICENSE).

The bundled tokenizer includes [gpt-tokenizer's license](vendor/gpt-tokenizer.LICENSE) and [tiktoken's license](vendor/tiktoken.LICENSE). To reproduce the browser bundle from its upstream source, run these commands in a clean checkout. Users do not need npm.

```sh
npm install --no-save --package-lock=false --ignore-scripts gpt-tokenizer@4.1.2 esbuild@0.27.3
npx esbuild node_modules/gpt-tokenizer/esm/encoding/o200k_base.js --bundle --charset=utf8 --global-name=MeterBPE --outfile=vendor/o200k_base.js
```

The screenshots above and below use synthetic test pages. Live site markup can change.

## 中文

Context Meter 是一款支持 **ChatGPT、Claude 和 Gemini** 的浏览器扩展。它在浏览器本地估算对话文字量，帮助你提前准备交接摘要。详见[准确度测试及局限](docs/accuracy.md)。

![部分对话的文字估算](docs/zhtext.png)

### 使用方法

- **文字约 22%** 表示已统计的文字约占所选模型总上下文窗口的 22%。隐藏内容和生成回复也会占用空间，不能据此推算还剩 78%。
- **仅部分** 表示尚未完成整段对话的扫描。点击 **统计整个对话**，页面会自动向上再向下滚动。点击 **取消** 或滚动鼠标滚轮即可中止。编辑、删除或切换分支后建议重新统计。扫描完成也可能遗漏网页未显示的内容。
- ChatGPT 按套餐和模式估算。自动识别失败时按即时模式估算并提示。免费套餐思考模式仅显示文字 token 数。
- Claude 默认自动识别模型。若无法确认，会提示按 4.7+ 估算。付费用户可选 **付费版 · 自动** 查找已知的[聊天窗口](https://support.claude.com/en/articles/8606394-how-large-is-the-context-window-on-paid-claude-plans)。Sonnet 5.5 和 5.6 的窗口可能受 Cowork 设置影响，请手动选择。
- Gemini 默认使用免费套餐。请手动选择[套餐](https://support.google.com/gemini/answer/16275805?hl=en)，或尝试自动识别。仅显示 Pro 模型名称时无法确认订阅套餐。
- **仅统计已加载的消息** 后若显示条数，说明 Gemini 还有空白消息，补齐前会隐藏百分比。若网页没有提供稳定的消息 ID，扩展只统计当前页面的消息，无法扫描整段对话或标记已满。
- 60% 变黄，80% 变红。点击 **−** 精简显示，点击 **+** 展开。打开 **明细** 随时可用 **生成交接提示**。提示词会追加到草稿末尾，请自行检查并发送。
- 在明细中开启 **估算草稿**，可以预览发送后的文字量。预览仅在明细展开时在本地计算，草稿正文与估算值都不会保存。

### 文件和应用操作

![使用文件或应用时提示总用量未知，并可提前交接](docs/zhmixed.png)

即使回复很短，[应用返回的数据也可能占满对话](https://help.openai.com/en/articles/20001639-why-does-chatgpt-say-context-window-full-or-chat-memory-full)。使用文件、图片或连接的应用时，请勾选 **有文件或应用操作**。此时百分比会隐藏，可立即生成交接提示。扩展会尝试识别部分附件和工具界面，识别功能仍在试验中，可能漏检。手动取消勾选后，该对话将不再自动勾选。

打开 **明细** 可查看识别结果。

- **文件** 显示附件数量和已知大小。即使没有消息正文，也可以根据文件大小粗估读入全文所需的 token。文章、代码和结构化数据分别使用不同的换算率。范围来自 [80 份校准样本](docs/accuracy.md#file-size-estimates)，实际结果可能超出范围。PDF、Office 文档、压缩包和未知大小的文件单列为未估算。扩展不会打开附件。
- 网站未显示文件大小时，可以在 **明细 → 试算文件和推理费用** 中输入大小、单位和内容类型。此预览单独显示，不计入对话。
- **图片** 根据预览图及各平台 API 的两种分辨率或预算举例。网页版实际使用的模型、分辨率和精度可能不同。
- **文字加上述估算值** 包括已统计的文字、已知大小的纯文本文件和已知尺寸的图片。若较高的估算值达到已知窗口的 60%，会提前提示交接。两个示例之间的范围不代表实际用量的上下限。
- **工具活动标记** 统计页面上可识别的工具元素。一个标记可能对应多次操作。隐藏的工具返回内容无法计量。

### 模型与推理价格

**明细** 根据网页的模型选择器识别具体模型与推理强度。只有 Auto 或 Pro 等信息时，不会猜测价格。可在 **试算文件和推理费用** 中手动选择计价模型、修改示例推理 token 数。切换对话会清空这些选择，计价模型不会改变上下文窗口设置。

按已统计的文字作为一次未缓存输入，使用[标准 API 价格](pricing.js)试算。勾选文件模式后，还会包含已知大小的文本文件估算。实际网页订阅费用与额度另计。试算不包括草稿、图片、工具、隐藏指令、缓存优惠或之前的请求。较长输入可能跨越价格档位。

推理按输出 token 单价试算。模型、推理强度和耗时无法确定实际推理用量。默认的 1,000 个 token 仅作示例，不计入上下文用量。价格表于 2027 年 1 月 1 日核对，随扩展版本更新。

### 用已满对话提前提醒

当网站明确提示某个对话已达到长度上限时，核对套餐和模式，点击 **统计整个对话**，再点击 **明细 → 标记已达对话上限**。误标后可点击 **撤销标记**。套餐额度耗尽或临时限流不适用于此标记。

扩展只比较同一网站中套餐或窗口、模式和文件、图片、工具标记组合相同的对话。文字量或工具标记数达到对应参考值的 60% 时提示交接。只有一到两个样本时取最小值，三个及以上时取中位数。明细中显示样本数量、历史范围和提醒阈值。此提醒仍在试验中，扩展不预置样本。

### 安装

1. 在 GitHub 点击 **Code → Download ZIP** 并解压。仓库内的 `context-meter_v0.2.1.zip` 是旧版本。
2. 在 Chrome 或 Edge 扩展管理页面开启 **开发者模式**，点击 **加载已解压的扩展程序**，选择顶层包含 `manifest.json` 的文件夹。Firefox 可在 `about:debugging#/runtime/this-firefox` 临时加载该文件，重启后需重新加载。
3. 重新加载扩展并刷新网页，分别核对各网站设置。新版调整了消息识别规则，升级后请重新统计旧对话。手动标记的已满对话和文件选项会保留。

### 估算、隐私与风险

ChatGPT 使用 `o200k_base` 编码，Claude 根据文字类型和语言进行修正，Gemini 使用 Gemma 4 词表近似计算。实际编码、保留的消息和隐藏内容可能不同，无法据此准确推算剩余空间。

扩展不发起网络请求，不将消息正文或文件名写入持久存储。设置、对话与消息段落 ID、估算值、扫描状态、上次使用时间及文件与应用标记仅保存在本地，每个网站最多保留 200 个对话。每个网站另可保存最多 200 条手动标记的已满对话记录，包括对话 ID、分组和统计数值。无法填入输入框时会尝试将交接提示词复制到剪贴板，若失败则在明细中显示。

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

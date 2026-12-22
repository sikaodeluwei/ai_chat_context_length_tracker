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


[中文](#中文) | [English](#english)

## 中文

一个轻量的 Chrome 扩展，显示当前 ChatGPT 对话大约用了多少上下文 仅此 (不计算载入文件，执行操作)，帮你判断什么时候该换一个新对话。
这个工具适合以文字为主的对话。对于涉及大量文件或应用操作（如编辑 Google Slides）的对话，百分比并不可靠。
目前只支持 ChatGPT 网页版（chatgpt.com）。

### 功能
- 在输入框旁显示上下文用量百分比
- 60% 变黄，80% 变红
- 一键统计整个对话（自动滚动页面）
- 记住统计过的对话，下次打开无需重新滚动
- 从 60% 起可一键生成交接提示，由你自己发送
- 支持套餐和模式选择（即时 / 思考）
- 界面支持中文和英文

### 安装
1. 点击本页的 **Code → Download ZIP** (context-meter_v0.2.1.zip)，然后解压。
2. 在 Chrome 打开 `chrome://extensions`，开启右上角的**开发者模式**。
3. 点击**加载已解压的扩展程序**，选择包含 `manifest.json` 的文件夹。
4. 刷新 chatgpt.com。

### 使用
- **至少 N%**：页面只加载了部分对话。点击**统计整个对话**。
- **约 N%**：整个对话已统计，新回复会自动计入。
- 滚动时如需停止统计，点击**取消**或直接滚动鼠标滚轮。

### 估算的局限
数字是估算值。文件、图片、系统指令和记忆不计入，实际用量可能更高。上下文上限来自第三方资料，未经 OpenAI 官方确认，可在 `limits.js` 中修改。

### 隐私与风险
本扩展不发送任何数据，只在你的浏览器中保存对话 ID、消息段落 ID 和 token 数量，不保存对话内容。

OpenAI 的使用条款禁止以自动或程序化方式提取数据或输出内容。本扩展会用脚本读取页面，“统计整个对话”还会自动滚动页面。使用风险由你自行承担。本项目与 OpenAI 无关。

## English

A lightweight Chrome extension that shows roughly how full your current ChatGPT chat is, text token only (does not include files uploaded, actions performed), so you know when to start a new one.
Best for text-based chats. For chats with many files or app actions (such as editing Google Slides), the percentage is not reliable.
Currently works on the ChatGPT website (chatgpt.com) only.

### Features
- Context usage shown as a percentage by the message box
- Yellow from 60%, red from 80%
- One click counts the whole chat (scrolls the page for you)
- Remembers counted chats, so you don't need to scroll again
- From 60%, a button fills in a handoff prompt, which you send yourself
- Plan and mode menus (Instant / Thinking)
- English and 中文

### Install
1. Click **Code → Download ZIP** (context-meter_v0.2.1.zip) on this page, then unzip.
2. Open `chrome://extensions` in Chrome and turn on **Developer mode**.
3. Click **Load unpacked** and choose the folder containing `manifest.json`.
4. Refresh chatgpt.com.

### Use
- **at least N%**: only part of the chat is loaded. Click **Count whole chat**.
- **approx. N%**: the whole chat was counted. New replies are added automatically.
- To stop a count, click **Cancel** or use your mouse wheel.

### Limits of the estimate
Files, images, system instructions and memory are not counted, so real usage may be higher. Context limits come from third-party sources, not confirmed by OpenAI, and can be edited in `limits.js`.

### Privacy and risk
The extension sends nothing. It saves chat IDs, turn IDs and token numbers in your browser, never message text.

OpenAI's terms forbid automatically or programmatically extracting data or output. This extension reads the page with a script, and "Count whole chat" also scrolls it for you. Use it at your own risk. Not affiliated with OpenAI.

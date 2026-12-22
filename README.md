# Context Meter

A small Chrome extension that shows roughly how full your ChatGPT chat is, so you know when to start a new one.

## Install
1. Download and unzip.
2. Open `chrome://extensions` and turn on Developer mode.
3. Click "Load unpacked" and choose the folder containing `manifest.json`.
4. Refresh chatgpt.com.

## Use
- "at least N%": only part of the chat has been loaded. Click "Count whole chat" once.
- "approx. N%": the whole chat was counted. New replies are added automatically.
- Yellow from 60%, red from 80%. "Handoff prompt" fills the message box; you press send.
- The language menu switches the buttons and the prompt between 中文 and English.

## Limits of the estimate
Files, images, hidden instructions and memory are not counted. Limits in `limits.js` come from third-party guides.

## Privacy and risk
Sends nothing. Saves chat IDs, turn IDs and token numbers in your browser, never message text.

OpenAI's terms forbid automatically or programmatically extracting data or output. This extension reads the page
with a script, and "Count whole chat" also scrolls it for you. Use it at your own risk.

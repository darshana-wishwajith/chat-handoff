# Chat Handoff

![Chat Handoff: change the AI, keep the chat](docs/cover.png)

A free, open source Chrome extension that carries your chats, files and memory between Claude, ChatGPT and Gemini.

## Screenshots

Shown with sample data.

| Handoff | Files and shared memory | Settings |
|---|---|---|
| <img src="docs/screenshots/handoff.png" width="260" alt="Saved chat and generated handoff"> | <img src="docs/screenshots/memory.png" width="260" alt="Saved files and shared memory list"> | <img src="docs/screenshots/settings.png" width="260" alt="Settings for message count and API keys"> |

## Features
- Saves the chats you open on the three sites in your browser
- Builds a handoff summary, with or without an API key
- Inserts the summary and saved files into a new chat
- Keeps a memory list you can reuse across tools and accounts

## Install

1. Download `chat-handoff-v3.4.0-store.zip` from the [latest release](../../releases/latest).
2. Unzip it into a folder you will keep. Chrome loads the extension from that folder.
3. Open `chrome://extensions` and turn on **Developer mode**.
4. Click **Load unpacked** and choose the folder that contains `manifest.json`.
5. Reload any open Claude, ChatGPT or Gemini tabs.

## Use

### Continue a chat somewhere else
1. Open the chat you want to move. It is saved automatically after a few seconds. Scroll through long chats so that all messages load.
2. Open a new chat in the other account or AI tool.
3. Click the Chat Handoff icon and pick the saved chat.
4. Choose **No API (free)** or **AI summary (API)**, then click **Generate handoff**.
5. Check the text, click **Insert into this page**, check the attached files, then press Send.

You can also use **Copy** or **Download .md**. Files marked **add manually** must be attached by hand.

### Share memory between tools
1. In the first AI, open the popup, click **1. Ask this AI**, then press Send.
2. After it replies, click **2. Save its reply** and edit the list.
3. In the other AI or account, click **3. Insert here** and press Send.

### AI summaries (optional)
Open **Settings**, enter your own API key and model name, then click **Save settings**. Your provider may charge for API use.

### Move to another browser
Use **Export all chats** on the old browser and **Import** on the new one. API keys are not exported.

## Privacy
Chats, memory and API keys are stored unencrypted in your browser. Nothing is sent to the developer. See the [privacy policy](PRIVACY.md).

## Limits
Website changes can break capture or insert. Messages that never loaded on screen are not saved. Check each service's terms before use. Not affiliated with Anthropic, OpenAI or Google.

## Development
Run `npm install`, then `npm run build` to rebuild the CSS. Report bugs in [Issues](../../issues).

## License
[MIT](LICENSE)

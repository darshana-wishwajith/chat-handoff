# Chat Handoff 3.4.0

First public release. Carry your chats, files and memory between Claude, ChatGPT and Gemini.

## Highlights
- Handoff summaries with or without an API key
- Shared memory list between AI tools and accounts
- File carry-over, export and import
- New icon

## Fixed since earlier builds
- Saved code keeps its indentation, and unloaded messages are no longer dropped
- Insert keeps the text you already typed
- Delete and overwriting edits now ask for a second click

## Install

1. Download `chat-handoff-v3.4.0-store.zip` from **Assets** below.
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

## Known limits
Website changes can break capture or insert. Saved data is not encrypted. Not affiliated with Anthropic, OpenAI or Google.

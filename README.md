# Chat Handoff
Save a chat from Claude, ChatGPT or Gemini and continue it in another chat, account or assistant.

## Install
Download this repo, open `chrome://extensions`, turn on Developer mode, choose **Load unpacked**, select the folder, then reload open chat tabs.

## Shared memory
Ask one AI to list what it remembers, save the reply, then insert the list into another AI or account. It is one list per browser profile; use Export/Import to move it to another browser.

## Privacy
- Chats on the three supported sites are saved automatically in this browser profile.
- No-API mode sends nothing anywhere. API mode sends the transcript to the provider you pick.
- API keys and chats are stored unencrypted in extension storage.

## Limits
Page layouts change often, which can break capture. Messages never loaded on screen are not saved. Check each service's terms before use. Not affiliated with Anthropic, OpenAI or Google.

## Build CSS
`npm install && npm run build`

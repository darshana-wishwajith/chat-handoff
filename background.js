// Chat Handoff v3 - background: calls the AI provider to write the summary.
const SYSTEM = `You write handoff summaries so a new AI chat can continue exactly where an old chat stopped.
Output plain Markdown with these sections:
## Goal
## Decisions made (and why)
## Progress so far
## Important code, text and data (keep complete, never shorten code)
## Open questions / problems
Be specific and factual. Do not invent anything. Do not add a "next steps" section.`;

async function callProvider({ provider, key, model, transcript }) {
  const userText = "Summarize this conversation for handoff:\n\n" + transcript;

  if (provider === "anthropic") {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true"
      },
      body: JSON.stringify({ model, max_tokens: 4096, system: SYSTEM, messages: [{ role: "user", content: userText }] })
    });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error?.message || "Anthropic error " + r.status);
    return (j.content || []).map((c) => c.text || "").join("");
  }

  if (provider === "openai") {
    const r = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer " + key },
      body: JSON.stringify({ model, messages: [{ role: "system", content: SYSTEM }, { role: "user", content: userText }] })
    });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error?.message || "OpenAI error " + r.status);
    return j.choices?.[0]?.message?.content || "";
  }

  if (provider === "gemini") {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM }] },
        contents: [{ role: "user", parts: [{ text: userText }] }]
      })
    });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error?.message || "Gemini error " + r.status);
    return (j.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("");
  }
  throw new Error("Unknown provider");
}

chrome.runtime.onMessage.addListener((msg, _s, send) => {
  if (msg.type !== "summarize") return;
  callProvider(msg)
    .then((text) => send({ ok: true, text: text.trim() }))
    .catch((e) => send({ ok: false, error: e.message || String(e) }));
  return true;
});

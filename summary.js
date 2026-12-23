// Handoff text builders (used by the popup)
const HandoffBuilder = (() => {
  const clip = (t, n) => (t.length > n ? t.slice(0, n).trimEnd() + " …" : t);
  const label = (r) => (r === "user" ? "User" : "Assistant");
  const NOISE = [/^(download all|copy|retry|edit|share|failed|show more|show less|regenerate)$/i, /^\d+\s+(seconds?|minutes?|hours?|days?|weeks?|months?)\s+ago$/i, /^(just now|yesterday)$/i, /^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2},?\s+\d{1,2}:\d{2}\s*(am|pm)?$/i, /^·?\s*(html|pdf|png|svg|docx|md|json|css|js|zip)$/i, /^[\w .-]+\.(png|jpe?g|webp|gif|pdf|zip)$/i];
  const TOOL = /^(read|ran|created|shared|updated|edited|searched|viewed|wrote|used|fetched|looked|writing|reading|laying out|wiring|weighing)\b[^!?:]{0,110}[^.!?:\s]$/i;
  // also cleans chats saved by older versions
  function tidy(m) {
    let first = true, fence = false; const out = [];
    for (const line of (m.text || "").split("\n")) {
      let s = line.trim();
      if (s.startsWith("```")) { fence = !fence; out.push(s); continue; }
      if (fence) { out.push(line); continue; }
      if (s && first) { first = false; const x = s.replace(/^(claude|chatgpt|gemini)\s+(responded|said)\s*:?\s*/i, ""); if (x !== s) { s = x; if (!s) continue; } }
      if (s && NOISE.some((r) => r.test(s))) continue;
      if (s && m.role === "assistant" && TOOL.test(s) && s.length < 110) continue;
      out.push(s && line.trimEnd());
    }
    return { ...m, text: out.join("\n").replace(/\n{3,}/g, "\n\n").trim() };
  }
  const fileLine = (f) => {
    const tag = f.index != null ? `[Image ${f.index}] ` : "";
    return `- ${tag}${f.name}${f.manual ? " (could not be saved automatically, I will attach it myself)" : " (attached)"}\n`;
  };

  function transcript(chat, cap = 150000) {
    const full = chat.messages.map(tidy).filter((m) => m.text).map((m) => `[${label(m.role)}]\n${m.text}`).join("\n\n");
    if (full.length <= cap) return full;
    const head = 10000;
    return full.slice(0, head) + "\n\n[... middle of conversation trimmed ...]\n\n" + full.slice(full.length - (cap - head));
  }

  function rulesBody(chat, keep) {
    const msgs = chat.messages.map(tidy).filter((m) => m.text);
    const older = msgs.slice(0, Math.max(0, msgs.length - keep));
    const firstUser = msgs.find((m) => m.role === "user");
    let out = "### Original goal\n" + (firstUser ? clip(firstUser.text, 1500) : "(not found)") + "\n";
    if (older.length) {
      out += "\n### Earlier messages (short)\n";
      older.forEach((m) => { out += `- **${label(m.role)}:** ${clip(m.text.replace(/```[\s\S]*?```/g, "[code]").replace(/\s+/g, " "), 300)}\n`; });
      const codes = older.flatMap((m) => m.codes || []);
      if (codes.length) {
        out += "\n### Code from earlier messages (full)\n";
        codes.forEach((c) => { out += "```\n" + c + "\n```\n"; });
      }
    }
    return out;
  }

  function build(chat, { body, keep, apiNote }) {
    const recent = chat.messages.map(tidy).filter((m) => m.text).slice(-keep);
    let t = `I am continuing a chat that started on ${chat.siteName} in another account. Read this handoff carefully, then continue from "What to do next". Ask me if anything is unclear.\n\n`;
    t += `# Handoff: ${chat.title}\nSource: ${chat.siteName}, ${chat.messages.length} messages, saved ${new Date(chat.updatedAt).toLocaleString()}${apiNote ? "\nSummary written by: " + apiNote : ""}\n\n`;
    t += `## Summary\n${body}\n\n`;
    t += `## Recent messages (full)\n`;
    recent.forEach((m) => { t += `\n### ${label(m.role)}\n${m.text}\n`; });
    const files = chat.files || [];
    if (files.length) {
      t += `\n## Files from the chat\nWhere a message shows [Image N], that is the place of image N from this list.\n`;
      files.slice().sort((a, b) => (a.index ?? 999) - (b.index ?? 999)).forEach((f) => { t += fileLine(f); });
    }
    t += `\n## What to do next\nContinue from the last user message above. If the last assistant reply looks unfinished, finish it first.\n`;
    return t;
  }

  return { transcript, rulesBody, build };
})();

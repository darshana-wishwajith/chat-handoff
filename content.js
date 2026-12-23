// Chat Handoff v3 - content script (Claude, ChatGPT, Gemini)
// All page selectors live in SITES. If a site changes its layout, edit only this block.
(() => {
  const SITES = {
    claude: {
      name: "Claude",
      test: (h) => h.includes("claude.ai"),
      msgSel: '[data-testid="user-message"], [data-testid="assistant-message"], .font-claude-response, .font-claude-message',
      role: (el) => (el.matches('[data-testid="user-message"]') ? "user" : "assistant"),
      input: 'div[contenteditable="true"].ProseMirror, fieldset div[contenteditable="true"], div[contenteditable="true"]',
      id: () => (location.pathname.match(/\/chat\/([\w-]+)/) || [])[1],
      fileCards: '[data-testid="file-thumbnail"]'
    },
    chatgpt: {
      name: "ChatGPT",
      test: (h) => h.includes("chatgpt.com") || h.includes("chat.openai.com"),
      msgSel: "[data-message-author-role]",
      role: (el) => (el.getAttribute("data-message-author-role") === "user" ? "user" : "assistant"),
      input: "#prompt-textarea, div[contenteditable='true'][data-virtualkeyboard], textarea",
      id: () => (location.pathname.match(/\/c\/([\w-]+)/) || [])[1],
      fileCards: ""
    },
    gemini: {
      name: "Gemini",
      test: (h) => h.includes("gemini.google.com"),
      msgSel: "user-query, model-response",
      role: (el) => (el.tagName.toLowerCase() === "user-query" ? "user" : "assistant"),
      input: "rich-textarea .ql-editor, div.ql-editor[contenteditable='true'], div[contenteditable='true']",
      id: () => (location.pathname.match(/\/app\/([\w-]+)/) || [])[1],
      fileCards: ""
    }
  };

  const siteKey = Object.keys(SITES).find((k) => SITES[k].test(location.hostname));
  if (!siteKey) return;
  const site = SITES[siteKey];
  const MAX_FILE = 8 * 1024 * 1024;

  const chatKey = () => `${siteKey}:${site.id() || location.pathname}`;

  function getMessageEls() {
    const all = Array.from(document.querySelectorAll(site.msgSel));
    return all.filter((el) => !all.some((o) => o !== el && o.contains(el)));
  }

  const observer = new MutationObserver(() => schedule());

  // ---------- text cleaning ----------
  const NOISE = [
    /^(download all|copy|retry|edit|share|failed|show more|show less|regenerate)$/i,
    /^\d+\s+(seconds?|minutes?|hours?|days?|weeks?|months?)\s+ago$/i,
    /^(just now|yesterday)$/i,
    /^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2},?\s+\d{1,2}:\d{2}\s*(am|pm)?$/i,
    /^\d{1,2}:\d{2}\s*(am|pm)$/i,
    /^·?\s*(html|pdf|png|svg|docx|md|json|css|js|zip)$/i, /^[\w .-]+\.(png|jpe?g|webp|gif|pdf|zip)$/i
  ];
  const TOOL = /^(read|ran|created|shared|updated|edited|searched|viewed|wrote|used|fetched|looked|writing|reading|laying out|wiring|weighing)\b[^!?:]{0,110}[^.!?:\s]$/i;

  function cleanText(t, role) {
    let first = true, fence = false;
    const out = [];
    for (const line of String(t || "").replace(/\r/g, "").split("\n")) {
      let s = line.trim();
      if (s.startsWith("```")) { fence = !fence; out.push(s); continue; }
      if (fence) { out.push(line); continue; }
      if (s && first) {
        first = false;
        const stripped = s.replace(/^(claude|chatgpt|gemini)\s+(responded|said)\s*:?\s*/i, "");
        if (stripped !== s) { s = stripped; if (!s) continue; }
      }
      if (s && NOISE.some((rx) => rx.test(s))) continue;
      if (s && role === "assistant" && TOOL.test(s) && s.length < 110) continue;
      out.push(s && line.trimEnd());
    }
    return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  }

  function isUiImage(img) {
    const src = img.currentSrc || img.src || "";
    if (!src || src.startsWith("data:image/svg")) return true;
    if (/avatar|emoji|favicon|logo|sprite|icon/i.test(src + " " + (img.className || "") + " " + (img.alt || ""))) return true;
    const w = img.naturalWidth || 0, h = img.naturalHeight || 0;
    if (img.complete && w > 0 && w < 48 && h < 48) return true;
    if (img.closest("button, [role='button'], header, nav") && !img.closest("[data-testid]")) return true;
    return false;
  }

  // Reads a message: removes UI clutter, puts [Image N] placeholders where images were.
  function readMessage(el, role, state) {
    const clone = el.cloneNode(true);
    clone.querySelectorAll("button, svg, style, script, noscript, [aria-hidden='true']").forEach((n) => n.remove());
    const origImgs = Array.from(el.querySelectorAll("img"));
    const cands = [];
    const cloneImgs = Array.from(clone.querySelectorAll("img"));
    // origImgs and cloneImgs differ in count if buttons held images; match by src
    cloneImgs.forEach((ci) => {
      const oi = origImgs.find((o) => (o.currentSrc || o.src) === (ci.currentSrc || ci.src)) || ci;
      if (isUiImage(oi)) { ci.remove(); return; }
      state.n += 1;
      const idx = state.n;
      const broken = oi.complete && (oi.naturalWidth || 0) === 0;
      ci.replaceWith(document.createTextNode(`\n[Image ${idx}${broken ? ": could not load" : ""}]\n`));
      if (!broken) cands.push({ url: oi.currentSrc || oi.src, index: idx, name: `image-${idx}` });
    });
    clone.querySelectorAll("pre").forEach((p) => { const code = (p.querySelector("code") || p).textContent.replace(/\n+$/, ""); p.textContent = "```\n" + code + "\n```"; });
    // innerText needs layout, so measure the clone in a hidden box, then discard pending mutations
    clone.style.cssText = "position:fixed;left:-99999px;top:0;width:800px;";
    document.body.appendChild(clone);
    const text = clone.innerText || clone.textContent || "";
    clone.remove();
    observer.takeRecords();

    el.querySelectorAll("a[download], a[href^='blob:']").forEach((a) => {
      cands.push({ url: a.href, index: null, name: a.getAttribute("download") || a.textContent.trim().slice(0, 80) || "download" });
    });
    if (site.fileCards && el.parentElement) {
      el.parentElement.querySelectorAll(site.fileCards).forEach((c) => {
        const name = (c.innerText || "").split("\n")[0].trim().slice(0, 100);
        if (name) cands.push({ manual: true, index: null, name, url: "card:" + name });
      });
    }
    const codes = Array.from(el.querySelectorAll("pre")).map((p) => p.innerText.trim()).filter(Boolean);
    return { text: cleanText(text, role), codes, cands };
  }

  function blobToDataUrl(blob) {
    return new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(r.result);
      r.onerror = rej;
      r.readAsDataURL(blob);
    });
  }

  async function fetchFile(url, name, index) {
    try {
      const resp = await fetch(url, { credentials: "include" });
      if (!resp.ok) return null;
      const blob = await resp.blob();
      if (blob.size > MAX_FILE || blob.size < 200) return null; // tiny = broken/placeholder image
      if (index != null && !blob.type.startsWith("image/")) return null;
      const ext = (blob.type.split("/")[1] || "bin").split("+")[0];
      return {
        v: 31, key: url.slice(0, 300), index, type: blob.type, size: blob.size,
        name: /\.\w{2,5}$/.test(name) ? name : `${name || "file"}.${ext}`,
        dataUrl: await blobToDataUrl(blob)
      };
    } catch (e) {
      return null;
    }
  }

  // Long chats unload off-screen messages, so keep what was saved before and after the visible part.
  function mergeMessages(old, now) {
    const same = (a, b) => a.role === b.role && a.text === b.text;
    const start = old.findIndex((m) => same(m, now[0]));
    if (start < 0) return now;
    const end = old.findIndex((m, i) => i >= start && same(m, now[now.length - 1]));
    return [...old.slice(0, start), ...now, ...(end < 0 ? [] : old.slice(end + 1))];
  }

  let saving = false, dirty = false;

  async function save() {
    if (saving) { dirty = true; return; }
    saving = true;
    try {
      const els = getMessageEls();
      if (!els.length) return;
      if (!site.id()) return; // unsaved "new chat" pages have no stable id
      const key = chatKey();
      const storeKey = "chat:" + key;
      const state = { n: 0 };
      const messages = [];
      const candidates = [];
      els.forEach((el) => {
        const role = site.role(el);
        const r = readMessage(el, role, state);
        if (!r.text) return;
        messages.push({ role, text: r.text, codes: r.codes });
        candidates.push(...r.cands);
      });
      if (!messages.length) return;

      const isKeep = (f) => f.v === 31 || String(f.key).startsWith("manual:");
      const prev = (await chrome.storage.local.get(storeKey))[storeKey];
      const have = new Map((prev?.files || []).filter(isKeep).map((f) => [f.key, f]));
      const fresh = new Map();
      for (const c of candidates) {
        const k = c.manual ? c.url : c.url.slice(0, 300);
        if (have.has(k) || fresh.has(k)) { const f = have.get(k) || fresh.get(k); if (c.index != null) f.index = c.index; continue; }
        if (c.manual) { fresh.set(k, { v: 31, key: k, index: null, name: c.name, manual: true }); continue; }
        const f = await fetchFile(c.url, c.name, c.index);
        if (f) fresh.set(k, f);
        else if (c.index == null) fresh.set(k, { v: 31, key: k, index: null, name: c.name, manual: true });
        else fresh.set(k, { v: 31, key: k, index: c.index, name: c.name, manual: true }); // loaded image we could not copy
      }

      const latest = (await chrome.storage.local.get(storeKey))[storeKey];
      const merged = new Map();
      (latest?.files || []).filter(isKeep).forEach((f) => merged.set(f.key, f));
      fresh.forEach((f, k) => { if (!merged.has(k)) merged.set(k, f); });
      candidates.forEach((c) => { // keep image numbers in sync with the placeholders
        const f = merged.get(c.manual ? c.url : c.url.slice(0, 300));
        if (f && c.index != null) {
          f.index = c.index;
          const ext = (f.name.match(/\.\w{2,5}$/) || [""])[0];
          f.name = `image-${c.index}${ext}`;
        }
      });

      const all = mergeMessages(prev?.messages || [], messages);
      const firstUser = all.find((m) => m.role === "user");
      const title = (document.title || "").replace(/\s*[-|–]\s*(Claude|ChatGPT|Gemini).*$/i, "").trim()
        || (firstUser ? firstUser.text.slice(0, 60) : "Untitled chat");

      await chrome.storage.local.set({
        [storeKey]: {
          key, site: siteKey, siteName: site.name, title: title || "Untitled chat",
          url: location.href, updatedAt: Date.now(), messages: all, files: Array.from(merged.values())
        }
      });
    } catch (e) {
      /* extension reloaded or storage error: ignore */
    } finally {
      saving = false;
      if (dirty) { dirty = false; schedule(); }
    }
  }

  let timer;
  function schedule() { clearTimeout(timer); timer = setTimeout(save, 1800); }

  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  schedule();

  // ---------- Insert into the page ----------
  function findInput() {
    for (const sel of site.input.split(",")) {
      const el = document.querySelector(sel.trim());
      if (el) return el;
    }
    return null;
  }

  function dataUrlToFile(f) {
    const [head, b64] = f.dataUrl.split(",");
    const mime = (head.match(/:(.*?);/) || [])[1] || f.type || "application/octet-stream";
    const bin = atob(b64);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new File([arr], f.name, { type: mime });
  }

  async function attachFiles(box, files) {
    const real = files.filter((f) => f.dataUrl).map(dataUrlToFile);
    if (!real.length) return 0;
    const dt = new DataTransfer();
    real.forEach((f) => dt.items.add(f));
    const fileInput = document.querySelector("input[type='file']");
    if (fileInput) {
      try {
        fileInput.files = dt.files;
        fileInput.dispatchEvent(new Event("change", { bubbles: true }));
        return real.length;
      } catch (e) { /* fall through to paste */ }
    }
    box.focus();
    box.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
    return real.length;
  }

  async function insert(text, files) {
    const box = findInput();
    if (!box) return { ok: false, error: "Could not find the chat input box. Click inside the box and try again." };
    box.focus();
    if (box.tagName === "TEXTAREA" || box.tagName === "INPUT") {
      const proto = box.tagName === "TEXTAREA" ? HTMLTextAreaElement : HTMLInputElement;
      Object.getOwnPropertyDescriptor(proto.prototype, "value").set.call(box, box.value + text);
      box.dispatchEvent(new Event("input", { bubbles: true }));
    } else {
      const sel = getSelection(); sel.selectAllChildren(box); sel.collapseToEnd(); // keep what the user already typed
      document.execCommand("insertText", false, text);
      if (!(box.innerText || "").includes(text.slice(0, 30))) {
        const dt = new DataTransfer();
        dt.setData("text/plain", text);
        box.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
      }
    }
    let attached = 0;
    if (files && files.length) {
      await new Promise((r) => setTimeout(r, 400));
      attached = await attachFiles(box, files);
    }
    return { ok: true, attached };
  }

  chrome.runtime.onMessage.addListener((msg, _sender, send) => {
    if (msg.type === "ping") { send({ ok: true, site: siteKey, siteName: site.name, key: chatKey() }); return; }
    if (msg.type === "insert") { insert(msg.text, msg.files).then(send); return true; }
  });
})();

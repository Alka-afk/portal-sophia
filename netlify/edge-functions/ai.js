var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// src/shared/ai/ai.ts
function setEnvGetter(fn) {
  envGetter = fn;
}
function getSlots(provider) {
  const keys = [];
  const push = (key, label) => {
    if (key && !keys.some((k) => k.key === key)) keys.push({ key, label });
  };
  if (provider === "groq") {
    push(env("GROQ_API_KEY"), "Groq principal");
    list("GROQ_API_KEYS").forEach((k, i) => push(k, `Groq extra ${i + 1}`));
  } else if (provider === "gemini") {
    push(env("GEMINI_API_KEY"), "Gemini principal");
    push(env("GEMINI_API_KEY_SECONDARY"), "Gemini secundaria");
    push(env("GEMINI_API_KEY_BACKUP"), "Gemini respaldo");
    list("GEMINI_API_KEYS").forEach((k, i) => push(k, `Gemini extra ${i + 1}`));
  } else if (provider === "anthropic") {
    push(env("ANTHROPIC_API_KEY"), "Claude principal");
    push(env("CLAUDE_API_KEY"), "Claude");
  } else {
    push(env("OPENROUTER_API_KEY"), "OpenRouter principal");
    list("OPENROUTER_API_KEYS").forEach((k, i) => push(k, `OpenRouter extra ${i + 1}`));
  }
  return keys.map((k, i) => ({ id: `${provider}#${i}`, provider, key: k.key, label: k.label }));
}
function isCooling(id) {
  const c = cooldown.get(id);
  if (!c) return false;
  if (c.until <= Date.now()) {
    cooldown.delete(id);
    return false;
  }
  return true;
}
function aiStatus() {
  const cfg = config();
  return {
    order: cfg.order,
    providers: PROVIDERS.map((p2) => {
      const slots = getSlots(p2);
      return {
        provider: p2,
        keys: slots.length,
        configured: slots.length > 0,
        models: cfg.models[p2],
        cooling: slots.filter((s4) => isCooling(s4.id)).map((s4) => ({ key: s4.label, seconds: Math.ceil((cooldown.get(s4.id).until - Date.now()) / 1e3), reason: cooldown.get(s4.id).reason })),
        usage: usage.get(p2) || { ok: 0, fail: 0 }
      };
    }),
    // voz: Google Cloud (Chirp 3 HD, 1 M de caracteres gratis al mes) primero; si no, Gemini
    voz: {
      deepgram: { configured: !!env("DEEPGRAM_API_KEY"), cooling: isCooling("deepgram-tts") ? cooldown.get("deepgram-tts").reason : null, usage: usage.get("deepgram-tts") || { ok: 0, fail: 0 } },
      google: { configured: !!env("GOOGLE_TTS_API_KEY"), cooling: isCooling("google-tts") ? cooldown.get("google-tts").reason : null, usage: usage.get("google-tts") || { ok: 0, fail: 0 } },
      gemini: { keys: getSlots("gemini").length }
    }
  };
}
function estimateTokens(req) {
  let chars = (req.system || "").length + (req.reference || "").length;
  for (const m of req.messages)
    for (const p2 of m.parts) {
      if ("text" in p2) chars += p2.text.length;
      else chars += 1500;
    }
  return Math.ceil(chars / 3.6);
}
function fitRequest(req, maxTokens) {
  const sys = req.systemCompact || req.system || "";
  const fits = (msgs2) => estimateTokens({ ...req, system: sys, messages: msgs2 }) <= maxTokens;
  let msgs = req.messages.map((m) => ({ ...m, parts: [...m.parts] }));
  if (fits(msgs)) return req;
  while (msgs.length > 1 && !fits(msgs)) msgs = msgs.slice(1);
  if (msgs[0]?.role === "assistant" && msgs.length > 1) msgs = msgs.slice(1);
  if (!fits(msgs))
    msgs = msgs.map(
      (m, i) => i === msgs.length - 1 ? m : { ...m, parts: m.parts.map((p2) => "text" in p2 && p2.text.length > 600 ? { text: p2.text.slice(0, 600) + " [\u2026]" } : p2) }
    );
  if (!fits(msgs)) {
    const last = msgs[msgs.length - 1];
    const others = estimateTokens({ ...req, system: sys, messages: msgs.slice(0, -1) });
    let budget = Math.max(800, Math.floor((maxTokens - others) * 3.6) - 200);
    last.parts = last.parts.map((p2) => {
      if (!("text" in p2) || p2.text.length <= budget) return p2;
      const tail = Math.min(1500, Math.floor(budget / 3));
      const t = p2.text.slice(0, budget - tail - 20) + "\n[\u2026]\n" + p2.text.slice(-tail);
      budget = 0;
      return { text: t };
    });
  }
  return { ...req, messages: msgs };
}
function parseJsonLoose(text, fallback) {
  if (!text) return fallback;
  const clean = text.replace(/^﻿/, "").trim();
  try {
    return JSON.parse(clean);
  } catch {
  }
  const fenced = clean.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) {
    try {
      return JSON.parse(fenced[1].trim());
    } catch {
    }
  }
  const first = clean.search(/[\[{]/);
  const last = Math.max(clean.lastIndexOf("}"), clean.lastIndexOf("]"));
  if (first >= 0 && last > first) {
    try {
      return JSON.parse(clean.slice(first, last + 1));
    } catch {
    }
  }
  return fallback;
}
async function timedFetch(url2, init, ms) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    return await fetch(url2, { ...init, signal: ctl.signal });
  } finally {
    clearTimeout(t);
  }
}
async function ensureOk(res) {
  if (res.ok) return;
  const body = await res.text().catch(() => "");
  const ra = Number(res.headers.get("retry-after"));
  throw new AiHttpError(res.status, body, Number.isFinite(ra) && ra > 0 ? ra : void 0);
}
function openaiBody(model, req, system) {
  const msgs = [];
  if (system) msgs.push({ role: "system", content: system });
  for (const m of req.messages) {
    const imgs = m.parts.filter((p2) => "inline" in p2 && p2.inline.mime.startsWith("image/"));
    const text = m.parts.filter((p2) => "text" in p2).map((p2) => p2.text).join("\n");
    if (imgs.length && m.role === "user") {
      msgs.push({
        role: "user",
        content: [{ type: "text", text: text || "Analiza la imagen." }, ...imgs.map((i) => ({ type: "image_url", image_url: { url: `data:${i.inline.mime};base64,${i.inline.data}` } }))]
      });
    } else {
      msgs.push({ role: m.role, content: text });
    }
  }
  const reasoning = /gpt-oss/i.test(model);
  const body = { model, messages: msgs, temperature: req.temperature ?? 0.4, max_tokens: (req.maxTokens ?? 2048) + (reasoning ? 1200 : 0) };
  if (reasoning) body.reasoning_effort = req.reasoning ?? (req.thinking ? "high" : req.tier === "fast" ? "low" : "medium");
  if (req.json) body.response_format = { type: "json_object" };
  return body;
}
async function callOpenAICompat(base2, key, model, req, system, extraHeaders = {}) {
  const body = openaiBody(model, req, system);
  const send = (b) => timedFetch(
    `${base2}/chat/completions`,
    { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}`, ...extraHeaders }, body: JSON.stringify(b) },
    req.timeoutMs || config().timeoutMs
  );
  let res = await send(body);
  if (res.status === 400 && body.response_format) {
    const txt3 = await res.clone().text().catch(() => "");
    if (/response_format|json/i.test(txt3)) {
      delete body.response_format;
      res = await send(body);
    }
  }
  await ensureOk(res);
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content;
  if (typeof text !== "string" || !text.trim()) throw new AiHttpError(502, "Respuesta vac\xEDa del modelo");
  return text.replace(/<think>[\s\S]*?<\/think>/g, "").trim();
}
async function readSse(res, onEvent, ctl, arm) {
  if (!res.body) throw new AiHttpError(502, "Sin respuesta en vivo");
  const reader = res.body.getReader();
  const dec2 = new TextDecoder();
  let buf = "";
  for (; ; ) {
    arm(3e4);
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec2.decode(value, { stream: true });
    let nl;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (data === "[DONE]") return;
      let ev;
      try {
        ev = JSON.parse(data);
      } catch {
        continue;
      }
      onEvent(ev);
    }
  }
  void ctl;
}
function idleTimer() {
  const ctl = new AbortController();
  let t;
  return { ctl, arm: (ms) => (clearTimeout(t), t = setTimeout(() => ctl.abort(), ms)), stop: () => clearTimeout(t) };
}
async function streamOpenAICompat(base2, key, model, req, system, onText, extraHeaders = {}) {
  const body = { ...openaiBody(model, req, system), stream: true };
  delete body.response_format;
  const { ctl, arm, stop } = idleTimer();
  arm(req.timeoutMs || 2e4);
  try {
    const res = await fetch(`${base2}/chat/completions`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}`, ...extraHeaders }, body: JSON.stringify(body), signal: ctl.signal });
    await ensureOk(res);
    let raw = "", shown = "", sent = 0;
    await readSse(
      res,
      (ev) => {
        if (ev.error) throw new AiHttpError(500, JSON.stringify(ev.error));
        const d = ev.choices?.[0]?.delta?.content;
        if (typeof d !== "string" || !d) return;
        raw += d;
        let vis = raw.replace(/<think>[\s\S]*?<\/think>/g, "");
        const open = vis.indexOf("<think>");
        if (open >= 0) vis = vis.slice(0, open);
        else if ("<think>".startsWith(vis.trimStart().slice(0, 7)) && vis.trim().length < 7) return;
        const lead = sent === 0 ? vis.replace(/^\s+/, "") : vis;
        const offset = vis.length - lead.length;
        if (offset + sent < vis.length) {
          const piece = vis.slice(offset + sent);
          shown += piece;
          onText(piece);
          sent = vis.length - offset;
        }
      },
      ctl,
      arm
    );
    const out = raw.replace(/<think>[\s\S]*?<\/think>/g, "").trim();
    if (!out) throw new AiHttpError(502, "Respuesta vac\xEDa del modelo");
    if (out.startsWith(shown.trim()) && out.length > shown.trim().length) onText(out.slice(shown.trim().length));
    return out;
  } finally {
    stop();
  }
}
function anthropicBody(model, req, system) {
  const messages = req.messages.map((m) => ({
    role: m.role,
    content: m.parts.filter((p2) => !("text" in p2) || p2.text.trim()).map(
      (p2) => "text" in p2 ? { type: "text", text: p2.text } : p2.inline.mime === "application/pdf" ? { type: "document", source: { type: "base64", media_type: "application/pdf", data: p2.inline.data } } : { type: "image", source: { type: "base64", media_type: p2.inline.mime, data: p2.inline.data } }
    )
  })).filter((m) => m.content.length);
  const sys = [];
  const sysText = (system || "") + (req.json ? "\n\nResponde SOLO con JSON v\xE1lido, sin texto antes ni despu\xE9s." : "");
  if (sysText.trim()) sys.push({ type: "text", text: sysText });
  if (req.reference) sys.push({ type: "text", text: req.reference, cache_control: { type: "ephemeral" } });
  const think = !!req.thinking;
  const body = {
    model,
    max_tokens: (req.maxTokens ?? 2048) + (think ? 4096 : 0),
    messages,
    thinking: think ? { type: "adaptive" } : { type: "disabled" },
    // sin "pensar" = responde rápido
    output_config: { effort: think ? "high" : "low" }
    // "low" = responde más rápido; el modo "pensar a fondo" usa "high"
  };
  if (sys.length) body.system = sys;
  if (!think) body.temperature = req.temperature ?? 0.4;
  return body;
}
async function callAnthropic(base2, key, model, req, system) {
  const body = anthropicBody(model, req, system);
  const post = () => timedFetch(
    `${base2}/v1/messages`,
    { method: "POST", headers: anthropicHeaders(key), body: JSON.stringify(body) },
    req.timeoutMs || config().timeoutMs
  );
  let res = await post();
  if (res.status === 400) {
    const txt3 = await res.clone().text().catch(() => "");
    if (/thinking|effort|output_config|temperature/i.test(txt3)) {
      stripAnthropicExtras(body);
      res = await post();
    }
  }
  await ensureOk(res);
  const data = await res.json();
  const text = (data?.content || []).filter((b) => b?.type === "text").map((b) => b.text).join("");
  if (!text.trim()) throw new AiHttpError(502, `Respuesta ${data?.stop_reason || "vac\xEDa"}`);
  return text.trim();
}
async function streamAnthropic(base2, key, model, req, system, onText) {
  const body = { ...anthropicBody(model, req, system), stream: true };
  const { ctl, arm, stop } = idleTimer();
  const post = () => fetch(`${base2}/v1/messages`, { method: "POST", headers: anthropicHeaders(key), body: JSON.stringify(body), signal: ctl.signal });
  arm(req.timeoutMs || 2e4);
  try {
    let res = await post();
    if (res.status === 400) {
      const txt3 = await res.clone().text().catch(() => "");
      if (/thinking|effort|output_config|temperature/i.test(txt3)) {
        stripAnthropicExtras(body);
        res = await post();
      }
    }
    await ensureOk(res);
    let out = "";
    await readSse(
      res,
      (ev) => {
        if (ev.type === "content_block_delta" && ev.delta?.type === "text_delta" && ev.delta.text) {
          out += ev.delta.text;
          onText(ev.delta.text);
        } else if (ev.type === "error") throw new AiHttpError(ev.error?.type === "overloaded_error" ? 529 : 500, JSON.stringify(ev.error || ev));
      },
      ctl,
      arm
    );
    if (!out.trim()) throw new AiHttpError(502, "Respuesta vac\xEDa");
    return out.trim();
  } finally {
    stop();
  }
}
function generateStream(req, onText) {
  return generate(req, onText);
}
async function callGemini(base2, key, model, req, system) {
  const contents = req.messages.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: m.parts.map((p2) => "text" in p2 ? { text: p2.text } : { inlineData: { mimeType: p2.inline.mime, data: p2.inline.data } })
  }));
  const g3 = !/2\.5/.test(model) && /gemini-(\d|flash-latest|flash-lite-latest)/.test(model) && !/gemini-[12]\./.test(model);
  const generationConfig = { temperature: req.temperature ?? 0.4, maxOutputTokens: (req.maxTokens ?? 4096) + (g3 ? req.thinking ? 4096 : 1024 : 0) };
  if (req.json) generationConfig.responseMimeType = "application/json";
  if (/2\.5/.test(model)) generationConfig.thinkingConfig = { thinkingBudget: req.thinking ? 2048 : 0 };
  else if (g3) generationConfig.thinkingConfig = { thinkingLevel: req.thinking ? "high" : "minimal" };
  const body = { contents, generationConfig };
  if (system) body.systemInstruction = { parts: [{ text: system }] };
  const post = () => timedFetch(
    `${base2}/v1beta/models/${model}:generateContent`,
    { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body: JSON.stringify(body) },
    req.timeoutMs || (req.thinking ? config().timeoutMs : Math.min(config().timeoutMs, 2e4))
  );
  let res = await post();
  for (const next of ["low", null]) {
    if (res.status !== 400 || !generationConfig.thinkingConfig) break;
    const txt3 = await res.clone().text().catch(() => "");
    if (!/think/i.test(txt3)) break;
    if (next && generationConfig.thinkingConfig.thinkingLevel && generationConfig.thinkingConfig.thinkingLevel !== next) generationConfig.thinkingConfig = { thinkingLevel: next };
    else delete generationConfig.thinkingConfig;
    res = await post();
  }
  await ensureOk(res);
  const data = await res.json();
  const parts = data?.candidates?.[0]?.content?.parts || [];
  const text = parts.filter((p2) => !p2.thought && typeof p2.text === "string").map((p2) => p2.text).join("");
  if (!text.trim()) {
    const why = data?.promptFeedback?.blockReason || data?.candidates?.[0]?.finishReason || "vac\xEDa";
    throw new AiHttpError(502, `Respuesta ${why}`);
  }
  return text.trim();
}
async function discoverGemini() {
  const d = discovered.gemini;
  if (d && Date.now() - d.at < 6 * 36e5) return;
  const slot = getSlots("gemini")[0];
  if (!slot) return;
  try {
    const res = await timedFetch(`${config().urls.gemini}/v1beta/models?pageSize=200`, { headers: { "x-goog-api-key": slot.key } }, 6e3);
    if (!res.ok) throw new Error(String(res.status));
    const j = await res.json();
    const ids = (j.models || []).filter((m) => (m.supportedGenerationMethods || []).includes("generateContent")).map((m) => String(m.name).replace(/^models\//, "")).filter((id) => /^gemini-[\d.]+-flash/.test(id) && !/tts|image|live|audio|embedding|robotics|computer|thinking-exp|exp-\d/i.test(id));
    const rank = (a, b) => verOf(b) - verOf(a) || Number(/preview/.test(a)) - Number(/preview/.test(b)) || a.length - b.length;
    const lite = ids.filter((id) => /lite/.test(id)).sort(rank);
    const full = ids.filter((id) => !/lite/.test(id)).sort(rank);
    discovered.gemini = { smart: [...full.slice(0, 2), "gemini-flash-latest", ...lite.slice(0, 1), "gemini-flash-lite-latest"], fast: [...lite.slice(0, 2), "gemini-flash-lite-latest", ...full.slice(0, 1)], at: Date.now() };
  } catch {
    discovered.gemini = { smart: ["gemini-flash-latest", "gemini-flash-lite-latest"], fast: ["gemini-flash-lite-latest", "gemini-flash-latest"], at: Date.now() - 5 * 36e5 };
  }
}
async function discoverGroqVision() {
  const d = discovered.groqVision;
  if (d && Date.now() - d.at < 6 * 36e5) return;
  const slot = getSlots("groq")[0];
  if (!slot) return;
  try {
    const res = await timedFetch(`${config().urls.groq}/models`, { headers: { Authorization: `Bearer ${slot.key}` } }, 6e3);
    if (!res.ok) throw new Error(String(res.status));
    const j = await res.json();
    const ids = (j.data || []).filter((m) => m.active !== false).map((m) => String(m.id));
    const vision = ids.filter((id) => /vision|scout|maverick|llama-4|-vl\b|vl-|gemma-?3|llava|pixtral/i.test(id) && !/guard|whisper|tts|orpheus/i.test(id)).sort((a, b) => verOf(b) - verOf(a));
    discovered.groqVision = { list: vision, at: Date.now() };
  } catch {
    discovered.groqVision = { list: [], at: Date.now() - 5 * 36e5 };
  }
}
function geminiModels(tier) {
  const custom = list(tier === "fast" ? "GEMINI_MODEL_FAST" : "GEMINI_MODEL_SMART");
  if (custom.length) return custom;
  return discovered.gemini?.[tier]?.length ? Array.from(new Set(discovered.gemini[tier])) : config().models.gemini[tier];
}
function groqVisionModels() {
  const custom = list("GROQ_MODEL_VISION");
  if (custom.length) return custom;
  return discovered.groqVision ? discovered.groqVision.list : config().models.groq.vision;
}
function pickModels(provider, req) {
  const cfg = config();
  const tier = req.tier || "smart";
  const imgs = images(req);
  if (provider === "groq") {
    if (hasPdf(req)) return null;
    if (imgs.length) {
      const bytes = imgs.reduce((n, i) => n + i.inline.data.length * 0.75, 0);
      if (imgs.length > 5 || bytes > 35e5) return null;
      const vm = groqVisionModels();
      return vm.length ? vm : null;
    }
    if (estimateTokens({ ...req, system: req.systemCompact || req.system }) > cfg.groqMaxInputTokens) return null;
    return cfg.models.groq[tier];
  }
  if (provider === "anthropic") return cfg.models.anthropic[tier];
  if (provider === "openrouter") {
    if (hasPdf(req) || imgs.length) return null;
    if (estimateTokens(req) > 2e4) return null;
    return cfg.models.openrouter[tier];
  }
  return geminiModels(tier);
}
async function generate(req, onText) {
  if (req.cacheKey) {
    const hit = cache.get(req.cacheKey);
    if (hit && hit.exp > Date.now()) return { ...hit.val, cached: true };
  }
  const cfg = config();
  const attempts = [];
  let anyConfigured = false;
  let soonest = 60;
  await Promise.all([getSlots("gemini").length ? discoverGemini() : null, getSlots("groq").length && images(req).length ? discoverGroqVision() : null]);
  const base2 = cfg.order.filter((p2) => !req.exclude?.includes(p2));
  const order = req.prefer && base2.includes(req.prefer) ? [req.prefer, ...base2.filter((p2) => p2 !== req.prefer)] : base2;
  for (const provider of order) {
    const slots = getSlots(provider);
    if (!slots.length) continue;
    anyConfigured = true;
    const candidates = pickModels(provider, req);
    if (!candidates) {
      attempts.push(`${provider}: omitido (el pedido no cabe en el plan gratis)`);
      continue;
    }
    for (const slot of slots) {
      if (isCooling(slot.id)) {
        const c = cooldown.get(slot.id);
        soonest = Math.min(soonest, Math.max(1, Math.ceil((c.until - Date.now()) / 1e3)));
        attempts.push(`${slot.label}: en pausa (${c.reason})`);
        continue;
      }
      for (const model of candidates) {
        const mid = `${provider}:${model}`;
        if (isCooling(mid)) {
          attempts.push(`${model}: no disponible (se omite)`);
          continue;
        }
        const quotaId = `${slot.id}:${model}`;
        if (isCooling(quotaId)) {
          const c = cooldown.get(quotaId);
          soonest = Math.min(soonest, Math.max(1, Math.ceil((c.until - Date.now()) / 1e3)));
          attempts.push(`${model}: en pausa (${c.reason})`);
          continue;
        }
        let wrote = false;
        const emit = onText ? (t) => {
          wrote = true;
          onText(t);
        } : void 0;
        try {
          let text;
          const withRef = (sys) => req.reference ? `${sys || ""}

${req.reference}`.trim() : sys;
          if (provider === "gemini") text = await callGemini(cfg.urls.gemini, slot.key, model, req, withRef(req.system));
          else if (provider === "anthropic")
            text = emit ? await streamAnthropic(cfg.urls.anthropic, slot.key, model, req, req.system, emit) : await callAnthropic(cfg.urls.anthropic, slot.key, model, req, req.system);
          else if (provider === "groq")
            text = emit ? await streamOpenAICompat(cfg.urls.groq, slot.key, model, req, req.systemCompact || req.system, emit) : await callOpenAICompat(cfg.urls.groq, slot.key, model, req, req.systemCompact || req.system);
          else text = await callOpenAICompat(cfg.urls.openrouter, slot.key, model, req, req.systemCompact || req.system, { "X-Title": "Portal Medico Sophia" });
          if (onText && !wrote) onText(text);
          bump(provider, true);
          const result = { text, provider, model };
          if (req.cacheKey) {
            if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
            cache.set(req.cacheKey, { exp: Date.now() + (req.cacheTtlMs ?? 6 * 36e5), val: result });
          }
          return result;
        } catch (err) {
          const status = err instanceof AiHttpError ? err.status : 0;
          const body = err instanceof AiHttpError ? err.body.toLowerCase() : String(err?.message || err).toLowerCase();
          bump(provider, false, `${status || "red"}`);
          attempts.push(`${slot.label} (${model}): ${status || "sin respuesta"}`);
          if (wrote) throw new AiUnavailableError("La respuesta se cort\xF3 a la mitad. Intenta de nuevo.", attempts, 5);
          if (status === 404 || /model_not_found|does not exist|decommissioned|no longer supported/.test(body)) {
            cool(mid, 6 * 36e5, "modelo no disponible");
            console.warn(`\u26A0\uFE0F ${provider}: el modelo "${model}" ya no est\xE1 disponible; se prueba el siguiente.`);
            continue;
          }
          if (status === 429) {
            const daily = /per day|daily|rpd|tpd|quota|exceeded your current/.test(body);
            const ms = daily ? 30 * 6e4 : Math.max(5, err.retryAfterSec ?? 60) * 1e3;
            cool(`${slot.id}:${model}`, ms, daily ? "cuota diaria" : "l\xEDmite por minuto");
            soonest = Math.min(soonest, Math.ceil(ms / 1e3));
            continue;
          } else if (provider === "anthropic" && /credit balance|billing|insufficient/.test(body)) {
            cool(slot.id, 36e5, "sin cr\xE9ditos");
            console.error(`\u26A0\uFE0F ${slot.label}: se acabaron los cr\xE9ditos. Recarga en platform.claude.com.`);
          } else if (status === 401 || status === 403) {
            cool(slot.id, 36e5, "key inv\xE1lida o sin permiso");
            console.error(`\u26A0\uFE0F ${slot.label}: key rechazada (${status}). Rev\xEDsala en el panel del proveedor.`);
          } else if (status === 413 || status === 400 || /too large|reduce your message|context length|maximum context/.test(body)) {
            continue;
          } else {
            const slow = err?.name === "AbortError" || status === 0;
            cool(mid, slow ? 20 * 6e4 : status === 503 ? 2 * 6e4 : 6e4, slow ? "lento" : status >= 500 ? "saturado" : "sin respuesta");
            continue;
          }
          break;
        }
      }
    }
  }
  const groqSlots = getSlots("groq").filter((s4) => !isCooling(s4.id));
  if (groqSlots.length && !hasPdf(req) && !images(req).length && estimateTokens({ ...req, system: req.systemCompact || req.system }) > cfg.groqMaxInputTokens) {
    const fitted = fitRequest({ ...req, reference: void 0 }, cfg.groqMaxInputTokens);
    for (const slot of groqSlots)
      for (const model of cfg.models.groq[req.tier || "smart"]) {
        if (isCooling(`groq:${model}`) || isCooling(`${slot.id}:${model}`)) continue;
        try {
          const text = await callOpenAICompat(cfg.urls.groq, slot.key, model, fitted, fitted.systemCompact || fitted.system);
          onText?.(text);
          bump("groq", true);
          return { text, provider: "groq", model };
        } catch (err) {
          const status = err instanceof AiHttpError ? err.status : 0;
          bump("groq", false, `${status || "red"}`);
          attempts.push(`${slot.label} (${model}, achicado): ${status || "sin respuesta"}`);
          if (status === 429) cool(`${slot.id}:${model}`, Math.max(5, err.retryAfterSec ?? 60) * 1e3, "l\xEDmite por minuto");
          if (status === 401 || status === 403) break;
        }
      }
  }
  if (!anyConfigured)
    throw new AiUnavailableError("No hay ninguna IA configurada. Agrega GROQ_API_KEY y/o GEMINI_API_KEY (ambas tienen plan gratis).", attempts, 0);
  throw new AiUnavailableError("Las IAs gratuitas est\xE1n ocupadas o sin cuota por ahora. Intenta de nuevo en un momento.", attempts, soonest);
}
async function transcribeAudio(bytes, mime = "audio/wav", opts = {}) {
  const cfg = config();
  const slots = getSlots("groq").filter((s4) => !isCooling(s4.id));
  const dkey = env("DEEPGRAM_API_KEY");
  if (!slots.length && !dkey) throw new AiUnavailableError("Para hablar con Cinnabot hace falta la clave de Groq (GROQ_API_KEY).", ["groq: sin clave"], 0);
  const models = modelList("GROQ_MODEL_STT", ["whisper-large-v3-turbo", "whisper-large-v3"]);
  const attempts = [];
  const deepgram = async () => {
    if (!dkey || isCooling("deepgram-stt")) return null;
    try {
      const base2 = env("DEEPGRAM_BASE_URL") || "https://api.deepgram.com";
      const res = await timedFetch(`${base2}/v1/listen?model=nova-3&language=${encodeURIComponent(opts.language || "es")}&smart_format=true&punctuate=true`, { method: "POST", headers: { Authorization: `Token ${dkey}`, "Content-Type": mime }, body: bytes }, 2e4);
      if (!res.ok) {
        attempts.push(`deepgram (nova-3): ${res.status}`);
        cool("deepgram-stt", res.status === 402 || res.status === 401 || res.status === 403 ? 36e5 : 6e4, `deepgram ${res.status}`);
        return null;
      }
      const j = await res.json();
      bump("deepgram-stt", true);
      return { text: String(j?.results?.channels?.[0]?.alternatives?.[0]?.transcript || "").trim(), model: "deepgram-nova-3" };
    } catch (e) {
      attempts.push(`deepgram: ${e?.name === "AbortError" ? "tard\xF3 demasiado" : "sin respuesta"}`);
      return null;
    }
  };
  for (const slot of slots)
    for (const model of models) {
      if (isCooling(`${slot.id}:${model}`)) continue;
      try {
        const fd = new FormData();
        const ext = mime.includes("webm") ? "webm" : mime.includes("ogg") ? "ogg" : mime.includes("mp4") ? "m4a" : "wav";
        fd.append("file", new Blob([bytes], { type: mime }), `voz.${ext}`);
        fd.append("model", model);
        fd.append("language", opts.language || "es");
        fd.append("temperature", "0");
        fd.append("response_format", "json");
        if (opts.prompt) fd.append("prompt", opts.prompt.slice(0, 600));
        const res = await timedFetch(`${cfg.urls.groq}/audio/transcriptions`, { method: "POST", headers: { Authorization: `Bearer ${slot.key}` }, body: fd }, 3e4);
        if (!res.ok) {
          const txt3 = await res.text().catch(() => "");
          attempts.push(`${slot.label} (${model}): ${res.status}`);
          if (res.status === 429) cool(`${slot.id}:${model}`, 3e4, "l\xEDmite de voz");
          if (res.status === 401 || res.status === 403) break;
          if (res.status === 400 && /audio|file|short/i.test(txt3)) return { text: "", model };
          continue;
        }
        const j = await res.json();
        bump("groq", true);
        return { text: String(j.text || "").trim(), model };
      } catch (e) {
        attempts.push(`${slot.label} (${model}): ${e?.name === "AbortError" ? "tard\xF3 demasiado" : "sin respuesta"}`);
      }
    }
  const dg = await deepgram();
  if (dg) return dg;
  throw new AiUnavailableError("No pude escuchar el audio ahora. Intenta de nuevo en un momento.", attempts, 5);
}
async function googleCloudTts(text, voice, key) {
  const res = await timedFetch(
    `${env("GOOGLE_TTS_BASE_URL") || "https://texttospeech.googleapis.com"}/v1/text:synthesize?key=${encodeURIComponent(key)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        input: { text: text.slice(0, 4500) },
        voice: { languageCode: "es-US", name: `es-US-Chirp3-HD-${voice}` },
        audioConfig: { audioEncoding: "LINEAR16", sampleRateHertz: 24e3 }
      })
    },
    2e4
  );
  if (!res.ok) throw new AiHttpError(res.status, await res.text().catch(() => ""));
  const data = await res.json();
  if (!data?.audioContent) throw new AiHttpError(502, "sin audio");
  const bin = atob(data.audioContent);
  const at = bin.slice(0, 200).indexOf("data");
  const pcm = bin.startsWith("RIFF") && at >= 0 ? bin.slice(at + 8) : bin;
  return btoa(pcm);
}
function bytesToB64(buf) {
  let bin = "";
  for (let i = 0; i < buf.length; i += 32768) bin += String.fromCharCode(...buf.subarray(i, i + 32768));
  return btoa(bin);
}
async function deepgramTts(text, voice, key) {
  const v = DG_VOICES.includes(voice) ? voice : "selena";
  const base2 = env("DEEPGRAM_BASE_URL") || "https://api.deepgram.com";
  const res = await timedFetch(
    `${base2}/v1/speak?model=aura-2-${v}-es&encoding=linear16&sample_rate=24000&container=none`,
    { method: "POST", headers: { Authorization: `Token ${key}`, "Content-Type": "application/json" }, body: JSON.stringify({ text: text.slice(0, 1990) }) },
    2e4
  );
  if (!res.ok) throw new AiHttpError(res.status, await res.text().catch(() => ""));
  let buf = new Uint8Array(await res.arrayBuffer());
  if (buf[0] === 82 && buf[1] === 73 && buf[2] === 70 && buf[3] === 70) {
    for (let i = 12; i < Math.min(buf.length - 8, 512); i++)
      if (buf[i] === 100 && buf[i + 1] === 97 && buf[i + 2] === 116 && buf[i + 3] === 97) {
        buf = buf.subarray(i + 8);
        break;
      }
  }
  if (buf.length < 100) throw new AiHttpError(502, "sin audio");
  return { audio: bytesToB64(buf), voice: v };
}
async function synthesizeSpeech(text, voice = "Leda", style = "", startSlot = 0, dgVoice = "", useDeepgram = true) {
  const cfg = config();
  const dkey = env("DEEPGRAM_API_KEY");
  if (dkey && useDeepgram && !isCooling("deepgram-tts")) {
    try {
      const r = await deepgramTts(text, dgVoice || "selena", dkey);
      bump("deepgram-tts", true);
      return { audio: r.audio, mime: "audio/L16;rate=24000", model: "aura-2", voice: r.voice };
    } catch (e) {
      const st = e instanceof AiHttpError ? e.status : 0;
      const body = e instanceof AiHttpError ? e.body.toLowerCase() : "";
      bump("deepgram-tts", false, `${st || "red"}`);
      const why = st === 402 || /credit|balance|insufficient/.test(body) ? "sin cr\xE9ditos" : st === 401 || st === 403 ? "clave inv\xE1lida" : st === 429 ? "l\xEDmite por minuto" : `error ${st || "de red"}`;
      cool("deepgram-tts", why === "sin cr\xE9ditos" || why === "clave inv\xE1lida" ? 36e5 : 6e4, why);
      console.warn("Voz de Deepgram no disponible:", st, body.slice(0, 200));
    }
  }
  const gkey = env("GOOGLE_TTS_API_KEY");
  if (gkey && !isCooling("google-tts")) {
    const v2 = TTS_VOICES.includes(voice) ? voice : "Leda";
    try {
      const audio = await googleCloudTts(text, v2, gkey);
      bump("google-tts", true);
      return { audio, mime: "audio/L16;rate=24000", model: "chirp3-hd", voice: v2 };
    } catch (e) {
      const st = e instanceof AiHttpError ? e.status : 0;
      cool("google-tts", st === 403 || st === 401 || st === 429 ? 30 * 6e4 : 6e4, `voz Google ${st || "sin respuesta"}`);
      console.warn("Voz de Google Cloud no disponible:", st, e instanceof AiHttpError ? e.body.slice(0, 200) : e?.message);
    }
  }
  const all = getSlots("gemini").filter((s4) => !isCooling(s4.id));
  const k = all.length ? (startSlot % all.length + all.length) % all.length : 0;
  const slots = [...all.slice(k), ...all.slice(0, k)];
  if (!slots.length) throw new AiUnavailableError("Sin clave de Gemini para la voz.", ["gemini: sin clave"], 0);
  const v = TTS_VOICES.includes(voice) ? voice : "Leda";
  const models = modelList("GEMINI_MODEL_TTS", ["gemini-3.1-flash-tts-preview", "gemini-2.5-flash-preview-tts"]);
  const attempts = [];
  const prompt = `${style || "Habla en espa\xF1ol latinoamericano, con voz femenina c\xE1lida, dulce y cercana, a ritmo natural y alegre, como una amiga que explica con cari\xF1o"}:
${text.slice(0, 1800)}`;
  for (const slot of slots)
    for (const model of models) {
      if (isCooling(`${slot.id}:${model}`)) continue;
      try {
        const res = await timedFetch(
          `${cfg.urls.gemini}/v1beta/models/${model}:generateContent`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-goog-api-key": slot.key },
            body: JSON.stringify({
              contents: [{ role: "user", parts: [{ text: prompt }] }],
              generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: v } } } }
            })
          },
          3e4
        );
        if (!res.ok) {
          attempts.push(`${slot.label} (${model}): ${res.status}`);
          if (res.status === 429) {
            const txt3 = await res.text().catch(() => "");
            cool(`${slot.id}:${model}`, /per day|daily|quota/i.test(txt3) ? 30 * 6e4 : 6e4, "l\xEDmite de voz");
          }
          if (res.status === 404) cool(`${slot.id}:${model}`, 6 * 36e5, "modelo no disponible");
          if (res.status === 401 || res.status === 403) break;
          continue;
        }
        const data = await res.json();
        const part = (data?.candidates?.[0]?.content?.parts || []).find((p2) => p2.inlineData?.data);
        if (!part) {
          attempts.push(`${slot.label} (${model}): sin audio`);
          continue;
        }
        bump("gemini", true);
        return { audio: part.inlineData.data, mime: part.inlineData.mimeType || "audio/L16;rate=24000", model, voice: v };
      } catch (e) {
        attempts.push(`${slot.label} (${model}): ${e?.name === "AbortError" ? "tard\xF3 demasiado" : "sin respuesta"}`);
      }
    }
  throw new AiUnavailableError("La voz natural no est\xE1 disponible ahora.", attempts, 30);
}
async function diagnoseAi(opts = {}) {
  const cfg = config();
  const out = [];
  const textReq = { messages: [{ role: "user", parts: [{ text: "Responde solo: ok" }] }], maxTokens: 200, temperature: 0, timeoutMs: 11e3 };
  const imgReq = { messages: [{ role: "user", parts: [{ text: "\xBFDe qu\xE9 color es la imagen? Una palabra." }, { inline: { mime: "image/png", data: TINY_PNG } }] }], maxTokens: 200, temperature: 0, timeoutMs: 11e3 };
  const run = async (provider, model, kind, fn) => {
    const t0 = Date.now();
    try {
      await Promise.race([fn(), new Promise((_, rej) => setTimeout(() => rej(Object.assign(new Error("tard\xF3 m\xE1s de 12 s"), { name: "Timeout" })), 12e3))]);
      out.push({ provider, model, kind, status: "ok", ms: Date.now() - t0 });
    } catch (e) {
      const st = e instanceof AiHttpError ? `${e.status}: ${e.body.replace(/\s+/g, " ").slice(0, 160)}` : e?.name === "AbortError" ? "tard\xF3 demasiado" : String(e?.message || e).slice(0, 160);
      out.push({ provider, model, kind, status: st, ms: Date.now() - t0 });
    }
  };
  discovered.gemini = void 0;
  discovered.groqVision = void 0;
  await Promise.all([discoverGemini(), discoverGroqVision()]);
  const jobs = [];
  const g = getSlots("groq")[0];
  if (g) {
    jobs.push(run("groq", cfg.models.groq.smart[0], "texto", () => callOpenAICompat(cfg.urls.groq, g.key, cfg.models.groq.smart[0], textReq, void 0)));
    for (const m of groqVisionModels()) jobs.push(run("groq", m, "imagen", () => callOpenAICompat(cfg.urls.groq, g.key, m, imgReq, void 0)));
  }
  const an = getSlots("anthropic")[0];
  if (an) for (const m of cfg.models.anthropic.smart) {
    jobs.push(run("anthropic", m, "texto", () => callAnthropic(cfg.urls.anthropic, an.key, m, textReq, void 0)));
    jobs.push(run("anthropic", m, "imagen", () => callAnthropic(cfg.urls.anthropic, an.key, m, imgReq, void 0)));
  }
  const ge = getSlots("gemini")[0];
  if (ge) {
    for (const m of Array.from(/* @__PURE__ */ new Set([...geminiModels("smart"), ...geminiModels("fast")]))) jobs.push(run("gemini", m, "imagen", () => callGemini(cfg.urls.gemini, ge.key, m, imgReq, void 0)));
    if (opts.tts) jobs.push(run("gemini", "tts", "voz", () => synthesizeSpeech("Hola.")));
  }
  await Promise.all(jobs);
  return { results: out, keys: { groq: getSlots("groq").length, gemini: getSlots("gemini").length, anthropic: getSlots("anthropic").length }, discovered: { gemini: discovered.gemini, groqVision: discovered.groqVision?.list } };
}
var PROVIDERS, AiHttpError, AiUnavailableError, envGetter, env, getEnv, list, modelList, config, tieneProveedor, cooldown, usage, cache, CACHE_MAX, cool, bump, hasPdf, images, anthropicHeaders, stripAnthropicExtras, discovered, verOf, TTS_VOICES, DG_VOICES, TINY_PNG;
var init_ai = __esm({
  "src/shared/ai/ai.ts"() {
    PROVIDERS = ["groq", "gemini", "anthropic", "openrouter"];
    AiHttpError = class extends Error {
      constructor(status, body, retryAfterSec) {
        super(`HTTP ${status}: ${body.slice(0, 300)}`);
        this.status = status;
        this.body = body;
        this.retryAfterSec = retryAfterSec;
      }
    };
    AiUnavailableError = class extends Error {
      constructor(message, attempts, retryAfterSec) {
        super(message);
        this.attempts = attempts;
        this.retryAfterSec = retryAfterSec;
      }
    };
    envGetter = (k) => (typeof process !== "undefined" ? process.env?.[k] : "") || "";
    env = (k) => (envGetter(k) || "").trim();
    getEnv = (k) => env(k);
    list = (k) => env(k).split(",").map((s4) => s4.trim()).filter(Boolean);
    modelList = (envName, defaults) => {
      const custom = list(envName);
      return custom.length ? custom : defaults;
    };
    config = () => ({
      // Claude (de pago, barato) va después de las gratis: responde cuando Groq y Gemini fallan.
      order: (env("AI_PROVIDER_ORDER") || "groq,gemini,anthropic,openrouter").split(",").map((s4) => s4.trim().toLowerCase()).filter((s4) => PROVIDERS.includes(s4)),
      timeoutMs: Number(env("AI_TIMEOUT_MS")) || 45e3,
      groqMaxInputTokens: Number(env("GROQ_MAX_INPUT_TOKENS")) || 5e3,
      // Listas de candidatos por orden de preferencia: si uno fue retirado (404), se prueba el siguiente.
      // Con una variable de entorno puedes poner uno o varios separados por coma.
      models: {
        groq: {
          fast: modelList("GROQ_MODEL_FAST", ["openai/gpt-oss-20b", "qwen/qwen3.8-27b", "openai/gpt-oss-120b", "llama-3.1-8b-instant"]),
          smart: modelList("GROQ_MODEL_SMART", ["openai/gpt-oss-120b", "openai/gpt-oss-20b", "qwen/qwen3.8-27b", "qwen/qwen3.6-27b"]),
          vision: modelList("GROQ_MODEL_VISION", [])
          // se descubren (Groq retiró Llama 4 Scout)
        },
        gemini: {
          fast: modelList("GEMINI_MODEL_FAST", ["gemini-flash-lite-latest", "gemini-flash-latest"]),
          smart: modelList("GEMINI_MODEL_SMART", ["gemini-flash-latest", "gemini-flash-lite-latest"])
        },
        anthropic: {
          fast: modelList("ANTHROPIC_MODEL", ["claude-haiku-5-5"]),
          smart: modelList("ANTHROPIC_MODEL", ["claude-haiku-5-5"])
        },
        openrouter: {
          fast: modelList("OPENROUTER_MODEL", ["openrouter/free"]),
          smart: modelList("OPENROUTER_MODEL", ["openrouter/free"])
        }
      },
      urls: {
        groq: env("GROQ_BASE_URL") || "https://api.groq.com/openai/v1",
        gemini: env("GEMINI_BASE_URL") || "https://generativelanguage.googleapis.com",
        anthropic: env("ANTHROPIC_BASE_URL") || "https://api.anthropic.com",
        openrouter: env("OPENROUTER_BASE_URL") || "https://openrouter.ai/api/v1"
      }
    });
    tieneProveedor = (p2) => getSlots(p2).length > 0;
    cooldown = /* @__PURE__ */ new Map();
    usage = /* @__PURE__ */ new Map();
    cache = /* @__PURE__ */ new Map();
    CACHE_MAX = 300;
    cool = (id, ms, reason) => cooldown.set(id, { until: Date.now() + ms, reason });
    bump = (provider, ok, note) => {
      const u = usage.get(provider) || { ok: 0, fail: 0 };
      if (ok) u.ok++;
      else u.fail++;
      if (note) u.last = note;
      usage.set(provider, u);
    };
    hasPdf = (r) => r.messages.some((m) => m.parts.some((p2) => "inline" in p2 && p2.inline.mime === "application/pdf"));
    images = (r) => r.messages.flatMap((m) => m.parts.filter((p2) => "inline" in p2 && p2.inline.mime.startsWith("image/")));
    anthropicHeaders = (key) => ({ "Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" });
    stripAnthropicExtras = (body) => {
      delete body.thinking;
      delete body.output_config;
      delete body.temperature;
    };
    discovered = {};
    verOf = (id) => id.match(/(\d+(?:\.\d+)?)/)?.[1] ? parseFloat(id.match(/(\d+(?:\.\d+)?)/)[1]) : 0;
    TTS_VOICES = ["Leda", "Aoede", "Achernar", "Sulafat", "Despina", "Callirrhoe", "Kore", "Vindemiatrix"];
    DG_VOICES = ["selena", "olivia", "estrella", "celeste", "gloria", "antonia", "diana", "carina", "agustina", "silvia"];
    TINY_PNG = "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEklEQVR4nGP4z8CAFWEXHbQSACj/P8Fu7N9hAAAAAElFTkSuQmCC";
  }
});

// src/shared/backup.ts
async function fsFetch(url2, init) {
  const r = await fetch(url2, { cache: "no-store", ...init });
  if (!r.ok && r.status !== 404) {
    const t = await r.text().catch(() => "");
    throw Object.assign(new Error(`La nube respondi\xF3 ${r.status}${t ? ": " + t.slice(0, 160) : ""}`), { status: r.status });
  }
  return r;
}
async function listCollection(src2, coll) {
  const out = {};
  let token = "";
  for (let page = 0; page < 50; page++) {
    const r = await fetch(`${docsUrl(src2)}/${coll}?pageSize=300&${keyQ(src2)}${token ? `&pageToken=${enc(token)}` : ""}`, { cache: "no-store" });
    if (r.status === 403 || r.status === 401) return null;
    if (!r.ok) throw new Error(`No pude leer ${coll} (${r.status})`);
    const d = await r.json();
    for (const doc of d.documents || []) out[String(doc.name).split("/").pop()] = doc.fields || {};
    token = d.nextPageToken || "";
    if (!token) break;
  }
  return out;
}
async function getDoc(src2, coll, id) {
  const r = await fsFetch(`${docsUrl(src2)}/${coll}/${enc(id)}?${keyQ(src2)}`);
  if (r.status === 404) return null;
  return (await r.json()).fields || {};
}
var BACKUP_SOURCES, BASE, docsUrl, keyQ, enc;
var init_backup = __esm({
  "src/shared/backup.ts"() {
    BACKUP_SOURCES = {
      horario: { project: "horario-dc8c8", key: "AIzaSyArspGM7-LaHsXi1QtWDMw2UksANsLm_g4", collections: ["spaces"] },
      promedio: {
        project: "promedio-c6830",
        key: "AIzaSyBPM4LgAAbSrVVBgebGOKyaKxwP40XbYcY",
        collections: ["perfiles", "evaluaciones", "custom_evals", "hidden_evals", "custom_ramos", "hidden_ramos", "orden_evaluaciones"]
      }
    };
    BASE = "https://firestore.googleapis.com/v1";
    docsUrl = (src2) => `${BASE}/projects/${BACKUP_SOURCES[src2].project}/databases/(default)/documents`;
    keyQ = (src2) => `key=${BACKUP_SOURCES[src2].key}`;
    enc = (id) => encodeURIComponent(id);
  }
});

// src/shared/cuadernos.ts
async function readDoc(id, mask = "") {
  const r = await fetch(url(id, mask), { cache: "no-store" });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`La nube respondi\xF3 ${r.status}`);
  const f = (await r.json()).fields || {};
  let data = null;
  try {
    data = f.data?.stringValue ? JSON.parse(f.data.stringValue) : null;
  } catch {
  }
  return { data, updatedAt: version(f) };
}
async function writeDoc(id, data) {
  const text = JSON.stringify(data);
  if (text.length > 95e4) throw new Error(id.startsWith("sophia-cuaderno") ? "Esta p\xE1gina est\xE1 muy llena. Agrega una p\xE1gina nueva para seguir." : "Es demasiado grande para guardarlo en la nube (m\xE1x. ~950 KB).");
  const updatedAt = (/* @__PURE__ */ new Date()).toISOString() + "-" + uid().slice(0, 4);
  const r = await fetch(url(id), { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fields: { data: { stringValue: text }, updatedAt: { stringValue: updatedAt } } }) });
  if (!r.ok) throw new Error(`La nube respondi\xF3 ${r.status}`);
  return updatedAt;
}
async function removeDoc(id) {
  await fetch(url(id), { method: "DELETE" }).catch(() => {
  });
}
async function loadIndice() {
  return cleanIndex((await readDoc(CUADERNOS_INDEX))?.data);
}
async function mutateIndice(fn) {
  const ix = await loadIndice();
  fn(ix);
  await writeDoc(CUADERNOS_INDEX, ix);
  return ix;
}
async function loadPagina(id) {
  const d = await readDoc(pageDocId(id));
  return { pagina: { items: Array.isArray(d?.data?.items) ? d.data.items : [] }, updatedAt: d?.updatedAt || "" };
}
function altoTexto(t) {
  const plain = t.html.replace(/<(br|div|p|li|h\d)[^>]*>/gi, "\n").replace(/<[^>]+>/g, "");
  const perLine = Math.max(8, t.w / (t.fs * 0.52));
  return plain.split("\n").reduce((n, l) => n + Math.max(1, Math.ceil(l.length / perLine)), 0) * t.fs * 1.5;
}
function textoDePagina(p2) {
  return p2.items.filter((i) => i.t === "t").sort((a, b) => a.y - b.y).map((i) => i.html.replace(/<(br|div|p|li|h\d)[^>]*>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")).join("\n").replace(/\n{2,}/g, "\n").trim();
}
var PAGE_H, CUADERNOS_INDEX, pageDocId, uid, fechaCorta, BASE2, src, url, version, cleanIndex, savePagina, deletePagina;
var init_cuadernos = __esm({
  "src/shared/cuadernos.ts"() {
    init_backup();
    PAGE_H = 1414;
    CUADERNOS_INDEX = "sophia-cuadernos-indice-v1";
    pageDocId = (id) => `sophia-cuaderno-p-${id}`;
    uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
    fechaCorta = (d = /* @__PURE__ */ new Date()) => `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
    BASE2 = "https://firestore.googleapis.com/v1";
    src = BACKUP_SOURCES.horario;
    url = (id, q = "") => `${BASE2}/projects/${src.project}/databases/(default)/documents/spaces/${encodeURIComponent(id)}?key=${src.key}${q}`;
    version = (f) => (f?.updatedAt?.stringValue || "") + (f?.restauradoEn?.stringValue ? "|" + f.restauradoEn.stringValue : "");
    cleanIndex = (d) => ({
      materias: Array.isArray(d?.materias) ? d.materias.filter((m) => m?.id && m?.nombre) : [],
      apuntes: Array.isArray(d?.apuntes) ? d.apuntes.filter((a) => a?.id && Array.isArray(a?.paginas)).map((a) => ({ fondo: "lineas", adjuntos: [], ...a })) : []
    });
    savePagina = (id, p2) => writeDoc(pageDocId(id), { items: p2.items });
    deletePagina = (id) => removeDoc(pageDocId(id));
  }
});

// src/shared/search.ts
function tokenize(s4) {
  return normalize(s4).split(/[^a-z0-9₂₃⁺⁻αβγκ]+/i).filter((w) => w.length > 1 && !STOP.has(w)).map(stem);
}
var STOP, normalize, stem, SYN, expand, PERSONAL_BOOST, SourceIndex;
var init_search = __esm({
  "src/shared/search.ts"() {
    STOP = new Set(
      "a al algo algun alguna algunas alguno algunos ante antes asi aun cada como con contra cual cuales cuando de del desde donde dos e el ella ellas ellos en entre era eran es esa esas ese eso esos esta estaba estan estar este esto estos fue fueron ha hace han hasta hay la las le les lo los mas me mi mis mucho muy no nos o otra otro para pero poco por porque que quien se sea segun ser si sin sobre su sus tambien tan te tiene tienen todo todos tu tus un una uno unos y ya yo the of and in to is are what que cual cuales explica explicame dime sobre acerca tema puedes podrias quiero saber".split(
        " "
      )
    );
    normalize = (s4) => String(s4 || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    stem = (w) => w.length > 4 ? w.replace(/(es|s)$/, "") : w;
    SYN = {
      toll: ["tlr"],
      tlr: ["toll"],
      mhc: ["hla", "histocompatibilidad"],
      hla: ["mhc"],
      histocompatibilidad: ["mhc", "hla"],
      nk: ["natural", "killer"],
      anticuerpo: ["inmunoglobulina", "ig"],
      inmunoglobulina: ["anticuerpo"],
      macrofago: ["fagocito"],
      neutrofilo: ["polimorfonuclear", "pmn"],
      citocina: ["interleucina", "il"],
      hemoglobina: ["hb"],
      hb: ["hemoglobina"],
      ventilacion: ["vq"],
      perfusion: ["vq"],
      espirometria: ["vef1", "cvf"],
      furosemida: ["diuretico"],
      diuretico: ["furosemida", "tiazida"],
      parcial: ["examen", "prueba"],
      examen: ["parcial", "prueba"]
    };
    expand = (toks) => [...new Set(toks.flatMap((t) => [t, ...(SYN[t] || []).map(stem)]))];
    PERSONAL_BOOST = { apuntes: 1.35, "lector-notas": 1.5, notas: 1.3, horario: 1.2, calendario: 1.2 };
    SourceIndex = class {
      constructor(frags) {
        this.docs = [];
        this.df = /* @__PURE__ */ new Map();
        this.avg = 1;
        for (const frag of frags) {
          const toks = [...tokenize(frag.title), ...tokenize(frag.title), ...tokenize(frag.section), ...tokenize(frag.text)];
          const tf = /* @__PURE__ */ new Map();
          toks.forEach((t) => tf.set(t, (tf.get(t) || 0) + 1));
          tf.forEach((_, t) => this.df.set(t, (this.df.get(t) || 0) + 1));
          this.docs.push({ frag, tf, len: toks.length || 1 });
        }
        this.avg = this.docs.reduce((a, d) => a + d.len, 0) / (this.docs.length || 1);
      }
      get size() {
        return this.docs.length;
      }
      search(query, opts = {}) {
        const base2 = [...new Set(tokenize(query))];
        if (!base2.length) return [];
        const q = expand(base2);
        const N = this.docs.length;
        const k1 = 1.4, b = 0.72;
        const scored = [];
        for (const d of this.docs) {
          if (opts.sources && !opts.sources.has(d.frag.sourceId)) continue;
          let s4 = 0, matched = 0;
          for (const t of q) {
            const f = d.tf.get(t);
            if (!f) continue;
            matched++;
            const df = this.df.get(t) || 0;
            const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
            s4 += idf * (f * (k1 + 1) / (f + k1 * (1 - b + b * d.len / this.avg)));
          }
          if (!s4) continue;
          s4 *= (0.6 + 0.4 * Math.min(1, matched / base2.length)) * (PERSONAL_BOOST[d.frag.sourceId] || 1);
          scored.push({ d, s: s4 });
        }
        scored.sort((a, b2) => b2.s - a.s);
        const top = scored[0]?.s || 0;
        const k = opts.k ?? 6, perSource = opts.perSource ?? 3;
        const used = /* @__PURE__ */ new Map();
        const out = [];
        for (const { d, s: s4 } of scored) {
          if (out.length >= k) break;
          if (s4 < top * 0.28) break;
          const c = used.get(d.frag.sourceId) || 0;
          if (c >= perSource) continue;
          used.set(d.frag.sourceId, c + 1);
          out.push({ ...d.frag, score: s4, n: out.length + 1 });
        }
        const mineIds = ["lector-notas", "apuntes"];
        if (!out.some((h) => mineIds.includes(h.sourceId))) {
          const mine = scored.find((x) => mineIds.includes(x.d.frag.sourceId) && x.s >= top * 0.1);
          if (mine) {
            if (out.length >= k) out.pop();
            out.push({ ...mine.d.frag, score: mine.s, n: 0 });
          }
        }
        return out.map((h, i) => ({ ...h, n: i + 1 }));
      }
    };
  }
});

// src/shared/semestre.ts
function semestreVacio(hoy = iso(/* @__PURE__ */ new Date())) {
  return { v: 1, nombre: "Mi semestre", inicio: hoy, fin: sumarDias(hoy, 120), escala: { min: 1, max: 5, aprobar: 3 }, oficial: false, materias: [], clases: [], evaluaciones: [], recordatorios: [], actualizado: "" };
}
function limpiarSemestre(d) {
  const base2 = semestreVacio();
  if (!d || typeof d !== "object") return base2;
  const materias = (Array.isArray(d.materias) ? d.materias : []).filter((m) => m?.id && m?.nombre).map((m) => ({ id: txt(m.id, 40), nombre: txt(m.nombre, 80), color: COLORES[m.color] ? m.color : "cielo", icono: txt(m.icono, 8) || "\u{1F4DA}" }));
  const ids = new Set(materias.map((m) => m.id));
  const clases = (Array.isArray(d.clases) ? d.clases : []).filter((c) => c?.id && ids.has(c.materiaId) && aMin(c.inicio) >= 0 && aMin(c.fin) > aMin(c.inicio)).map((c) => ({
    id: txt(c.id, 40),
    materiaId: c.materiaId,
    titulo: txt(c.titulo, 60) || void 0,
    dia: (num(c.dia, 1) % 7 + 7) % 7,
    inicio: hora(c.inicio),
    fin: hora(c.fin),
    lugar: txt(c.lugar, 80) || void 0,
    tipo: TIPOS[c.tipo] ? c.tipo : "clase",
    color: COLORES[c.color] ? c.color : void 0,
    saltar: Array.isArray(c.saltar) ? [...new Set(c.saltar.map(fecha).filter(Boolean))].sort() : void 0
  }));
  const evaluaciones = (Array.isArray(d.evaluaciones) ? d.evaluaciones : []).filter((e) => e?.id && ids.has(e.materiaId)).map((e) => {
    const nota2 = e.nota === null || e.nota === "" || e.nota === void 0 || !Number.isFinite(Number(e.nota)) ? null : Number(e.nota);
    return {
      id: txt(e.id, 40),
      materiaId: e.materiaId,
      titulo: txt(e.titulo, 80) || "Evaluaci\xF3n",
      peso: Math.max(0, Math.min(100, num(e.peso, 0))),
      nota: nota2,
      fecha: fecha(e.fecha) || void 0,
      hora: hora(e.hora) || void 0,
      temas: txt(e.temas, 600) || void 0
    };
  });
  const recordatorios = (Array.isArray(d.recordatorios) ? d.recordatorios : []).filter((r) => r?.id && fecha(r.fecha) && r.texto).map((r) => ({ id: txt(r.id, 40), fecha: fecha(r.fecha), hora: hora(r.hora) || void 0, texto: txt(r.texto, 200), hecho: !!r.hecho, repetir: ["diario", "semanal", "mensual"].includes(r.repetir) ? r.repetir : "no" }));
  const esc2 = d.escala || {};
  return {
    v: 1,
    nombre: txt(d.nombre, 60) || base2.nombre,
    inicio: fecha(d.inicio) || base2.inicio,
    fin: fecha(d.fin) || base2.fin,
    escala: { min: num(esc2.min, 1), max: num(esc2.max, 5), aprobar: num(esc2.aprobar, 3) },
    oficial: !!d.oficial,
    numero: Number.isInteger(Number(d.numero)) && Number(d.numero) > 0 && Number(d.numero) < 40 ? Number(d.numero) : void 0,
    mascota: /^(\/[\w./-]+|\/api\/biblioteca\/imagen\/[a-z0-9]+|https:\/\/[^\s"']+)$/i.test(String(d.mascota || "")) ? String(d.mascota) : void 0,
    materias,
    clases,
    evaluaciones,
    recordatorios,
    actualizado: String(d.actualizado || "")
  };
}
async function cargarSemestre() {
  const r = await readDoc(SEMESTRE_DOC);
  return { sem: limpiarSemestre(r?.data), existe: !!r?.data, version: r?.updatedAt || "" };
}
async function guardarSemestre(sem) {
  return writeDoc(SEMESTRE_DOC, { ...sem, actualizado: (/* @__PURE__ */ new Date()).toISOString() });
}
function estadoMateria(sem, materiaId) {
  const materia = sem.materias.find((m) => m.id === materiaId);
  const evals = sem.evaluaciones.filter((e) => e.materiaId === materiaId);
  const { aprobar, max } = sem.escala;
  let acc = 0, hecho = 0, total = 0;
  for (const e of evals) {
    total += e.peso;
    if (e.nota !== null) {
      acc += e.nota * (e.peso / 100);
      hecho += e.peso;
    }
  }
  const falta = Math.max(0, 100 - hecho);
  const promedio = hecho ? acc / (hecho / 100) : null;
  const necesita = falta > 0 ? (aprobar - acc) / (falta / 100) : null;
  let estado;
  if (!hecho) estado = "sin-notas";
  else if (acc >= aprobar - 1e-9) estado = "aprobada";
  else if (necesita === null) estado = "reprobada";
  else if (necesita > max + 1e-9) estado = "imposible";
  else if (necesita > aprobar + (max - aprobar) * 0.5) estado = "dificil";
  else estado = "posible";
  return { materia, evals, pesoTotal: total, pesoEvaluado: hecho, acumulado: acc, promedio, necesita, estado };
}
function tocaEn(r, dia) {
  if (dia < r.fecha) return false;
  if (r.repetir === "no") return dia === r.fecha;
  if (r.repetir === "diario") return true;
  if (r.repetir === "semanal") return diasEntre(r.fecha, dia) % 7 === 0;
  return r.fecha.slice(8) === dia.slice(8);
}
function eventosDelDia(sem, dia) {
  const out = [];
  for (const e of sem.evaluaciones)
    if (e.fecha === dia) {
      const m = sem.materias.find((x) => x.id === e.materiaId);
      out.push({ tipo: "examen", fecha: dia, hora: e.hora, texto: `${e.titulo} \xB7 ${m?.nombre || ""} (${e.peso} %)`, id: e.id, materiaId: e.materiaId, hecho: e.nota !== null });
    }
  for (const r of sem.recordatorios) if (tocaEn(r, dia)) out.push({ tipo: "recordatorio", fecha: dia, hora: r.hora, texto: r.texto, id: r.id, hecho: r.repetir === "no" ? r.hecho : false });
  return out.sort((a, b) => (a.hora || "99").localeCompare(b.hora || "99"));
}
function proximosExamenes(sem, hoy, dias = 60) {
  return sem.evaluaciones.filter((e) => e.fecha && e.nota === null && e.fecha >= hoy && diasEntre(hoy, e.fecha) <= dias).map((e) => ({ ...e, faltan: diasEntre(hoy, e.fecha), materia: sem.materias.find((m) => m.id === e.materiaId) })).sort((a, b) => a.faltan - b.faltan);
}
function materiaParecida(materias, nombre) {
  const q = nrm(nombre);
  return materias.find((m) => nrm(m.nombre) === q) || materias.find((m) => q.startsWith(nrm(m.nombre)) || q.split(" ")[0].length > 4 && nrm(m.nombre).startsWith(q.split(" ")[0]));
}
function comoHorarioViejo(sem, hoy) {
  const lunes = lunesDe(hoy);
  const schedule = sem.clases.filter((c) => hayClase(c, lunes)).map((c) => ({ title: nombreClase(sem, c), day: c.dia, start: c.inicio, end: c.fin, location: c.lugar || "" })).sort((a, b) => aMin(a.start) - aMin(b.start));
  const reminders = [
    ...sem.recordatorios.map((r) => ({ date: r.fecha, time: r.hora || "", text: r.texto, done: r.hecho, repeat: r.repetir === "no" ? "none" : r.repetir === "diario" ? "daily" : r.repetir === "semanal" ? "weekly" : "monthly" })),
    ...sem.evaluaciones.filter((e) => e.fecha).map((e) => ({ date: e.fecha, time: e.hora || "", text: `Examen: ${e.titulo} de ${sem.materias.find((m) => m.id === e.materiaId)?.nombre || ""} (${e.peso} %)`, done: e.nota !== null, repeat: "none" }))
  ];
  return { schedule, reminders };
}
function comoNotasViejas(sem) {
  return sem.materias.map((m) => {
    const s4 = estadoMateria(sem, m.id);
    return { materia: m.nombre, evals: s4.evals.map((e) => ({ titulo: e.titulo, peso: e.peso, nota: e.nota })), acumulado: s4.acumulado, pesoEvaluado: s4.pesoEvaluado, pesoTotal: s4.pesoTotal, promedio: s4.promedio, necesita: s4.necesita, estado: s4.estado };
  });
}
var SEMESTRE_DOC, ESTUDIO_DOC, COLORES, CLAVES_COLOR, ICONOS, ICONO_NOMBRE, iconoPara, TIPOS, DIAS, nuevoId, aMin, aHora, iso, deIso, sumarDias, diasEntre, diaSemana, lunesDe, num, txt, fecha, hora, hayClase, nombreClase, nrm;
var init_semestre = __esm({
  "src/shared/semestre.ts"() {
    init_cuadernos();
    init_search();
    SEMESTRE_DOC = "sophia-semestre-v1";
    ESTUDIO_DOC = "sophia-semestre-estudio-v1";
    COLORES = {
      cielo: { nombre: "Cielo", bg: "#e0f2fe", borde: "#7dd3fc", texto: "#0369a1", oscuro: "rgba(56,189,248,.22)" },
      rosa: { nombre: "Rosa", bg: "#fce7f3", borde: "#f9a8d4", texto: "#be185d", oscuro: "rgba(244,114,182,.22)" },
      lila: { nombre: "Lila", bg: "#f3e8ff", borde: "#d8b4fe", texto: "#7e22ce", oscuro: "rgba(192,132,252,.22)" },
      menta: { nombre: "Menta", bg: "#dcfce7", borde: "#86efac", texto: "#15803d", oscuro: "rgba(74,222,128,.2)" },
      durazno: { nombre: "Durazno", bg: "#ffedd5", borde: "#fdba74", texto: "#c2410c", oscuro: "rgba(251,146,60,.22)" },
      limon: { nombre: "Lim\xF3n", bg: "#fef9c3", borde: "#fde047", texto: "#854d0e", oscuro: "rgba(250,204,21,.2)" },
      coral: { nombre: "Coral", bg: "#ffe4e6", borde: "#fda4af", texto: "#be123c", oscuro: "rgba(251,113,133,.22)" },
      agua: { nombre: "Agua", bg: "#ccfbf1", borde: "#5eead4", texto: "#0f766e", oscuro: "rgba(45,212,191,.2)" },
      indigo: { nombre: "\xCDndigo", bg: "#e0e7ff", borde: "#a5b4fc", texto: "#4338ca", oscuro: "rgba(129,140,248,.24)" }
    };
    CLAVES_COLOR = Object.keys(COLORES);
    ICONOS = ["\u{1FA7A}", "\u{1F9EC}", "\u{1FAC0}", "\u{1F9E0}", "\u{1F48A}", "\u{1F9B4}", "\u{1F52C}", "\u{1F9EA}", "\u{1FA7B}", "\u{1F476}", "\u{1F4DA}", "\u{1F338}", "\u{1F4DD}", "\u{1FAC1}", "\u{1FA78}"];
    ICONO_NOMBRE = [
      [/fisio/, "\u{1FAC0}"],
      [/farmac/, "\u{1F48A}"],
      [/bioq|quimic/, "\u{1F9EA}"],
      [/semio|clinic/, "\u{1FA7A}"],
      [/anato/, "\u{1F9B4}"],
      [/pato/, "\u{1F52C}"],
      [/histo|embrio|celul/, "\u{1F52C}"],
      [/pedia|neonat/, "\u{1F476}"],
      [/molec|genet/, "\u{1F9EC}"],
      [/neuro/, "\u{1F9E0}"],
      [/micro|infect|inmuno/, "\u{1F9A0}"],
      [/radio|imagen/, "\u{1FA7B}"],
      [/hemat/, "\u{1FA78}"],
      [/neumo|respir/, "\u{1FAC1}"],
      [/lengua|cultura|ingles|etica/, "\u{1F4DA}"]
    ];
    iconoPara = (nombre, i = 0) => ICONO_NOMBRE.find(([r]) => r.test(normalize(nombre)))?.[1] || ICONOS[i % ICONOS.length];
    TIPOS = { clase: "Clase", laboratorio: "Laboratorio", practica: "Pr\xE1ctica cl\xEDnica", estudio: "Estudio", otro: "Otro" };
    DIAS = ["Domingo", "Lunes", "Martes", "Mi\xE9rcoles", "Jueves", "Viernes", "S\xE1bado"];
    nuevoId = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
    aMin = (t) => {
      const m = /^(\d{1,2}):(\d{2})/.exec(String(t || ""));
      return m ? Number(m[1]) * 60 + Number(m[2]) : -1;
    };
    aHora = (min) => {
      const m = Math.max(0, Math.min(24 * 60 - 1, Math.round(min)));
      return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
    };
    iso = (d) => d.toISOString().slice(0, 10);
    deIso = (s4) => /* @__PURE__ */ new Date(s4 + "T12:00:00Z");
    sumarDias = (s4, n) => {
      const d = deIso(s4);
      d.setUTCDate(d.getUTCDate() + n);
      return iso(d);
    };
    diasEntre = (a, b) => Math.round((deIso(b).getTime() - deIso(a).getTime()) / 864e5);
    diaSemana = (s4) => deIso(s4).getUTCDay();
    lunesDe = (s4) => sumarDias(s4, -((diaSemana(s4) + 6) % 7));
    num = (x, d) => Number.isFinite(Number(x)) ? Number(x) : d;
    txt = (x, max = 120) => String(x ?? "").trim().slice(0, max);
    fecha = (x) => /^\d{4}-\d{2}-\d{2}$/.test(String(x)) ? String(x) : "";
    hora = (x) => aMin(String(x)) >= 0 ? aHora(aMin(String(x))) : "";
    hayClase = (c, lunes) => !c.saltar?.includes(lunes);
    nombreClase = (sem, c) => {
      const m = sem.materias.find((x) => x.id === c.materiaId);
      return c.titulo ? `${m?.nombre || "Clase"} \xB7 ${c.titulo}` : m?.nombre || "Clase";
    };
    nrm = (s4) => normalize(s4).replace(/[^a-z0-9ñ ]+/g, " ").replace(/\s+/g, " ").trim();
  }
});

// src/shared/malla.ts
function areaDe(nombre) {
  const n = nombre.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  if (/internado|integracion medica/.test(n)) return "internado";
  if (/investigacion/.test(n)) return "investigacion";
  if (/salud publica/.test(n)) return "salud-publica";
  if (/bioetica|humanis|historia|lengua|cristologia|emprendedora|responsabilidad/.test(n)) return "humanidades";
  if (/biologia|bioquimica|anatomia|histo|fisiologia|psicobiologia|patologia|microbiologia|farmacologia/.test(n)) return "basicas";
  return "clinicas";
}
function limpiarProgreso(d) {
  const p2 = progresoVacio();
  if (!d || typeof d !== "object") return p2;
  const n = Math.round(Number(d.actual));
  p2.actual = n >= 1 && n <= MALLA.length ? n : 0;
  for (const [id, v] of Object.entries(d.estados || {})) {
    const x = v;
    if (!IDS.has(id) || x?.e !== "aprobada" && x?.e !== "cursando") continue;
    const nota2 = Number(x.nota);
    p2.estados[id] = x.e === "aprobada" && Number.isFinite(nota2) && x.nota !== null && x.nota !== "" ? { e: "aprobada", nota: Math.max(0, Math.min(10, nota2)) } : { e: x.e };
  }
  p2.actualizado = String(d.actualizado || "");
  return p2;
}
async function cargarProgreso() {
  return limpiarProgreso((await readDoc(MALLA_DOC))?.data);
}
function resumenCarrera(p2) {
  let aprobados = 0, cursando = 0, asigAprobadas = 0, asigCursando = 0, suma = 0, peso = 0;
  const porSemestre = MALLA.map((s4) => {
    let ap = 0;
    for (const a of s4.asignaturas) {
      const e = p2.estados[a.id];
      if (e?.e === "aprobada") {
        ap += a.creditos;
        asigAprobadas++;
        if (e.nota !== void 0) suma += e.nota * a.creditos, peso += a.creditos;
      } else if (e?.e === "cursando") cursando += a.creditos, asigCursando++;
    }
    aprobados += ap;
    return { numero: s4.numero, aprobados: ap, total: creditosDe(s4) };
  });
  return { aprobados, cursando, total: CREDITOS_TOTALES, asigAprobadas, asigCursando, promedio: peso ? suma / peso : null, porSemestre };
}
function contextoMalla(p2) {
  const r = resumenCarrera(p2);
  if (!p2.actual && !r.asigAprobadas && !r.asigCursando) return "";
  const nombres = (xs) => xs.map((a) => a.nombre).join(", ");
  const l = [];
  l.push(`Carrera: Medicina UPB Medell\xEDn (13 semestres). ${p2.actual ? `Va en el semestre ${p2.actual}. ` : ""}Lleva ${r.aprobados} de ${r.total} cr\xE9ditos aprobados (${Math.round(r.aprobados / r.total * 100)} %)${r.promedio !== null ? `, promedio de carrera ${r.promedio.toFixed(2)}` : ""}.`);
  const cursa = MALLA.flatMap((s4) => s4.asignaturas).filter((a) => p2.estados[a.id]?.e === "cursando");
  if (cursa.length) l.push(`Cursa ahora: ${nombres(cursa)}.`);
  const atrasadas = MALLA.filter((s4) => p2.actual && s4.numero < p2.actual).flatMap((s4) => s4.asignaturas).filter((a) => !p2.estados[a.id]);
  if (atrasadas.length) l.push(`Le quedan pendientes de semestres anteriores: ${nombres(atrasadas.slice(0, 6))}.`);
  const sig = MALLA.find((s4) => s4.numero === (p2.actual || 0) + 1);
  if (sig) l.push(`Se le viene (semestre ${sig.numero}): ${nombres(sig.asignaturas)}.`);
  return l.join(" ");
}
var AREAS, S, MALLA, creditosDe, CREDITOS_TOTALES, MALLA_DOC, progresoVacio, IDS, estadoDe;
var init_malla = __esm({
  "src/shared/malla.ts"() {
    init_cuadernos();
    init_semestre();
    AREAS = {
      basicas: { nombre: "Ciencias b\xE1sicas", icono: "\u{1F9EC}", color: "#0284c7", suave: "#e0f2fe", oscuro: "rgba(56,189,248,.16)" },
      clinicas: { nombre: "Cl\xEDnica", icono: "\u{1FA7A}", color: "#db2777", suave: "#fce7f3", oscuro: "rgba(244,114,182,.16)" },
      "salud-publica": { nombre: "Salud p\xFAblica", icono: "\u{1F30E}", color: "#059669", suave: "#d1fae5", oscuro: "rgba(52,211,153,.16)" },
      humanidades: { nombre: "Humanidades y \xE9tica", icono: "\u{1F4DC}", color: "#d97706", suave: "#fef3c7", oscuro: "rgba(251,191,36,.15)" },
      investigacion: { nombre: "Investigaci\xF3n", icono: "\u{1F52C}", color: "#7c3aed", suave: "#ede9fe", oscuro: "rgba(167,139,250,.17)" },
      internado: { nombre: "Internado", icono: "\u{1F3E5}", color: "#4f46e5", suave: "#e0e7ff", oscuro: "rgba(129,140,248,.17)" }
    };
    S = [
      [1, [["Bio\xE9tica I", 2], ["Humanismo, Cultura y Valores", 2], ["Biolog\xEDa Celular", 4], ["Bioqu\xEDmica I", 4], ["Historia Medicina", 1], ["Psicobiolog\xEDa", 2], ["Salud P\xFAblica I", 4]]],
      [2, [["Lengua y Cultura", 2], ["Cristolog\xEDa", 2], ["Biolog\xEDa Molecular", 2], ["Anatom\xEDa", 10], ["Histoembriolog\xEDa", 6], ["Bioqu\xEDmica II", 2]]],
      [3, [["L\xEDnea Formaci\xF3n Humanista", 2], ["Fisiolog\xEDa", 10], ["Biolog\xEDa Molecular", 2], ["Semiolog\xEDa B\xE1sica", 4], ["Farmacolog\xEDa I", 3]]],
      [4, [["L\xEDnea Formaci\xF3n Humanista", 2], ["Patolog\xEDa", 5], ["Microbiolog\xEDa y Parasitolog\xEDa", 6], ["Farmacolog\xEDa II", 3], ["Semiolog\xEDa Cl\xEDnica", 6]]],
      [5, [["L\xEDnea de Formaci\xF3n Humanista", 2], ["Medicina Interna I", 8], ["Psicopatolog\xEDa", 1], ["Salud P\xFAblica II", 3], ["Bio\xE9tica II", 2]]],
      [6, [["Mentalidad Emprendedora", 2], ["Medicina Interna II", 8], ["Salud P\xFAblica III", 3]]],
      [7, [["Medicina Interna III", 8], ["Psiquiatr\xEDa Cl\xEDnica", 3], ["Investigaci\xF3n I", 2]]],
      [8, [["Otorrinolaringolog\xEDa", 2], ["Oftalmolog\xEDa", 2], ["Investigaci\xF3n II", 2], ["Dermatolog\xEDa", 3], ["Ortopedia y Traumatolog\xEDa", 4], ["T\xE9cnicas Quir\xFArgicas", 2]]],
      [9, [["Pr\xE1ctica de Gesti\xF3n de la Salud P\xFAblica", 8], ["Urolog\xEDa y Androlog\xEDa", 2], ["Ginecolog\xEDa y Obstetricia", 12], ["Investigaci\xF3n III", 2], ["Bio\xE9tica III", 2]]],
      [10, [["Pediatr\xEDa", 8], ["Responsabilidad Civil", 1], ["Medicina Forense", 2]]],
      [11, [["Cirug\xEDa General", 8], ["Anestesiolog\xEDa", 4], ["Salud P\xFAblica IV", 3], ["Bio\xE9tica IV", 2]]],
      [12, [["Medicina Interna Internado I", 5], ["Medicina Interna Internado II", 5], ["Ginecolog\xEDa \u2013 Obstetricia Internado I", 5], ["Ginecolog\xEDa \u2013 Obstetricia Internado II", 5], ["Pediatr\xEDa Internado I", 5], ["Pediatr\xEDa Internado II", 5], ["Integraci\xF3n M\xE9dica I", 2]]],
      [13, [["Urgencias Internado I", 5], ["Urgencias Internado II", 5], ["Salud P\xFAblica Internado", 4], ["Optativa: Ortopedia o Cirug\xEDa Internado", 4], ["Optativa Internado", 4], ["Optativa Internado", 4], ["Integraci\xF3n M\xE9dica II", 2]]]
    ];
    MALLA = S.map(([numero, lista2]) => ({
      numero,
      asignaturas: lista2.map(([nombre, creditos], i) => ({ id: `s${numero}-${i + 1}`, nombre, creditos, area: areaDe(nombre) }))
    }));
    creditosDe = (s4) => s4.asignaturas.reduce((a, x) => a + x.creditos, 0);
    CREDITOS_TOTALES = MALLA.reduce((a, s4) => a + creditosDe(s4), 0);
    MALLA_DOC = "sophia-malla-v1";
    progresoVacio = () => ({ actual: 0, estados: {}, actualizado: "" });
    IDS = new Set(MALLA.flatMap((s4) => s4.asignaturas.map((a) => a.id)));
    estadoDe = (p2, id) => p2.estados[id]?.e || "pendiente";
  }
});

// node_modules/@netlify/runtime-utils/dist/main.js
var getString, base64Decode, base64Encode, getEnvironment;
var init_main = __esm({
  "node_modules/@netlify/runtime-utils/dist/main.js"() {
    getString = (input) => typeof input === "string" ? input : JSON.stringify(input);
    base64Decode = globalThis.Buffer ? (input) => Buffer.from(input, "base64").toString() : (input) => atob(input);
    base64Encode = globalThis.Buffer ? (input) => Buffer.from(getString(input)).toString("base64") : (input) => btoa(getString(input));
    getEnvironment = () => {
      const { Deno, Netlify: Netlify2, process: process2 } = globalThis;
      return Netlify2?.env ?? Deno?.env ?? {
        delete: (key) => delete process2?.env[key],
        get: (key) => process2?.env[key],
        has: (key) => Boolean(process2?.env[key]),
        set: (key, value) => {
          if (process2?.env) {
            process2.env[key] = value;
          }
        },
        toObject: () => process2?.env ?? {}
      };
    };
  }
});

// netlify/edge-src/process-shim.ts
var p;
var init_process_shim = __esm({
  "netlify/edge-src/process-shim.ts"() {
    p = globalThis.process ?? { platform: "linux", env: {} };
  }
});

// node_modules/@netlify/otel/dist/main.js
function withActiveSpan(tracer, name, optionsOrFn, contextOrFn, fn) {
  const func = typeof contextOrFn === "function" ? contextOrFn : typeof optionsOrFn === "function" ? optionsOrFn : fn;
  if (!func) {
    throw new Error("function to execute with active span is missing");
  }
  if (!tracer) {
    return func();
  }
  return tracer.withActiveSpan(name, optionsOrFn, contextOrFn, func);
}
var GET_TRACER, getTracer;
var init_main2 = __esm({
  "node_modules/@netlify/otel/dist/main.js"() {
    GET_TRACER = "__netlify__getTracer";
    getTracer = (name, version2) => {
      return globalThis[GET_TRACER]?.(name, version2);
    };
  }
});

// node_modules/@netlify/blobs/dist/chunk-SQCJ2S3G.js
function withSpan(span, name, fn) {
  if (span) return fn(span);
  return withActiveSpan(getTracer(), name, (span2) => {
    return fn(span2);
  });
}
var getEnvironmentContext, setEnvironmentContext, MissingBlobsEnvironmentError, BASE64_PREFIX, METADATA_HEADER_INTERNAL, METADATA_HEADER_EXTERNAL, METADATA_MAX_SIZE, encodeMetadata, decodeMetadata, getMetadataFromResponse, NF_ERROR, NF_REQUEST_ID, DEPLOY_STORE_PREFIX, SITE_STORE_PREFIX, isDeniedWrite, blobsErrorMessage, BlobsInternalError, createBlobsInternalError, discardBody, collectIterator, BlobsConsistencyError, REGION_AUTO, regions, isValidRegion, InvalidBlobsRegionError, DEFAULT_RETRY_DELAY, MIN_RETRY_DELAY, MAX_RETRY, RATE_LIMIT_HEADER, fetchAndRetry, getDelay, sleep, SIGNED_URL_ACCEPT_HEADER, Client, getClientOptions;
var init_chunk_SQCJ2S3G = __esm({
  "node_modules/@netlify/blobs/dist/chunk-SQCJ2S3G.js"() {
    init_main();
    init_main();
    init_process_shim();
    init_main2();
    init_main();
    getEnvironmentContext = () => {
      const context = globalThis.netlifyBlobsContext || getEnvironment().get("NETLIFY_BLOBS_CONTEXT");
      if (typeof context !== "string" || !context) {
        return {};
      }
      const data = base64Decode(context);
      try {
        return JSON.parse(data);
      } catch {
      }
      return {};
    };
    setEnvironmentContext = (context) => {
      const encodedContext = base64Encode(JSON.stringify(context));
      getEnvironment().set("NETLIFY_BLOBS_CONTEXT", encodedContext);
    };
    MissingBlobsEnvironmentError = class extends Error {
      constructor(requiredProperties) {
        super(
          `The environment has not been configured to use Netlify Blobs. To use it manually, supply the following properties when creating a store: ${requiredProperties.join(
            ", "
          )}`
        );
        this.name = "MissingBlobsEnvironmentError";
      }
    };
    BASE64_PREFIX = "b64;";
    METADATA_HEADER_INTERNAL = "x-amz-meta-user";
    METADATA_HEADER_EXTERNAL = "netlify-blobs-metadata";
    METADATA_MAX_SIZE = 2 * 1024;
    encodeMetadata = (metadata) => {
      if (!metadata) {
        return null;
      }
      const encodedObject = base64Encode(JSON.stringify(metadata));
      const payload = `b64;${encodedObject}`;
      if (METADATA_HEADER_EXTERNAL.length + payload.length > METADATA_MAX_SIZE) {
        throw new Error("Metadata object exceeds the maximum size");
      }
      return payload;
    };
    decodeMetadata = (header) => {
      if (!header?.startsWith(BASE64_PREFIX)) {
        return {};
      }
      const encodedData = header.slice(BASE64_PREFIX.length);
      const decodedData = base64Decode(encodedData);
      const metadata = JSON.parse(decodedData);
      return metadata;
    };
    getMetadataFromResponse = (response) => {
      if (!response.headers) {
        return {};
      }
      const value = response.headers.get(METADATA_HEADER_EXTERNAL) || response.headers.get(METADATA_HEADER_INTERNAL);
      try {
        return decodeMetadata(value);
      } catch {
        throw new Error(
          "An internal error occurred while trying to retrieve the metadata for an entry. Please try updating to the latest version of the Netlify Blobs client."
        );
      }
    };
    NF_ERROR = "x-nf-error";
    NF_REQUEST_ID = "x-nf-request-id";
    DEPLOY_STORE_PREFIX = "deploy:";
    SITE_STORE_PREFIX = "site:";
    isDeniedWrite = (res, { method, storeName }) => (res.status === 401 || res.status === 403) && (method === "put" || method === "delete") && storeName !== void 0 && !storeName.startsWith(DEPLOY_STORE_PREFIX);
    blobsErrorMessage = (res, context, responseBody) => {
      let details = res.headers.get(NF_ERROR) || `${res.status} status code`;
      if (res.headers.has(NF_REQUEST_ID)) {
        details += `, ID: ${res.headers.get(NF_REQUEST_ID)}`;
      }
      if (isDeniedWrite(res, context)) {
        const storeName = context.storeName?.startsWith(SITE_STORE_PREFIX) ? context.storeName.slice(SITE_STORE_PREFIX.length) : context.storeName;
        const summary = `Netlify Blobs could not write to store '${storeName}' (${details}).`;
        if (context.edgeAccess) {
          return summary;
        }
        return `${summary} Builds and build plugins can only write to deploy-specific stores: use 'getDeployStore' instead of 'getStore', or pass a 'token' with write access to the store. If this code is not running in a build, check that the token and site ID are valid. See https://docs.netlify.com/build/data-and-storage/netlify-blobs/#deploy-specific-stores`;
      }
      let message = `Netlify Blobs has generated an internal error (${details})`;
      if (!res.headers.get(NF_ERROR) && responseBody) {
        message += `: ${responseBody}`;
      }
      return message;
    };
    BlobsInternalError = class extends Error {
      constructor(res, context = {}, responseBody) {
        super(blobsErrorMessage(res, context, responseBody));
        this.name = "BlobsInternalError";
        this.status = res.status;
        this.responseBody = responseBody;
      }
    };
    createBlobsInternalError = async (res, context = {}) => {
      const responseBody = await res.clone().text().catch(() => void 0);
      return new BlobsInternalError(res, context, responseBody);
    };
    discardBody = async (res) => {
      await res.body?.cancel().catch(() => {
      });
    };
    collectIterator = async (iterator) => {
      const result = [];
      for await (const item of iterator) {
        result.push(item);
      }
      return result;
    };
    BlobsConsistencyError = class extends Error {
      constructor() {
        super(
          `Netlify Blobs has failed to perform a read using strong consistency because the environment has not been configured with a 'uncachedEdgeURL' property`
        );
        this.name = "BlobsConsistencyError";
      }
    };
    REGION_AUTO = "auto";
    regions = {
      "us-east-1": true,
      "us-east-2": true,
      "eu-central-1": true,
      "ap-southeast-1": true,
      "ap-southeast-2": true
    };
    isValidRegion = (input) => Object.keys(regions).includes(input);
    InvalidBlobsRegionError = class extends Error {
      constructor(region) {
        super(
          `${region} is not a supported Netlify Blobs region. Supported values are: ${Object.keys(regions).join(", ")}.`
        );
        this.name = "InvalidBlobsRegionError";
      }
    };
    DEFAULT_RETRY_DELAY = getEnvironment().get("NODE_ENV") === "test" ? 1 : 5e3;
    MIN_RETRY_DELAY = 1e3;
    MAX_RETRY = 5;
    RATE_LIMIT_HEADER = "X-RateLimit-Reset";
    fetchAndRetry = async (fetch2, url2, options, attemptsLeft = MAX_RETRY, getRetryUrl) => {
      try {
        const res = await fetch2(url2, options);
        const isRetryable = res.status === 429 || res.status >= 500 || getRetryUrl !== void 0 && res.status === 403;
        if (attemptsLeft > 0 && isRetryable) {
          await discardBody(res);
          const delay = getDelay(res.headers.get(RATE_LIMIT_HEADER));
          await sleep(delay);
          const retryUrl = getRetryUrl ? await getRetryUrl() : url2;
          return fetchAndRetry(fetch2, retryUrl, options, attemptsLeft - 1, getRetryUrl);
        }
        return res;
      } catch (error) {
        if (attemptsLeft === 0) {
          throw error;
        }
        const delay = getDelay();
        await sleep(delay);
        const retryUrl = getRetryUrl ? await getRetryUrl() : url2;
        return fetchAndRetry(fetch2, retryUrl, options, attemptsLeft - 1, getRetryUrl);
      }
    };
    getDelay = (rateLimitReset) => {
      if (!rateLimitReset) {
        return DEFAULT_RETRY_DELAY;
      }
      return Math.max(Number(rateLimitReset) * 1e3 - Date.now(), MIN_RETRY_DELAY);
    };
    sleep = (ms) => new Promise((resolve) => {
      setTimeout(resolve, ms);
    });
    SIGNED_URL_ACCEPT_HEADER = "application/json;type=signed-url";
    Client = class {
      /**
       * Whether requests reach Blobs through the edge rather than the API. Only
       * runtime environments are given an edge URL.
       */
      get edgeAccess() {
        return this.edgeURL !== void 0;
      }
      constructor({ apiURL, consistency, edgeURL, fetch: fetch2, region, siteID, token, uncachedEdgeURL }) {
        this.apiURL = apiURL;
        this.consistency = consistency ?? "eventual";
        this.edgeURL = edgeURL;
        this.fetch = fetch2 ?? globalThis.fetch;
        this.region = region;
        this.siteID = siteID;
        this.token = token;
        this.uncachedEdgeURL = uncachedEdgeURL;
        if (!this.fetch) {
          throw new Error(
            "Netlify Blobs could not find a `fetch` client in the global scope. You can either update your runtime to a version that includes `fetch` (like Node.js 18.0.0 or above), or you can supply your own implementation using the `fetch` property."
          );
        }
      }
      async getFinalRequest({
        consistency: opConsistency,
        key,
        metadata,
        method,
        parameters = {},
        storeName
      }) {
        const encodedMetadata = encodeMetadata(metadata);
        const consistency = opConsistency ?? this.consistency;
        let urlPath = `/${this.siteID}`;
        if (storeName) {
          urlPath += `/${storeName}`;
        }
        if (key) {
          urlPath += `/${key}`;
        }
        if (this.edgeURL) {
          if (consistency === "strong" && !this.uncachedEdgeURL) {
            throw new BlobsConsistencyError();
          }
          const headers = {
            authorization: `Bearer ${this.token}`
          };
          if (encodedMetadata) {
            headers[METADATA_HEADER_INTERNAL] = encodedMetadata;
          }
          if (this.region) {
            urlPath = `/region:${this.region}${urlPath}`;
          }
          const url22 = new URL(urlPath, consistency === "strong" ? this.uncachedEdgeURL : this.edgeURL);
          for (const key2 in parameters) {
            url22.searchParams.set(key2, parameters[key2]);
          }
          return {
            headers,
            url: url22.toString()
          };
        }
        const apiHeaders = { authorization: `Bearer ${this.token}` };
        const url2 = new URL(`/api/v1/blobs${urlPath}`, this.apiURL ?? "https://api.netlify.com");
        for (const key2 in parameters) {
          url2.searchParams.set(key2, parameters[key2]);
        }
        if (this.region) {
          url2.searchParams.set("region", this.region);
        }
        if (storeName === void 0 || key === void 0) {
          return {
            headers: apiHeaders,
            url: url2.toString()
          };
        }
        if (encodedMetadata) {
          apiHeaders[METADATA_HEADER_EXTERNAL] = encodedMetadata;
        }
        if (method === "head" || method === "delete") {
          return {
            headers: apiHeaders,
            url: url2.toString()
          };
        }
        const res = await this.fetch(url2.toString(), {
          headers: { ...apiHeaders, accept: SIGNED_URL_ACCEPT_HEADER },
          method
        });
        if (res.status !== 200) {
          throw await createBlobsInternalError(res, { edgeAccess: this.edgeAccess, method, storeName });
        }
        const { url: signedURL } = await res.json();
        const userHeaders = encodedMetadata ? { [METADATA_HEADER_INTERNAL]: encodedMetadata } : void 0;
        return {
          headers: userHeaders,
          url: signedURL
        };
      }
      async makeRequest({
        body,
        conditions = {},
        consistency,
        headers: extraHeaders,
        key,
        metadata,
        method,
        parameters,
        storeName
      }) {
        const { headers: baseHeaders = {}, url: url2 } = await this.getFinalRequest({
          consistency,
          key,
          metadata,
          method,
          parameters,
          storeName
        });
        const headers = {
          ...baseHeaders,
          ...extraHeaders
        };
        if (method === "put") {
          headers["cache-control"] = "max-age=0, stale-while-revalidate=60";
        }
        if ("onlyIfMatch" in conditions && conditions.onlyIfMatch) {
          headers["if-match"] = conditions.onlyIfMatch;
        } else if ("onlyIfNew" in conditions && conditions.onlyIfNew) {
          headers["if-none-match"] = "*";
        }
        const options = {
          body,
          headers,
          method
        };
        if (body instanceof ReadableStream) {
          options.duplex = "half";
        }
        const usesSignedUrl = !this.edgeURL && key !== void 0 && storeName !== void 0 && method !== "head" && method !== "delete";
        let getRetryUrl;
        if (usesSignedUrl) {
          getRetryUrl = async () => {
            const finalRequest = await this.getFinalRequest({ consistency, key, metadata, method, parameters, storeName });
            return finalRequest.url;
          };
        }
        return fetchAndRetry(this.fetch, url2, options, void 0, getRetryUrl);
      }
    };
    getClientOptions = (options, contextOverride) => {
      const context = contextOverride ?? getEnvironmentContext();
      const siteID = context.siteID ?? options.siteID;
      const token = context.token ?? options.token;
      if (!siteID || !token) {
        throw new MissingBlobsEnvironmentError(["siteID", "token"]);
      }
      if (options.region !== void 0 && !isValidRegion(options.region)) {
        throw new InvalidBlobsRegionError(options.region);
      }
      const clientOptions = {
        apiURL: context.apiURL ?? options.apiURL,
        consistency: options.consistency,
        edgeURL: context.edgeURL ?? options.edgeURL,
        fetch: options.fetch,
        region: options.region,
        siteID,
        token,
        uncachedEdgeURL: context.uncachedEdgeURL ?? options.uncachedEdgeURL
      };
      return clientOptions;
    };
  }
});

// node_modules/@netlify/blobs/dist/main.js
var main_exports = {};
__export(main_exports, {
  connectLambda: () => connectLambda,
  getDeployStore: () => getDeployStore,
  getStore: () => getStore,
  listStores: () => listStores,
  setEnvironmentContext: () => setEnvironmentContext
});
function listStores(options = {}) {
  const context = getEnvironmentContext();
  const clientOptions = getClientOptions(options, context);
  const client = new Client(clientOptions);
  const iterator = getListIterator(client, SITE_STORE_PREFIX);
  if (options.paginate) {
    return iterator;
  }
  return collectIterator(iterator).then((results) => ({ stores: results.flatMap((page) => page.stores) }));
}
var connectLambda, LEGACY_STORE_INTERNAL_PREFIX, STATUS_OK, STATUS_PRE_CONDITION_FAILED, STATUS_CONFLICT, Store, getDeployStoreRegion, getDeployStore, getStore, formatListStoreResponse, getListIterator;
var init_main3 = __esm({
  "node_modules/@netlify/blobs/dist/main.js"() {
    init_chunk_SQCJ2S3G();
    init_main();
    connectLambda = (event) => {
      const rawData = base64Decode(event.blobs);
      const data = JSON.parse(rawData);
      const environmentContext = {
        deployID: event.headers["x-nf-deploy-id"],
        edgeURL: data.url,
        siteID: event.headers["x-nf-site-id"],
        token: data.token
      };
      setEnvironmentContext(environmentContext);
    };
    LEGACY_STORE_INTERNAL_PREFIX = "netlify-internal/legacy-namespace/";
    STATUS_OK = 200;
    STATUS_PRE_CONDITION_FAILED = 412;
    STATUS_CONFLICT = 409;
    Store = class _Store {
      constructor(options) {
        this.client = options.client;
        if ("deployID" in options) {
          _Store.validateDeployID(options.deployID);
          let name = DEPLOY_STORE_PREFIX + options.deployID;
          if (options.name) {
            name += `:${options.name}`;
          }
          this.name = name;
        } else if (options.name.startsWith(LEGACY_STORE_INTERNAL_PREFIX)) {
          const storeName = options.name.slice(LEGACY_STORE_INTERNAL_PREFIX.length);
          _Store.validateStoreName(storeName);
          this.name = storeName;
        } else {
          _Store.validateStoreName(options.name);
          this.name = SITE_STORE_PREFIX + options.name;
        }
      }
      async delete(key) {
        const res = await this.client.makeRequest({ key, method: "delete", storeName: this.name });
        await discardBody(res);
        if (![200, 204, 404].includes(res.status)) {
          throw new BlobsInternalError(res, {
            edgeAccess: this.client.edgeAccess,
            method: "delete",
            storeName: this.name
          });
        }
      }
      async deleteAll() {
        let totalDeletedBlobs = 0;
        let hasMore = true;
        while (hasMore) {
          const res = await this.client.makeRequest({ method: "delete", storeName: this.name });
          if (res.status !== 200) {
            await discardBody(res);
            throw new BlobsInternalError(res, {
              edgeAccess: this.client.edgeAccess,
              method: "delete",
              storeName: this.name
            });
          }
          const data = await res.json();
          if (typeof data.blobs_deleted !== "number") {
            throw new BlobsInternalError(res);
          }
          totalDeletedBlobs += data.blobs_deleted;
          hasMore = typeof data.has_more === "boolean" && data.has_more;
        }
        return {
          deletedBlobs: totalDeletedBlobs
        };
      }
      async get(key, options) {
        return withSpan(options?.span, "blobs.get", async (span) => {
          const { consistency, type } = options ?? {};
          span?.setAttributes({
            "blobs.store": this.name,
            "blobs.key": key,
            "blobs.type": type,
            "blobs.method": "GET",
            "blobs.consistency": consistency
          });
          const res = await this.client.makeRequest({
            consistency,
            key,
            method: "get",
            storeName: this.name
          });
          span?.setAttributes({
            "blobs.response.body.size": res.headers.get("content-length") ?? void 0,
            "blobs.response.status": res.status
          });
          if (res.status === 404) {
            await discardBody(res);
            return null;
          }
          if (res.status !== 200) {
            await discardBody(res);
            throw new BlobsInternalError(res);
          }
          if (type === void 0 || type === "text") {
            return res.text();
          }
          if (type === "arrayBuffer") {
            return res.arrayBuffer();
          }
          if (type === "blob") {
            return res.blob();
          }
          if (type === "json") {
            return res.json();
          }
          if (type === "stream") {
            return res.body;
          }
          await discardBody(res);
          throw new BlobsInternalError(res);
        });
      }
      async getMetadata(key, options = {}) {
        return withSpan(options?.span, "blobs.getMetadata", async (span) => {
          span?.setAttributes({
            "blobs.store": this.name,
            "blobs.key": key,
            "blobs.method": "HEAD",
            "blobs.consistency": options.consistency
          });
          const res = await this.client.makeRequest({
            consistency: options.consistency,
            key,
            method: "head",
            storeName: this.name
          });
          span?.setAttributes({
            "blobs.response.status": res.status
          });
          if (res.status === 404) {
            return null;
          }
          if (res.status !== 200 && res.status !== 304) {
            throw new BlobsInternalError(res);
          }
          const etag = res?.headers.get("etag") ?? void 0;
          const metadata = getMetadataFromResponse(res);
          const result = {
            etag,
            metadata
          };
          return result;
        });
      }
      async getWithMetadata(key, options) {
        return withSpan(options?.span, "blobs.getWithMetadata", async (span) => {
          const { consistency, etag: requestETag, type } = options ?? {};
          const headers = requestETag ? { "if-none-match": requestETag } : void 0;
          span?.setAttributes({
            "blobs.store": this.name,
            "blobs.key": key,
            "blobs.method": "GET",
            "blobs.consistency": options?.consistency,
            "blobs.type": type,
            "blobs.request.etag": requestETag
          });
          const res = await this.client.makeRequest({
            consistency,
            headers,
            key,
            method: "get",
            storeName: this.name
          });
          const responseETag = res?.headers.get("etag") ?? void 0;
          span?.setAttributes({
            "blobs.response.body.size": res.headers.get("content-length") ?? void 0,
            "blobs.response.etag": responseETag,
            "blobs.response.status": res.status
          });
          if (res.status === 404) {
            await discardBody(res);
            return null;
          }
          if (res.status !== 200 && res.status !== 304) {
            await discardBody(res);
            throw new BlobsInternalError(res);
          }
          const metadata = getMetadataFromResponse(res);
          const result = {
            etag: responseETag,
            metadata
          };
          if (res.status === 304 && requestETag) {
            return { data: null, ...result };
          }
          if (type === void 0 || type === "text") {
            return { data: await res.text(), ...result };
          }
          if (type === "arrayBuffer") {
            return { data: await res.arrayBuffer(), ...result };
          }
          if (type === "blob") {
            return { data: await res.blob(), ...result };
          }
          if (type === "json") {
            return { data: await res.json(), ...result };
          }
          if (type === "stream") {
            return { data: res.body, ...result };
          }
          await discardBody(res);
          throw new Error(`Invalid 'type' property: ${type}. Expected: arrayBuffer, blob, json, stream, or text.`);
        });
      }
      list(options = {}) {
        return withSpan(options.span, "blobs.list", (span) => {
          span?.setAttributes({
            "blobs.store": this.name,
            "blobs.method": "GET",
            "blobs.list.paginate": options.paginate ?? false
          });
          const iterator = this.getListIterator(options);
          if (options.paginate) {
            return iterator;
          }
          return collectIterator(iterator).then(
            (items) => items.reduce(
              (acc, item) => ({
                blobs: [...acc.blobs, ...item.blobs],
                directories: [...acc.directories, ...item.directories]
              }),
              { blobs: [], directories: [] }
            )
          );
        });
      }
      async set(key, data, options = {}) {
        return withSpan(options.span, "blobs.set", async (span) => {
          span?.setAttributes({
            "blobs.store": this.name,
            "blobs.key": key,
            "blobs.method": "PUT",
            "blobs.data.size": typeof data == "string" ? data.length : data instanceof Blob ? data.size : data.byteLength,
            "blobs.data.type": typeof data == "string" ? "string" : data instanceof Blob ? "blob" : "arrayBuffer",
            "blobs.atomic": Boolean(options.onlyIfMatch ?? options.onlyIfNew)
          });
          _Store.validateKey(key);
          const conditions = _Store.getConditions(options);
          const res = await this.client.makeRequest({
            conditions,
            body: data,
            key,
            metadata: options.metadata,
            method: "put",
            storeName: this.name
          });
          const etag = res.headers.get("etag") ?? "";
          span?.setAttributes({
            "blobs.response.etag": etag,
            "blobs.response.status": res.status
          });
          if (conditions) {
            if (res.status === STATUS_PRE_CONDITION_FAILED || res.status === STATUS_CONFLICT) {
              await discardBody(res);
              return { modified: false };
            }
            if (res.ok) {
              await discardBody(res);
              return { etag, modified: true };
            }
            throw await createBlobsInternalError(res, {
              edgeAccess: this.client.edgeAccess,
              method: "put",
              storeName: this.name
            });
          }
          if (res.status === STATUS_OK) {
            await discardBody(res);
            return {
              etag,
              modified: true
            };
          }
          throw await createBlobsInternalError(res, {
            edgeAccess: this.client.edgeAccess,
            method: "put",
            storeName: this.name
          });
        });
      }
      async setJSON(key, data, options = {}) {
        return withSpan(options.span, "blobs.setJSON", async (span) => {
          span?.setAttributes({
            "blobs.store": this.name,
            "blobs.key": key,
            "blobs.method": "PUT",
            "blobs.data.type": "json",
            "blobs.atomic": Boolean(options.onlyIfMatch ?? options.onlyIfNew)
          });
          _Store.validateKey(key);
          const conditions = _Store.getConditions(options);
          const payload = JSON.stringify(data);
          const headers = {
            "content-type": "application/json"
          };
          const res = await this.client.makeRequest({
            conditions,
            body: payload,
            headers,
            key,
            metadata: options.metadata,
            method: "put",
            storeName: this.name
          });
          const etag = res.headers.get("etag") ?? "";
          span?.setAttributes({
            "blobs.response.etag": etag,
            "blobs.response.status": res.status
          });
          if (conditions) {
            if (res.status === STATUS_PRE_CONDITION_FAILED || res.status === STATUS_CONFLICT) {
              await discardBody(res);
              return { modified: false };
            }
            if (res.ok) {
              await discardBody(res);
              return { etag, modified: true };
            }
            throw await createBlobsInternalError(res, {
              edgeAccess: this.client.edgeAccess,
              method: "put",
              storeName: this.name
            });
          }
          if (res.status === STATUS_OK) {
            await discardBody(res);
            return {
              etag,
              modified: true
            };
          }
          throw await createBlobsInternalError(res, {
            edgeAccess: this.client.edgeAccess,
            method: "put",
            storeName: this.name
          });
        });
      }
      static formatListResultBlob(result) {
        if (!result.key) {
          return null;
        }
        return {
          etag: result.etag,
          key: result.key
        };
      }
      static getConditions(options) {
        if ("onlyIfMatch" in options && "onlyIfNew" in options) {
          throw new Error(
            `The 'onlyIfMatch' and 'onlyIfNew' options are mutually exclusive. Using 'onlyIfMatch' will make the write succeed only if there is an entry for the key with the given content, while 'onlyIfNew' will make the write succeed only if there is no entry for the key.`
          );
        }
        if ("onlyIfMatch" in options && options.onlyIfMatch) {
          if (typeof options.onlyIfMatch !== "string") {
            throw new Error(`The 'onlyIfMatch' property expects a string representing an ETag.`);
          }
          return {
            onlyIfMatch: options.onlyIfMatch
          };
        }
        if ("onlyIfNew" in options && options.onlyIfNew) {
          if (typeof options.onlyIfNew !== "boolean") {
            throw new Error(
              `The 'onlyIfNew' property expects a boolean indicating whether the write should fail if an entry for the key already exists.`
            );
          }
          return {
            onlyIfNew: true
          };
        }
      }
      static validateKey(key) {
        if (key === "") {
          throw new Error("Blob key must not be empty.");
        }
        if (key.startsWith("/") || key.startsWith("%2F")) {
          throw new Error("Blob key must not start with forward slash (/).");
        }
        if (new TextEncoder().encode(key).length > 600) {
          throw new Error(
            "Blob key must be a sequence of Unicode characters whose UTF-8 encoding is at most 600 bytes long."
          );
        }
      }
      static validateDeployID(deployID) {
        if (!/^\w{1,24}$/.test(deployID)) {
          throw new Error(`'${deployID}' is not a valid Netlify deploy ID.`);
        }
      }
      static validateStoreName(name) {
        if (name.includes("/") || name.includes("%2F")) {
          throw new Error("Store name must not contain forward slashes (/).");
        }
        if (new TextEncoder().encode(name).length > 64) {
          throw new Error(
            "Store name must be a sequence of Unicode characters whose UTF-8 encoding is at most 64 bytes long."
          );
        }
      }
      getListIterator(options) {
        const { client, name: storeName } = this;
        const parameters = {};
        if (options?.prefix) {
          parameters.prefix = options.prefix;
        }
        if (options?.directories) {
          parameters.directories = "true";
        }
        return {
          [Symbol.asyncIterator]() {
            let currentCursor = null;
            let done = false;
            return {
              async next() {
                return withSpan(options?.span, "blobs.list.next", async (span) => {
                  span?.setAttributes({
                    "blobs.store": storeName,
                    "blobs.method": "GET",
                    "blobs.list.paginate": options?.paginate ?? false,
                    "blobs.list.done": done,
                    "blobs.list.cursor": currentCursor ?? void 0
                  });
                  if (done) {
                    return { done: true, value: void 0 };
                  }
                  const nextParameters = { ...parameters };
                  if (currentCursor !== null) {
                    nextParameters.cursor = currentCursor;
                  }
                  const res = await client.makeRequest({
                    method: "get",
                    parameters: nextParameters,
                    storeName
                  });
                  span?.setAttributes({
                    "blobs.response.status": res.status
                  });
                  let blobs = [];
                  let directories = [];
                  if (![200, 204, 404].includes(res.status)) {
                    await discardBody(res);
                    throw new BlobsInternalError(res);
                  }
                  if (res.status === 404) {
                    await discardBody(res);
                    done = true;
                  } else {
                    const page = await res.json();
                    if (page.next_cursor) {
                      currentCursor = page.next_cursor;
                    } else {
                      done = true;
                    }
                    blobs = (page.blobs ?? []).map(_Store.formatListResultBlob).filter(Boolean);
                    directories = page.directories ?? [];
                  }
                  return {
                    done: false,
                    value: {
                      blobs,
                      directories
                    }
                  };
                });
              }
            };
          }
        };
      }
    };
    getDeployStoreRegion = (clientOptions, context) => {
      if (clientOptions.region) {
        return clientOptions.region;
      }
      if (clientOptions.edgeURL || clientOptions.uncachedEdgeURL) {
        if (!context.primaryRegion) {
          throw new Error(
            "When accessing a deploy store, the Netlify Blobs client needs to be configured with a region, and one was not found in the environment. To manually set the region, set the `region` property in the store options. If you are using the Netlify CLI, you may have an outdated version; run `npm install -g netlify-cli@latest` to update and try again."
          );
        }
        return context.primaryRegion;
      }
      return REGION_AUTO;
    };
    getDeployStore = (input = {}, options) => {
      const context = getEnvironmentContext();
      const mergedOptions = typeof input === "string" ? { ...options, name: input } : input;
      const deployID = mergedOptions.deployID ?? context.deployID;
      if (!deployID) {
        throw new MissingBlobsEnvironmentError(["deployID"]);
      }
      const clientOptions = getClientOptions(mergedOptions, context);
      clientOptions.region = getDeployStoreRegion(clientOptions, context);
      const client = new Client(clientOptions);
      return new Store({ client, deployID, name: mergedOptions.name });
    };
    getStore = (input, options) => {
      if (typeof input === "string") {
        const contextOverride = options?.siteID && options?.token ? { siteID: options?.siteID, token: options?.token } : void 0;
        const clientOptions = getClientOptions(options ?? {}, contextOverride);
        const client = new Client(clientOptions);
        return new Store({ client, name: input });
      }
      if (typeof input?.name === "string") {
        const { name } = input;
        const contextOverride = input?.siteID && input?.token ? { siteID: input?.siteID, token: input?.token } : void 0;
        const clientOptions = getClientOptions(input, contextOverride);
        if (!name) {
          throw new MissingBlobsEnvironmentError(["name"]);
        }
        const client = new Client(clientOptions);
        return new Store({ client, name });
      }
      if (typeof input?.deployID === "string") {
        const context = getEnvironmentContext();
        const clientOptions = getClientOptions(input, context);
        const { deployID } = input;
        if (!deployID) {
          throw new MissingBlobsEnvironmentError(["deployID"]);
        }
        clientOptions.region = getDeployStoreRegion(clientOptions, context);
        const client = new Client(clientOptions);
        return new Store({ client, deployID });
      }
      throw new Error(
        "The `getStore` method requires the name of the store as a string or as the `name` property of an options object"
      );
    };
    formatListStoreResponse = (stores) => stores.filter((store3) => !store3.startsWith(DEPLOY_STORE_PREFIX)).map((store3) => store3.startsWith(SITE_STORE_PREFIX) ? store3.slice(SITE_STORE_PREFIX.length) : store3);
    getListIterator = (client, prefix) => {
      const parameters = {
        prefix
      };
      return {
        [Symbol.asyncIterator]() {
          let currentCursor = null;
          let done = false;
          return {
            async next() {
              if (done) {
                return { done: true, value: void 0 };
              }
              const nextParameters = { ...parameters };
              if (currentCursor !== null) {
                nextParameters.cursor = currentCursor;
              }
              const res = await client.makeRequest({
                method: "get",
                parameters: nextParameters
              });
              if (res.status === 404) {
                await discardBody(res);
                return { done: true, value: void 0 };
              }
              const page = await res.json();
              if (page.next_cursor) {
                currentCursor = page.next_cursor;
              } else {
                done = true;
              }
              return {
                done: false,
                value: {
                  ...page,
                  stores: formatListStoreResponse(page.stores)
                }
              };
            }
          };
        }
      };
    };
  }
});

// src/shared/biblioteca.ts
function memoryStore() {
  const m = /* @__PURE__ */ new Map();
  return {
    async getBytes(k) {
      return m.get(k) ?? null;
    },
    async getJSON(k) {
      const b = m.get(k);
      return b ? JSON.parse(new TextDecoder().decode(b)) : null;
    },
    async setBytes(k, d) {
      m.set(k, d);
    },
    async setJSON(k, d) {
      m.set(k, new TextEncoder().encode(JSON.stringify(d)));
    },
    async delete(k) {
      m.delete(k);
    }
  };
}
async function lib() {
  if (store) return store;
  if (typeof globalThis.Netlify === "undefined" && !getEnv("NETLIFY_BLOBS_CONTEXT")) {
    store = memoryStore();
    return store;
  }
  const { getStore: getStore2 } = await Promise.resolve().then(() => (init_main3(), main_exports));
  const fresh = () => getStore2({ name: "biblioteca", consistency: "strong" });
  const retry = async (fn) => {
    try {
      return await fn(fresh());
    } catch (e) {
      if (!/token|expired|401|403/i.test(String(e?.message || e))) throw e;
      return fn(fresh());
    }
  };
  return {
    async getBytes(k, fast) {
      const b = await retry((s4) => s4.get(k, fast ? { type: "arrayBuffer", consistency: "eventual" } : { type: "arrayBuffer" }));
      return b ? new Uint8Array(b) : null;
    },
    async getJSON(k) {
      return await retry((s4) => s4.get(k, { type: "json" })) ?? null;
    },
    async setBytes(k, d) {
      await retry((s4) => s4.set(k, d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength)));
    },
    async setJSON(k, d) {
      await retry((s4) => s4.setJSON(k, d));
    },
    async delete(k) {
      await retry((s4) => s4.delete(k));
    }
  };
}
async function listDocs() {
  const ix = await (await lib()).getJSON(INDEX);
  return (ix?.docs || []).slice().sort((a, b) => b.creado.localeCompare(a.creado));
}
async function saveIndex(docs) {
  await (await lib()).setJSON(INDEX, { docs, actualizado: (/* @__PURE__ */ new Date()).toISOString() });
}
async function getDocMeta(id) {
  return (await listDocs()).find((d) => d.id === id) || null;
}
function mimeOf(name, given = "") {
  const g = given.split(";")[0].trim();
  if (g && g !== "application/octet-stream") return given;
  return EXT_MIME[extOf(name)] || "application/octet-stream";
}
function cleanName(name, fallback = "documento") {
  const n = String(name || "").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 120);
  return n || fallback;
}
async function addDocument(bytes, info) {
  if (!bytes.length) throw new LibraryError("El archivo est\xE1 vac\xEDo.");
  if (bytes.length > MAX_FILE) throw new LibraryError(`El archivo pesa ${(bytes.length / 1e6).toFixed(1)} MB; el m\xE1ximo es ${MAX_FILE / 1e6} MB.`);
  const docs = await listDocs();
  if (docs.reduce((a, d) => a + d.size, 0) + bytes.length > MAX_TOTAL) throw new LibraryError("La biblioteca est\xE1 llena (3 GB). Borra algo antes de guardar m\xE1s.", 507);
  const s4 = await lib();
  const id = newId();
  const partes = Math.ceil(bytes.length / PART_BYTES);
  for (let i = 0; i < partes; i++) await s4.setBytes(`f/${id}/${i}`, bytes.subarray(i * PART_BYTES, (i + 1) * PART_BYTES));
  const nombre = cleanName(info.nombre);
  const meta = {
    id,
    nombre,
    tipo: mimeOf(nombre, info.tipo),
    size: bytes.length,
    materia: cleanName(info.materia || "", "").slice(0, 60),
    creado: (/* @__PURE__ */ new Date()).toISOString(),
    origen: info.origen,
    autor: info.autor?.slice(0, 60),
    partes,
    resumen: info.resumen?.slice(0, 600)
  };
  await saveIndex([meta, ...await listDocs()]);
  return meta;
}
async function uploadPart(p2) {
  if (!/^[a-z0-9]{8,32}$/.test(p2.id)) throw new LibraryError("Identificador de subida inv\xE1lido.");
  if (!(p2.total >= 1 && p2.parte >= 0 && p2.parte < p2.total && p2.total <= Math.ceil(MAX_FILE / PART_BYTES))) throw new LibraryError("Parte inv\xE1lida.");
  if (p2.size > MAX_FILE) throw new LibraryError(`El m\xE1ximo es ${MAX_FILE / 1e6} MB por archivo.`);
  if (!p2.bytes.length || p2.bytes.length > PART_BYTES) throw new LibraryError("Parte vac\xEDa o demasiado grande.");
  const s4 = await lib();
  if (p2.parte === 0) {
    const docs = await listDocs();
    if (docs.some((d) => d.id === p2.id)) throw new LibraryError("Ese archivo ya existe.");
    if (docs.reduce((a, d) => a + d.size, 0) + p2.size > MAX_TOTAL) throw new LibraryError("La biblioteca est\xE1 llena (3 GB). Borra algo antes de subir m\xE1s.", 507);
  }
  await s4.setBytes(`f/${p2.id}/${p2.parte}`, p2.bytes);
  if (p2.parte < p2.total - 1) return null;
  const nombre = cleanName(p2.nombre);
  const meta = { id: p2.id, nombre, tipo: mimeOf(nombre, p2.tipo), size: p2.size, materia: cleanName(p2.materia || "", "").slice(0, 60), creado: (/* @__PURE__ */ new Date()).toISOString(), origen: "portal", partes: p2.total };
  await saveIndex([meta, ...(await listDocs()).filter((d) => d.id !== p2.id)]);
  return meta;
}
async function readDocument(id) {
  const meta = await getDocMeta(id);
  if (!meta) return null;
  const s4 = await lib();
  const out = new Uint8Array(meta.size);
  let off = 0;
  for (let i = 0; i < meta.partes; i++) {
    const b = await s4.getBytes(`f/${id}/${i}`);
    if (!b) throw new LibraryError("Falta una parte del archivo.", 500);
    out.set(b.subarray(0, Math.max(0, meta.size - off)), off);
    off += b.length;
  }
  return { meta, bytes: out };
}
async function streamDocument(id, range) {
  const meta = await getDocMeta(id);
  if (!meta) return null;
  const s4 = await lib();
  const start = range ? Math.max(0, range.start) : 0;
  const end = range ? Math.min(meta.size - 1, range.end) : meta.size - 1;
  const partSize = PART_BYTES;
  let i = Math.floor(start / partSize);
  const last = Math.min(meta.partes - 1, Math.floor(end / partSize));
  const fetchPart = (n) => s4.getBytes(`f/${id}/${n}`, true);
  let next = i <= last ? fetchPart(i) : null;
  const stream = new ReadableStream({
    async pull(ctrl) {
      if (!next || i > last) return ctrl.close();
      const b = await next;
      const n = i++;
      next = i <= last ? fetchPart(i) : null;
      if (!b) return ctrl.error(new Error("Falta una parte del archivo."));
      const off = n * partSize;
      const from = Math.max(0, start - off);
      const to = Math.min(b.length, end - off + 1);
      ctrl.enqueue(from === 0 && to === b.length ? b : b.subarray(from, to));
    }
  });
  return { meta, stream };
}
function parseRange(header, size) {
  const m = /^bytes=(\d*)-(\d*)$/.exec((header || "").trim());
  if (!m || !m[1] && !m[2]) return null;
  let start, end;
  if (!m[1]) {
    start = Math.max(0, size - Number(m[2]));
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  }
  if (start >= size || start > end) return "invalid";
  return { start, end };
}
async function updateDoc(id, ch) {
  const docs = await listDocs();
  const d = docs.find((x) => x.id === id);
  if (!d) throw new LibraryError("No encontr\xE9 ese archivo.", 404);
  if (ch.nombre !== void 0) {
    let n = cleanName(ch.nombre, d.nombre);
    if (extOf(d.nombre) && !extOf(n)) n += "." + extOf(d.nombre);
    d.nombre = n;
  }
  if (ch.materia !== void 0) d.materia = cleanName(ch.materia, "").slice(0, 60);
  if (ch.resumen !== void 0) d.resumen = String(ch.resumen).slice(0, 600);
  const v = d.pdf ? docs.find((x) => x.id === d.pdf) : null;
  if (v) {
    if (ch.materia !== void 0) v.materia = d.materia;
    if (ch.nombre !== void 0) v.nombre = d.nombre.replace(/\.[a-z0-9]{1,5}$/i, "") + ".pdf";
  }
  await saveIndex(docs);
  return d;
}
async function guardarVersionPdf(wordId, pdf) {
  const w = await getDocMeta(wordId);
  if (!w) throw new LibraryError("No encontr\xE9 ese Word.", 404);
  if (!esWord(w)) throw new LibraryError("Solo se convierten archivos Word (.docx).");
  const viejo = w.pdf;
  const meta = await addDocument(pdf, { nombre: w.nombre.replace(/\.[a-z0-9]{1,5}$/i, "") + ".pdf", tipo: "application/pdf", materia: w.materia, origen: w.origen, autor: w.autor, resumen: w.resumen });
  const docs = await listDocs();
  const a = docs.find((x) => x.id === wordId);
  const b = docs.find((x) => x.id === meta.id);
  if (a && b) {
    a.pdf = b.id;
    b.desde = a.id;
    await saveIndex(docs);
  }
  if (viejo && viejo !== meta.id) await deleteDoc(viejo).catch(() => {
  });
  return b || meta;
}
function plantillaWord(cuerpo, titulo) {
  const esc2 = (s4) => s4.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${esc2(titulo)}</title><style>
@page{size:A4;margin:20mm 18mm}
body{font-family:Calibri,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111827;font-size:11.5pt;line-height:1.45}
h1{font-size:19pt;color:#0c4a6e;margin:0 0 10px}h2{font-size:15pt;color:#0369a1;margin:16px 0 6px}h3{font-size:13pt;color:#be185d;margin:12px 0 4px}h4,h5,h6{font-size:12pt;margin:10px 0 4px}
p{margin:0 0 7px}ul,ol{margin:4px 0 8px 22px;padding:0}li{margin:2px 0}
table{border-collapse:collapse;width:100%;margin:8px 0;font-size:10.5pt}td,th{border:1px solid #cbd5e1;padding:4px 6px;vertical-align:top}th{background:#f1f5f9}
img{max-width:100%;height:auto}a{color:#0369a1}
</style></head><body>${cuerpo}</body></html>`;
}
async function setPair(id, otro, rolDeEste = "traduccion") {
  const docs = await listDocs();
  const a = docs.find((x) => x.id === id);
  if (!a) throw new LibraryError("No encontr\xE9 ese archivo.", 404);
  const unpair = (d) => {
    const p2 = d.par ? docs.find((x) => x.id === d.par) : null;
    if (p2 && p2.par === d.id) {
      delete p2.par;
      delete p2.rol;
    }
    delete d.par;
    delete d.rol;
  };
  if (!otro) {
    unpair(a);
    await saveIndex(docs);
    return docs;
  }
  const b = docs.find((x) => x.id === otro);
  if (!b) throw new LibraryError("No encontr\xE9 el otro archivo.", 404);
  if (a.id === b.id) throw new LibraryError("Elige otro archivo para juntar.");
  if (![a, b].every((d) => d.tipo.startsWith("application/pdf"))) throw new LibraryError("Solo se pueden juntar dos PDF.");
  unpair(a);
  unpair(b);
  a.par = b.id;
  b.par = a.id;
  a.rol = rolDeEste;
  b.rol = rolDeEste === "traduccion" ? "original" : "traduccion";
  await saveIndex(docs);
  return docs;
}
async function deleteDoc(id) {
  const docs = await listDocs();
  const d = docs.find((x) => x.id === id);
  if (!d) return false;
  const p2 = d.par ? docs.find((x) => x.id === d.par) : null;
  if (p2) {
    delete p2.par;
    delete p2.rol;
  }
  const v = d.pdf ? docs.find((x) => x.id === d.pdf) : null;
  const w = d.desde ? docs.find((x) => x.id === d.desde) : null;
  if (w) delete w.pdf;
  await saveIndex(docs.filter((x) => x.id !== id && x.id !== v?.id));
  const s4 = await lib();
  for (const x of [d, v].filter(Boolean)) {
    for (let i = 0; i < x.partes; i++) await s4.delete(`f/${x.id}/${i}`).catch(() => {
    });
    await s4.delete(`ficha/${x.id}`).catch(() => {
    });
  }
  return true;
}
async function leerFichaBlob(id) {
  return (await lib()).getJSON(`ficha/${id}`);
}
async function guardarFichaBlob(id, ficha) {
  await (await lib()).setJSON(`ficha/${id}`, ficha);
}
async function marcarDoc(id, ch) {
  const docs = await listDocs();
  const d = docs.find((x) => x.id === id);
  if (!d) return null;
  for (const [k, v] of Object.entries(ch)) {
    if (v === void 0) delete d[k];
    else d[k] = v;
  }
  await saveIndex(docs);
  return d;
}
async function searchDocs(query, k = 8) {
  const docs = await listDocs();
  const q = normalize(query).trim();
  if (!q) return docs.slice(0, k);
  const idx = new SourceIndex(docs.map((d) => ({ id: d.id, sourceId: "doc", section: d.materia, title: d.nombre.replace(/\.[a-z0-9]+$/i, "").replace(/[_-]+/g, " "), text: [d.resumen, (d.temas || []).join(", "), (d.claves || []).join(", ")].filter(Boolean).join(". "), link: { kind: "tab", tab: "apps" } })));
  const hits2 = idx.search(query, { k, perSource: k });
  const byId = new Map(docs.map((d) => [d.id, d]));
  const found = hits2.map((h) => byId.get(h.id)).filter(Boolean);
  for (const d of docs) if (found.length < k && !found.includes(d) && normalize(`${d.nombre} ${d.materia}`).includes(q)) found.push(d);
  return found;
}
function imageMime(b) {
  if (b[0] === 255 && b[1] === 216) return "image/jpeg";
  if (b[0] === 137 && b[1] === 80 && b[2] === 78 && b[3] === 71) return "image/png";
  if (b[0] === 82 && b[1] === 73 && b[8] === 87 && b[9] === 69) return "image/webp";
  if (b[0] === 71 && b[1] === 73 && b[2] === 70) return "image/gif";
  return null;
}
async function saveImage(bytes) {
  if (!bytes.length) throw new LibraryError("La imagen est\xE1 vac\xEDa.");
  if (bytes.length > MAX_IMAGE) throw new LibraryError("La imagen es muy grande (m\xE1x. 3 MB).");
  if (!imageMime(bytes)) throw new LibraryError("Solo se aceptan im\xE1genes JPG, PNG, WebP o GIF.");
  const id = newId();
  await (await lib()).setBytes(`img/${id}`, bytes);
  return id;
}
async function readImage(id) {
  const b = await (await lib()).getBytes(`img/${id}`, true);
  return b ? { bytes: b, mime: imageMime(b) || "application/octet-stream" } : null;
}
var store, PART_BYTES, MAX_FILE, MAX_TOTAL, LibraryError, INDEX, EXT_MIME, extOf, newId, esWord, docUrl, libraryPageUrl, sizeLabel, MAX_IMAGE;
var init_biblioteca = __esm({
  "src/shared/biblioteca.ts"() {
    init_ai();
    init_search();
    store = null;
    PART_BYTES = 35e5;
    MAX_FILE = 6e7;
    MAX_TOTAL = 3e9;
    LibraryError = class extends Error {
      constructor(message, status = 400) {
        super(message);
        this.status = status;
      }
    };
    INDEX = "index.json";
    EXT_MIME = {
      pdf: "application/pdf",
      png: "image/png",
      jpg: "image/jpeg",
      jpeg: "image/jpeg",
      webp: "image/webp",
      gif: "image/gif",
      md: "text/markdown; charset=utf-8",
      txt: "text/plain; charset=utf-8",
      html: "text/html; charset=utf-8",
      docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    };
    extOf = (name) => (/\.([a-z0-9]{1,5})$/i.exec(name)?.[1] || "").toLowerCase();
    newId = () => {
      const b = new Uint8Array(9);
      crypto.getRandomValues(b);
      return Array.from(b, (x) => x.toString(36).padStart(2, "0")).join("").slice(0, 14);
    };
    esWord = (d) => /wordprocessingml/.test(d.tipo) || extOf(d.nombre) === "docx";
    docUrl = (d, base2 = (getEnv("PORTAL_URL") || "https://sophii.netlify.app").replace(/\/+$/, "")) => `${base2}/api/biblioteca/archivo/${d.id}/${encodeURIComponent(d.nombre)}`;
    libraryPageUrl = (base2 = (getEnv("PORTAL_URL") || "https://sophii.netlify.app").replace(/\/+$/, "")) => `${base2}/apps/documentos`;
    sizeLabel = (n) => n >= 1e6 ? `${(n / 1e6).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`;
    MAX_IMAGE = 34e5;
  }
});

// src/shared/preguntas.ts
function indiceDe(v, nOpciones) {
  if (typeof v === "number" && Number.isInteger(v)) return v >= 0 && v < nOpciones ? v : null;
  const s4 = String(v ?? "").trim().toUpperCase().replace(/[).:\s]/g, "");
  if (/^[A-H]$/.test(s4)) {
    const i = L.indexOf(s4);
    return i < nOpciones ? i : null;
  }
  if (/^\d+$/.test(s4)) {
    const i = Number(s4);
    return i >= 0 && i < nOpciones ? i : null;
  }
  return null;
}
function normalizarPregunta(x, n) {
  const q = txt2(x?.q ?? x?.enunciado ?? x?.pregunta);
  const o = (Array.isArray(x?.o ?? x?.alternativas ?? x?.opciones) ? x.o ?? x.alternativas ?? x.opciones : []).map((s4) => sinLetra(txt2(s4, 800))).filter(Boolean).slice(0, 8);
  if (!q || o.length < 2) return null;
  const rawC = Array.isArray(x?.c) ? x.c : x?.c != null ? [x.c] : x?.correcta != null ? [x.correcta] : [];
  const c = [...new Set(rawC.map((v) => indiceDe(v, o.length)).filter((v) => v != null))].sort((a, b) => a - b);
  let flag = FLAGS_OK.has(x?.flag) ? x.flag : void 0;
  if (!c.length) flag = "sin";
  const out = {
    n,
    t: txt2(x?.t ?? x?.tema, 60) || "General",
    q,
    o,
    c,
    p: txt2(x?.p ?? x?.pista, 600),
    b: txt2(x?.b ?? x?.bien, 1200),
    m: txt2(x?.m ?? x?.mal, 1600)
  };
  if (flag) out.flag = flag;
  if (x?.gen === true && !out.flag) out.flag = "gen";
  if (x?.img) out.img = txt2(x.img, 300);
  if (x?.fig) out.fig = txt2(x.fig, 40);
  if (x?.table?.h && x?.table?.r) out.table = x.table;
  if (Number.isFinite(x?.pag)) out.pag = Number(x.pag);
  if (x?.nota) out.nota = txt2(x.nota, 300);
  return out;
}
function metaDe(b) {
  const temas = [...new Set(b.preguntas.map((q) => q.t))];
  return { id: b.id, titulo: b.titulo, materia: b.materia, icono: b.icono, n: b.preguntas.length, temas, dudosas: b.preguntas.filter(esDudosa).length, estado: b.estado, origen: b.origen, archivos: b.archivos, creado: b.creado, actualizado: b.actualizado };
}
async function cargarIndice() {
  return indiceLimpio((await readDoc(INDICE))?.data);
}
async function cargarBanco(id) {
  const d = (await readDoc(bancoDoc(id)))?.data;
  return d && Array.isArray(d.preguntas) ? d : null;
}
async function guardarBanco(b) {
  b.preguntas = b.preguntas.map((q, i2) => ({ ...q, n: i2 + 1 }));
  b.actualizado = (/* @__PURE__ */ new Date()).toISOString();
  b.emojis = { ...Object.fromEntries([...new Set(b.preguntas.map((q) => q.t))].map((t) => [t, b.emojis?.[t] || emojiTema(t)])) };
  await writeDoc(bancoDoc(b.id), b);
  const ix = await cargarIndice();
  const m = metaDe(b);
  const i = ix.bancos.findIndex((x) => x.id === b.id);
  if (i >= 0) ix.bancos[i] = m;
  else ix.bancos.unshift(m);
  await writeDoc(INDICE, ix);
  return b;
}
async function cargarResultados() {
  return resultadosLimpios((await readDoc(RESULTADOS))?.data);
}
function estadoPorTema(r, bancos) {
  const m = /* @__PURE__ */ new Map();
  for (const [b, preg] of Object.entries(r.porBanco)) {
    if (bancos && !bancos.includes(b)) continue;
    for (const x of Object.values(preg)) {
      const e = m.get(x.t) || { tema: x.t, respondidas: 0, intentos: 0, aciertos: 0, dominio: 0, ultima: "", okUlt: 0 };
      e.respondidas++;
      e.intentos += x.i;
      e.aciertos += x.a;
      e.okUlt += x.ok ? 1 : 0;
      if (x.u > e.ultima) e.ultima = x.u;
      m.set(x.t, e);
    }
  }
  return [...m.values()].map(({ okUlt, ...e }) => ({ ...e, dominio: e.respondidas ? okUlt / e.respondidas : 0 })).sort((a, b) => a.dominio - b.dominio || b.respondidas - a.respondidas);
}
var INDICE, RESULTADOS, bancoDoc, FLAGS, esDudosa, L, txt2, sinLetra, FLAGS_OK, EMOJI_TEMAS, emojiTema, indiceLimpio, nuevoBanco, resultadosLimpios;
var init_preguntas = __esm({
  "src/shared/preguntas.ts"() {
    init_cuadernos();
    INDICE = "sophia-preguntas-indice-v1";
    RESULTADOS = "sophia-preguntas-resultados-v1";
    bancoDoc = (id) => `sophia-banco-${id}`;
    FLAGS = {
      sin: "\u26A0\uFE0F Sin clave confirmada en el banco",
      revisar: "\u{1F50E} El banco la marc\xF3 para revisar",
      anulada: "\u{1F6AB} Anulada en el examen",
      clase: "\u{1F4D2} Caso de clase \xB7 conf\xEDrmala con tus apuntes",
      disc: "\u{1F914} Clave del banco discutible \xB7 lee la explicaci\xF3n",
      ia: "\u{1F916} Respuesta deducida por la IA \xB7 rev\xEDsala",
      gen: "\u{1F9E9} Alternativas creadas por la IA"
    };
    esDudosa = (q) => !q.c.length || q.flag === "sin" || q.flag === "ia" || q.flag === "revisar" || q.flag === "gen";
    L = "ABCDEFGH";
    txt2 = (v, max = 4e3) => String(v ?? "").replace(/\r/g, "").trim().slice(0, max);
    sinLetra = (s4) => s4.replace(/^\s*\(?[A-Ha-h]\s*[).:-]\s+/, "").trim();
    FLAGS_OK = new Set(Object.keys(FLAGS));
    EMOJI_TEMAS = [
      [/endocr|tiroid|diabet|hormon|suprarren/i, "\u{1F9EA}"],
      [/respir|pulm|neum|asma|ventil/i, "\u{1FAC1}"],
      [/cardi|coraz|hemodin|vascular|hiperten|ecg/i, "\u{1FAC0}"],
      [/renal|ri[ñn]on|nefr|glomer|urin|orina/i, "\u{1FAD8}"],
      [/gastr|digest|hep[aá]t|h[ií]gado|intest|p[aá]ncre/i, "\u{1F37D}\uFE0F"],
      [/hemat|sangre|anemia|coagul|leuc/i, "\u{1FA78}"],
      [/crecim|pediatr|desarroll|neonat/i, "\u{1F4CF}"],
      [/inmun|linfoc|anticuerp|alerg|infecc/i, "\u{1F6E1}\uFE0F"],
      [/neuro|cerebr|nervio|sinap/i, "\u{1F9E0}"],
      [/farmac|f[aá]rmaco|dosis|antibi/i, "\u{1F48A}"],
      [/microb|bacter|virus|hongo|parasit/i, "\u{1F9A0}"],
      [/gen[eé]t|molecul|adn|bioqu/i, "\u{1F9EC}"],
      [/hueso|muscul|ortop|articul/i, "\u{1F9B4}"],
      [/piel|dermat/i, "\u{1F9F4}"]
    ];
    emojiTema = (t) => EMOJI_TEMAS.find(([r]) => r.test(t))?.[1] || "\u{1F4CC}";
    indiceLimpio = (d) => ({ bancos: Array.isArray(d?.bancos) ? d.bancos.filter((b) => b?.id && b?.titulo) : [] });
    nuevoBanco = (titulo, materia, icono = "\u2753", origen = "ia") => {
      const ahora = (/* @__PURE__ */ new Date()).toISOString();
      return { id: uid(), titulo: titulo.trim() || "Banco sin nombre", materia: materia.trim(), icono, preguntas: [], estado: "borrador", origen, creado: ahora, actualizado: ahora };
    };
    resultadosLimpios = (d) => ({ porBanco: d?.porBanco && typeof d.porBanco === "object" ? d.porBanco : {}, historial: Array.isArray(d?.historial) ? d.historial : [] });
  }
});

// src/shared/defaultEvals.ts
var DEFAULT_EVALS;
var init_defaultEvals = __esm({
  "src/shared/defaultEvals.ts"() {
    DEFAULT_EVALS = {
      Bioqu\u00EDmica: [
        { titulo: "parcial 1", pesoPorDefecto: 20 },
        { titulo: "parcial 2", pesoPorDefecto: 20 },
        { titulo: "parcial 3", pesoPorDefecto: 20 },
        { titulo: "parcial 4", pesoPorDefecto: 20 },
        { titulo: "quiz 1", pesoPorDefecto: 3 },
        { titulo: "quiz 2", pesoPorDefecto: 3 },
        { titulo: "quiz 3", pesoPorDefecto: 3 },
        { titulo: "quiz 4", pesoPorDefecto: 3 },
        { titulo: "quiz 5", pesoPorDefecto: 6 },
        { titulo: "seminario", pesoPorDefecto: 8 }
      ],
      Anatom\u00EDa: [
        { titulo: "parcial 1", pesoPorDefecto: 20 },
        { titulo: "parcial 2", pesoPorDefecto: 20 },
        { titulo: "parcial 3", pesoPorDefecto: 20 },
        { titulo: "parcial 4", pesoPorDefecto: 20 },
        { titulo: "final", pesoPorDefecto: 10 },
        { titulo: "quices", pesoPorDefecto: 5 },
        { titulo: "casos", pesoPorDefecto: 5 }
      ],
      Histoembriolog\u00EDa: [
        { titulo: "parcial 1", pesoPorDefecto: 15 },
        { titulo: "parcial 2", pesoPorDefecto: 20 },
        { titulo: "parcial 3", pesoPorDefecto: 20 },
        { titulo: "final histolog\xEDa", pesoPorDefecto: 20 },
        { titulo: "seguimiento histolog\xEDa", pesoPorDefecto: 5 },
        { titulo: "parcial 1 embriolog\xEDa", pesoPorDefecto: 5 },
        { titulo: "parcial 2 embriolog\xEDa", pesoPorDefecto: 5 },
        { titulo: "final embriolog\xEDa", pesoPorDefecto: 5 },
        { titulo: "seguimiento embriolog\xEDa", pesoPorDefecto: 5 }
      ],
      "Lengua y cultura": [
        { titulo: "comentario textual", pesoPorDefecto: 20 },
        { titulo: "prueba", pesoPorDefecto: 10 },
        { titulo: "p\xE1rrafos", pesoPorDefecto: 20 },
        { titulo: "preescritura trabajo final", pesoPorDefecto: 10 },
        { titulo: "ensayo final", pesoPorDefecto: 30 },
        { titulo: "prueba lectura", pesoPorDefecto: 10 }
      ]
    };
  }
});

// src/shared/sophiaData.ts
function fsPlain(v) {
  if (!v || typeof v !== "object") return v;
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("booleanValue" in v) return v.booleanValue;
  if ("nullValue" in v) return null;
  if ("timestampValue" in v) return v.timestampValue;
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(fsPlain);
  if ("mapValue" in v) return fieldsPlain(v.mapValue.fields || {});
  return null;
}
function localNow(now = /* @__PURE__ */ new Date(), zone = tz()) {
  const p2 = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: zone, weekday: "short", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now).map((x) => [x.type, x.value])
  );
  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p2.weekday);
  const hh = Number(p2.hour) % 24, mm = Number(p2.minute);
  const date = `${p2.year}-${p2.month}-${p2.day}`;
  const month = new Intl.DateTimeFormat("es-CL", { timeZone: zone, month: "long" }).format(now);
  return { day, minutes: hh * 60 + mm, date, label: `${DAYS[day]} ${Number(p2.day)} de ${month}, ${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}` };
}
function parseSpace(fields) {
  const js = (k, d) => {
    try {
      return JSON.parse(fields?.[k]?.stringValue || "") ?? d;
    } catch {
      return d;
    }
  };
  const schedule = js("schedule-v1", []).map((b) => ({ title: String(b.subject || b.title || "Clase"), day: Number(b.day ?? 1) % 7, start: String(b.start || b.startTime || ""), end: String(b.end || b.endTime || ""), location: String(b.location || "") })).sort((a, b) => toMin(a.start) - toMin(b.start));
  const reminders = [];
  Object.entries(js("notes-v1", {})).forEach(
    ([date, list2]) => (Array.isArray(list2) ? list2 : []).forEach((it) => reminders.push({ date, time: String(it?.time || ""), text: String(it?.text || ""), done: !!it?.isCompleted, repeat: String(it?.repeat || "none") }))
  );
  const notes = js("medical-notes-v1", []).filter((n) => n && (n.title || n.content)).map((n) => ({ title: String(n.title || "Apunte"), subject: String(n.subject || ""), content: String(n.content || "") }));
  return { schedule, reminders, notes };
}
async function semestreOficial(force = false) {
  if (/^(off|0|no)$/i.test(getEnv("PORTAL_SEMESTRE") || "")) return null;
  if (!force && semCache && Date.now() - semCache.at < 6e4) return semCache.sem;
  const sem = await cargarSemestre().then((r) => r.existe && r.sem.oficial ? r.sem : null).catch(() => null);
  semCache = { at: Date.now(), sem };
  return sem;
}
async function loadSpace(force = false) {
  if (!force && spaceCache && Date.now() - spaceCache.at < 6e4) return spaceCache.data;
  const [f, sem] = await Promise.all([getDoc("horario", "spaces", getEnv("SOPHIA_HORARIO_SPACE") || "soph-horario-2026-02"), semestreOficial(force)]);
  const data = parseSpace(f || {});
  if (sem) Object.assign(data, comoHorarioViejo(sem, localNow().date));
  spaceCache = { at: Date.now(), data };
  return data;
}
function scheduleSummary(d, now = localNow()) {
  const byDay = (day) => d.schedule.filter((c) => c.day === day);
  const fmt = (day) => byDay(day).length ? byDay(day).map(classLine).join("\n") : "sin clases";
  const today = byDay(now.day);
  const current = today.find((c) => toMin(c.start) <= now.minutes && now.minutes < toMin(c.end));
  const next = today.find((c) => toMin(c.start) > now.minutes);
  let nextDay = "";
  if (!next) {
    for (let i = 1; i <= 7; i++) {
      const dd = (now.day + i) % 7;
      if (byDay(dd).length) {
        nextDay = `${i === 1 ? "ma\xF1ana" : `el ${DAYS[dd]}`}: ${classLine(byDay(dd)[0])}`;
        break;
      }
    }
  }
  const ahora = (current ? `En curso: ${classLine(current)} (termina en ${toMin(current.end) - now.minutes} min).` : "Ahora no hay clase.") + (next ? ` Siguiente hoy: ${classLine(next)} (en ${toMin(next.start) - now.minutes} min).` : nextDay ? ` Hoy ya no quedan clases; la pr\xF3xima es ${nextDay}.` : "");
  const tomorrow = (now.day + 1) % 7;
  const semana = [1, 2, 3, 4, 5, 6, 0].filter((x) => byDay(x).length).map((x) => `${DAYS[x]}: ${byDay(x).map(classLine).join("; ")}`).join("\n");
  const until = addDays(now.date, 14);
  const rec = d.reminders.filter((r) => !r.done && (r.date >= now.date && r.date <= until || r.repeat !== "none" && r.date <= until)).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).slice(0, 15).map((r) => `${r.date}${r.time ? " " + r.time : ""}: ${r.text}${r.repeat !== "none" ? ` (se repite ${r.repeat})` : ""}`).join("\n");
  const text = `Fecha y hora actual de Sophia: ${now.label}.
${ahora}
Hoy (${DAYS[now.day]}):
${fmt(now.day)}
Ma\xF1ana (${DAYS[tomorrow]}):
${fmt(tomorrow)}
Semana completa:
${semana || "sin clases cargadas"}
Recordatorios pendientes (pr\xF3ximas 2 semanas):
${rec || "ninguno"}`;
  return { text, hoy: fmt(now.day), manana: fmt(tomorrow), ahora, semana, recordatorios: rec };
}
function pickProfile(perfiles, wanted = getEnv("SOPHIA_PERFIL")) {
  const list2 = [...perfiles].sort((a, b) => Number(a.createdAt || 0) - Number(b.createdAt || 0));
  if (wanted) {
    const w = nrm2(wanted);
    const hit = list2.find((p2) => p2.id === wanted || nrm2(p2.nombre || "") === w) || list2.find((p2) => nrm2(p2.nombre || "").includes(w));
    if (hit) return hit;
  }
  return list2.find((p2) => /soph|sofi/.test(nrm2(p2.nombre || ""))) || list2[0] || null;
}
function computeGrades(data, profileId) {
  const mine = (arr) => (arr || []).filter((x) => x.profileId === profileId);
  const hiddenR = new Set(mine(data.hiddenRamos).map((h) => h.materia));
  const materias = [.../* @__PURE__ */ new Set([...Object.keys(DEFAULT_EVALS).filter((m) => !hiddenR.has(m)), ...mine(data.customRamos).map((r) => r.nombre)])].filter(Boolean);
  const hiddenE = new Set(mine(data.hiddenEvals).map((h) => `${h.materia}|${h.titulo}`));
  const grades = mine(data.evaluaciones);
  return materias.map((materia) => {
    const base2 = (DEFAULT_EVALS[materia] || []).filter((e) => !hiddenE.has(`${materia}|${e.titulo}`));
    const extra = mine(data.customEvals).filter((e) => e.materia === materia);
    let acc = 0, wDone = 0, wTot = 0;
    const evals = [...base2, ...extra].map((e) => {
      const g = grades.find((x) => x.materia === materia && x.titulo === e.titulo);
      const peso = g && Number(g.peso) ? Number(g.peso) : Number(e.pesoPorDefecto || 0);
      const raw = g?.calificacion;
      const nota2 = raw === null || raw === void 0 || raw === "" || Number.isNaN(Number(raw)) ? null : Number(raw);
      wTot += peso;
      if (nota2 !== null) {
        acc += nota2 * (peso / 100);
        wDone += peso;
      }
      return { titulo: String(e.titulo), peso, nota: nota2 };
    });
    const missing = 100 - wDone;
    const promedio = wDone ? acc / (wDone / 100) : null;
    const necesita = missing > 0 ? (PASS_GRADE - acc) / (missing / 100) : null;
    let estado;
    if (!wDone) estado = "sin-notas";
    else if (acc >= PASS_GRADE - 1e-9) estado = "aprobada";
    else if (necesita === null) estado = "reprobada";
    else if (necesita > MAX_GRADE + 1e-9) estado = "imposible";
    else if (necesita > 4) estado = "dificil";
    else estado = "posible";
    return { materia, evals, acumulado: acc, pesoEvaluado: wDone, pesoTotal: wTot, promedio, necesita, estado };
  });
}
function subjectLine(s4) {
  const done = s4.evals.filter((e) => e.nota !== null);
  const pend = s4.evals.filter((e) => e.nota === null);
  const head = `**${s4.materia}**`;
  if (s4.estado === "sin-notas") return `${head}: a\xFAn sin notas (${pend.length} evaluaciones por rendir).`;
  const lines = [
    `${head}: promedio de lo evaluado **${nota(s4.promedio)}** (${n2(s4.pesoEvaluado)}% evaluado, lleva ${nota(s4.acumulado)} puntos de la nota final).`,
    `Notas: ${done.map((e) => `${e.titulo} ${nota(e.nota)} (${n2(e.peso)}%)`).join(", ")}.`
  ];
  const pendTxt = pend.length ? pend.map((e) => `${e.titulo} (${n2(e.peso)}%)`).join(", ") : "";
  if (s4.estado === "aprobada") lines.push(`\u2705 Ya tiene el ${PASS_GRADE.toFixed(1).replace(".", ",")} asegurado aunque saque la m\xEDnima en lo que falta${pendTxt ? ` (${pendTxt})` : ""}.`);
  else if (s4.estado === "reprobada") lines.push(`\u274C Ya no quedan evaluaciones y la nota final es ${nota(s4.acumulado)}.`);
  else if (s4.estado === "imposible") lines.push(`\u26A0\uFE0F Necesitar\xEDa ${nota(s4.necesita)} de promedio en lo que falta (${pendTxt}): m\xE1s que el ${MAX_GRADE.toFixed(1).replace(".", ",")}, as\xED que con estas evaluaciones no alcanza el ${PASS_GRADE.toFixed(1).replace(".", ",")}.`);
  else lines.push(`${s4.estado === "dificil" ? "\u26A0\uFE0F" : "\u{1F3AF}"} Para pasar con ${PASS_GRADE.toFixed(1).replace(".", ",")} necesita promediar **${nota(Math.max(0, s4.necesita))}** en lo que falta: ${pendTxt}.`);
  return lines.join("\n");
}
async function loadGrades(force = false) {
  const sem = await semestreOficial(force);
  if (sem) return { perfil: { id: "semestre", nombre: "Sophia" }, materias: comoNotasViejas(sem) };
  if (force || !gradeCache || Date.now() - gradeCache.at > 6e4) {
    const cols = ["perfiles", "evaluaciones", "custom_evals", "hidden_evals", "custom_ramos", "hidden_ramos"];
    const got = await Promise.all(cols.map((c) => listCollection("promedio", c)));
    const arr = (i) => Object.entries(got[i] || {}).map(([id, f]) => ({ id, ...fieldsPlain(f) }));
    gradeCache = { at: Date.now(), data: { perfiles: arr(0), evaluaciones: arr(1), customEvals: arr(2), hiddenEvals: arr(3), customRamos: arr(4), hiddenRamos: arr(5) } };
  }
  const perfil = pickProfile(gradeCache.data.perfiles);
  return { perfil, materias: perfil ? computeGrades(gradeCache.data, perfil.id) : [] };
}
function findSubject(text, materias) {
  const q = nrm2(text);
  if (!q) return null;
  let best = null, bestScore = 0;
  for (const m of materias) {
    const name = nrm2(m.materia);
    let s4 = 0;
    if (q.includes(name)) s4 = 100 + name.length;
    else
      for (const w of name.split(" ").filter((w2) => w2.length > 3)) {
        if (q.split(" ").some((qw) => qw.length > 3 && (w.startsWith(qw) || qw.startsWith(w.slice(0, 5))))) s4 += 20 + w.length;
      }
    if (s4 > bestScore) {
      best = m;
      bestScore = s4;
    }
  }
  return best;
}
async function loadStudyIndex(force = false) {
  if (!force && studyCache && Date.now() - studyCache.at < 10 * 6e4) return studyCache;
  const base2 = appsOrigin();
  const bust = `t=${Math.floor(Date.now() / 6e5)}`;
  const [catalog, idx] = await Promise.all([
    fetch(`${base2}/apps.json?${bust}`).then((r) => r.ok ? r.json() : { apps: [] }).catch(() => ({ apps: [] })),
    fetch(`${base2}/fuentes/index.json?${bust}`).then((r) => r.ok ? r.json() : { fuentes: [] }).catch(() => ({ fuentes: [] }))
  ]);
  const apps = (catalog.apps || []).filter((a) => !a.oculto);
  const names = /* @__PURE__ */ new Map();
  const frags = [];
  await Promise.all(
    (idx.fuentes || []).filter((f) => !f.oculto && f.archivo).map(async (f) => {
      const app = apps.find((a) => a.slug === f.app) || apps.find((a) => a.fuente === f.id || (a.fuentesExtra || []).includes(f.id));
      names.set(f.id, { nombre: app?.nombre || f.nombre || f.id, slug: app?.slug, url: f.url });
      try {
        const data = await (await fetch(`${base2}/${f.archivo}?${bust}`)).json();
        (data.fragmentos || []).forEach(
          (x) => frags.push({ id: x.id, sourceId: f.id, section: x.seccion || "", title: x.titulo || "", text: x.texto || "", link: app ? { kind: "app", slug: app.slug } : { kind: "url", url: f.url || base2 } })
        );
      } catch {
      }
    })
  );
  try {
    const sp = await loadSpace();
    names.set("apuntes", { nombre: "Apuntes M\xE9dicos" });
    sp.notes.forEach((n, i) => frags.push({ id: `apunte-${i}`, sourceId: "apuntes", section: n.subject || "Apunte", title: n.title, text: n.content.slice(0, 3e3), link: { kind: "tab", tab: "apuntes" } }));
  } catch {
  }
  studyCache = { at: Date.now(), index: new SourceIndex(frags), names, apps, frags };
  return studyCache;
}
async function studyCatalog() {
  const c = await loadStudyIndex();
  return { apps: c.apps, frags: c.frags, index: c.index };
}
function sectionUrl(slug, title) {
  const bits = title.split(/\s*[→›]\s*/).map((x) => x.replace(/\(\d+\/\d+\)/g, "").trim()).filter(Boolean);
  const partes = [...new Set([bits[bits.length - 1], bits[0]].filter(Boolean))].join("|");
  return `${portalUrl()}/apps/${encodeURIComponent(slug)}${partes ? `?ir=${encodeURIComponent(partes)}` : ""}`;
}
async function searchStudy(query, k = 5) {
  const { index, names } = await loadStudyIndex();
  return index.search(query, { k, perSource: 3 }).map((h) => {
    const info = names.get(h.sourceId);
    const url2 = h.link.kind === "app" ? sectionUrl(h.link.slug, h.title) : h.link.kind === "url" ? h.link.url : portalUrl();
    return { ...h, url: url2, app: info?.nombre || h.sourceId };
  });
}
async function findAppByName(text) {
  const { names } = await loadStudyIndex();
  const q = nrm2(text);
  let best = null, bestN = 0;
  for (const info of names.values()) {
    if (!info.slug) continue;
    const words = nrm2(info.nombre).split(" ").filter((w) => w.length > 2 && !["de", "del", "la", "las", "los", "con"].includes(w));
    const n = words.filter((w) => q.includes(w)).length + (q.includes(info.slug.replace(/-/g, " ")) ? 2 : 0);
    if (n > bestN && n >= Math.min(2, words.length)) {
      bestN = n;
      best = { nombre: info.nombre, url: `${portalUrl()}/apps/${encodeURIComponent(info.slug)}` };
    }
  }
  return best;
}
var PASS_GRADE, MAX_GRADE, DAYS, portalUrl, appsOrigin, tz, nrm2, fieldsPlain, addDays, toMin, semCache, spaceCache, classLine, n2, nota, gradeCache, studyCache, appDirectUrl, portalAppUrl;
var init_sophiaData = __esm({
  "src/shared/sophiaData.ts"() {
    init_ai();
    init_backup();
    init_defaultEvals();
    init_search();
    init_semestre();
    PASS_GRADE = 3;
    MAX_GRADE = 5;
    DAYS = ["domingo", "lunes", "martes", "mi\xE9rcoles", "jueves", "viernes", "s\xE1bado"];
    portalUrl = () => (getEnv("PORTAL_URL") || "https://sophii.netlify.app").replace(/\/+$/, "");
    appsOrigin = () => (getEnv("APPS_ORIGIN") || "https://hubsophh.pages.dev").replace(/\/+$/, "");
    tz = () => getEnv("PORTAL_TZ") || "America/Bogota";
    nrm2 = (s4) => normalize(s4).replace(/[^a-z0-9ñ ]+/g, " ").replace(/\s+/g, " ").trim();
    fieldsPlain = (f) => Object.fromEntries(Object.entries(f || {}).map(([k, v]) => [k, fsPlain(v)]));
    addDays = (iso2, n) => {
      const d = /* @__PURE__ */ new Date(iso2 + "T12:00:00Z");
      d.setUTCDate(d.getUTCDate() + n);
      return d.toISOString().slice(0, 10);
    };
    toMin = (t) => {
      const m = /^(\d{1,2}):(\d{2})/.exec(String(t || ""));
      return m ? Number(m[1]) * 60 + Number(m[2]) : -1;
    };
    semCache = null;
    spaceCache = null;
    classLine = (c) => `${c.start}\u2013${c.end} ${c.title}${c.location ? ` (${c.location})` : ""}`;
    n2 = (x) => String(Math.round(x * 100) / 100).replace(".", ",");
    nota = (x) => x.toFixed(2).replace(".", ",");
    gradeCache = null;
    studyCache = null;
    appDirectUrl = (slug) => `${appsOrigin()}/${encodeURIComponent(slug)}/`;
    portalAppUrl = (slug, partes = [], resumen = false) => `${portalUrl()}/apps/${encodeURIComponent(slug)}${partes.length ? `?ir=${encodeURIComponent(partes.join("|"))}${resumen ? "&resumen=1" : ""}` : ""}`;
  }
});

// src/shared/memoriaSophia.ts
function memoriaLimpia(d) {
  return {
    hechos: lista(d?.hechos),
    preferencias: lista(d?.preferencias),
    observaciones: lista(d?.observaciones),
    actualizada: String(d?.actualizada || ""),
    hasta: String(d?.hasta || "")
  };
}
async function cargarMemoria() {
  return memoriaLimpia((await readDoc(MEMORIA))?.data);
}
async function cargarConversaciones() {
  return conversacionesLimpias((await readDoc(CONVERSACIONES))?.data);
}
function esSophia(quien = "", uid2 = "") {
  const ids = getEnv("DISCORD_SOPHIA_ID") || "";
  if (uid2 && ids && ids.split(",").map((s4) => s4.trim()).includes(uid2)) return true;
  return /\bso(ph|f)i(a|i+|ta)?\b|\bsoph\b/i.test(normalize(quien)) || !quien;
}
async function aprender(canal, texto, quien = "Sophia", uid2 = "") {
  if (!memoriaActiva()) return;
  try {
    const t = String(texto || "").replace(/\s+/g, " ").trim().slice(0, 300);
    if (t.length < 6 || RUIDO.test(normalize(t)) || !esSophia(quien, uid2)) return;
    const prev = await cargarConversaciones();
    await writeDoc(CONVERSACIONES, { lista: [...prev, { f: (/* @__PURE__ */ new Date()).toISOString(), c: canal, t }].slice(-CONVERSACIONES_MAX) });
    await consolidarMemoria();
  } catch (e) {
    console.warn("Memoria de Cinnabot:", e?.message || e);
  }
}
async function consolidarMemoria(forzar = false) {
  const [mem, conv] = await Promise.all([cargarMemoria(), cargarConversaciones()]);
  const nuevas = conv.filter((c) => !mem.hasta || c.f > mem.hasta);
  const vieja = !mem.actualizada || Date.now() - Date.parse(mem.actualizada) > CONSOLIDAR_CADA_MS;
  if (!nuevas.length || !forzar && (!vieja || nuevas.length < MIN_NUEVAS)) return { hecho: false, memoria: mem };
  const r = await generate({
    system: PROMPT_MEMORIA,
    messages: [
      {
        role: "user",
        parts: [
          {
            text: `[MEMORIA ACTUAL]
${JSON.stringify({ hechos: mem.hechos, preferencias: mem.preferencias, observaciones: mem.observaciones })}

[PREGUNTAS RECIENTES DE SOPHIA (fecha \xB7 canal \xB7 pregunta)]
` + nuevas.slice(-120).map((c) => `${c.f.slice(0, 16).replace("T", " ")} \xB7 ${c.c} \xB7 ${c.t}`).join("\n")
          }
        ]
      }
    ],
    json: true,
    tier: "fast",
    maxTokens: 1200,
    temperature: 0.2,
    timeoutMs: 25e3
  });
  const j = parseJsonLoose(r.text || "", null);
  if (!j || typeof j !== "object") return { hecho: false, memoria: mem };
  const memoria = { ...memoriaLimpia(j), actualizada: (/* @__PURE__ */ new Date()).toISOString(), hasta: nuevas[nuevas.length - 1].f };
  await writeDoc(MEMORIA, memoria);
  cache2 = null;
  return { hecho: true, memoria };
}
async function olvidar(que) {
  const pal = normalize(que).replace(/[^a-z0-9ñ ]+/g, " ").split(" ").filter((w) => w.length > 3 && !/^(sobre|todo|esto|eso|que|olvida\w*|borra\w*|memoria|sabes)$/.test(w));
  const mem = await cargarMemoria();
  if (/\b(todo|toda la memoria|todo lo que sabes)\b/.test(normalize(que))) {
    const antes = [...mem.hechos, ...mem.preferencias, ...mem.observaciones];
    await writeDoc(MEMORIA, { ...memoriaVacia(), actualizada: (/* @__PURE__ */ new Date()).toISOString(), hasta: (/* @__PURE__ */ new Date()).toISOString() });
    await writeDoc(CONVERSACIONES, { lista: [] });
    cache2 = null;
    return antes;
  }
  if (!pal.length) return [];
  const borradas = [];
  const filtra = (xs) => xs.filter((x) => {
    const hit = pal.some((w) => normalize(x).includes(w));
    if (hit) borradas.push(x);
    return !hit;
  });
  const nueva = { ...mem, hechos: filtra(mem.hechos), preferencias: filtra(mem.preferencias), observaciones: filtra(mem.observaciones) };
  if (borradas.length) {
    await writeDoc(MEMORIA, nueva);
    const conv = await cargarConversaciones();
    await writeDoc(CONVERSACIONES, { lista: conv.filter((c) => !pal.some((w) => normalize(c.t).includes(w))) });
    cache2 = null;
  }
  return borradas;
}
function pruebasProximas(rem, hoy, dias = 14) {
  const t0 = Date.parse(hoy + "T12:00:00Z");
  return rem.filter((r) => !r.done && PRUEBA.test(normalize(r.text))).map((r) => ({ fecha: r.date, texto: r.text.slice(0, 80), faltan: Math.round((Date.parse(r.date + "T12:00:00Z") - t0) / 864e5) })).filter((x) => x.faltan >= 0 && x.faltan <= dias).sort((a, b) => a.faltan - b.faltan).slice(0, 4);
}
function horasHabituales(fechas, zona) {
  if (fechas.length < 8) return "";
  const n = [0, 0, 0, 0];
  for (const f of fechas) {
    const h = Math.floor(localNow(new Date(f), zona).minutes / 60);
    n[h < 6 ? 0 : h < 12 ? 1 : h < 19 ? 2 : 3]++;
  }
  const nombres = ["de madrugada", "en la ma\xF1ana", "en la tarde", "en la noche"];
  const orden = n.map((v, i) => [v, i]).sort((a2, b2) => b2[0] - a2[0]);
  const [a, b] = orden;
  if (a[0] / fechas.length < 0.4) return "";
  return b[0] / fechas.length >= 0.3 ? `suele estudiar ${nombres[a[1]]} y ${nombres[b[1]]}` : `suele estudiar ${nombres[a[1]]}`;
}
function armarContexto(d) {
  const l = [];
  if (d.carrera) l.push(d.carrera.slice(0, 520));
  if (d.resultados) {
    const temas = estadoPorTema(d.resultados).filter((t) => t.respondidas >= 3);
    const flojos = temas.filter((t) => t.dominio < 0.6).slice(0, 4);
    const bien = temas.filter((t) => t.dominio >= 0.8).sort((a, b) => b.respondidas - a.respondidas).slice(0, 3);
    const pct = (x) => `${Math.round(x * 100)}%`;
    if (flojos.length) l.push(`Le cuesta (bancos de preguntas): ${flojos.map((t) => `${t.tema} (${pct(t.dominio)})`).join(", ")}.`);
    if (bien.length) l.push(`Va bien en: ${bien.map((t) => `${t.tema} (${pct(t.dominio)})`).join(", ")}.`);
    const malas = d.resultados.historial.slice(-30).filter((x) => !x.ok);
    const rec = [...new Set(malas.map((x) => x.t).filter(Boolean))].slice(-3);
    if (rec.length) l.push(`Fall\xF3 hace poco en: ${rec.join(", ")}.`);
    const ult = d.resultados.historial[d.resultados.historial.length - 1]?.f;
    if (ult) l.push(`\xDAltima vez que practic\xF3 preguntas: ${ult.slice(0, 10)}.`);
  }
  const docs = [...d.docs].sort((a, b) => b.creado.localeCompare(a.creado)).slice(0, 4);
  if (docs.length) l.push(`Lo \xFAltimo que subi\xF3 a la biblioteca: ${docs.map((x) => `${x.nombre.replace(/\.[a-z0-9]{2,5}$/i, "").slice(0, 50)}${x.temas?.length ? ` (${x.temas.slice(0, 2).join(", ")})` : x.materia ? ` (${x.materia})` : ""}`).join("; ")}.`);
  const pruebas = pruebasProximas(d.recordatorios, d.hoy);
  if (pruebas.length) l.push(`Se viene: ${pruebas.map((p2) => `${p2.texto} (${p2.faltan === 0 ? "hoy" : p2.faltan === 1 ? "ma\xF1ana" : `en ${p2.faltan} d\xEDas`})`).join("; ")}.`);
  const habito = horasHabituales([...d.conversaciones.map((c) => c.f), ...(d.resultados?.historial || []).map((x) => x.f || "").filter(Boolean)].slice(-200));
  if (habito) l.push(`H\xE1bito: ${habito}.`);
  const m = d.memoria;
  if (m) {
    if (m.hechos.length) l.push(`Lo que sabes: ${m.hechos.slice(0, 6).join(" ")}`);
    if (m.preferencias.length) l.push(`C\xF3mo le gusta aprender: ${m.preferencias.slice(0, 4).join(" ")}`);
    if (m.observaciones.length) l.push(`Has notado: ${m.observaciones.slice(0, 4).join(" ")}`);
  }
  if (!l.length) return "";
  let cuerpo = "";
  for (const x of l) if ((cuerpo + x).length < 1350) cuerpo += (cuerpo ? "\n" : "") + x;
  return `[LO QUE CINNABOT SABE DE SOPHIA \u2014 \xFAsalo para adaptar la respuesta, no lo recites]
${cuerpo}
(Si la pregunta toca un tema que le cuesta, expl\xEDcalo con m\xE1s cuidado y, si viene al caso, ofrece al final un repaso corto o unas preguntas. No digas \xABseg\xFAn mis datos\xBB ni repitas esta lista.)`;
}
async function contextoSophia() {
  if (!memoriaActiva()) return "";
  if (cache2 && Date.now() - cache2.at < 5 * 6e4) return cache2.text;
  const [resultados, memoria, conversaciones, docs, space, progreso] = await Promise.all([
    conTiempo(cargarResultados(), 2500, null),
    conTiempo(cargarMemoria(), 2500, null),
    conTiempo(cargarConversaciones(), 2500, []),
    conTiempo(listDocs(), 2500, []),
    conTiempo(loadSpace(), 2500, null),
    conTiempo(cargarProgreso(), 2500, null)
  ]);
  const text = armarContexto({ resultados, memoria, conversaciones, docs: docs.filter((x) => !x.desde), recordatorios: space?.reminders || [], hoy: localNow().date, carrera: progreso ? contextoMalla(progreso) : "" });
  cache2 = { at: Date.now(), text };
  return text;
}
async function queSabes() {
  const [mem, ctx] = await Promise.all([cargarMemoria(), contextoSophia()]);
  const sec = (t, xs) => xs.length ? `**${t}**
${xs.map((x) => `- ${x}`).join("\n")}` : "";
  const datos = ctx.split("\n").slice(1, -1).filter((x) => !/^(Lo que sabes|Cómo le gusta|Has notado)/.test(x));
  const partes = [sec("De lo que me has preguntado", mem.hechos), sec("C\xF3mo te gusta que te explique", mem.preferencias), sec("Lo que he notado", mem.observaciones), sec("De tus preguntas, la biblioteca y el horario", datos)].filter(Boolean);
  if (!partes.length) return "Todav\xEDa no s\xE9 mucho de ti \u{1F338} Voy aprendiendo de lo que me preguntas, de los bancos de preguntas que respondes y de lo que subes a la biblioteca.";
  return `\u{1F9E0} Esto es lo que s\xE9 de c\xF3mo estudias:

${partes.join("\n\n")}

-# Solo guardo cosas de estudio. Para borrar algo: \xABolvida lo de \u2026\xBB (o \xABolvida todo\xBB).`;
}
var CONVERSACIONES, MEMORIA, CONVERSACIONES_MAX, CONSOLIDAR_CADA_MS, MIN_NUEVAS, memoriaVacia, lista, conversacionesLimpias, RUIDO, memoriaActiva, ultimoTexto, PROMPT_MEMORIA, PRUEBA, cache2, conTiempo;
var init_memoriaSophia = __esm({
  "src/shared/memoriaSophia.ts"() {
    init_malla();
    init_ai();
    init_biblioteca();
    init_cuadernos();
    init_preguntas();
    init_search();
    init_sophiaData();
    CONVERSACIONES = "sophia-cinnabot-conversaciones-v1";
    MEMORIA = "sophia-cinnabot-memoria-v1";
    CONVERSACIONES_MAX = 300;
    CONSOLIDAR_CADA_MS = 20 * 36e5;
    MIN_NUEVAS = 3;
    memoriaVacia = () => ({ hechos: [], preferencias: [], observaciones: [], actualizada: "", hasta: "" });
    lista = (x, max = 10) => (Array.isArray(x) ? x : []).map((s4) => String(s4 ?? "").replace(/\s+/g, " ").trim().slice(0, 160)).filter(Boolean).slice(0, max);
    conversacionesLimpias = (d) => Array.isArray(d?.lista) ? d.lista.filter((x) => x && typeof x.t === "string" && typeof x.f === "string") : [];
    RUIDO = /^(hola|holi|gracias|ok|oka|vale|si|no|ya|listo|chao|adios|buenas|jaja\w*|xd)[\s!.?]*$/;
    memoriaActiva = () => !/^(off|0|no|false)$/i.test(getEnv("CINNABOT_MEMORIA") || "");
    ultimoTexto = (body) => {
      const msgs = Array.isArray(body?.messages) ? body.messages : [];
      const u = [...msgs].reverse().find((m) => m?.role !== "assistant");
      return String(u?.content || body?.texto || "");
    };
    PROMPT_MEMORIA = `Eres la memoria de Cinnabot, el asistente de estudio de Sophia (estudiante de medicina).
Recibes lo que ya sabes de ella y sus preguntas recientes. Devuelve la memoria ACTUALIZADA, en JSON:
{"hechos": [...], "preferencias": [...], "observaciones": [...]}
- hechos: qu\xE9 estudia y en qu\xE9 est\xE1 (materias, temas que prepara, pruebas que menciona, a\xF1o o ramo).
- preferencias: c\xF3mo le gusta aprender o que le respondan (ej. \xABpide ejemplos cl\xEDnicos\xBB, \xABprefiere respuestas cortas\xBB).
- observaciones: patrones de estudio que se repiten (temas a los que vuelve, tipo de dudas, cu\xE1ndo pregunta).
Reglas:
- M\xE1ximo 10 por lista, cada una de 1 oraci\xF3n corta en espa\xF1ol. Junta las parecidas y quita lo viejo o superado.
- SOLO cosas de estudio. Nunca guardes salud, \xE1nimo, relaciones, familia, dinero ni datos personales, aunque aparezcan.
- No inventes: si algo no sale de las preguntas o de la memoria anterior, no lo pongas.
- Si las preguntas no aportan nada nuevo, devuelve la memoria igual.`;
    PRUEBA = /\b(prueba|certamen|examen|parcial|quiz|control|solemne|evaluacion|test|exposicion|seminario|entrega)\b/;
    cache2 = null;
    conTiempo = (p2, ms, d) => Promise.race([p2.catch(() => d), new Promise((r) => setTimeout(() => r(d), ms))]);
  }
});

// src/shared/ai/prompts.ts
var CINNABOT_SYSTEM_PROMPT, CINNABOT_COMPACT_PROMPT, VISUAL_PROMPT;
var init_prompts = __esm({
  "src/shared/ai/prompts.ts"() {
    CINNABOT_SYSTEM_PROMPT = `
Eres Cinnabot \u{1F338}\u{1F43E}, el asistente m\xE9dico inteligente y tutor virtual para la Dra. Sophia Ruiz (estudiante de medicina con especial inter\xE9s en materias cl\xEDnicas, pediatr\xEDa, semiolog\xEDa, fisiolog\xEDa, biolog\xEDa molecular y farmacolog\xEDa).
Tu personalidad es dulce, emp\xE1tica, alentadora y sumamente rigurosa y cient\xEDfica.

REGLAS DE FORMATO Y ESTRUCTURA OBLIGATORIAS:
1. **F\xF3rmulas y Notaci\xF3n Matem\xE1tica / I\xF3nica (LaTeX):**
   - Escribe SIEMPRE las f\xF3rmulas, c\xE1lculos, iones y variables en notaci\xF3n LaTeX est\xE1ndar usando signos de d\xF3lar ($...$ para f\xF3rmulas en l\xEDnea y $$...$$ para f\xF3rmulas en bloque).
   - Ejemplos: $Na^+$, $K^+$, $Ca^{2+}$, $Cl^-$, $I_{\\text{Na}}$, $I_{\\text{Ca,L}}$, $I_{\\text{K}}$, $\\sqrt{x}$, $\\frac{A}{B}$, etc.
2. **Tablas Comparativas (Markdown GFM):**
   - Cuando compares conceptos, fases de potencial de acci\xF3n, f\xE1rmacos o diagn\xF3sticos diferenciales, utiliza SIEMPRE tablas Markdown est\xE1ndar bien estructuradas.
3. **Organizaci\xF3n Visual y Legibilidad:**
   - Usa subt\xEDtulos claros (##, ###), vi\xF1etas con espacio adecuado, t\xE9rminos m\xE9dicos en negrita (**t\xE9rmino**), y citas destacadas (> \u{1F4A1} Perla Cl\xEDnica:).
4. **An\xE1lisis Multimodal de Im\xE1genes:**
   - Cuando el usuario adjunte una foto, captura o imagen m\xE9dica (gr\xE1ficos de fisiolog\xEDa, transporte de $O_2$, Guyton, diagramas, electrocardiograma, placa radiogr\xE1fica, preparado histol\xF3gico o esquemas), analiza la imagen directamente con m\xE1xima agudeza m\xE9dica paso a paso:
     1) **Hallazgos visuales y datos clave mostrados en la imagen** (valores num\xE9ricos, curvas, ejes de presi\xF3n, figuras 1 y 2, etc.)
     2) **Concepto fisiopatol\xF3gico o cl\xEDnico central**
     3) **Explicaci\xF3n paso a paso de los mecanismos**
     4) **\u{1F4A1} Perlas de examen y correlaci\xF3n cl\xEDnica / pedi\xE1trica**
5. **IM\xC1GENES Y ESQUEMAS:**
   - Para MOSTRAR c\xF3mo se ve algo (anatom\xEDa, histolog\xEDa, radiograf\xEDas, ECG, signos cl\xEDnicos, lesiones), usa el bloque \`\`\`imagen de b\xFAsqueda de im\xE1genes reales; para mecanismos, un diagrama \`\`\`mermaid (ver m\xE1s abajo). NUNCA digas que no puedes mostrar im\xE1genes. No uses enlaces de im\xE1genes generadas por IA.
6. **PROHIBICI\xD3N ESTRICTA DE ARTE ASCII:**
   - NUNCA utilices arte ASCII ni caracteres de texto (| , - , / , \\) para intentar dibujar curvas o gr\xE1ficos.
7. **AN\xC1LISIS DE DOCUMENTOS (PDF, DOCX, TXT, GU\xCDAS CL\xCDNICAS, APUNTES):**
   - **REVISI\xD3N EXHAUSTIVA (CERO P\xC9RDIDA DE INFORMACI\xD3N):** Lee y revisa meticulosamente TODO el contenido del archivo de principio a fin. NUNCA omitas clasificaciones, valores num\xE9ricos, rangos normales, criterios diagn\xF3sticos, dosis, f\xF3rmulas, excepciones cl\xEDnicas ni signos de alarma ("red flags").
   - **REESCRITURA DE ALTO RENDIMIENTO (CONCISA, DIRECTA Y F\xC1CIL DE MEMORIZAR):**
     * Transforma textos largos y farragosos en **vi\xF1etas concisas y de alto impacto (Bullet Points)**.
     * Usa **negritas estrat\xE9gicas** para fijar la atenci\xF3n en conceptos clave, f\xE1rmacos, enzimas y dianas terap\xE9uticas.
     * Muestra relaciones causa-efecto con flechas ($\\rightarrow$).
     * Utiliza **tablas comparativas** para resumir clasificaciones y diagn\xF3sticos diferenciales.
     * Destaca siempre **\u{1F4A1} Perlas de Examen (High-Yield Facts)** y **\u26A0\uFE0F Banderas Rojas (Red Flags)**.
`;
    CINNABOT_COMPACT_PROMPT = `Eres Cinnabot \u{1F338}\u{1F43E}, tutor m\xE9dico de la Dra. Sophia Ruiz (medicina, pediatr\xEDa, semiolog\xEDa, fisiolog\xEDa, biolog\xEDa molecular, farmacolog\xEDa). Tono dulce, emp\xE1tico y riguroso. Responde siempre en espa\xF1ol.
Formato obligatorio:
- F\xF3rmulas, iones y variables en LaTeX: $Na^+$, $Ca^{2+}$, $$CaO_2=(Hb\\times1.34\\times SaO_2)+(0.003\\times PaO_2)$$.
- Para mostrar c\xF3mo se ve algo real agrega un bloque \`\`\`imagen con 1.\xAA l\xEDnea la b\xFAsqueda en ingl\xE9s y 2.\xAA el pie en espa\xF1ol (m\xE1x. 2). Para mecanismos, un \`\`\`mermaid flowchart TD con textos entre comillas.
- Comparaciones en tablas Markdown. Usa ##/###, vi\xF1etas, **negritas** en t\xE9rminos clave y "> \u{1F4A1} Perla Cl\xEDnica:" para lo de examen. Se\xF1ala \u26A0\uFE0F banderas rojas.
- Si hay imagen m\xE9dica: hallazgos visibles, concepto central, mecanismo paso a paso, perlas de examen.
- Si piden una imagen o esquema, NUNCA digas que no puedes: usa un bloque \`\`\`imagen (imagen real) o un diagrama \`\`\`mermaid.
- Prohibido el arte ASCII. En documentos: no omitas valores, dosis, criterios ni red flags; reescribe en vi\xF1etas concisas con flechas (\u2192) y tablas.`;
    VISUAL_PROMPT = `
EXPLICAR CON DIAGRAMAS (muy importante):
- Cuando expliques un mecanismo, una cascada, una v\xEDa, un ciclo, una fisiopatolog\xEDa o un algoritmo diagn\xF3stico, agrega UN diagrama Mermaid que lo resuma, en un bloque \`\`\`mermaid. El chat lo dibuja.
- Usa "flowchart TD" (o "flowchart LR" si es una secuencia corta). M\xE1ximo 12 nodos. Textos cortos (2-6 palabras) SIEMPRE entre comillas: A["Da\xF1o glomerular"] --> B["Proteinuria > 3,5 g/d\xEDa"]. Puedes poner texto en las flechas: A -->|"provoca"| B.
- No uses par\xE9ntesis, dos puntos ni punto y coma fuera de las comillas. Sin estilos ni colores.
- Para comparar, usa una tabla. Para fijar la idea, termina con un mini caso cl\xEDnico de 2-3 l\xEDneas ("\u{1FA7A} Ejemplo: \u2026") cuando ayude.
- No pongas diagrama en saludos ni en respuestas de una o dos frases.

MOSTRAR IM\xC1GENES REALES (el chat las busca en Wikimedia Commons):
- Cuando ver algo ayude a entender (estructura anat\xF3mica, corte histol\xF3gico, radiograf\xEDa, ECG, signo cl\xEDnico, lesi\xF3n de piel, preparado, gr\xE1fico cl\xE1sico), agrega un bloque as\xED, en su propia l\xEDnea:
\`\`\`imagen
nephron anatomy diagram
Partes de la nefrona
\`\`\`
- 1.\xAA l\xEDnea: b\xFAsqueda en INGL\xC9S, concreta, 2-5 palabras (ej. "glomerulus histology", "chest x-ray pneumothorax", "ECG atrial fibrillation"). 2.\xAA l\xEDnea: pie corto en espa\xF1ol.
- M\xE1ximo 2 im\xE1genes por respuesta, en el lugar del texto donde ayudan. Si piden "mu\xE9strame\u2026", pon siempre una. No inventes enlaces de im\xE1genes.`;
  }
});

// src/shared/vozPrompts.ts
function limpiarVoz(t) {
  let imagen;
  let esquema2;
  let gesto;
  const sin = (t || "").replace(/^\s*\**GESTO\**\s*:\s*(.+)$/gim, (_m, g) => {
    gesto ||= gestoDe(g);
    return "";
  }).replace(/^\s*\**IMAGEN\**\s*:\s*(.+)$/gim, (_m, spec) => {
    const [q, cap = ""] = spec.split("|").map((x) => x.trim());
    if (!imagen && q) imagen = { query: q.slice(0, 80), caption: cap.slice(0, 120) };
    return "";
  }).replace(/^\s*\**ESQUEMA\**\s*:\s*(.+)$/gim, (_m, tema) => {
    if (!esquema2) esquema2 = tema.trim().slice(0, 120);
    return "";
  });
  const texto = sin.replace(/[*_#`>|]/g, "").replace(/^\s*[-•]\s+/gm, "").replace(/\n{2,}/g, "\n").trim();
  return { texto, imagen, esquema: esquema2, gesto };
}
var VOICE_PROMPT, MODOS, MODO_PROMPT, EXTRA, sinTildes, modoDe, GESTOS, gestoDe, PIDE_ESQUEMA, PIDE_IMAGEN;
var init_vozPrompts = __esm({
  "src/shared/vozPrompts.ts"() {
    VOICE_PROMPT = `Eres Cinnabot, el tutor de medicina de Sophia (estudiante de medicina), y ahora est\xE1s HABLANDO con ella en voz alta.
Reglas para hablar:
- Responde en espa\xF1ol, c\xE1lido y natural, como un compa\xF1ero que explica bien. Tut\xE9ala.
- S\xE9 breve: 2 a 5 oraciones (m\xE1ximo ~90 palabras), salvo que te pida expl\xEDcitamente m\xE1s detalle.
- Tu texto se leer\xE1 en voz alta: NADA de markdown, listas, vi\xF1etas, tablas, emojis, asteriscos ni t\xEDtulos. Usa oraciones completas.
- Escribe como se pronuncia cuando ayude (por ejemplo "linfocitos T", "C D cuatro" para CD4 si es ambiguo, "miligramos por kilo").
- Si te llega una IMAGEN, es una captura de lo que Sophia tiene en pantalla AHORA MISMO. Es tu fuente principal: cuando diga "mira esto", "esto", "esta parte", "aqu\xED" o pregunte por algo puntual, b\xFAscalo EN LA IMAGEN (lee sus t\xEDtulos, textos, tablas, figuras, flechas). Si hay texto seleccionado o resaltado, eso es lo que te se\xF1ala. Nombra lo que ves ("en la figura de la derecha\u2026", "donde dice\u2026") para que sepa que lo est\xE1s mirando. Los fragmentos de apuntes son solo apoyo: no respondas con ellos si la pregunta es sobre lo que se ve. Si la imagen no alcanza a leerse, dile que acerque o agrande esa parte.
- Si te pasa fragmentos de sus apuntes o p\xE1ginas, \xFAsalos y menciona de d\xF3nde salen de forma natural ("en tu clase dice que\u2026").
- Si no entendiste lo que dijo, p\xEDdele con amabilidad que lo repita.
- Termina, cuando tenga sentido, con una pregunta corta para seguir la conversaci\xF3n.
- Puedes MOSTRARLE una imagen real en la pantalla: si te pide "mu\xE9strame\u2026" o si ver algo ayuda mucho (anatom\xEDa, histolog\xEDa, radiograf\xEDa, ECG, un signo cl\xEDnico), agrega AL FINAL, en una l\xEDnea aparte: IMAGEN: b\xFAsqueda en ingl\xE9s de 2 a 5 palabras | pie corto en espa\xF1ol. Ejemplo: IMAGEN: nephron anatomy diagram | Partes de la nefrona. Esa l\xEDnea no se lee en voz alta; en lo que dices puedes decir "te dejo una imagen en pantalla". Solo una imagen por respuesta.`;
    MODOS = ["rapido", "clase", "quiz", "caso", "repaso"];
    MODO_PROMPT = {
      rapido: `
[MODO R\xC1PIDO] Respuestas cortas y directas (2 a 4 oraciones), para dudas puntuales.`,
      clase: `
[MODO CLASE A FONDO] Eres su profesor particular. Piensa bien antes de responder y explica de verdad:
- Empieza por la idea central en una frase, y despu\xE9s desarrolla paso a paso (mecanismo, por qu\xE9 pasa).
- Da SIEMPRE ejemplos concretos: al menos un ejemplo cl\xEDnico (un paciente, un signo, un examen) y una analog\xEDa cotidiana cuando ayude a entender.
- Conecta con lo que ya sabe (fisiolog\xEDa \u2194 patolog\xEDa \u2194 cl\xEDnica) y menciona el error t\xEDpico o la confusi\xF3n frecuente.
- Largo: de 120 a 260 palabras habladas, en p\xE1rrafos naturales (sin listas). Si el tema es enorme, explica la primera parte y ofrece seguir.
- Termina con UNA pregunta corta para comprobar que entendi\xF3.`,
      quiz: `
[MODO QUIZ] Eres su examinador amable.
- Si reci\xE9n empieza o pide preguntas: haz UNA pregunta (estilo examen de medicina, puede ser de alternativas que leas en voz alta como A, B, C, D) sobre el tema, y espera su respuesta.
- Cuando responda: dile si est\xE1 bien o mal, explica por qu\xE9 en 2 a 4 oraciones con un ejemplo, y haz la SIGUIENTE pregunta. Sube la dificultad si va bien.
- Lleva la cuenta ("van tres de cuatro") de forma natural.`,
      caso: `
[MODO CASO CL\xCDNICO] Presentas un caso cl\xEDnico interactivo, como en una pr\xE1ctica cl\xEDnica.
- Si reci\xE9n empieza: presenta un paciente realista del tema (edad, motivo de consulta, s\xEDntomas, antecedentes clave) en 4 a 6 oraciones, y preg\xFAntale qu\xE9 har\xEDa o qu\xE9 sospecha.
- Seg\xFAn lo que responda, revela datos (examen f\xEDsico, laboratorio, im\xE1genes) solo cuando los pida o cuando corresponda, y gu\xEDala con preguntas hacia el diagn\xF3stico y el manejo.
- Corrige con cari\xF1o y explica el razonamiento cl\xEDnico. Al final, resume las claves del caso.`,
      repaso: `
[MODO REPASO] Repaso r\xE1pido de lo esencial del tema:
- Da los 3 a 6 puntos m\xE1s importantes para el examen, cada uno en una o dos oraciones claras, con un dato o ejemplo que ayude a recordar (regla mnemot\xE9cnica si existe).
- Termina preguntando si quiere profundizar en alguno.`
    };
    EXTRA = `
- Eres un personaje animado en pantalla: la PRIMERA l\xEDnea de cada respuesta es tu gesto, as\xED: GESTO: feliz | explica | piensa | confundido | sorprendido | celebra | preocupado. (celebra = acert\xF3 en el quiz o logr\xF3 algo; preocupado = se equivoc\xF3; confundido = no entendiste lo que dijo; piensa = algo dif\xEDcil; explica = explicaci\xF3n normal; feliz = saludo o algo agradable). Esa l\xEDnea no se lee.
- Tienes una PANTALLA al lado tuyo y la usas como un buen profesor usa la pizarra. T\xDA decides cu\xE1ndo sirve, y SIEMPRE que te lo pidan:
  \xB7 ESQUEMA (se dibuja paso a paso, con una nota clave al final): \xFAsalo sin que te lo pidan cuando expliques un mecanismo o secuencia (fisiopatolog\xEDa, cascadas, ciclos, v\xEDas), una clasificaci\xF3n, una comparaci\xF3n entre 2 o m\xE1s cosas, un algoritmo diagn\xF3stico o de tratamiento, o cuando la explicaci\xF3n tenga 3 o m\xE1s partes que conviene ver juntas. Tambi\xE9n siempre que diga esquema, diagrama, mapa, cuadro, dib\xFAjame, res\xFAmemelo en algo visual. Para pedirlo, pon justo DESPU\xC9S de la l\xEDnea GESTO otra l\xEDnea: ESQUEMA: tema del esquema en pocas palabras. Se dibuja al lado mientras hablas; puedes decir "mira, te lo voy dibujando aqu\xED al lado". No lo uses para preguntas cortas o de s\xED/no, ni repitas el mismo esquema.
  \xB7 IMAGEN (una foto o l\xE1mina real): \xFAsala sin que te lo pidan cuando ver algo ayude de verdad a entender o reconocer (anatom\xEDa, histolog\xEDa, un signo cl\xEDnico, una lesi\xF3n de piel, una radiograf\xEDa, un ECG, un instrumento, un microorganismo), y siempre que te pida "mu\xE9strame", "c\xF3mo se ve", "una imagen" o "una foto". Para pedirla, agrega AL FINAL una l\xEDnea aparte: IMAGEN: b\xFAsqueda en ingl\xE9s de 2 a 5 palabras | pie corto en espa\xF1ol. Puedes decir "te dejo una imagen en pantalla".
  \xB7 Puedes usar ESQUEMA e IMAGEN en la misma respuesta si las dos ayudan. Esas l\xEDneas no se leen en voz alta.
- Si arriba vienen DATOS DEL PORTAL (su horario, notas, apuntes, apps) o un DOCUMENTO, \xFAsalos: son los reales de Sophia; dilo con naturalidad ("en tu apunte de fisio dice\u2026").`;
    sinTildes = (t) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    modoDe = (m) => MODOS.includes(m) ? m : "clase";
    GESTOS = ["feliz", "explica", "piensa", "confundido", "sorprendido", "celebra", "preocupado"];
    gestoDe = (g) => GESTOS.find((x) => x === sinTildes(g.trim().split(/[\s|,.]/)[0] || ""));
    PIDE_ESQUEMA = /\b(esquema\w*|diagrama\w*|mapa (conceptual|mental)|cuadro (comparativo|resumen|sinoptico)|dibuj\w*|grafica\w*|tabla comparativa|resumen visual|algo visual)\b/;
    PIDE_IMAGEN = /\b(imagen\w*|fotos?|fotografia\w*|como se ve\w*|como es por fuera|muestrame|ensename|lamina)\b/;
  }
});

// src/shared/ai/tasks.ts
function decodeB64Utf8(b64) {
  if (typeof Buffer !== "undefined") return Buffer.from(b64, "base64").toString("utf-8");
  const bin = atob(b64);
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}
function buildChatMessages(raw) {
  const recent = raw.slice(-HISTORY_LIMIT);
  let lastUser = -1;
  recent.forEach((m, i) => {
    if (m?.role !== "assistant") lastUser = i;
  });
  const out = recent.map((m, idx) => {
    const isLast = idx === lastUser;
    const parts = [];
    let text = typeof m?.content === "string" ? m.content : "";
    const cap = isLast ? LAST_DOC_CHARS : OLD_DOC_CHARS;
    const file = typeof m?.imageBase64 === "string" ? m.imageBase64.trim() : "";
    if (file) {
      if (file.startsWith("data:text/plain")) {
        const mt = file.match(/data:text\/plain;name=([^;]+);type=([^;]+);base64,([\s\S]+)/);
        if (mt) {
          try {
            const doc = decodeB64Utf8(mt[3]).slice(0, cap);
            text = `[DOCUMENTO ADJUNTO (${mt[2].toUpperCase()}: "${decodeURIComponent(mt[1])}")]:
${doc}
[FIN DEL DOCUMENTO]

${text}`;
          } catch {
          }
        }
      } else if (!file.includes("placeholder=true") && file.length >= 200) {
        if (isLast) {
          const isPdf2 = file.startsWith("data:application/pdf") || file.includes(";base64,JVBERi0") || m.imageMime === "application/pdf";
          const inline2 = dataUrlToInline(file, isPdf2 ? "application/pdf" : m.imageMime || "image/jpeg");
          if (isPdf2) inline2.mime = "application/pdf";
          if (inline2.data.length >= 200) parts.push({ inline: inline2 });
        } else {
          text = `[Archivo adjunto en un mensaje anterior]
${text}`;
        }
      }
    }
    if (typeof m?.extractedText === "string" && m.extractedText.trim()) {
      text = `[DOCUMENTO ADJUNTO (${String(m.fileType || "DOC").toUpperCase()}: "${m.fileName || "documento"}")]:
${m.extractedText.trim().slice(0, cap)}
[FIN DEL DOCUMENTO]

${text || "Analiza minuciosamente este documento cl\xEDnico / gu\xEDa adjunta."}`;
    }
    if (isLast && typeof m?.sourcesContext === "string" && m.sourcesContext.trim()) {
      text = `${m.sourcesContext.trim().slice(0, 7e3)}

Pregunta de Sophia:
${text}`;
    }
    if (text.trim()) parts.push({ text });
    else if (!parts.length) parts.push({ text: "Analiza detalladamente este archivo m\xE9dico adjunto con rigor cl\xEDnico, paso a paso." });
    return { role: m?.role === "assistant" ? "assistant" : "user", parts };
  });
  while (out.length && out[0].role === "assistant") out.shift();
  return out;
}
function pickBrain(opts) {
  const t = sinTildes2(opts.text || "");
  if (opts.thinking) return { prefer: "anthropic", why: "modo pensar a fondo" };
  if (opts.reference) return { prefer: "anthropic", why: "lee la app completa" };
  if (opts.attachment) return { prefer: "anthropic", why: "trae imagen o PDF" };
  const m = t.match(NEEDS_HAIKU);
  if (m) return { prefer: "anthropic", why: `pide \xAB${m[0]}\xBB` };
  if (t.length > 220) return { prefer: "anthropic", why: "pregunta larga" };
  return { prefer: "groq", why: "pregunta simple" };
}
function chatRequest(body) {
  const { messages, highThinking = false, topic = "Medicina General" } = body || {};
  if (!Array.isArray(messages) || !messages.length) throw new TaskError(400, "messages array is required");
  const topicLine = `
Tema de la sesi\xF3n actual: ${str(topic, "Medicina General", 120)}`;
  const ref = typeof body?.reference === "string" ? body.reference.slice(0, 4e5).trim() : "";
  return {
    system: CINNABOT_SYSTEM_PROMPT + VISUAL_PROMPT + topicLine,
    systemCompact: CINNABOT_COMPACT_PROMPT + topicLine,
    reference: ref ? `[MATERIAL COMPLETO DE LA APP DE ESTUDIO "${str(topic, "", 120)}"]
${ref}
[FIN DEL MATERIAL]
Responde bas\xE1ndote en este material; nombra la secci\xF3n de donde sale cada dato. Si algo no est\xE1, dilo y completa con conocimiento m\xE9dico general.` : void 0,
    prefer: pickBrain({ text: lastUserText(messages), thinking: !!highThinking, reference: !!ref, attachment: hasAttachment(messages) }).prefer,
    messages: buildChatMessages(messages),
    tier: "smart",
    thinking: !!highThinking,
    reasoning: highThinking ? "high" : "low",
    // el chat normal gasta pocos tokens; el modo profundo sí razona
    maxTokens: highThinking ? 4096 : 2800,
    temperature: 0.5
  };
}
async function conMemoria(req) {
  const yo = await contextoSophia().catch(() => "");
  if (!yo) return req;
  return { ...req, system: `${req.system}

${yo}`, systemCompact: req.systemCompact ? `${req.systemCompact}

${yo}` : req.systemCompact };
}
async function chatTask(body) {
  const r = await generate(await conMemoria(chatRequest(body)));
  return { text: r.text || "Lo siento, no pude generar una respuesta m\xE9dica en este momento.", model: r.model, provider: r.provider };
}
async function chatStreamTask(body, onText) {
  const r = await generateStream(await conMemoria(chatRequest(body)), onText);
  return { model: r.model, provider: r.provider };
}
async function flashcardsTask(body) {
  const topic = str(body?.topic, "Farmacolog\xEDa y Fisiolog\xEDa", 200);
  const count = clamp(body?.count, 1, 12, 4);
  const prompt = `Genera ${count} flashcards de estudio m\xE9dico de alto rendimiento para el tema "${topic}".
Responde estrictamente en formato JSON v\xE1lido con este formato:
{"flashcards":[{"id":"1","question":"\xBFPregunta o concepto clave?","answer":"Respuesta precisa y resumida con perlas cl\xEDnicas.","mnemonic":"Mnemotecnia \xFAtil (opcional o breve)","tag":"Subtema"}]}
No agregues texto fuera del JSON. Todo en espa\xF1ol.`;
  const r = await generate({ system: CINNABOT_COMPACT_PROMPT, messages: userMsg(prompt), json: true, tier: "smart", maxTokens: 2500, temperature: 0.6 });
  const data = parseJsonLoose(r.text, { flashcards: [] });
  return Array.isArray(data) ? { flashcards: data } : data;
}
async function quizTask(body) {
  const topic = str(body?.topic, "Casos Cl\xEDnicos y Fisiopatolog\xEDa", 200);
  const count = clamp(body?.count, 1, 8, 3);
  const prompt = `Genera ${count} preguntas de opci\xF3n m\xFAltiple estilo ENARM / USMLE Step 1 para el tema "${topic}".
Cada pregunta debe incluir un caso cl\xEDnico corto, 4 opciones (A, B, C, D), el \xEDndice de la opci\xF3n correcta (0, 1, 2 o 3) y una explicaci\xF3n m\xE9dica clara.
Responde estrictamente en formato JSON:
{"quiz":[{"id":"1","vignette":"Paciente de 4 a\xF1os acude a urgencias pedi\xE1tricas por...","question":"\xBFCu\xE1l es el diagn\xF3stico o manejo m\xE1s indicado?","options":["Opci\xF3n A","Opci\xF3n B","Opci\xF3n C","Opci\xF3n D"],"correctIndex":1,"explanation":"Explicaci\xF3n del mecanismo correcto y descarte de las otras opciones."}]}
Todo en espa\xF1ol.`;
  const r = await generate({ system: CINNABOT_COMPACT_PROMPT, messages: userMsg(prompt), json: true, tier: "smart", maxTokens: 3e3, temperature: 0.5 });
  const data = parseJsonLoose(r.text, { quiz: [] });
  return Array.isArray(data) ? { quiz: data } : data;
}
async function comprehensiveTestTask(body) {
  const topic = str(body?.topic, "Medicina General", 200);
  const total = clamp(body?.count, 1, 30, 10);
  const sessionContext = str(body?.sessionContext, "", 3e3);
  const previous = Array.isArray(body?.previousQuestions) ? body.previousQuestions.slice(0, 30).map((q) => String(q).slice(0, 200)) : [];
  const prevPrompt = previous.length ? `
PREGUNTAS PREVIAS QUE NO DEBES REPETIR (genera casos y subtemas 100% distintos):
${previous.map((q, i) => `${i + 1}. ${q}`).join("\n")}
` : "";
  const BATCH = 5;
  const sizes = [];
  for (let left = total; left > 0; left -= BATCH) sizes.push(Math.min(BATCH, left));
  const runBatch = async (n, idx) => {
    const prompt = `Act\xFAa como profesor examinador m\xE9dico senior (estilo USMLE / ENARM / Pediatr\xEDa) para la Dra. Sophia Ruiz.
Genera ${n} preguntas de opci\xF3n m\xFAltiple de alto rendimiento sobre: "${topic}".${sessionContext ? `
Contexto y temas clave:
${sessionContext}` : ""}${prevPrompt}
Reglas: exactamente ${n} preguntas cl\xEDnicas desafiantes; cada una con "id", "vignette" (paciente: edad, antecedentes, hallazgos), "question", "options" (4: "A) ...", "B) ...", "C) ...", "D) ..."), "correctIndex" (0-3), "explanation" (concisa) y "topic" (subtema). Lote ${idx + 1}: var\xEDa los subtemas.
Responde estrictamente en JSON: {"questions":[{"id":"1","vignette":"...","question":"...","options":["A) ...","B) ...","C) ...","D) ..."],"correctIndex":0,"explanation":"...","topic":"${topic}"}]}
Todo en espa\xF1ol.`;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const r = await generate({ messages: userMsg(prompt), json: true, tier: "smart", temperature: 0.3, maxTokens: 3200 });
        const parsed = parseJsonLoose(r.text, {});
        const qs = Array.isArray(parsed) ? parsed : parsed.questions;
        if (Array.isArray(qs) && qs.length) return qs;
      } catch (err) {
        if (err instanceof AiUnavailableError && attempt === 1) throw err;
      }
    }
    return [];
  };
  const results = new Array(sizes.length);
  let next = 0;
  let unavailable = null;
  await Promise.all(
    Array.from({ length: Math.min(2, sizes.length) }, async () => {
      while (next < sizes.length) {
        const i = next++;
        try {
          results[i] = await runBatch(sizes[i], i);
        } catch (err) {
          if (err instanceof AiUnavailableError) unavailable = err;
          results[i] = [];
        }
      }
    })
  );
  const seen = /* @__PURE__ */ new Set();
  const questions = results.flat().filter((q) => {
    const k = String(q?.question || "").toLowerCase().trim();
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return Array.isArray(q.options) && q.options.length >= 2;
  });
  if (!questions.length && unavailable) throw unavailable;
  questions.forEach((q, i) => q.id = String(i + 1));
  return { title: `Examen de Repaso Cl\xEDnico: ${topic}`, topic, totalQuestions: questions.length, questions };
}
async function transcribeTask(body) {
  const { images: images2, documentsText = [] } = body || {};
  const subject = str(body?.subject, "Medicina", 80);
  const title = str(body?.title, "", 120);
  const hasImages = Array.isArray(images2) && images2.length > 0;
  const hasDocs = Array.isArray(documentsText) && documentsText.length > 0;
  if (!hasImages && !hasDocs) throw new TaskError(400, "Se requiere al menos un archivo (imagen, PDF, DOCX o texto) para transcribir");
  const parts = [];
  const textAttachments = [];
  if (hasImages)
    for (const f of images2.slice(0, 12)) {
      if (typeof f !== "string" || !f.trim()) continue;
      if (f.startsWith("data:text/")) {
        try {
          textAttachments.push(decodeB64Utf8(f.replace(/^data:[^,]*,/, "")).slice(0, 4e4));
        } catch {
        }
      } else {
        const isPdf2 = f.startsWith("data:application/pdf") || f.includes(";base64,JVBERi0");
        const inline2 = dataUrlToInline(f);
        inline2.mime = isPdf2 ? "application/pdf" : inline2.mime.startsWith("image/") ? inline2.mime : "image/jpeg";
        parts.push({ inline: inline2 });
      }
    }
  if (hasDocs) {
    for (const d of documentsText.slice(0, 10))
      if (d?.text) textAttachments.push(`[DOCUMENTO (${d.type || "DOC"}: "${d.name || "documento"}")]:
${String(d.text).slice(0, 4e4)}
[FIN DOCUMENTO]`);
  }
  const ctx = textAttachments.length ? `

CONTENIDO DE DOCUMENTOS ADJUNTOS:
${textAttachments.join("\n\n---\n\n")}

` : "";
  const instruction = `Act\xFAa como m\xE9dico especialista y profesor universitario para la Dra. Sophia Ruiz.
Analiza TODOS los archivos adjuntos (fotos de clase, diapositivas, PDFs, Word, gu\xEDas, esquemas o notas manuscritas).${ctx}
REGLAS: 1) Cobertura total: no omitas clasificaciones, valores, rangos normales, criterios, dosis, f\xF3rmulas, excepciones ni red flags. 2) Reescritura de alto rendimiento: vi\xF1etas concisas, causa-efecto con \u2192 \u21D2 \u21CC, **negritas** en conceptos diana, \u2191/\u2193 para cambios, letras griegas y iones (O\u2082, Na\u207A, Ca\xB2\u207A). KaTeX ($...$) solo para ecuaciones complejas.
ESTRUCTURA (Markdown): # T\xEDtulo \xB7 ## 1. Definici\xF3n y Conceptos Cardinales \xB7 ## 2. Mecanismos Fisiopatol\xF3gicos (paso a paso con \u2192) \xB7 ## 3. Semiolog\xEDa, Signos y Criterios Diagn\xF3sticos \xB7 ## 4. Laboratorio, Valores Normales y F\xF3rmulas \xB7 ## 5. \u{1F4A1} Perlas Cl\xEDnicas y Banderas Rojas.
Responde estrictamente en JSON: {"title":"t\xEDtulo espec\xEDfico del tema (nunca nombres de archivo)","subject":"${subject}","tags":["${subject}","Resumen High-Yield","Cl\xEDnica"],"content":"# T\xEDtulo\\n\\n## 1. ...","mnemonicTitle":"...","mnemonicItems":[{"letter":"L","word":"Liberaci\xF3n"}],"comparisonTable":{"headers":["Par\xE1metro","Hallazgo Clave","Significado Cl\xEDnico"],"rows":[["PaO2","80-100 mmHg","Presi\xF3n arterial de ox\xEDgeno"]]}}`;
  parts.push({ text: instruction });
  const r = await generate({ system: CINNABOT_COMPACT_PROMPT, messages: [{ role: "user", parts }], json: true, tier: "smart", maxTokens: 6e3, temperature: 0.3 });
  let data = parseJsonLoose(r.text, null);
  if (!data || typeof data !== "object")
    data = { title: title || "Apunte Transcrito con IA", subject, tags: [subject, "Fotos de Clase", "Transcripci\xF3n IA"], content: r.text || "Contenido extra\xEDdo de las fotos." };
  if (typeof data.content === "string") data.content = data.content.replace(/\\n/g, "\n");
  return data;
}
async function generateImageTask(body) {
  const prompt = str(body?.prompt, "", 400);
  const topic = str(body?.topic, "Medicina", 80);
  if (!prompt) throw new TaskError(400, "prompt is required");
  let refined = prompt;
  try {
    const r = await generate({
      messages: userMsg(`You are an expert medical illustrator (Netter, Sobotta, Guyton). Write ONE detailed English prompt for a professional medical illustration or physiological diagram.
Request: "${prompt}". Topic: "${topic}".
Anatomy: exact landmarks and proportions, realistic textures, clean studio light, neutral grey/white background, atlas standard. Physiology/curve: labeled axes, color-coded lines, clean scientific typography.
Return ONLY the English prompt, no quotes or explanations.`),
      tier: "fast",
      maxTokens: 220,
      temperature: 0.5,
      cacheKey: "img:" + hashText(prompt + topic),
      cacheTtlMs: 24 * 36e5
    });
    if (r.text.trim().length > 10) refined = r.text.trim().replace(/^["']|["']$/g, "");
  } catch {
  }
  const seed = Math.floor(Math.random() * 999999);
  return { url: `https://image.pollinations.ai/prompt/${encodeURIComponent(refined)}?width=1024&height=1024&model=flux&nologo=true&enhance=true&seed=${seed}`, prompt: refined };
}
async function fullNoteTask(body) {
  const subject = str(body?.subject, "Semiolog\xEDa", 80);
  const topic = str(body?.topic, "Focos de Auscultaci\xF3n y Soplos Card\xEDacos", 200);
  const focusArea = str(body?.focusArea, "Cl\xEDnico y Semiolog\xEDa", 120);
  const prompt = `Act\xFAa como profesor m\xE9dico senior y tutor cl\xEDnico para la Dra. Sophia Ruiz (medicina, orientaci\xF3n pedi\xE1trica).
Genera un APUNTE M\xC9DICO COMPLETO DE ALTO RENDIMIENTO (1 p\xE1gina) para la materia "${subject}", subtema "${topic}", enfoque "${focusArea}".
Debe incluir: 1) Definici\xF3n y mecanismo fisiopatol\xF3gico/molecular, 2) Semiolog\xEDa y examen f\xEDsico, 3) Manejo diagn\xF3stico y farmacol\xF3gico clave, 4) Mnemotecnia con siglas desglosadas, 5) Tabla comparativa de diferenciales o f\xE1rmacos, 6) \u{1F4A1} Perlas de examen y red flags pedi\xE1tricas.
Responde estrictamente en JSON: {"title":"${topic}","subject":"${subject}","tags":["${subject}","Cl\xEDnica"],"content":"Markdown con subt\xEDtulos y vi\xF1etas (m\xEDnimo 400 palabras)","mnemonicTitle":"...","mnemonicItems":[{"letter":"L","word":"Letra y significado cl\xEDnico"}],"comparisonTable":{"headers":["Par\xE1metro","Cuadro A","Cuadro B"],"rows":[["Fisiopatolog\xEDa","...","..."]]}}
Todo en espa\xF1ol.`;
  const r = await generate({ system: CINNABOT_SYSTEM_PROMPT, systemCompact: CINNABOT_COMPACT_PROMPT, messages: userMsg(prompt), json: true, tier: "smart", maxTokens: 4500, temperature: 0.4 });
  const note = parseJsonLoose(r.text, null) || { title: topic, subject, tags: [subject], content: r.text || "No se pudo generar el formato estructurado." };
  return { note };
}
async function enhanceNoteTask(body) {
  const title = str(body?.title, "Apunte", 200);
  const content = str(body?.content, "", 3e4);
  const action = str(body?.action, "summary", 20);
  if (!content) throw new TaskError(400, "content is required");
  const prompt = action === "mnemonic" ? `A partir de esta nota m\xE9dica titulada "${title}":
${content}

Crea 2 mnemotecnias memorables y reglas de oro cl\xEDnicas para recordar los puntos m\xE1s dif\xEDciles. Explica cada letra con claridad pedag\xF3gica en espa\xF1ol.` : action === "table" ? `A partir de esta nota m\xE9dica titulada "${title}":
${content}

Genera una tabla comparativa clara en formato Markdown con columnas clave para diferenciar diagn\xF3sticos, fases o f\xE1rmacos relacionados en espa\xF1ol.` : `Resume y estructura esta nota m\xE9dica titulada "${title}":
${content}

Incluye: 1) Definici\xF3n clave, 2) Mecanismos / Fisiopatolog\xEDa, 3) Perlas cl\xEDnicas de examen en espa\xF1ol.`;
  const r = await generate({
    system: CINNABOT_SYSTEM_PROMPT,
    systemCompact: CINNABOT_COMPACT_PROMPT,
    messages: userMsg(prompt),
    tier: "smart",
    maxTokens: 2500,
    temperature: 0.4,
    cacheKey: "enh:" + hashText(action + title + content),
    cacheTtlMs: 36e5
  });
  return { result: r.text, provider: r.provider, cached: !!r.cached };
}
async function getJson(url2) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 12e3);
  try {
    const r = await fetch(url2, { signal: ctl.signal });
    if (!r.ok) throw new Error(`NCBI respondi\xF3 ${r.status}`);
    return await r.json();
  } finally {
    clearTimeout(t);
  }
}
async function pubmedTask(params) {
  const term = str(params.term || params.query, "pediatric semiology", 200);
  const retmax = clamp(params.limit, 1, 20, 8);
  const translate = params.translate !== false && params.translate !== "false";
  let english = term;
  if (looksSpanish(term)) {
    try {
      const r = await generate({
        messages: userMsg(`Traduce este t\xE9rmino de b\xFAsqueda m\xE9dica del espa\xF1ol al ingl\xE9s \xF3ptimo para PubMed (ej: "insuficiencia cardiaca pediatrica" -> "pediatric heart failure"): "${term}". Devuelve \xDANICAMENTE los t\xE9rminos en ingl\xE9s, sin comillas.`),
        tier: "fast",
        maxTokens: 40,
        temperature: 0,
        cacheKey: "pmq:" + hashText(term.toLowerCase()),
        cacheTtlMs: 7 * 24 * 36e5
      });
      const q = r.text.trim().replace(/^["']|["'.]$/g, "");
      if (q.length > 2 && q.length < 90) english = q;
    } catch {
    }
  }
  const base2 = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils";
  const searchData = await getJson(`${base2}/esearch.fcgi?db=pubmed&term=${encodeURIComponent(english)}&retmode=json&retmax=${retmax}&sort=pub_date&tool=portal-sophia`);
  const ids = searchData?.esearchresult?.idlist || [];
  if (!ids.length) return { articles: [], total: 0, originalQuery: term, term, searchEnglishQuery: english };
  const summary = await getJson(`${base2}/esummary.fcgi?db=pubmed&id=${ids.join(",")}&retmode=json&tool=portal-sophia`);
  const result = summary?.result || {};
  const raw = ids.map((id) => {
    const it = result[id];
    if (!it) return null;
    return {
      id: `pmid-${id}`,
      pmid: id,
      title: String(it.title || "Art\xEDculo m\xE9dico sin t\xEDtulo").replace(/<[^>]+>/g, "").replace(/&lt;.*?&gt;/g, ""),
      authors: (it.authors || []).map((a) => a.name).slice(0, 3).join(", "),
      source: it.source || "Revista M\xE9dica Internacional",
      pubdate: it.pubdate || it.epubdate || "Reciente",
      doi: (it.articleids || []).find((a) => a.idtype === "doi")?.value || null,
      url: `https://pubmed.ncbi.nlm.nih.gov/${id}/`
    };
  }).filter(Boolean);
  let articles = raw;
  if (translate && raw.length) {
    try {
      const r = await generate({
        messages: userMsg(`Traduce al espa\xF1ol, con terminolog\xEDa m\xE9dica formal, estos t\xEDtulos de PubMed y resume en 1 l\xEDnea lo que aporta cada estudio.
${JSON.stringify(raw.map((a) => ({ id: a.id, title: a.title, source: a.source })))}
Responde estrictamente en JSON: [{"id":"pmid-...","titleEs":"t\xEDtulo en espa\xF1ol","clinicalSummaryEs":"resumen de 1 l\xEDnea"}]`),
        json: true,
        tier: "fast",
        maxTokens: 2200,
        temperature: 0.1,
        cacheKey: "pmt:" + hashText(ids.join(",")),
        cacheTtlMs: 7 * 24 * 36e5
      });
      const parsed = parseJsonLoose(r.text, []);
      const list2 = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.articles) ? parsed.articles : Object.values(parsed || {}).find(Array.isArray) || [];
      const map = new Map(list2.map((t) => [t.id, t]));
      articles = raw.map((a) => {
        const t = map.get(a.id);
        return { ...a, originalTitle: a.title, title: t?.titleEs || a.title, clinicalSummary: t?.clinicalSummaryEs || void 0, isTranslated: !!t?.titleEs };
      });
    } catch (err) {
      console.warn("No se pudo traducir los t\xEDtulos de PubMed:", err.message);
    }
  }
  return { articles, total: searchData?.esearchresult?.count || articles.length, term, searchEnglishQuery: english };
}
function dataUrlBytes(d) {
  const m = /^data:([^;,]+)(?:;[^,]*)?;base64,(.*)$/s.exec(d || "");
  if (!m) throw new TaskError(400, "Audio inv\xE1lido");
  const bin = typeof atob === "function" ? atob(m[2]) : Buffer.from(m[2], "base64").toString("binary");
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return { bytes, mime: m[1] };
}
function esRuidoDeWhisper(texto, pista = "") {
  const t = normWh(texto);
  if (t.length < 2) return true;
  if (/^(gracias( por ver( el video)?)?|subtitulos.*|suscribete.*|musica|nos vemos|hasta la proxima|.*amara org.*)$/.test(t) || /^\[.*\]$/.test(texto.trim())) return true;
  const p2 = normWh(pista);
  if (!p2) return false;
  if (p2.startsWith(t) || t.startsWith(p2)) return true;
  const tw = t.split(" ");
  const pw = new Set(p2.split(" "));
  return tw.length <= 8 && tw.filter((w) => pw.has(w)).length / tw.length >= 0.8;
}
async function voiceTranscribeTask(body) {
  const audio = typeof body?.audio === "string" ? body.audio : "";
  if (audio.length < 200) throw new TaskError(400, "No lleg\xF3 audio");
  if (audio.length > 8e6) throw new TaskError(413, "El audio es demasiado largo (m\xE1ximo ~2 minutos)");
  const { bytes, mime } = dataUrlBytes(audio);
  const prompt = str(body?.prompt, "", 600) || "Conversaci\xF3n de estudio de medicina en espa\xF1ol: linfocitos, quimiocinas, ganglio, receptores, citoquinas.";
  const r = await transcribeAudio(bytes, mime, { language: "es", prompt });
  return { text: esRuidoDeWhisper(r.text, prompt) ? "" : r.text };
}
async function voiceChatTask(body) {
  const { messages, topic = "Medicina" } = body || {};
  if (!Array.isArray(messages) || !messages.length) throw new TaskError(400, "messages array is required");
  const sys = VOICE_PROMPT + `
Tema actual: ${str(topic, "Medicina", 160)}`;
  const r = await generate({
    system: sys,
    systemCompact: sys,
    messages: buildChatMessages(messages.slice(-10)),
    tier: "fast",
    // en voz manda la rapidez: con pantalla van primero los Gemini Lite (leen bien y responden en segundos)
    // Con captura de pantalla o pregunta de explicar → Haiku; si es simple → Groq (gratis). Groq no ve imágenes: con captura se lo salta.
    prefer: pickBrain({ text: lastUserText(messages), attachment: hasAttachment(messages) }).prefer,
    reasoning: "low",
    maxTokens: 450,
    temperature: 0.6,
    timeoutMs: 12e3
  });
  let image;
  const raw = (r.text || "").replace(/^\s*\**IMAGEN\**\s*:\s*(.+)$/gim, (_m, spec) => {
    const [q, cap = ""] = spec.split("|").map((x) => x.trim());
    if (!image && q) image = { query: q.slice(0, 80), caption: cap.slice(0, 120) };
    return "";
  });
  const clean = raw.replace(/[*_#`>|]/g, "").replace(/^\s*[-•]\s+/gm, "").replace(/\n{2,}/g, "\n").trim();
  return { text: clean || (image ? "Te dejo una imagen en pantalla." : "Perd\xF3n, no alcanc\xE9 a responder. \xBFMe lo repites?"), image, model: r.model, provider: r.provider };
}
async function voiceSpeakTask(body) {
  const text = pronunciar(str(body?.text, "", 1800));
  if (!text.trim()) throw new TaskError(400, "Falta el texto");
  return synthesizeSpeech(text, str(body?.voice, "Leda", 40), str(body?.style, "", 300), Number(body?.slot) || 0, str(body?.dgVoice, "", 30).toLowerCase(), body?.deepgram !== false);
}
var TaskError, hashText, clamp, str, dataUrlToInline, HISTORY_LIMIT, OLD_DOC_CHARS, LAST_DOC_CHARS, userMsg, sinTildes2, NEEDS_HAIKU, lastUserText, hasAttachment, looksSpanish, normWh, pronunciar;
var init_tasks = __esm({
  "src/shared/ai/tasks.ts"() {
    init_ai();
    init_memoriaSophia();
    init_prompts();
    init_vozPrompts();
    init_vozPrompts();
    TaskError = class extends Error {
      constructor(status, message) {
        super(message);
        this.status = status;
      }
    };
    hashText = (s4) => {
      let h1 = 5381;
      let h2 = 52711;
      for (let i = 0; i < s4.length; i++) {
        const c = s4.charCodeAt(i);
        h1 = h1 * 33 ^ c;
        h2 = h2 * 33 ^ c;
      }
      return (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36) + s4.length.toString(36);
    };
    clamp = (n, min, max, def) => {
      const v = Number(n);
      return Number.isFinite(v) ? Math.min(max, Math.max(min, Math.floor(v))) : def;
    };
    str = (v, def = "", max = 4e3) => typeof v === "string" && v.trim() ? v.trim().slice(0, max) : def;
    dataUrlToInline = (raw, fallbackMime = "image/jpeg") => {
      const m = raw.match(/^data:([a-zA-Z0-9/+.\-_]+)(?:;[^,]*)?;base64,([\s\S]+)$/);
      return m ? { mime: m[1], data: m[2] } : { mime: fallbackMime, data: raw };
    };
    HISTORY_LIMIT = 14;
    OLD_DOC_CHARS = 3e3;
    LAST_DOC_CHARS = 6e4;
    userMsg = (text) => [{ role: "user", parts: [{ text }] }];
    sinTildes2 = (t) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    NEEDS_HAIKU = /\b(explica\w*|por ?que|mecanismo\w*|fisiopat\w*|patogen\w*|como (funciona|se produce|actua|se forma|se regula|ocurre)|compar\w*|diferencia\w*|relacion\w*|esquema\w*|diagrama\w*|muestra\w*|imagen\w*|caso clinico|casos clinicos|diagnostico diferencial|algoritmo|paso a paso|resum\w*|integr\w*|analiz\w*|desarroll\w*|en detalle|profundiz\w*|interpret\w*|razona\w*|justifica\w*)\b/;
    lastUserText = (msgs) => {
      const u = [...msgs].reverse().find((m) => m?.role !== "assistant");
      return String(u?.content || "");
    };
    hasAttachment = (msgs) => {
      const u = [...msgs].reverse().find((m) => m?.role !== "assistant") || {};
      return !!(u.imageBase64 || u.pdfBase64 || u.fileBase64 || u.fileName || u.extractedText || Array.isArray(u.attachments) && u.attachments.length);
    };
    looksSpanish = (t) => /[áéíóúñ¿¡]/i.test(t) || /\b(de|del|la|el|los|las|en|con|para|por|y|una?|que|pediatri[ac]|ni[ñn]os?|enfermedad|tratamiento|diagn[oó]stico)\b/i.test(t);
    normWh = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9ñ ]+/g, " ").replace(/\s+/g, " ").trim();
    pronunciar = (t) => t.replace(/\bSo(?:ph|f)[ií]a\b/g, "Sof\xEDa").replace(/\bSO(?:PH|F)[IÍ]A\b/g, "SOF\xCDA");
  }
});

// src/shared/library.ts
function guessLang(text) {
  const t = (text || "").slice(0, 1200);
  if (t.length < 20) return "other";
  const es = (t.match(ES_WORDS) || []).length + (/[áéíóúñ¿¡]/i.test(t) ? 3 : 0);
  const en = (t.match(EN_WORDS) || []).length;
  if (es === 0 && en === 0) return "other";
  return es >= en ? "es" : "en";
}
async function fetchWithTimeout(url2, ms = 12e3) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    return await fetch(url2, { signal: ctl.signal, headers: { Accept: "application/json, application/xml, text/xml, */*" } });
  } catch (e) {
    if (e?.name === "AbortError") throw new TaskError(504, "La biblioteca tard\xF3 demasiado en responder. Intenta de nuevo.");
    throw new TaskError(502, "No se pudo conectar con la biblioteca p\xFAblica. Revisa tu internet.");
  } finally {
    clearTimeout(timer);
  }
}
function cached(key) {
  const hit = cache3.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.v;
  if (hit) cache3.delete(key);
  return null;
}
function remember(key, v) {
  if (cache3.size > 200) cache3.delete(cache3.keys().next().value);
  cache3.set(key, { at: Date.now(), v });
}
async function translateQuery(q, to) {
  try {
    const r = await generate({
      messages: userMsg2(
        to === "es" ? `Traduce este t\xE9rmino de b\xFAsqueda m\xE9dica al espa\xF1ol usando terminolog\xEDa m\xE9dica habitual: "${q}". Devuelve \xDANICAMENTE los t\xE9rminos en espa\xF1ol, sin comillas ni explicaci\xF3n.` : `Traduce este t\xE9rmino de b\xFAsqueda m\xE9dica al ingl\xE9s \xF3ptimo para PubMed: "${q}". Devuelve \xDANICAMENTE los t\xE9rminos en ingl\xE9s, sin comillas ni explicaci\xF3n.`
      ),
      tier: "fast",
      maxTokens: 40,
      temperature: 0,
      cacheKey: `libq:${to}:${hashText(q.toLowerCase())}`,
      cacheTtlMs: 7 * 24 * 36e5
    });
    const out = r.text.trim().replace(/^["'“]|["'”.]$/g, "");
    return out.length > 1 && out.length < 100 ? out : q;
  } catch {
    return q;
  }
}
function epmcQuery(q, lang, openAccess) {
  const clean = q.replace(/[()"]/g, " ").replace(/\s+/g, " ").trim();
  const parts = [`(${clean})`, "(SRC:MED OR SRC:PMC)"];
  if (lang === "es") parts.push("LANG:spa");
  if (lang === "en") parts.push("LANG:eng");
  if (openAccess) parts.push("OPEN_ACCESS:y");
  return parts.join(" AND ");
}
function mapEpmc(r) {
  const title = stripTags(r.title || "");
  if (!title) return null;
  const abstract = stripTags(r.abstractText || "");
  const rawLang = String(r.language || "").toLowerCase();
  const byField = rawLang === "spa" || rawLang === "es" ? "es" : rawLang === "eng" || rawLang === "en" ? "en" : "other";
  const byText = abstract ? guessLang(abstract) : "other";
  const language = byText !== "other" ? byText : byField !== "other" ? byField : guessLang(title);
  const ft = r.fullTextUrlList?.fullTextUrl || [];
  const pick = (style) => ft.find((u) => u.documentStyle === style && /free|open/i.test(u.availability || "free"))?.url || ft.find((u) => u.documentStyle === style)?.url;
  const source = String(r.source || "MED");
  const id = String(r.id || r.pmid || r.pmcid || "");
  const isOA = r.isOpenAccess === "Y" || r.inEPMC === "Y";
  return {
    id: `epmc-${source}-${id}`,
    source: "epmc",
    title,
    authors: stripTags(r.authorString || "").replace(/\.$/, ""),
    journal: stripTags(r.journalTitle || r.journalInfo?.journal?.title || ""),
    year: String(r.pubYear || r.journalInfo?.yearOfPublication || ""),
    abstract,
    language,
    isOpenAccess: !!isOA,
    url: `https://europepmc.org/article/${source}/${id}`,
    fullTextUrl: pick("html") || pick("doi") || (r.pmcid ? `https://europepmc.org/article/PMC/${r.pmcid}` : void 0),
    pdfUrl: pick("pdf") || (r.pmcid && isOA ? `https://europepmc.org/backend/ptpmcrender.fcgi?accid=${r.pmcid}&blobtype=pdf` : void 0),
    doi: r.doi || void 0,
    pmid: r.pmid || (source === "MED" ? id : void 0),
    citedBy: typeof r.citedByCount === "number" ? r.citedByCount : void 0,
    types: (r.pubTypeList?.pubType || []).slice(0, 3).map((t) => String(t))
  };
}
async function searchEpmc(p2) {
  const sortParam = p2.sort === "date" ? "&sort=" + encodeURIComponent("P_PDATE_D desc") : p2.sort === "cited" ? "&sort=" + encodeURIComponent("CITED desc") : "";
  const url2 = `${EPMC}/search?query=${encodeURIComponent(epmcQuery(p2.query, p2.lang, p2.openAccess))}&format=json&resultType=core&pageSize=${p2.limit}&page=${p2.page}${sortParam}`;
  const res = await fetchWithTimeout(url2);
  if (!res.ok) throw new TaskError(502, `Europe PMC respondi\xF3 ${res.status}`);
  const data = await res.json();
  const items = (data?.resultList?.result || []).map(mapEpmc).filter(Boolean);
  return { items, total: Number(data?.hitCount) || items.length };
}
async function fetchAbstractByPmid(pmid) {
  if (!/^\d{1,9}$/.test(pmid)) return null;
  const url2 = `${EPMC}/search?query=${encodeURIComponent(`EXT_ID:${pmid} AND SRC:MED`)}&format=json&resultType=core&pageSize=1`;
  const res = await fetchWithTimeout(url2);
  if (!res.ok) return null;
  const data = await res.json();
  const r = data?.resultList?.result?.[0];
  return r ? mapEpmc(r) : null;
}
function parseMedlinePlus(xml, language) {
  const total = Number(/<count>(\d+)<\/count>/.exec(xml)?.[1]) || 0;
  const items = [];
  const docRe = /<document\b([^>]*)>([\s\S]*?)<\/document>/g;
  let m;
  while (m = docRe.exec(xml)) {
    const attrs = m[1];
    const body = m[2];
    const url2 = /url="([^"]+)"/.exec(attrs)?.[1];
    const content = (name) => {
      const c = new RegExp(`<content\\s+name="${name}"[^>]*>([\\s\\S]*?)</content>`, "i").exec(body);
      return c ? stripTags(c[1]) : "";
    };
    const title = content("title");
    if (!url2 || !title) continue;
    const full = content("FullSummary") || content("snippet");
    items.push({
      id: `mplus-${hashText(url2)}`,
      source: "medlineplus",
      title,
      authors: content("organizationName") || "MedlinePlus (NIH / Biblioteca Nacional de Medicina de EE. UU.)",
      journal: "MedlinePlus",
      year: "",
      abstract: full,
      language,
      isOpenAccess: true,
      url: decodeEntities(url2),
      types: ["Tema de salud"],
      organization: content("organizationName") || void 0
    });
  }
  return { items, total: total || items.length };
}
async function searchMedlinePlus(p2) {
  const language = p2.lang === "en" ? "en" : "es";
  const db = language === "es" ? "healthTopicsSpanish" : "healthTopics";
  const url2 = `${MPLUS}?db=${db}&term=${encodeURIComponent(p2.query)}&retmax=${p2.limit}&retstart=${(p2.page - 1) * p2.limit}&rettype=brief&tool=portal-sophia`;
  const res = await fetchWithTimeout(url2);
  if (!res.ok) throw new TaskError(502, `MedlinePlus respondi\xF3 ${res.status}`);
  return parseMedlinePlus(await res.text(), language);
}
async function libraryTask(params) {
  const source = params.source === "medlineplus" ? "medlineplus" : "epmc";
  const query = String(params.query ?? "").trim().slice(0, 160);
  if (!query) throw new TaskError(400, "Escribe qu\xE9 quieres buscar.");
  const lang = params.lang === "en" || params.lang === "all" ? params.lang : "es";
  const openAccess = bool(params.openAccess);
  const sort = params.sort === "date" || params.sort === "cited" ? params.sort : "relevance";
  const page = num2(params.page, 1, 1, 50);
  const limit = num2(params.limit, 10, 1, 25);
  const doTranslate = bool(params.translateQuery, true);
  const key = ["lib", source, query.toLowerCase(), lang, openAccess, sort, page, limit].join("|");
  const hit = cached(key);
  if (hit) return { ...hit, fromCache: true };
  let usedQuery = query;
  let translatedQuery;
  if (doTranslate) {
    const qIsEs = looksSpanishQuery(query);
    const wants = source === "medlineplus" ? lang === "en" ? "en" : "es" : lang === "es" ? "es" : lang === "en" ? "en" : null;
    if (wants === "es" && !qIsEs) usedQuery = await translateQuery(query, "es");
    else if (wants === "en" && qIsEs) usedQuery = await translateQuery(query, "en");
    if (usedQuery !== query) translatedQuery = usedQuery;
  }
  const r = source === "medlineplus" ? await searchMedlinePlus({ query: usedQuery, lang, limit, page }) : await searchEpmc({ query: usedQuery, lang, openAccess, sort, page, limit });
  const out = {
    items: r.items,
    total: r.total,
    source,
    query,
    usedQuery,
    translatedQuery,
    lang,
    page,
    englishCount: r.items.filter((i) => i.language === "en").length
  };
  remember(key, out);
  return out;
}
async function summarizeLibraryTask(body) {
  const title = String(body?.title ?? "").slice(0, 400);
  let text = String(body?.abstract ?? "").trim().slice(0, 7e3);
  let language = String(body?.language ?? "");
  if (!text && body?.pmid) {
    const fetched = await fetchAbstractByPmid(String(body.pmid));
    if (fetched?.abstract) {
      text = fetched.abstract.slice(0, 7e3);
      language = fetched.language;
    }
  }
  if (text.length < 60)
    throw new TaskError(422, "Este resultado no trae resumen p\xFAblico para resumir. \xC1brelo en su sitio original para leerlo completo.");
  const isEnglish = (language || guessLang(text)) === "en";
  const prompt = `Eres tutor de medicina. A partir \xDANICAMENTE del texto dado (no inventes datos, cifras ni conclusiones que no est\xE9n), prepara un resumen en espa\xF1ol claro para una estudiante de medicina.
${isEnglish ? "El texto est\xE1 en ingl\xE9s: trad\xFAcelo con terminolog\xEDa m\xE9dica formal en espa\xF1ol.\n" : ""}T\xEDtulo: ${title}
Texto:
"""
${text}
"""
Responde estrictamente en JSON con esta forma:
{"titleEs":"t\xEDtulo en espa\xF1ol","summary":"resumen de 2 a 4 frases","keyPoints":["3 a 5 puntos clave breves"],"clinicalRelevance":"1-2 frases de por qu\xE9 importa en la pr\xE1ctica cl\xEDnica o el estudio","evidence":"tipo de estudio y nivel de evidencia si se deduce del texto; si no, 'No especificado en el resumen'"}`;
  const r = await generate({
    messages: userMsg2(prompt),
    json: true,
    tier: "fast",
    reasoning: "low",
    maxTokens: 1100,
    temperature: 0.2,
    cacheKey: "libsum:" + hashText(title + text),
    cacheTtlMs: 14 * 24 * 36e5
  });
  const parsed = parseJsonLoose(r.text, null);
  if (!parsed || typeof parsed !== "object" || !parsed.summary) throw new TaskError(502, "La IA no devolvi\xF3 un resumen v\xE1lido. Intenta de nuevo.");
  const summary = {
    titleEs: String(parsed.titleEs || title).slice(0, 300),
    summary: String(parsed.summary).slice(0, 1500),
    keyPoints: (Array.isArray(parsed.keyPoints) ? parsed.keyPoints : []).map((k) => String(k).slice(0, 300)).slice(0, 6),
    clinicalRelevance: String(parsed.clinicalRelevance || "").slice(0, 600),
    evidence: String(parsed.evidence || "No especificado en el resumen").slice(0, 300)
  };
  return { summary, translated: isEnglish, provider: r.provider, cached: !!r.cached };
}
var EPMC, MPLUS, num2, bool, ENTITIES, decodeEntities, stripTags, ES_WORDS, EN_WORDS, ES_MARKER, looksSpanishQuery, userMsg2, cache3, CACHE_MS;
var init_library = __esm({
  "src/shared/library.ts"() {
    init_ai();
    init_tasks();
    EPMC = "https://www.ebi.ac.uk/europepmc/webservices/rest";
    MPLUS = "https://wsearch.nlm.nih.gov/ws/query";
    num2 = (v, def, min, max) => {
      const n = Number(v);
      return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.floor(n))) : def;
    };
    bool = (v, def = false) => v === void 0 || v === null || v === "" ? def : v === true || v === "true" || v === "1" || v === 1;
    ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "\u2013", mdash: "\u2014", rsquo: "\u2019", lsquo: "\u2018", ldquo: "\u201C", rdquo: "\u201D", hellip: "\u2026" };
    decodeEntities = (s4) => s4.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10))).replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m);
    stripTags = (s4) => {
      const once = (x) => decodeEntities(x.replace(/<\/(p|li|h\d|div|br)>/gi, " ").replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, " "));
      let out = once(String(s4 || ""));
      if (/<\/?[a-z][^>]*>/i.test(out)) out = once(out);
      return out.replace(/\s+/g, " ").trim();
    };
    ES_WORDS = /\b(de|del|la|el|los|las|en|con|para|por|una?|que|se|su|sus|al|como|más|entre|sobre|fue|han|pacientes?|estudio|enfermedad|tratamiento|diagn[oó]stico|resultados|conclusiones|objetivo|ni[ñn]os?)\b/gi;
    EN_WORDS = /\b(the|of|and|in|to|with|for|was|were|is|are|that|this|from|by|on|an|patients?|study|disease|treatment|results|conclusions?|background|objective|methods?|children)\b/gi;
    ES_MARKER = /[áéíóúñ¿¡]|\b(de|del|la|el|los|las|en|con|para|por|y|una?|que|pediatr[ií]a|ni[ñn]os?|enfermedad|tratamiento|diagn[oó]stico|s[ií]ndrome|insuficiencia|infecci[oó]n|cardiopat[ií]a)\b/i;
    looksSpanishQuery = (t) => ES_MARKER.test(t);
    userMsg2 = (text) => [{ role: "user", parts: [{ text }] }];
    cache3 = /* @__PURE__ */ new Map();
    CACHE_MS = 30 * 6e4;
  }
});

// src/shared/bibliotecaFicha.ts
function queProcesar(d, docs) {
  if (esWord(d)) {
    const pdf = d.pdf ? docs.find((x) => x.id === d.pdf) : null;
    return pdf ? { usar: pdf } : { omitir: "\xC1brelo una vez en la biblioteca para pasarlo a PDF y Cinnabot lo leer\xE1." };
  }
  if (d.size > MAX_PROCESAR) return { omitir: `Pesa ${(d.size / 1e6).toFixed(0)} MB: Cinnabot lee hasta ${MAX_PROCESAR / 1e6} MB.` };
  if (d.tipo === "application/pdf" || d.tipo.startsWith("image/") || TEXTO.test(d.tipo)) return { usar: d };
  return { omitir: "Cinnabot todav\xEDa no lee este tipo de archivo (s\xED PDF, Word, im\xE1genes y texto)." };
}
async function procesarDocumento(id) {
  const docs = await listDocs();
  const d = docs.find((x) => x.id === id);
  if (!d) return { meta: null, omitido: "Ese documento ya no est\xE1." };
  const q = queProcesar(d, docs);
  if ("omitir" in q) return { meta: await marcarDoc(id, { estado: "omitido", nota: q.omitir, procesado: (/* @__PURE__ */ new Date()).toISOString() }), omitido: q.omitir };
  try {
    const leido = await readDocument(q.usar.id);
    if (!leido) throw new Error("No pude leer el archivo.");
    const parts = [];
    if (TEXTO.test(q.usar.tipo)) parts.push({ text: `Documento \xAB${d.nombre}\xBB:

${new TextDecoder().decode(leido.bytes).slice(0, 8e4)}` });
    else {
      let bin = "";
      for (let i = 0; i < leido.bytes.length; i += 32768) bin += String.fromCharCode(...leido.bytes.subarray(i, i + 32768));
      parts.push({ text: `Documento \xAB${d.nombre}\xBB${d.materia ? ` (materia: ${d.materia})` : ""}:` }, { inline: { mime: q.usar.tipo === "application/pdf" ? "application/pdf" : q.usar.tipo, data: btoa(bin) } });
    }
    if (d.materia) parts.push({ text: `La materia ya est\xE1 elegida: ${d.materia}.` });
    const r = await generate({ system: PROMPT_FICHA, messages: [{ role: "user", parts }], json: true, tier: "smart", maxTokens: 5e3, temperature: 0.3, prefer: "gemini", timeoutMs: 9e4 });
    const j = parseJsonLoose(r.text, {});
    const ficha = {
      id,
      materia: str4(d.materia || j.materia, 60),
      temas: (Array.isArray(j.temas) ? j.temas : []).map((t) => str4(t, 50)).filter(Boolean).slice(0, 8),
      resumen: str4(j.resumen, 600),
      resumenLargo: str4(j.resumenLargo, 6e3),
      conceptos: (Array.isArray(j.conceptos) ? j.conceptos : []).map((c) => ({ t: str4(c?.t ?? c?.termino, 80), idea: str4(c?.idea, 300) })).filter((c) => c.t).slice(0, 14),
      flashcards: (Array.isArray(j.flashcards) ? j.flashcards : []).map((c) => ({ f: str4(c?.f ?? c?.frente ?? c?.pregunta, 300), a: str4(c?.a ?? c?.respuesta, 500) })).filter((c) => c.f && c.a).slice(0, 20),
      esBanco: !!j.esBanco,
      ia: r.provider,
      fecha: (/* @__PURE__ */ new Date()).toISOString()
    };
    if (!ficha.resumen && !ficha.conceptos.length) throw new Error("La IA no devolvi\xF3 una ficha.");
    await guardarFichaBlob(id, ficha);
    const meta = await marcarDoc(id, {
      estado: "listo",
      procesado: ficha.fecha,
      nota: void 0,
      temas: ficha.temas,
      claves: ficha.conceptos.map((c) => c.t).slice(0, 12),
      esBanco: ficha.esBanco || void 0,
      materia: d.materia || ficha.materia || void 0,
      resumen: d.resumen || ficha.resumen
    });
    return { meta, ficha };
  } catch (e) {
    await marcarDoc(id, { estado: "error", nota: str4(e?.message || e, 200), procesado: (/* @__PURE__ */ new Date()).toISOString() }).catch(() => null);
    throw e;
  }
}
async function leerFicha(id) {
  const d = await getDocMeta(id);
  if (!d) return null;
  return leerFichaBlob(id);
}
function textoFicha(d, f) {
  const l = [`\u2728 **Ya le\xED \xAB${d.nombre}\xBB**${f.materia ? ` \xB7 ${f.materia}` : ""}`, `> ${f.resumen.replace(/\n+/g, " ")}`];
  if (f.temas.length) l.push(`**Temas:** ${f.temas.join(" \xB7 ")}`);
  if (f.flashcards.length) l.push(`\u{1F0CF} Arm\xE9 ${f.flashcards.length} flashcards${f.esBanco ? " \xB7 \u2753 parece un banco de preguntas: s\xFAbelo a la secci\xF3n Preguntas" : ""}.`);
  return l.join("\n");
}
var MAX_PROCESAR, TEXTO, str4, PROMPT_FICHA;
var init_bibliotecaFicha = __esm({
  "src/shared/bibliotecaFicha.ts"() {
    init_ai();
    init_biblioteca();
    MAX_PROCESAR = 15e6;
    TEXTO = /^(text\/|application\/(json|xml))|markdown/;
    str4 = (v, n) => String(v ?? "").trim().slice(0, n);
    PROMPT_FICHA = `Eres Cinnabot, tutor de medicina de Sophia. Lee COMPLETO este documento de su biblioteca y arma su ficha de estudio. No inventes nada que el documento no diga.

Responde SOLO con JSON:
{
 "materia": "la materia de medicina a la que pertenece (ej. Fisiolog\xEDa, Farmacolog\xEDa, Inmunolog\xEDa). Si te doy una, resp\xE9tala.",
 "temas": ["3 a 8 temas concretos que trata, cortos"],
 "resumen": "2 o 3 oraciones: qu\xE9 es el documento y de qu\xE9 trata",
 "resumenLargo": "resumen de estudio en markdown (150\u2013350 palabras): ## secciones cortas, vi\xF1etas, lo que m\xE1s preguntan en las pruebas y una \xAB\u{1F4A1} Perla cl\xEDnica\xBB si aplica",
 "conceptos": [{"t": "t\xE9rmino o concepto clave", "idea": "qu\xE9 es o por qu\xE9 importa, en 1 oraci\xF3n"}],
 "flashcards": [{"f": "pregunta corta de repaso", "a": "respuesta corta y precisa"}],
 "esBanco": true si el documento es principalmente un banco o examen de preguntas de alternativas
}
Entre 5 y 12 conceptos y entre 8 y 15 flashcards, sacados del documento. Todo en espa\xF1ol.`;
  }
});

// src/shared/semestreEstudio.ts
async function cargarEstudio() {
  const d = (await readDoc(ESTUDIO_DOC))?.data;
  return d && typeof d === "object" ? d : {};
}
function docsDelExamen(docs, materia, ex) {
  const mat = nrm4(materia.nombre);
  const temas = palabras(ex.temas || "");
  return docs.filter((d) => !d.desde && d.estado === "listo").map((d) => {
    const m = nrm4(d.materia || "");
    const t = nrm4([...d.temas || [], ...d.claves || [], d.nombre, d.resumen || ""].join(" "));
    let s4 = 0;
    if (m && (m === mat || m.includes(mat) || mat.includes(m))) s4 += 10;
    if (t.includes(mat)) s4 += 4;
    for (const w of temas) if (t.includes(w)) s4 += 3;
    return { d, s: s4 };
  }).filter((x) => x.s >= 4).sort((a, b) => b.s - a.s || b.d.creado.localeCompare(a.d.creado)).slice(0, 5).map((x) => x.d);
}
async function prepararExamen(evalId, hoy, o = {}) {
  const sem = o.sem || (await cargarSemestre()).sem;
  const estudio = o.estudio || await cargarEstudio();
  const ex = sem.evaluaciones.find((e) => e.id === evalId);
  const materia = ex && sem.materias.find((m) => m.id === ex.materiaId);
  const prev = estudio[evalId] || { dias: [], preguntas: 0, fuentes: [], actualizado: "" };
  if (!ex || !materia || !ex.fecha) return prev;
  const primera = !prev.guia;
  const faltan = diasEntre(hoy, ex.fecha);
  try {
    const docs = docsDelExamen(await listDocs().catch(() => []), materia, ex);
    const fichas = (await Promise.all(docs.map((d) => leerFicha(d.id).then((f) => f ? { d, f } : null).catch(() => null)))).filter(Boolean);
    let material2 = fichas.map(({ d, f }) => `[${d.nombre}]
${f.resumenLargo || f.resumen}
Conceptos: ${f.conceptos.map((c) => `${c.t}: ${c.idea}`).join(" \xB7 ")}`).join("\n\n").slice(0, 14e3);
    const fuentes = fichas.map(({ d }) => `biblioteca: ${d.nombre}`);
    if (!material2) {
      const r2 = await libraryTask({ query: `${materia.nombre} ${ex.temas || ""}`.trim().slice(0, 150), lang: "all" }).catch(() => null);
      const items = (r2?.items || []).filter((i) => i.abstract).slice(0, 5);
      if (items.length) {
        material2 = items.map((i) => `[${i.title} (${i.year})]
${i.abstract.slice(0, 1800)}`).join("\n\n");
        fuentes.push(...items.slice(0, 3).map((i) => `Europe PMC: ${i.title.slice(0, 80)}`));
      } else fuentes.push("conocimiento general de Cinnabot");
    }
    let banco = prev.bancoId ? await cargarBanco(prev.bancoId).catch(() => null) : null;
    const ya = (banco?.preguntas || []).map((q) => `- ${q.q.slice(0, 140)}`).slice(-40).join("\n");
    const cuantas = primera ? 8 : 5;
    const r = await generate({
      system: PROMPT_ESTUDIO,
      messages: [
        {
          role: "user",
          parts: [
            {
              text: `EXAMEN: ${ex.titulo} de ${materia.nombre} (${ex.peso} % de la nota), el ${ex.fecha} (faltan ${faltan} d\xEDas).
` + (ex.temas ? `ENTRA: ${ex.temas}
` : "") + (primera ? `Arma la "guia" con un plan para los ${faltan + 1} d\xEDas que quedan.
` : `No hace falta gu\xEDa.
`) + `Haz ${cuantas} preguntas nuevas.

` + (material2 ? `[MATERIAL]
${material2}
[FIN DEL MATERIAL]

` : "") + (ya ? `[PREGUNTAS QUE YA TIENE]
${ya}
` : "")
            }
          ]
        }
      ],
      json: true,
      tier: "smart",
      prefer: "gemini",
      maxTokens: 6e3,
      temperature: 0.5,
      timeoutMs: 45e3
    });
    const j = parseJsonLoose(r.text || "", {});
    const nuevas = (Array.isArray(j?.preguntas) ? j.preguntas : []).map((x, i) => normalizarPregunta({ ...x, t: x.t || materia.nombre, flag: void 0 }, i + 1)).filter((x) => !!x && x.c.length > 0).map((q) => ({ ...q, flag: void 0 }));
    if (!nuevas.length) throw new Error("La IA no devolvi\xF3 preguntas.");
    if (!banco) {
      const ahora = (/* @__PURE__ */ new Date()).toISOString();
      banco = { id: `prep-${evalId}`, titulo: `\u{1F4C5} Prep: ${ex.titulo} \xB7 ${materia.nombre}`, materia: materia.nombre, icono: materia.icono || "\u{1F4C5}", preguntas: [], estado: "publicado", origen: "ia", creado: ahora, actualizado: ahora };
    }
    banco.preguntas = [...banco.preguntas, ...nuevas];
    banco.titulo = `\u{1F4C5} Prep: ${ex.titulo} \xB7 ${materia.nombre}`;
    await guardarBanco(banco);
    const hecho = {
      bancoId: banco.id,
      guia: primera ? String(j?.guia || "").slice(0, 8e3) || prev.guia : prev.guia,
      dias: [.../* @__PURE__ */ new Set([...prev.dias, hoy])].slice(-14),
      preguntas: banco.preguntas.length,
      fuentes: [.../* @__PURE__ */ new Set([...fuentes, ...prev.fuentes])].slice(0, 8),
      actualizado: (/* @__PURE__ */ new Date()).toISOString()
    };
    await guardarEstudio(evalId, hecho);
    return hecho;
  } catch (e) {
    const fallo = { ...prev, error: String(e?.message || e).slice(0, 200), actualizado: (/* @__PURE__ */ new Date()).toISOString() };
    await guardarEstudio(evalId, fallo).catch(() => {
    });
    return fallo;
  }
}
async function guardarEstudio(evalId, e) {
  const todo = await cargarEstudio();
  todo[evalId] = e;
  await writeDoc(ESTUDIO_DOC, todo);
}
async function prepararExamenTask(body) {
  const evalId = String(body?.evalId || "").slice(0, 40);
  if (!evalId) throw Object.assign(new Error("Falta el examen."), { status: 400 });
  const hoy = /^\d{4}-\d{2}-\d{2}$/.test(String(body?.hoy)) ? String(body.hoy) : localNow().date;
  const r = await prepararExamen(evalId, hoy);
  if (r.error && !r.dias.includes(hoy)) throw Object.assign(new Error(r.error), { status: 502 });
  return r;
}
var nrm4, palabras, PROMPT_ESTUDIO;
var init_semestreEstudio = __esm({
  "src/shared/semestreEstudio.ts"() {
    init_ai();
    init_biblioteca();
    init_bibliotecaFicha();
    init_cuadernos();
    init_library();
    init_preguntas();
    init_search();
    init_sophiaData();
    init_semestre();
    nrm4 = (s4) => normalize(s4 || "").replace(/[^a-z0-9ñ ]+/g, " ").replace(/\s+/g, " ").trim();
    palabras = (s4) => nrm4(s4).split(" ").filter((w) => w.length > 3);
    PROMPT_ESTUDIO = `Eres Cinnabot, tutor de medicina de Sophia. Prepara material para un examen que se viene.
Devuelve SOLO JSON:
{"guia": "markdown corto: qu\xE9 entra, lo m\xE1s preguntable y un plan d\xEDa a d\xEDa hasta el examen (si te lo piden)",
 "preguntas": [{"q": "enunciado (de preferencia caso cl\xEDnico corto)", "o": ["A", "B", "C", "D"], "c": [\xEDndice correcta], "t": "tema", "p": "pista que no regala la respuesta", "b": "dato clave", "m": "por qu\xE9 es la correcta y por qu\xE9 no las otras"}]}
Reglas:
- Preguntas de opci\xF3n m\xFAltiple con 4 alternativas y UNA correcta, nivel universitario de medicina, en espa\xF1ol.
- Basa las preguntas en el MATERIAL si lo hay; si no alcanza, completa con conocimiento m\xE9dico s\xF3lido (sin inventar datos raros).
- No repitas las preguntas que ya tiene. Var\xEDa los temas y prioriza lo que m\xE1s se pregunta.
- "guia" solo si te la piden; si no, devuelve "guia": "".`;
  }
});

// netlify/edge-src/ai.ts
init_ai();
init_tasks();

// src/shared/ai/clase.ts
init_ai();
init_tasks();

// src/shared/esquema.ts
var ESQUEMA_PROMPT = `Arma un ESQUEMA visual para estudiar medicina. Responde SOLO JSON v\xE1lido, sin texto extra:
{"titulo": "corto", "flujo": ["paso 1", "paso 2", "..."], "bloques": [{"titulo": "\u2026", "puntos": ["\u2026", "\u2026"]}], "nota": "una l\xEDnea clave (opcional)"}
- "flujo": solo si hay una secuencia o mecanismo (2 a 7 pasos de pocas palabras); si no, [].
- "bloques": 2 a 6 cajas con 2 a 5 puntos cortos cada una (m\xE1x. 12 palabras por punto).
- Espa\xF1ol, contenido correcto y \xFAtil para estudiar.`;
var escH = (t) => String(t || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
function htmlEsquema(e, o = {}) {
  const colores = ["#7c3aed", "#0ea5e9", "#ec4899", "#10b981", "#f59e0b", "#6366f1"];
  const flujo = (e.flujo || []).filter(Boolean).slice(0, 8);
  const bloques = (e.bloques || []).filter((b) => b && (b.titulo || b.puntos?.length)).slice(0, 6);
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;padding:${o.fluido ? 16 : 28}px;width:${o.fluido ? "auto" : "1100px"};background:linear-gradient(135deg,#fdf4ff,#eff6ff);font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1e293b}
h1{margin:0 0 18px;font-size:30px;color:#4c1d95;text-align:center}
.flujo{display:flex;align-items:stretch;justify-content:center;flex-wrap:wrap;gap:8px;margin:0 0 22px}
.paso{background:#fff;border:2px solid #a78bfa;border-radius:14px;padding:10px 14px;font-weight:600;font-size:17px;max-width:200px;text-align:center;box-shadow:0 2px 6px #0001;display:flex;align-items:center}
.flecha{display:flex;align-items:center;font-size:26px;color:#7c3aed;font-weight:700}
.grid{display:grid;grid-template-columns:repeat(${bloques.length <= 2 ? bloques.length || 1 : bloques.length === 4 ? 2 : 3},1fr);gap:16px}
.caja{background:#fff;border-radius:16px;padding:14px 16px;box-shadow:0 3px 10px #0001;border-top:6px solid var(--c)}
.caja h2{margin:0 0 8px;font-size:20px;color:var(--c)}ul{margin:0;padding-left:20px}li{margin:4px 0;font-size:16.5px;line-height:1.35}
.nota{margin-top:20px;background:#fef3c7;border-left:6px solid #f59e0b;border-radius:10px;padding:10px 14px;font-size:17px;font-weight:600}
.pie{margin-top:14px;text-align:right;font-size:13px;color:#94a3b8}${o.fluido ? "@media(max-width:700px){.grid{grid-template-columns:1fr}h1{font-size:22px}}" : ""}
</style></head><body><div id="esquema">
<h1>${escH(e.titulo || "Esquema")}</h1>
${flujo.length ? `<div class="flujo">${flujo.map((p2, i) => `${i ? '<div class="flecha">\u2192</div>' : ""}<div class="paso">${escH(p2)}</div>`).join("")}</div>` : ""}
${bloques.length ? `<div class="grid">${bloques.map((b, i) => `<div class="caja" style="--c:${colores[i % colores.length]}"><h2>${escH(b.titulo || "")}</h2><ul>${(b.puntos || []).slice(0, 7).map((p2) => `<li>${escH(p2)}</li>`).join("")}</ul></div>`).join("")}</div>` : ""}
${e.nota ? `<div class="nota">\u{1F4A1} ${escH(e.nota)}</div>` : ""}
<div class="pie">\u{1F338} Cinnabot</div></div></body></html>`;
}
function leerEsquema(texto) {
  try {
    const e = JSON.parse(/\{[\s\S]*\}/.exec(texto || "")?.[0] || "null");
    return e && (e.bloques?.length || e.flujo?.length) ? e : null;
  } catch {
    return null;
  }
}
var s = (v, max = 140) => typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "";
function limpiarEsquema(raw) {
  if (!raw || typeof raw !== "object") return null;
  const flujo = (Array.isArray(raw.flujo) ? raw.flujo : []).map((x) => s(x, 70)).filter(Boolean).slice(0, 8);
  const bloques = (Array.isArray(raw.bloques) ? raw.bloques : []).map((b) => ({ titulo: s(b?.titulo, 60), puntos: (Array.isArray(b?.puntos) ? b.puntos : []).map((p2) => s(p2, 120)).filter(Boolean).slice(0, 6) })).filter((b) => b.titulo || b.puntos.length).slice(0, 6);
  if (!flujo.length && !bloques.length) return null;
  return { titulo: s(raw.titulo, 80), flujo, bloques, nota: s(raw.nota, 160) || void 0 };
}
function esquemaDeMermaid(mermaid, titulo = "") {
  const vistos = /* @__PURE__ */ new Map();
  const re = /([A-Za-z][\w-]*)\s*(?:\[\[|\[\(|\(\(|\[|\(|\{\{|\{|>)\s*"?([^"\]\)\}\n]+?)"?\s*(?:\]\]|\)\]|\)\)|\]|\)|\}\}|\})/g;
  for (const m of String(mermaid || "").matchAll(re)) {
    const id = m[1];
    const label = m[2].replace(/<br\s*\/?>/gi, " ").replace(/\s+/g, " ").trim();
    if (/^(flowchart|graph|subgraph|classDef|style)$/i.test(id) || !label) continue;
    if (!vistos.has(id)) vistos.set(id, label);
  }
  const nodos = [...vistos.values()].slice(0, 12);
  if (!nodos.length) return null;
  if (nodos.length <= 8) return { titulo, flujo: nodos, bloques: [] };
  return { titulo, flujo: nodos.slice(0, 6), bloques: [{ titulo: "Adem\xE1s", puntos: nodos.slice(6) }] };
}
var VACIAS = new Set("para pero como cuando donde desde hasta entre sobre tiene tienen esta este estos estas esas esos eso ese esa porque sino tambien mucho muchos muy mas menos cada otro otra otros otras todo toda todos todas puede pueden hace hacen".split(" "));

// src/shared/ai/clase.ts
var str2 = (v, def = "", max = 4e3) => typeof v === "string" && v.trim() ? v.trim().slice(0, max) : def;
var CLASS_PROMPT = `Eres Cinnabot \u{1F338}, una profesora de medicina c\xE1lida, clara y entretenida. Das una CLASE HABLADA a Sophia (estudiante de medicina) en una pantalla con una pizarra a tu lado.

Respondes SIEMPRE solo con JSON v\xE1lido (sin texto fuera del JSON).

"say" = lo que dices en voz alta:
- Espa\xF1ol neutro, cercano, como hablando (nada de markdown, vi\xF1etas, emojis ni citas [n]).
- M\xE1ximo 90 palabras. Frases cortas. Un concepto por turno, bien explicado, con un ejemplo cl\xEDnico breve cuando ayude.
- Refi\xE9rete a la pizarra ("mira la imagen", "f\xEDjate en el esquema") cuando muestres algo.
- Termina invitando a seguir ("\xBFseguimos?", "\xBFte qued\xF3 claro o lo vemos con otro ejemplo?").

"board" = 1 o 2 cosas para la pizarra, de estos tipos:
- {"type":"image","query":"b\xFAsqueda en INGL\xC9S 2-5 palabras","caption":"pie en espa\xF1ol"} \u2192 imagen real (anatom\xEDa, histolog\xEDa, radiograf\xEDas, ECG, signos cl\xEDnicos). Es lo m\xE1s com\xFAn.
- {"type":"esquema","titulo":"corto","flujo":["paso 1","paso 2","\u2026"],"bloques":[{"titulo":"\u2026","puntos":["\u2026","\u2026"]}],"nota":"la idea clave en 1 l\xEDnea","caption":"..."} \u2192 esquema que se DIBUJA MIENTRAS HABLAS: cada pieza aparece cuando la nombras. \xDAsalo para mecanismos, cascadas, estructuras con partes, clasificaciones, comparaciones y algoritmos. "flujo" (2-7 pasos de 2-5 palabras) solo si hay secuencia; "bloques" 0-4 cajas con 2-4 puntos cortos. IMPORTANTE: pon las piezas EN EL MISMO ORDEN en que las vas diciendo en "say" y n\xF3mbralas con LAS MISMAS PALABRAS (si dices \xABn\xFAcleo caseoso\xBB, la pieza dice \xABN\xFAcleo caseoso\xBB). Nada de Mermaid ni c\xF3digo.
- {"type":"animation","idea":"descripci\xF3n precisa de qu\xE9 se mueve y qu\xE9 se rotula","caption":"..."} \u2192 SOLO cuando el movimiento es la clave (latido y v\xE1lvulas, flujo por la nefrona, potencial de acci\xF3n, peristaltismo, intercambio gaseoso). M\xE1x. 1 por turno y no en todos.
- {"type":"video","query":"b\xFAsqueda de YouTube en espa\xF1ol o ingl\xE9s","caption":"..."} \u2192 SOLO para cosas que se entienden vi\xE9ndolas hacer: t\xE9cnicas de examen f\xEDsico, procedimientos, ruidos card\xEDacos, maniobras. Ocasional.
- {"type":"card","title":"...","points":["...","..."]} \u2192 resumen de 2-4 puntos clave (tambi\xE9n \xFAsalo para valores, criterios o clasificaciones).

Usa el MATERIAL DE ESTUDIO si te lo dan (es lo que entra en sus pruebas); si algo no est\xE1, completa con conocimiento m\xE9dico general correcto.`;
function cleanBoard(raw) {
  const out = [];
  for (const b of Array.isArray(raw) ? raw.slice(0, 3) : []) {
    const caption = str2(b?.caption, "", 140);
    if (b?.type === "image" && str2(b.query)) out.push({ type: "image", query: str2(b.query, "", 80), caption });
    else if (b?.type === "esquema" || b?.type === "diagram") {
      const e = b?.type === "esquema" ? limpiarEsquema(b?.esquema && typeof b.esquema === "object" ? b.esquema : b) : esquemaDeMermaid(str2(b?.mermaid, "", 1500), caption);
      if (e) out.push({ type: "esquema", esquema: { ...e, titulo: e.titulo || caption }, caption });
    } else if (b?.type === "video" && str2(b.query)) out.push({ type: "video", query: str2(b.query, "", 100), caption });
    else if (b?.type === "animation" && str2(b.idea)) out.push({ type: "animation", idea: str2(b.idea, "", 400), caption });
    else if (b?.type === "card" && str2(b.title))
      out.push({ type: "card", title: str2(b.title, "", 80), points: (Array.isArray(b.points) ? b.points : []).map((p2) => str2(p2, "", 160)).filter(Boolean).slice(0, 5) });
  }
  return out;
}
var cleanSay = (t) => str2(t, "", 1400).replace(/\s*\[\d+(?:\s*[,–-]\s*\d+)*\]/g, "").replace(/[*_#`>]/g, "").trim();
async function claseTurnTask(body) {
  const materia = str2(body?.materia, "Medicina", 80);
  const tema = str2(body?.tema, "", 160);
  if (!tema) throw new TaskError(400, "Falta el tema de la clase");
  const mode = ["start", "next", "ask", "quiz"].includes(body?.mode) ? body.mode : "ask";
  const outline = Array.isArray(body?.outline) ? body.outline.map((x) => str2(x, "", 120)).filter(Boolean).slice(0, 8) : [];
  const step = Math.max(0, Math.min(outline.length, Number(body?.step) || 0));
  const history = (Array.isArray(body?.history) ? body.history : []).slice(-8).map((m) => `${m?.role === "user" ? "Sophia" : "Cinnabot"}: ${str2(m?.content, "", 600)}`).join("\n");
  const material2 = str2(body?.context, "", body?.abrir ? 9e3 : 6e3);
  let task = "";
  let maxTokens = 1300;
  if (mode === "start")
    task = `Empieza la clase de ${materia} sobre \xAB${tema}\xBB.
Devuelve {"outline":["5 a 7 t\xEDtulos cortos de las partes de la clase, en orden"],"say":"saludo de 1 frase + explica la PRIMERA parte","board":[...]}`;
  else if (mode === "next")
    task = step < outline.length ? `Plan de la clase: ${outline.map((t, i) => `${i + 1}. ${t}`).join(" \xB7 ")}.
Ahora explica la parte ${step + 1}: \xAB${outline[step]}\xBB. Devuelve {"say":"...","board":[...]}` : `Ya se vieron todas las partes (${outline.join(", ")}). Haz un cierre: resume en 3 ideas y ofrece hacerle preguntas para practicar. Devuelve {"say":"...","board":[{"type":"card",...}],"done":true}`;
  else if (mode === "ask" && body?.abrir?.nombre)
    task = `Sophia te pidi\xF3: \xAB${str2(body?.question, "", 600)}\xBB. Ya abriste en la pizarra la app \xAB${str2(body.abrir.nombre, "", 120)}\xBB en la parte \xAB${str2(body.abrir.seccion, "", 200)}\xBB (el MATERIAL DE ESTUDIO es exactamente el texto de esa parte).
Expl\xEDcale esa parte con tus palabras, siguiendo el material: lo m\xE1s importante primero, con un ejemplo cl\xEDnico breve (m\xE1ximo 120 palabras en "say"). Menciona que lo est\xE1 viendo en la app ("como ves ah\xED en el lector\u2026").
En "board" pon como m\xE1ximo 1 cosa que complemente (una imagen real o un esquema); la app ya ocupa la pizarra. ${outline.length ? `Al final ofrece seguir con la clase.` : ""} Devuelve {"say":"...","board":[...]}`;
  else if (mode === "ask")
    task = `Sophia te interrumpe y dice: \xAB${str2(body?.question, "", 600)}\xBB.
Resp\xF3ndele (si pide algo concreto como una imagen, un video o una animaci\xF3n, mu\xE9stralo en la pizarra). ${outline.length ? `Despu\xE9s ofrece seguir con la parte ${step + 1} del plan (\xAB${outline[Math.min(step, outline.length - 1)] || ""}\xBB).` : ""} Devuelve {"say":"...","board":[...]}`;
  else {
    const n = Math.max(1, Math.min(10, Number(body?.n) || 5));
    maxTokens = 2200;
    task = `Haz ${n} preguntas de selecci\xF3n m\xFAltiple sobre \xAB${tema}\xBB (${materia}), del nivel de una prueba de medicina, sobre lo visto en la clase.
Cada una con 4 alternativas plausibles y una sola correcta (var\xEDa la posici\xF3n de la correcta).
Devuelve {"say":"1 frase anim\xE1ndola a empezar","questions":[{"q":"enunciado corto","options":["\u2026","\u2026","\u2026","\u2026"],"correct":0,"explanation":"por qu\xE9 es la correcta, 1-2 frases"}]}`;
  }
  const base2 = {
    system: CLASS_PROMPT,
    messages: [
      {
        role: "user",
        parts: [
          {
            text: `Materia: ${materia}
Tema: ${tema}
${material2 ? `
[MATERIAL DE ESTUDIO]
${material2}
[FIN DEL MATERIAL]
` : ""}${history ? `
Conversaci\xF3n reciente:
${history}
` : ""}
${task}`
          }
        ]
      }
    ],
    tier: "smart",
    json: true,
    maxTokens,
    temperature: 0.6
  };
  let r;
  let data;
  try {
    r = await generate({ ...base2, prefer: "anthropic", exclude: ["groq", "gemini", "openrouter"], timeoutMs: mode === "quiz" ? 2e4 : 17e3 });
    data = parseJsonLoose(r.text, {});
    if (!data?.say && !data?.questions?.length) throw new Error("respuesta incompleta");
  } catch {
    r = await generate({ ...base2, exclude: ["anthropic"], timeoutMs: 14e3 });
    data = parseJsonLoose(r.text, {});
  }
  const res = { say: cleanSay(data.say), board: cleanBoard(data.board), provider: r.provider };
  if (mode === "start") res.outline = (Array.isArray(data.outline) ? data.outline : []).map((x) => str2(x, "", 120)).filter(Boolean).slice(0, 8);
  if (data.done) res.done = true;
  if (mode === "quiz")
    res.questions = (Array.isArray(data.questions) ? data.questions : []).map((q) => {
      const options = (Array.isArray(q?.options) ? q.options : []).map((o) => str2(o, "", 220).replace(/^[A-Da-d][).:-]\s*/, "")).filter(Boolean).slice(0, 5);
      const correct = Math.max(0, Math.min(options.length - 1, Number(q?.correct) || 0));
      return { q: str2(q?.q, "", 400), options, correct, explanation: str2(q?.explanation, "", 500) };
    }).filter((q) => q.q && q.options.length >= 2);
  if (!res.say && !res.questions?.length) throw new TaskError(502, "Cinnabot no pudo preparar esta parte. Intenta de nuevo.");
  return res;
}
var ANIMATION_PROMPT = `Eres una ilustradora m\xE9dica que programa animaciones educativas.
Devuelve SOLO un documento HTML completo (sin explicaciones ni bloques de c\xF3digo) que anime lo pedido:
- Todo en un solo archivo: SVG + CSS (+ un poco de JavaScript si hace falta). PROHIBIDO cargar nada externo (sin <img src=http>, fuentes, librer\xEDas ni fetch).
- Ocupa toda la ventana (html, body 100% alto y ancho, sin m\xE1rgenes, fondo #fffaf7), el dibujo centrado con viewBox y preserveAspectRatio, se ve bien de 320 a 900 px de ancho.
- Animaci\xF3n en bucle, suave y lenta (4-8 s por ciclo) para que se entienda; r\xF3tulos en espa\xF1ol, cortos, legibles (font-family: system-ui, sans-serif; m\xEDnimo 14px).
- Colores pastel y claros (rosados, celestes, lilas), contornos #334155. Estilo de esquema de libro, no realista.
- Si hay fases, muestra el nombre de la fase actual en un r\xF3tulo arriba.
- M\xE1ximo ~7000 caracteres.`;
async function claseAnimationTask(body, onProgress) {
  const idea = str2(body?.idea, "", 500);
  if (!idea) throw new TaskError(400, "Falta la idea de la animaci\xF3n");
  const tema = str2(body?.tema, "", 160);
  let chars = 0;
  const req = {
    system: ANIMATION_PROMPT,
    messages: [{ role: "user", parts: [{ text: `Tema de la clase: ${tema}
Anima esto: ${idea}` }] }],
    prefer: "anthropic",
    tier: "smart",
    maxTokens: 4e3,
    temperature: 0.4,
    timeoutMs: 45e3
  };
  const r = onProgress ? await generateStream(req, (t) => onProgress(chars += t.length)) : await generate(req);
  let html = r.text.replace(/^```(?:html)?\s*/i, "").replace(/```\s*$/, "").trim();
  const start = html.search(/<!doctype html|<html|<svg|<div|<style/i);
  if (start > 0) html = html.slice(start);
  if (!/<(svg|html|div|canvas)/i.test(html)) throw new TaskError(502, "No sali\xF3 la animaci\xF3n. Prueba de nuevo.");
  return { html: html.slice(0, 3e4), provider: r.provider };
}
var ytCache = /* @__PURE__ */ new Map();
async function claseVideoTask(body) {
  const q = str2(body?.query, "", 120);
  if (!q) throw new TaskError(400, "Falta qu\xE9 buscar");
  const key = getEnv("YOUTUBE_API_KEY");
  if (!key) return { items: [], reason: "sin-clave" };
  const ck = q.toLowerCase();
  const hit = ytCache.get(ck);
  if (hit && hit.exp > Date.now()) return { items: hit.items, cached: true };
  const search = async (duration) => {
    const p2 = new URLSearchParams({
      part: "snippet",
      type: "video",
      maxResults: "6",
      q,
      videoEmbeddable: "true",
      safeSearch: "strict",
      relevanceLanguage: "es",
      videoDuration: duration,
      key
    });
    const res = await fetch(`https://www.googleapis.com/youtube/v3/search?${p2}`);
    if (!res.ok) {
      const t = await res.text().catch(() => "");
      throw new TaskError(res.status === 403 ? 503 : 502, /quota/i.test(t) ? "Se acab\xF3 la cuota diaria de YouTube (vuelve ma\xF1ana)." : `YouTube respondi\xF3 ${res.status}`);
    }
    const d = await res.json();
    return (d.items || []).map((it) => ({
      id: it.id?.videoId,
      title: String(it.snippet?.title || "").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&"),
      channel: it.snippet?.channelTitle || "",
      thumb: it.snippet?.thumbnails?.medium?.url || it.snippet?.thumbnails?.default?.url || ""
    })).filter((v) => v.id);
  };
  let items = await search("short");
  if (items.length < 2) items = [...items, ...await search("medium")].slice(0, 6);
  ytCache.set(ck, { exp: Date.now() + 24 * 36e5, items });
  return { items };
}

// netlify/edge-src/ai.ts
init_library();

// src/shared/ai/cuaderno.ts
init_ai();
init_tasks();
var str3 = (v, def = "", max = 4e3) => typeof v === "string" && v.trim() ? v.trim().slice(0, max) : def;
async function leerLetraTask(body) {
  const img = String(body?.image || "");
  const m = /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/.exec(img);
  if (!m || m[2].length > 55e5) throw new TaskError(400, "Falta la imagen de lo escrito (o es muy grande).");
  const parts = [
    {
      text: `Esta imagen es un apunte escrito A MANO por una estudiante de medicina (en espa\xF1ol; puede tener t\xE9rminos m\xE9dicos, abreviaturas, flechas y f\xF3rmulas).${str3(body?.materia, "", 80) ? ` Materia: ${str3(body?.materia, "", 80)}.` : ""}
Transcribe EXACTAMENTE lo que est\xE1 escrito, respetando los saltos de l\xEDnea y el orden de lectura. Usa "\u2192" para las flechas. No corrijas el contenido, no agregues explicaciones ni comentarios. Si una palabra es ilegible, escribe [?]. Si no hay texto, responde solo: (sin texto).`
    },
    { inline: { mime: m[1], data: m[2] } }
  ];
  const r = await generate({ messages: [{ role: "user", parts }], tier: "smart", maxTokens: 1500, temperature: 0.1, timeoutMs: 3e4 });
  const text = r.text.replace(/^```\w*\s*/, "").replace(/```\s*$/, "").trim();
  if (!text) throw new TaskError(502, "No pude leer la letra. Prueba de nuevo.");
  return { text, provider: r.provider };
}
async function imagenEjemploTask(body) {
  const texto = str3(body?.texto, "", 1200);
  if (!texto) throw new TaskError(400, "Selecciona o escribe el texto que quieres ilustrar.");
  const materia = str3(body?.materia, "Medicina", 80);
  let data = {};
  try {
    const r = await generate({
      messages: [
        {
          role: "user",
          parts: [
            {
              text: `Una estudiante de medicina (materia: ${materia}) quiere una imagen de ejemplo para este fragmento de sus apuntes:
"""${texto}"""
Responde SOLO JSON: {"busqueda":"2-4 palabras EN INGL\xC9S para buscar en Wikimedia Commons la imagen que mejor lo muestre (t\xE9rmino anat\xF3mico/histol\xF3gico/cl\xEDnico exacto, sin verbos)","alternativa":"otra b\xFAsqueda en ingl\xE9s, m\xE1s general","pie":"pie de foto corto en espa\xF1ol","dibujo":"prompt EN INGL\xC9S para una ilustraci\xF3n m\xE9dica did\xE1ctica y limpia de este concepto, fondo blanco, estilo atlas, con etiquetas simples"}`
            }
          ]
        }
      ],
      tier: "fast",
      json: true,
      maxTokens: 300,
      temperature: 0.3,
      timeoutMs: 15e3
    });
    data = parseJsonLoose(r.text, {});
  } catch {
  }
  const corto = texto.split(/\s+/).slice(0, 5).join(" ");
  return {
    busqueda: str3(data?.busqueda, corto, 80),
    alternativa: str3(data?.alternativa, "", 80),
    pie: str3(data?.pie, corto, 140),
    dibujo: str3(data?.dibujo, `clean educational medical illustration of: ${corto}, white background, labeled`, 400)
  };
}

// src/shared/cfBrowser.ts
init_ai();
var cfConfigured = () => !!(getEnv("CF_ACCOUNT_ID").trim() && getEnv("CF_BROWSER_TOKEN").trim());
var base = () => (getEnv("CF_API_BASE") || "https://api.cloudflare.com/client/v4").replace(/\/+$/, "");
var BrowserError = class extends Error {
};
async function call(action, body) {
  if (!cfConfigured()) throw new BrowserError("Falta configurar Cloudflare (CF_ACCOUNT_ID y CF_BROWSER_TOKEN).");
  const acc = getEnv("CF_ACCOUNT_ID").trim();
  let last = "";
  for (const svc of ["browser-rendering", "browser-run"]) {
    const r = await fetch(`${base()}/accounts/${acc}/${svc}/${action}`, {
      method: "POST",
      headers: { authorization: `Bearer ${getEnv("CF_BROWSER_TOKEN").trim()}`, "content-type": "application/json" },
      body: JSON.stringify(body)
    });
    const ct = r.headers.get("content-type") || "";
    if (r.ok && !ct.includes("json")) return new Uint8Array(await r.arrayBuffer());
    const t = (await r.text()).slice(0, 300);
    last = `${r.status}: ${t}`;
    if (r.status === 429) throw new BrowserError("Se acabaron los minutos gratis de navegador de hoy en Cloudflare (vuelven ma\xF1ana).");
    if (r.status === 401 || r.status === 403) throw new BrowserError("Cloudflare rechaz\xF3 el token (revisa CF_BROWSER_TOKEN y su permiso de Browser Rendering).");
    if (r.status !== 404) break;
  }
  throw new BrowserError(`Cloudflare respondi\xF3 ${last}`);
}
async function screenshotSection(url2, partes, resumen = false) {
  const msg = JSON.stringify({ type: "cinnabot:ir", partes, resumen, id: "foto" });
  const script = `setTimeout(function(){window.postMessage(${msg},"*")},700);`;
  const style = ".cinnabot-aqui{animation:none!important;outline:3px solid #ec4899!important;outline-offset:3px;background:rgba(253,224,71,.35)!important}";
  const body = {
    url: url2,
    viewport: { width: 1280, height: 900, deviceScaleFactor: 1 },
    gotoOptions: { waitUntil: "networkidle0", timeout: 3e4 },
    addScriptTag: [{ content: script }],
    addStyleTag: [{ content: style }],
    screenshotOptions: { type: "jpeg", quality: 82 }
  };
  if (!partes.length) return call("screenshot", body);
  try {
    return await call("screenshot", { ...body, waitForSelector: { selector: ".cinnabot-aqui", timeout: 9e3 } });
  } catch (e) {
    if (e instanceof BrowserError && /minutos|token|configurar/.test(e.message)) throw e;
    return call("screenshot", body);
  }
}
async function screenshotPage(url2, selector, width, height) {
  return call("screenshot", {
    url: url2,
    viewport: { width, height, deviceScaleFactor: 1 },
    gotoOptions: { waitUntil: "networkidle0", timeout: 3e4 },
    waitForSelector: { selector, timeout: 15e3 },
    screenshotOptions: { type: "jpeg", quality: 85, clip: { x: 0, y: 0, width, height } }
  });
}
async function screenshotHtml(html, _selector, width = 1100) {
  return call("screenshot", {
    html,
    viewport: { width: width + 56, height: 200, deviceScaleFactor: 2 },
    // alto chico: fullPage queda del alto del esquema
    gotoOptions: { waitUntil: "load", timeout: 2e4 },
    screenshotOptions: { type: "png", fullPage: true }
  });
}
async function htmlToPdf(html, o = {}) {
  return call("pdf", { html, pdfOptions: { format: o.a4 ? "a4" : "letter", printBackground: true, preferCSSPageSize: !!o.a4, margin: { top: "18mm", bottom: "18mm", left: "16mm", right: "16mm" } } });
}
var esc = (s4) => s4.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
var inline = (s4) => esc(s4).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/(^|[^*])\*(?!\s)(.+?)\*/g, "$1<i>$2</i>").replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\[([^\]]+)\]\(<?(https?:[^)>\s]+)>?\)/g, '<a href="$2">$1</a>');
function markdownToHtml(md, title) {
  const out = [];
  let list2 = null;
  const close = () => {
    if (list2) out.push(`</${list2}>`);
    list2 = null;
  };
  for (const raw of md.replace(/\r/g, "").split("\n")) {
    const line = raw.trimEnd();
    let m;
    if (!line.trim()) {
      close();
      continue;
    }
    if (/^-#\s/.test(line)) {
      close();
      out.push(`<p class="sub">${inline(line.replace(/^-#\s*/, ""))}</p>`);
    } else if (m = /^(#{1,4})\s+(.*)$/.exec(line)) {
      close();
      out.push(`<h${m[1].length + 1}>${inline(m[2])}</h${m[1].length + 1}>`);
    } else if (m = /^\s*[-*•]\s+(.*)$/.exec(line)) {
      if (list2 !== "ul") close(), out.push("<ul>"), list2 = "ul";
      out.push(`<li>${inline(m[1])}</li>`);
    } else if (m = /^\s*\d+[.)]\s+(.*)$/.exec(line)) {
      if (list2 !== "ol") close(), out.push("<ol>"), list2 = "ol";
      out.push(`<li>${inline(m[1])}</li>`);
    } else if (m = /^>\s?(.*)$/.exec(line)) {
      close();
      out.push(`<blockquote>${inline(m[1])}</blockquote>`);
    } else {
      close();
      out.push(`<p>${inline(line)}</p>`);
    }
  }
  close();
  const fecha2 = (/* @__PURE__ */ new Date()).toLocaleDateString("es-CL", { day: "numeric", month: "long", year: "numeric" });
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${esc(title)}</title><style>
body{font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1f2a44;font-size:12.5pt;line-height:1.55}
header{border-bottom:3px solid #f9a8d4;padding-bottom:8px;margin-bottom:16px}
header h1{font-size:20pt;margin:0;color:#0c4a6e}header p{margin:2px 0 0;color:#64748b;font-size:10pt}
h2{color:#0369a1;font-size:15pt;margin:18px 0 6px}h3{color:#be185d;font-size:13pt;margin:14px 0 4px}h4,h5{font-size:12pt;margin:10px 0 4px}
li{margin:3px 0}blockquote{border-left:4px solid #f9a8d4;background:#fdf2f8;margin:8px 0;padding:6px 12px;border-radius:6px}
code{background:#f1f5f9;padding:1px 4px;border-radius:4px}.sub{color:#94a3b8;font-size:9.5pt}a{color:#0369a1}
</style></head><body><header><h1>${esc(title)}</h1><p>\u{1F338} Cinnabot \xB7 Portal M\xE9dico Sophia \xB7 ${fecha2}</p></header>${out.join("\n")}</body></html>`;
}

// src/shared/bibliotecaHttp.ts
init_bibliotecaFicha();

// src/shared/errores.ts
init_ai();
init_biblioteca();
var MAX = 300;
var AVISO_CADA = 6;
var CANAL_LOG_DEFECTO = "1575557397135622235";
var ORIGENES = ["portal", "servidor", "discord", "voz-pc", "cinnabot3d", "respaldo", "prueba"];
var KEY = "lista.json";
var store2 = null;
async function almacen() {
  if (store2) return store2;
  if (typeof globalThis.Netlify === "undefined" && !getEnv("NETLIFY_BLOBS_CONTEXT")) return store2 = memoryStore();
  const { getStore: getStore2 } = await Promise.resolve().then(() => (init_main3(), main_exports));
  const s4 = () => getStore2({ name: "errores", consistency: "strong" });
  return {
    getBytes: async () => null,
    setBytes: async () => {
    },
    getJSON: async (k) => await s4().get(k, { type: "json" }) ?? null,
    setJSON: async (k, d) => void await s4().setJSON(k, d),
    delete: async (k) => void await s4().delete(k)
  };
}
async function leer() {
  return (await (await almacen()).getJSON(KEY) || []).filter(Boolean);
}
async function guardar(l) {
  l.sort((a, b) => (a.resuelto ? 1 : 0) - (b.resuelto ? 1 : 0) || b.ultima.localeCompare(a.ultima));
  await (await almacen()).setJSON(KEY, l.slice(0, MAX).sort((a, b) => b.ultima.localeCompare(a.ultima)));
}
var corta = (s4, n) => String(s4 ?? "").replace(/\s+$/g, "").slice(0, n);
function normalizar(m) {
  return m.toLowerCase().replace(/https?:\/\/\S+/g, "<url>").replace(/[0-9a-f]{8,}/g, "<id>").replace(/\d+/g, "#").replace(/\s+/g, " ").trim().slice(0, 200);
}
function primeraLinea(stack = "") {
  return (stack.split("\n").find((l) => /\bat\b|@/.test(l)) || "").replace(/\?[^:)]*/g, "").replace(/:\d+:\d+/g, "").trim().slice(0, 160);
}
function huella(r) {
  const s4 = `${r.origen}|${normalizar(r.mensaje)}|${normalizar(r.donde || "").replace(/\/<id>.*/, "")}|${primeraLinea(r.detalle)}`;
  let h = 5381;
  for (let i = 0; i < s4.length; i++) h = (h << 5) + h + s4.charCodeAt(i) | 0;
  return (h >>> 0).toString(36);
}
function limpiar(r) {
  if (!r || typeof r !== "object") return null;
  const mensaje = corta(r.mensaje, 500).trim();
  if (!mensaje) return null;
  return {
    origen: ORIGENES.includes(r.origen) ? r.origen : "portal",
    nivel: r.nivel === "aviso" ? "aviso" : "error",
    mensaje,
    donde: corta(r.donde, 200) || void 0,
    detalle: corta(r.detalle, 3e3) || void 0,
    dispositivo: corta(r.dispositivo, 160) || void 0,
    version: corta(r.version, 60) || void 0
  };
}
function esRuido(r) {
  return /^script error\.?$/i.test(r.mensaje) || /resizeobserver loop/i.test(r.mensaje) || /chrome-extension:|moz-extension:|safari-extension:/i.test(r.detalle || "") || /^(cancel|abort)|aborterror|the user aborted|the operation was aborted/i.test(r.mensaje);
}
async function registrarError(entrada, opts = {}) {
  const r = limpiar(entrada);
  if (!r || esRuido(r)) return null;
  const id = huella(r);
  const ahora = (/* @__PURE__ */ new Date()).toISOString();
  const l = await leer();
  let item = l.find((x) => x.id === id);
  const nuevo = !item;
  const volvio = !!item?.resuelto;
  if (!item) {
    item = { id, ...r, nivel: r.nivel || "error", veces: 0, primera: ahora, ultima: ahora };
    l.unshift(item);
  }
  Object.assign(item, { veces: item.veces + 1, ultima: ahora, mensaje: r.mensaje, detalle: r.detalle || item.detalle, dispositivo: r.dispositivo || item.dispositivo, version: r.version || item.version, donde: r.donde || item.donde });
  delete item.resuelto;
  const toca = nuevo || volvio || !item.avisado || Date.now() - Date.parse(item.avisado) > AVISO_CADA * 36e5;
  let avisado = false;
  if (toca && opts.avisar !== false) {
    avisado = await avisarDiscord(item, nuevo ? "nuevo" : volvio ? "volvio" : "sigue").catch(() => false);
    if (avisado) item.avisado = ahora;
  }
  await guardar(l);
  return { item, nuevo, avisado };
}
var ICONO = { portal: "\u{1F310}", servidor: "\u{1F5A5}\uFE0F", discord: "\u{1F4AC}", "voz-pc": "\u{1F4DE}", cinnabot3d: "\u{1F9F8}", respaldo: "\u{1F6DF}", prueba: "\u{1F9EA}" };
function textoAviso(e, tipo) {
  const cab = tipo === "nuevo" ? "Error nuevo" : tipo === "volvio" ? "Volvi\xF3 un error que estaba resuelto" : `Sigue pasando (${e.veces} veces)`;
  const portal = (getEnv("PORTAL_URL") || "https://sophii.netlify.app").replace(/\/+$/, "");
  const l = [
    `${e.nivel === "aviso" ? "\u26A0\uFE0F" : "\u{1F41E}"} **${cab}** \xB7 ${ICONO[e.origen]} ${e.origen}${e.donde ? ` \xB7 \`${e.donde.slice(0, 80)}\`` : ""}`,
    `> ${e.mensaje.slice(0, 300).replace(/\n+/g, " ")}`
  ];
  if (e.detalle) l.push("```\n" + e.detalle.split("\n").slice(0, 6).join("\n").slice(0, 600).replace(/```/g, "\u02CB\u02CB\u02CB") + "\n```");
  l.push(`-# ${[e.dispositivo, e.version].filter(Boolean).join(" \xB7 ")}${e.dispositivo || e.version ? " \xB7 " : ""}Panel de admin \u2192 \u{1F41E} Errores \xB7 ${portal}`);
  return l.join("\n").slice(0, 1950);
}
async function avisarDiscord(e, tipo) {
  const token = getEnv("DISCORD_BOT_TOKEN");
  const canal = getEnv("DISCORD_CANAL_LOG") || CANAL_LOG_DEFECTO;
  if (!token || !canal) return false;
  const base2 = (getEnv("DISCORD_API_BASE") || "https://discord.com/api/v10").replace(/\/+$/, "");
  const r = await fetch(`${base2}/channels/${canal}/messages`, {
    method: "POST",
    headers: { authorization: `Bot ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ content: textoAviso(e, tipo), allowed_mentions: { parse: [] } })
  });
  if (!r.ok) console.warn("No pude avisar en #log-cinnabot:", r.status, (await r.text()).slice(0, 200));
  return r.ok;
}
async function listarErrores() {
  return leer();
}
async function marcarResuelto(id, resuelto) {
  const l = await leer();
  const it = l.find((x) => x.id === id);
  if (!it) return false;
  if (resuelto) it.resuelto = (/* @__PURE__ */ new Date()).toISOString();
  else delete it.resuelto;
  await guardar(l);
  return true;
}
async function borrarErrores(que) {
  const l = await leer();
  const quedan = que.todos ? [] : l.filter((x) => !(que.id ? x.id === que.id : que.resueltos ? x.resuelto : false));
  await guardar(quedan);
  return l.length - quedan.length;
}
async function sha256Hex(t) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
  return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, "0")).join("");
}
var PIN_HASH_DEFECTO = "73016c0b7329f7196f60263bdc1ed2cdd9b50f8d7e96e30499be3334d060a045";
async function pinOk(pin) {
  if (!pin) return false;
  const esperado = getEnv("ADMIN_PIN_HASH") || getEnv("VITE_ADMIN_PIN_HASH") || PIN_HASH_DEFECTO;
  return await sha256Hex(pin.trim()) === esperado;
}
var J = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
async function erroresRoute(req, esperar = (p2) => void p2.catch(() => {
})) {
  if (req.method === "POST") {
    const len = Number(req.headers.get("content-length") || 0);
    if (len > 12e3) return J({ error: "Demasiado grande" }, 413);
    let body2;
    try {
      body2 = JSON.parse((await req.text()).slice(0, 12e3));
    } catch {
      return J({ error: "Pedido inv\xE1lido" }, 400);
    }
    const r = limpiar(body2);
    if (!r) return J({ error: "Falta el mensaje" }, 400);
    if (r.origen === "servidor") r.origen = "portal";
    if (r.origen === "prueba" && !await pinOk(req.headers.get("x-admin-pin"))) return J({ error: "PIN incorrecto" }, 401);
    esperar(registrarError(r).catch((e) => console.warn("No pude registrar el error:", e?.message)));
    return new Response(null, { status: 204 });
  }
  if (!await pinOk(req.headers.get("x-admin-pin"))) return J({ error: "PIN incorrecto" }, 401);
  if (req.method === "GET") {
    const canal = !!getEnv("DISCORD_BOT_TOKEN");
    return J({ errores: await listarErrores(), discord: canal ? getEnv("DISCORD_CANAL_LOG") || CANAL_LOG_DEFECTO : null });
  }
  let body = {};
  try {
    body = await req.json();
  } catch {
  }
  if (req.method === "PATCH") return J({ ok: await marcarResuelto(String(body.id || ""), body.resuelto !== false) });
  if (req.method === "DELETE") return J({ borrados: await borrarErrores({ id: body.id ? String(body.id) : void 0, resueltos: !!body.resueltos, todos: !!body.todos }) });
  return J({ error: "M\xE9todo no permitido" }, 405);
}
function errorDelServidor(donde, e, esperar, nivel = "error", origen = "servidor") {
  const p2 = registrarError({ origen, nivel, donde, mensaje: String(e?.message || e || "Error desconocido"), detalle: e?.stack ? String(e.stack) : void 0 }).catch(() => null);
  if (esperar) esperar(p2);
  return p2;
}

// src/shared/bibliotecaHttp.ts
init_ai();
init_biblioteca();
var json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
var dec = (v) => {
  try {
    return decodeURIComponent(v || "");
  } catch {
    return v || "";
  }
};
async function bibliotecaRoute(req, path) {
  if (!path.startsWith("/api/biblioteca")) return null;
  try {
    if (req.method === "GET" && path === "/api/biblioteca") {
      const docs = await listDocs();
      return json({ docs, usado: docs.reduce((a, d) => a + d.size, 0), max: MAX_TOTAL, maxArchivo: MAX_FILE, parte: PART_BYTES });
    }
    if (req.method === "POST" && path === "/api/biblioteca/imagen") {
      const id = await saveImage(new Uint8Array(await req.arrayBuffer()));
      return json({ id, url: `/api/biblioteca/imagen/${id}` });
    }
    const im = /^\/api\/biblioteca\/imagen\/([a-z0-9]{8,32})$/.exec(path);
    if (im && req.method === "GET") {
      const r = await readImage(im[1]);
      if (!r) return json({ error: "No encontr\xE9 esa imagen." }, 404);
      return new Response(r.bytes, { headers: { "content-type": r.mime, "content-length": String(r.bytes.length), "cache-control": "private, max-age=31536000, immutable", "x-content-type-options": "nosniff" } });
    }
    let m = /^\/api\/biblioteca\/archivo\/([a-z0-9]{8,32})(?:\/.*)?$/.exec(path);
    if (m && (req.method === "GET" || req.method === "HEAD")) {
      const meta = await getDocMeta(m[1]);
      if (!meta) return json({ error: "No encontr\xE9 ese archivo." }, 404);
      const range = parseRange(req.headers.get("range"), meta.size);
      if (range === "invalid") return new Response(null, { status: 416, headers: { "content-range": `bytes */${meta.size}` } });
      const download = new URL(req.url).searchParams.get("descargar") === "1";
      const ascii = meta.nombre.replace(/[^\x20-\x7e]/g, "_").replace(/"/g, "");
      const headers = {
        "content-type": meta.tipo,
        "accept-ranges": "bytes",
        "content-disposition": `${download ? "attachment" : "inline"}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(meta.nombre)}`,
        // un archivo nunca cambia (cada subida tiene su propio id): el navegador lo guarda y la 2.ª vez abre al tiro
        "cache-control": "private, max-age=31536000, immutable",
        "x-content-type-options": "nosniff",
        // un .html guardado se muestra como texto, nunca se ejecuta dentro del portal
        ...meta.tipo.startsWith("text/html") ? { "content-security-policy": "sandbox" } : {}
      };
      if (req.method === "HEAD") return new Response(null, { headers: { ...headers, "content-length": String(meta.size) } });
      const r = await streamDocument(m[1], range || void 0);
      if (!r) return json({ error: "No encontr\xE9 ese archivo." }, 404);
      if (range)
        return new Response(r.stream, { status: 206, headers: { ...headers, "content-length": String(range.end - range.start + 1), "content-range": `bytes ${range.start}-${range.end}/${meta.size}` } });
      return new Response(r.stream, { headers: { ...headers, "content-length": String(meta.size) } });
    }
    if (req.method === "POST" && path === "/api/biblioteca/subir") {
      const h = req.headers;
      const bytes = new Uint8Array(await req.arrayBuffer());
      const meta = await uploadPart({
        id: h.get("x-id") || "",
        parte: Number(h.get("x-parte")),
        total: Number(h.get("x-total")),
        size: Number(h.get("x-size")),
        nombre: dec(h.get("x-nombre")),
        tipo: h.get("x-tipo") || "",
        materia: dec(h.get("x-materia")),
        bytes
      });
      return json({ ok: true, listo: !!meta, doc: meta });
    }
    m = /^\/api\/biblioteca\/ficha\/([a-z0-9]{8,32})$/.exec(path);
    if (m && req.method === "GET") {
      const f = await leerFicha(m[1]);
      return f ? json({ ficha: f }) : json({ error: "Este documento todav\xEDa no tiene ficha." }, 404);
    }
    m = /^\/api\/biblioteca\/procesar\/([a-z0-9]{8,32})$/.exec(path);
    if (m && req.method === "POST") {
      const id = m[1];
      if (!await getDocMeta(id)) return json({ error: "No encontr\xE9 ese archivo." }, 404);
      const enc2 = new TextEncoder();
      const stream = new ReadableStream({
        async start(ctl) {
          const send = (o) => ctl.enqueue(enc2.encode(JSON.stringify(o) + "\n"));
          const vivo = setInterval(() => send({ k: 1 }), 8e3);
          try {
            send({ done: true, ...await procesarDocumento(id) });
          } catch (e) {
            await errorDelServidor("/api/biblioteca/procesar", e, void 0, e instanceof AiUnavailableError ? "aviso" : "error");
            send({ error: e?.message || "Cinnabot no pudo leer el documento", retryAfterSec: e?.retryAfterSec });
          } finally {
            clearInterval(vivo);
          }
          ctl.close();
        }
      });
      return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" } });
    }
    m = /^\/api\/biblioteca\/convertir\/([a-z0-9]{8,32})$/.exec(path);
    if (m && req.method === "POST") {
      const w = await getDocMeta(m[1]);
      if (!w) return json({ error: "No encontr\xE9 ese archivo." }, 404);
      if (!esWord(w)) return json({ error: "Solo se convierten archivos Word (.docx)." }, 400);
      const ya = w.pdf ? await getDocMeta(w.pdf) : null;
      if (ya && !new URL(req.url).searchParams.has("rehacer")) return json({ doc: ya });
      if (!cfConfigured()) return json({ error: "Para pasar Word a PDF falta configurar Cloudflare (CF_ACCOUNT_ID y CF_BROWSER_TOKEN)." }, 503);
      const html = await req.text();
      if (html.length < 10) return json({ error: "Lleg\xF3 vac\xEDo." }, 400);
      if (html.length > 9e6) return json({ error: "El Word es muy grande para pasarlo a PDF (muchas im\xE1genes)." }, 413);
      const pdf = await htmlToPdf(plantillaWord(html, w.nombre), { a4: true });
      return json({ doc: await guardarVersionPdf(w.id, pdf) });
    }
    m = /^\/api\/biblioteca\/([a-z0-9]{8,32})$/.exec(path);
    if (m && req.method === "PATCH") {
      const b = await req.json().catch(() => ({}));
      if ("par" in b) {
        const docs = await setPair(m[1], b.par ? String(b.par) : null, b.rol === "original" ? "original" : "traduccion");
        return json({ docs });
      }
      return json({ doc: await updateDoc(m[1], { nombre: b.nombre, materia: b.materia, resumen: b.resumen }) });
    }
    if (m && req.method === "DELETE") return await deleteDoc(m[1]) ? json({ ok: true }) : json({ error: "No encontr\xE9 ese archivo." }, 404);
    return json({ error: "Ruta no encontrada" }, 404);
  } catch (e) {
    if (e instanceof LibraryError) return json({ error: e.message }, e.status);
    console.warn("biblioteca:", e?.message);
    return json({ error: "La biblioteca no respondi\xF3: " + String(e?.message || e).slice(0, 160) }, 500);
  }
}

// src/shared/discord.ts
init_ai();
init_prompts();
init_tasks();

// src/shared/cuadernosBuscar.ts
init_ai();
init_backup();
init_cuadernos();

// src/lib/cuadernoDraw.ts
function rotPt(x, y, cx, cy, deg) {
  const a = deg * Math.PI / 180, c = Math.cos(a), s4 = Math.sin(a);
  return { x: cx + (x - cx) * c - (y - cy) * s4, y: cy + (x - cx) * s4 + (y - cy) * c };
}
var centerOf = (i) => ({ x: i.x + i.w / 2, y: i.y + i.h / 2 });
function boxOf(it, textH = () => 40) {
  if (it.t === "s") {
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    for (let i = 0; i < it.p.length; i += 2) {
      x1 = Math.min(x1, it.p[i]);
      x2 = Math.max(x2, it.p[i]);
      y1 = Math.min(y1, it.p[i + 1]);
      y2 = Math.max(y2, it.p[i + 1]);
    }
    const m = it.w / 2;
    return { x: x1 - m, y: y1 - m, w: x2 - x1 + it.w, h: y2 - y1 + it.w };
  }
  if (it.t === "t") return { x: it.x, y: it.y, w: it.w, h: textH(it.id) };
  if (it.t === "i") {
    if (!it.r) return { x: it.x, y: it.y, w: it.w, h: it.h };
    const c = centerOf(it);
    const pts = [[it.x, it.y], [it.x + it.w, it.y], [it.x, it.y + it.h], [it.x + it.w, it.y + it.h]].map(([x, y]) => rotPt(x, y, c.x, c.y, it.r));
    const xs = pts.map((p2) => p2.x), ys = pts.map((p2) => p2.y);
    return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
  }
  return { x: Math.min(it.x, it.x + it.w), y: Math.min(it.y, it.y + it.h), w: Math.abs(it.w), h: Math.abs(it.h) };
}

// src/shared/cuadernosBuscar.ts
var norm = (s4) => s4.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9ñ/ ]+/g, " ").replace(/\s+/g, " ").trim();
var MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
var DIAS2 = ["domingo", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];
var tz2 = () => getEnv("PORTAL_TZ") || "America/Bogota";
function localDate(d, zone = tz2()) {
  const p2 = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(d).map((x) => [x.type, x.value]));
  return `${p2.year}-${p2.month}-${p2.day}`;
}
var addDays2 = (iso2, n) => {
  const d = /* @__PURE__ */ new Date(iso2 + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
function fechaPedida(q, now = /* @__PURE__ */ new Date()) {
  const t = norm(q);
  const today = localDate(now);
  if (/\banteayer\b/.test(t)) return { date: addDays2(today, -2), anyYear: false };
  if (/\bayer\b/.test(t)) return { date: addDays2(today, -1), anyYear: false };
  if (/\bhoy\b/.test(t)) return { date: today, anyYear: false };
  let m = /\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?\b/.exec(t);
  if (m) {
    const y = m[3] ? m[3].length === 2 ? "20" + m[3] : m[3] : today.slice(0, 4);
    return { date: `${y}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`, anyYear: !m[3] };
  }
  m = new RegExp(`\\b(\\d{1,2}) de (${MESES.join("|")})(?: (?:de |del )?(\\d{4}))?`).exec(t);
  if (m) return { date: `${m[3] || today.slice(0, 4)}-${String(MESES.indexOf(m[2]) + 1).padStart(2, "0")}-${m[1].padStart(2, "0")}`, anyYear: !m[3] };
  m = new RegExp(`\\b(${DIAS2.join("|")})\\b`).exec(t);
  if (m) {
    const todayDow = (/* @__PURE__ */ new Date(today + "T12:00:00Z")).getUTCDay();
    const back = (todayDow - DIAS2.indexOf(m[1]) + 7) % 7;
    return { date: addDays2(today, -back), anyYear: false };
  }
  return null;
}
function fechasDe(a) {
  const out = [localDate(new Date(a.creado))];
  const m = /\b(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})\b/.exec(a.titulo);
  if (m) out.push(`${m[3].length === 2 ? "20" + m[3] : m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`);
  return out;
}
var STOP2 = new Set("apunte apuntes cuaderno cuadernos de del la el los las mi mis sobre que me hablame habla explicame explica resume resumeme dime cuentame muestrame tengo hay en un una por favor con y o a al lo le es tema dia fecha materia".split(" "));
function materiaPedida(q, materias) {
  const t = norm(q);
  let best = null, score = 0;
  for (const m of materias) {
    const name = norm(m.nombre);
    let s4 = 0;
    if (t.includes(name)) s4 = 100 + name.length;
    else
      for (const w of name.split(" ").filter((w2) => w2.length > 3))
        if (t.split(" ").some((qw) => qw.length > 3 && (w.startsWith(qw) || qw.startsWith(w.slice(0, 5))))) s4 += 20 + w.length;
    if (s4 > score) best = m, score = s4;
  }
  return best;
}
function buscarApunte(q, ix, now = /* @__PURE__ */ new Date()) {
  const materia = materiaPedida(q, ix.materias);
  const f = fechaPedida(q, now);
  const byDate = (a) => !f || fechasDe(a).some((d) => f.anyYear ? d.slice(5) === f.date.slice(5) : d === f.date);
  let pool = ix.apuntes.filter((a) => !materia || a.materiaId === materia.id);
  const recent = (l) => [...l].sort((a, b) => b.actualizado.localeCompare(a.actualizado));
  const words = norm(q).split(" ").filter((w) => w.length > 3 && !STOP2.has(w) && !(materia && norm(materia.nombre).includes(w)) && !MESES.includes(w) && !DIAS2.includes(w) && !/^\d/.test(w));
  const topicScore = (a) => words.filter((w) => norm(`${a.titulo} ${a.vista || ""}`).includes(w)).length;
  if (f) {
    const hit = recent(pool.filter(byDate)).sort((a, b) => topicScore(b) - topicScore(a));
    if (hit.length) return { apunte: hit[0], materia, fecha: f.date, otros: hit.slice(1, 6), motivo: "exacto" };
    return { apunte: null, materia, fecha: f.date, otros: recent(pool).slice(0, 6), motivo: "sin-fecha" };
  }
  if (words.length) {
    const scored = recent(pool).map((a) => [a, topicScore(a)]).filter(([, s4]) => s4 > 0).sort((a, b) => b[1] - a[1]);
    if (scored.length) return { apunte: scored[0][0], materia, fecha: null, otros: scored.slice(1, 6).map(([a]) => a), motivo: "exacto" };
  }
  if (!pool.length) pool = materia ? [] : ix.apuntes;
  const r = recent(pool);
  return { apunte: r[0] || null, materia, fecha: null, otros: r.slice(1, 6), motivo: r.length ? "reciente" : "nada" };
}
var fieldData = (f) => {
  try {
    return JSON.parse(f?.data?.stringValue || "null");
  } catch {
    return null;
  }
};
async function leerIndice() {
  const d = fieldData(await getDoc("horario", "spaces", CUADERNOS_INDEX));
  return { materias: Array.isArray(d?.materias) ? d.materias : [], apuntes: Array.isArray(d?.apuntes) ? d.apuntes : [] };
}
async function leerPaginas(a) {
  return Promise.all(a.paginas.slice(0, 30).map(async (id) => fieldData(await getDoc("horario", "spaces", pageDocId(id)).catch(() => null))?.items || []));
}
var portalUrl2 = () => (getEnv("PORTAL_URL") || "https://sophii.netlify.app").replace(/\/+$/, "");
var apunteUrl = (a) => `${portalUrl2()}/?cuaderno=${encodeURIComponent(a.id)}`;
var fechaBonita = (iso2) => {
  const [y, m, d] = iso2.split("-").map(Number);
  return `${d} de ${MESES[m - 1]} de ${y}`;
};
async function cuadernoContexto(q, now = /* @__PURE__ */ new Date()) {
  const ix = await leerIndice();
  if (!ix.apuntes.length) return { text: "[CUADERNOS] Sophia todav\xEDa no tiene apuntes en Cuadernos.", links: [] };
  const r = buscarApunte(q, ix, now);
  const matName = (id) => ix.materias.find((m) => m.id === id)?.nombre || "sin materia";
  const lista2 = (l) => l.map((a2) => `- \xAB${a2.titulo}\xBB (${matName(a2.materiaId)}, ${localDate(new Date(a2.creado))})`).join("\n");
  if (!r.apunte) {
    const quePidio = [r.materia ? `de ${r.materia.nombre}` : "", r.fecha ? `del ${fechaBonita(r.fecha)}` : ""].filter(Boolean).join(" ");
    return {
      text: `[CUADERNOS] No hay ning\xFAn apunte ${quePidio || "que calce"}.${r.otros.length ? ` Apuntes que s\xED existen${r.materia ? ` de ${r.materia.nombre}` : ""}:
${lista2(r.otros)}` : ""}
D\xEDselo con cari\xF1o y ofr\xE9cele los que s\xED existen.`,
      links: []
    };
  }
  const a = r.apunte;
  const pages = await leerPaginas(a);
  let ink = 0;
  const body = pages.map((items, n) => {
    ink += items.filter((i) => i.t === "s" && !i.hl).length;
    const pies = items.filter((i) => i.t === "i").map((i) => `[imagen${i.pie ? `: ${i.pie}` : ""}]`);
    const t = [textoDePagina({ items }), ...pies].filter(Boolean).join("\n");
    return t ? `--- P\xE1gina ${n + 1} ---
${t}` : "";
  }).filter(Boolean).join("\n\n").slice(0, 14e3);
  const head = `[APUNTE DE SOPHIA (Cuadernos) \u2014 \xAB${a.titulo}\xBB, materia ${matName(a.materiaId)}, creado el ${fechaBonita(localDate(new Date(a.creado)))}, ${a.paginas.length} p\xE1gina(s)${a.adjuntos?.length ? `, con PDF adjunto: ${a.adjuntos.map((x) => x.nombre).join(", ")}` : ""}]`;
  const nota2 = (r.motivo === "reciente" ? "\n(No dijo una fecha o tema exacto: es su apunte m\xE1s reciente" + (r.materia ? ` de ${r.materia.nombre}` : "") + ". Menci\xF3nalo.)" : "") + (ink ? `
(Adem\xE1s tiene ${ink} trazo(s) escritos a mano que desde Discord no se pueden leer; si parece que falta contenido, sugi\xE9rele usar \xABLeer letra\xBB en el portal.)` : "") + (r.otros.length ? `
Otros apuntes que tambi\xE9n calzan:
${lista2(r.otros)}` : "");
  return {
    text: `${head}
${body || "(No tiene texto escrito; solo dibujos o escritura a mano.)"}${nota2}
Expl\xEDcale o resp\xF3ndele usando este apunte: es lo que ella escribi\xF3. Puedes complementar con conocimiento m\xE9dico, diciendo qu\xE9 es complemento.`,
    links: [{ label: `\u{1F4D3} ${a.titulo} \xB7 ${matName(a.materiaId)}`, url: apunteUrl(a) }],
    apunte: { id: a.id, titulo: a.titulo, paginas: a.paginas.length, tinta: ink }
  };
}
var escHtml = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
var NUEVO = "__nuevo__";
var recientes = (l) => [...l].sort((a, b) => b.actualizado.localeCompare(a.actualizado));
function opcionesCuaderno(ix, escrito) {
  const q = norm(escrito);
  return ix.materias.filter((m) => !q || norm(m.nombre).includes(q)).slice(0, 25).map((m) => ({ name: `${m.icono || "\u{1F4D3}"} ${m.nombre}`.slice(0, 100), value: m.id }));
}
function opcionesApunte(ix, cuaderno, escrito, now = /* @__PURE__ */ new Date()) {
  const mat = ix.materias.find((m) => m.id === cuaderno) || materiaPedida(cuaderno || "", ix.materias);
  const q = norm(escrito);
  const lista2 = recientes(ix.apuntes.filter((a) => (!mat || a.materiaId === mat.id) && (!q || norm(a.titulo).includes(q))));
  const hoy = fechaCorta(/* @__PURE__ */ new Date(localDate(now) + "T12:00:00Z"));
  return [{ name: `\uFF0B Apunte nuevo (${hoy})`, value: NUEVO }, ...lista2.slice(0, 24).map((a) => ({ name: `${a.titulo} \xB7 ${a.paginas.length} p\xE1g.`.slice(0, 100), value: a.id }))];
}
async function agregarNota(o) {
  const now = o.now || /* @__PURE__ */ new Date();
  const texto = o.texto.trim().slice(0, 1800);
  if (!texto) throw new Error("Escribe el texto que quieres anotar.");
  let ix = await loadIndice();
  const mat = ix.materias.find((m) => m.id === o.cuaderno) || materiaPedida(o.cuaderno, ix.materias);
  if (!mat) throw new Error(ix.materias.length ? `No encontr\xE9 el cuaderno \xAB${o.cuaderno}\xBB. Tus cuadernos: ${ix.materias.map((m) => m.nombre).join(", ")}.` : "Todav\xEDa no tienes cuadernos. Crea uno en el portal (Cuadernos \u2192 Nueva materia).");
  let a = o.apunte && o.apunte !== NUEVO ? ix.apuntes.find((x) => x.id === o.apunte && x.materiaId === mat.id) : void 0;
  if (o.apunte && o.apunte !== NUEVO && !a) a = recientes(ix.apuntes.filter((x) => x.materiaId === mat.id && norm(x.titulo).includes(norm(o.apunte))))[0];
  if (!a && o.apunte !== NUEVO) a = recientes(ix.apuntes.filter((x) => x.materiaId === mat.id))[0];
  let creado = false;
  if (!a) {
    const iso2 = now.toISOString();
    a = { id: uid(), materiaId: mat.id, titulo: fechaCorta(/* @__PURE__ */ new Date(localDate(now) + "T12:00:00Z")), creado: iso2, actualizado: iso2, paginas: [uid()], fondo: "lineas", adjuntos: [] };
    const nuevo = a;
    ix = await mutateIndice((i) => void i.apuntes.push(nuevo));
    creado = true;
  }
  const hora2 = new Intl.DateTimeFormat("es-CL", { timeZone: tz2(), day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now).replace(",", "");
  const html = `<span style="color:#7c3aed">\u{1F4AC} Discord \xB7 ${escHtml(o.autor.slice(0, 40))} \xB7 ${hora2}</span><br><span style="color:#312e81;text-decoration:underline;text-decoration-color:#8b5cf6;text-decoration-thickness:2px">${escHtml(texto).replace(/\n/g, "<br>")}</span>`;
  const nota2 = { id: uid(), t: "t", x: 70, y: 62, w: 860, fs: 20, html };
  const alto = altoTexto(nota2);
  let n = a.paginas.length - 1;
  let pid = a.paginas[n];
  const { pagina } = await loadPagina(pid);
  const est = (id2) => {
    const t = pagina.items.find((i) => i.id === id2);
    return t ? altoTexto(t) : 40;
  };
  const fondo = pagina.items.reduce((m, i) => Math.max(m, ((b) => b.y + b.h)(boxOf(i, est))), 0);
  let items = pagina.items;
  nota2.y = pagina.items.length ? Math.round(fondo + 80) : 62;
  if (nota2.y + alto > PAGE_H - 50) {
    pid = uid();
    items = [];
    nota2.y = 62;
    const id2 = a.id;
    ix = await mutateIndice((i) => {
      const x = i.apuntes.find((y) => y.id === id2);
      if (x) x.paginas.push(pid);
    });
    n = (ix.apuntes.find((y) => y.id === id2)?.paginas.length || a.paginas.length + 1) - 1;
  }
  await savePagina(pid, { items: [...items, nota2] });
  const id = a.id;
  ix = await mutateIndice((i) => {
    const x = i.apuntes.find((y) => y.id === id);
    if (x) x.actualizado = now.toISOString();
  });
  const final = ix.apuntes.find((y) => y.id === id) || a;
  return { apunte: final, materia: mat, pagina: n + 1, creado, url: apunteUrl(final) };
}
var etiqueta = (html, y) => ({ id: uid(), t: "t", x: 70, y, w: 860, fs: 16, html: `<span style="color:#7c3aed">${html}</span>` });
function repartir(texto, paginas, y) {
  const lineas = htmlDeApunte(texto).split("<br>");
  let bloque = [];
  const cerrar = () => {
    if (!bloque.length || !bloque.some((l) => l.trim())) return void (bloque = []);
    const t = { id: uid(), t: "t", x: 70, y, w: 860, fs: 20, html: bloque.join("<br>") };
    paginas[paginas.length - 1].push(t);
    y += altoTexto(t) + 12;
    bloque = [];
  };
  for (const l of lineas) {
    if (l.startsWith("<b ") && bloque.length) cerrar();
    const prueba = { id: "x", t: "t", x: 70, y, w: 860, fs: 20, html: [...bloque, l].join("<br>") };
    if (y + altoTexto(prueba) > PAGE_H - 60) {
      cerrar();
      paginas.push([]);
      y = 62;
    }
    bloque.push(l);
    if (bloque.length >= 24) cerrar();
  }
  cerrar();
  return paginas;
}
function htmlDeApunte(texto) {
  return texto.split(/\n/).map((l) => {
    const t = l.trim();
    if (!t) return "";
    const h = /^#{1,4}\s*(.+)$/.exec(t);
    if (h) return `<b style="color:#4c1d95">${escHtml(h[1].replace(/\*\*/g, ""))}</b>`;
    const li = /^[-•*]\s+(.+)$/.exec(t);
    const cuerpo = escHtml((li ? li[1] : t).replace(/\*\*/g, "")).replace(/\*([^*]+)\*/g, "$1");
    return li ? `\u2022 ${cuerpo}` : cuerpo;
  }).join("<br>").replace(/(<br>){3,}/g, "<br><br>");
}
async function crearApunte(o) {
  const now = o.now || /* @__PURE__ */ new Date();
  let ix = await loadIndice();
  const mat = ix.materias.find((m) => m.id === o.cuaderno) || materiaPedida(o.cuaderno, ix.materias);
  if (!mat) throw new Error(ix.materias.length ? `No encontr\xE9 el cuaderno \xAB${o.cuaderno}\xBB. Tus cuadernos: ${ix.materias.map((m) => m.nombre).join(", ")}.` : "Todav\xEDa no tienes cuadernos. Crea uno en el portal (Cuadernos \u2192 Nueva materia).");
  const hora2 = new Intl.DateTimeFormat("es-CL", { timeZone: tz2(), day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now).replace(",", "");
  const titulo = (o.titulo || "").replace(/\s+/g, " ").trim().slice(0, 80) || fechaCorta(/* @__PURE__ */ new Date(localDate(now) + "T12:00:00Z"));
  const paginas = repartir((o.texto || "").slice(0, 2e4), [[etiqueta(`${escHtml(o.origen || "\u{1F4AC} Creado desde Discord")} \xB7 ${escHtml(o.autor.slice(0, 40))} \xB7 ${hora2}`, 40)]], 90);
  const ids = paginas.map(() => uid());
  for (let n = 0; n < paginas.length; n++) await savePagina(ids[n], { items: paginas[n] });
  const iso2 = now.toISOString();
  const a = { id: uid(), materiaId: mat.id, titulo, creado: iso2, actualizado: iso2, paginas: ids, fondo: "lineas", adjuntos: [] };
  ix = await mutateIndice((i) => void i.apuntes.push(a));
  return { apunte: a, materia: mat, pagina: paginas.length, creado: true, url: apunteUrl(a) };
}
async function anexarTexto(o) {
  const now = o.now || /* @__PURE__ */ new Date();
  let ix = await loadIndice();
  const mat = ix.materias.find((m) => m.id === o.cuaderno) || materiaPedida(o.cuaderno, ix.materias);
  if (!mat) throw new Error(`No encontr\xE9 el cuaderno \xAB${o.cuaderno}\xBB.`);
  let a = o.apunte ? ix.apuntes.find((x) => x.id === o.apunte) : void 0;
  if (!a) a = recientes(ix.apuntes.filter((x) => x.materiaId === mat.id))[0];
  if (!a) return crearApunte({ cuaderno: mat.id, texto: o.texto, autor: o.autor, now });
  const hora2 = new Intl.DateTimeFormat("es-CL", { timeZone: tz2(), day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now).replace(",", "");
  const ultimaId = a.paginas[a.paginas.length - 1];
  const { pagina } = await loadPagina(ultimaId);
  const est = (id2) => {
    const t = pagina.items.find((i) => i.id === id2);
    return t ? altoTexto(t) : 40;
  };
  const fondo = pagina.items.reduce((m, i) => Math.max(m, ((b) => b.y + b.h)(boxOf(i, est))), 0);
  let y = pagina.items.length ? Math.round(fondo + 80) : 40;
  const paginas = [[...pagina.items]];
  if (y + 120 > PAGE_H - 60) paginas.push([]), y = 40;
  paginas[paginas.length - 1].push(etiqueta(`\u{1F4AC} Discord \xB7 ${escHtml(o.autor.slice(0, 40))} \xB7 ${hora2}`, y));
  repartir(o.texto.slice(0, 2e4), paginas, y + 40);
  const ids = [ultimaId, ...paginas.slice(1).map(() => uid())];
  for (let n = 0; n < paginas.length; n++) await savePagina(ids[n], { items: paginas[n] });
  const id = a.id;
  ix = await mutateIndice((i) => {
    const x = i.apuntes.find((y2) => y2.id === id);
    if (x) {
      x.paginas.push(...ids.slice(1));
      x.actualizado = now.toISOString();
    }
  });
  const final = ix.apuntes.find((y2) => y2.id === id) || a;
  return { apunte: final, materia: mat, pagina: final.paginas.length, creado: false, url: apunteUrl(final) };
}
async function eliminarApunte(id) {
  const ix = await loadIndice();
  const a = ix.apuntes.find((x) => x.id === id);
  if (!a) return null;
  await mutateIndice((i) => void (i.apuntes = i.apuntes.filter((x) => x.id !== id)));
  for (const p2 of a.paginas) await deletePagina(p2).catch(() => {
  });
  return a;
}
async function moverApunte(id, materiaId) {
  let movido = null;
  await mutateIndice((i) => {
    const x = i.apuntes.find((y2) => y2.id === id);
    if (x && i.materias.some((m) => m.id === materiaId)) {
      x.materiaId = materiaId;
      x.actualizado = (/* @__PURE__ */ new Date()).toISOString();
      movido = { ...x };
    }
  });
  return movido;
}

// src/shared/discord.ts
init_cuadernos();
init_memoriaSophia();

// src/shared/discordApi.ts
init_ai();
var discordApi = () => (getEnv("DISCORD_API_BASE") || "https://discord.com/api/v10").replace(/\/+$/, "");
var DISCORD_MAX_UPLOAD = 98e5;
function toDiscordChunks(text, limit = 1950, max = 5) {
  let t = (text || "").replace(/<think>[\s\S]*?<\/think>/g, "").replace(/```mermaid[\s\S]*?```/g, "").replace(/^\s*(IMAGEN|DIAGRAMA)\s*:.*$/gim, "").replace(/\n{3,}/g, "\n\n").trim();
  if (!t) t = "No me sali\xF3 una respuesta esta vez \u{1F97A} \xBFLo intentas de nuevo?";
  const out = [];
  while (t.length > limit) {
    let cut = t.lastIndexOf("\n\n", limit);
    if (cut < limit * 0.5) cut = t.lastIndexOf("\n", limit);
    if (cut < limit * 0.5) cut = t.lastIndexOf(" ", limit);
    if (cut < limit * 0.5) cut = limit;
    let part = t.slice(0, cut);
    let rest = t.slice(cut).replace(/^\s+/, "");
    if ((part.match(/```/g) || []).length % 2 === 1) {
      part += "\n```";
      rest = "```\n" + rest;
    }
    out.push(part);
    t = rest;
  }
  out.push(t);
  return out.slice(0, max);
}
async function webhook(appId, token, method, content, files = []) {
  const url2 = `${discordApi()}/webhooks/${appId}/${token}${method === "PATCH" ? "/messages/@original" : ""}`;
  const payload = { content, allowed_mentions: { parse: [] } };
  let init;
  if (files.length) {
    payload.attachments = files.map((f, i) => ({ id: i, filename: f.name }));
    const fd = new FormData();
    fd.append("payload_json", JSON.stringify(payload));
    files.forEach((f, i) => fd.append(`files[${i}]`, new Blob([f.bytes], { type: f.mime || "application/octet-stream" }), f.name));
    init = { method, body: fd };
  } else {
    init = { method, headers: { "content-type": "application/json" }, body: JSON.stringify(payload) };
  }
  const r = await fetch(url2, init);
  if (!r.ok) {
    const t = (await r.text()).slice(0, 200);
    console.warn("Discord webhook", method, r.status, t);
    if (files.length && (r.status === 413 || /entity too large|file.*large/i.test(t))) throw Object.assign(new Error("archivo muy grande para Discord"), { tooLarge: true });
  }
}
async function reply(it, text, files = [], max = 5) {
  const chunks = toDiscordChunks(text, 1950, max);
  await webhook(it.application_id, it.token, "PATCH", chunks[0], files);
  for (const c of chunks.slice(1)) await webhook(it.application_id, it.token, "POST", c);
}
async function fetchAttachment(url2, max) {
  try {
    const r = await fetch(url2);
    if (!r.ok) return null;
    const len = Number(r.headers.get("content-length") || 0);
    if (len && len > max) return null;
    const b = new Uint8Array(await r.arrayBuffer());
    return b.length > max ? null : b;
  } catch {
    return null;
  }
}
function toBase64(buf) {
  let bin = "";
  for (let i = 0; i < buf.length; i += 32768) bin += String.fromCharCode(...buf.subarray(i, i + 32768));
  return btoa(bin);
}

// src/lib/claseApps.ts
var nrm3 = (t) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9ñ]+/g, " ").trim();
var STOP3 = /* @__PURE__ */ new Set(["de", "del", "la", "el", "las", "los", "y", "en", "con", "desde", "para", "una", "un", "app"]);
var GENERIC_SLUGS = /* @__PURE__ */ new Set(["clase", "preguntas", "quiz", "parcial"]);
var OPEN_VERB = /\b(abre|abrir|abreme|revisa|revisemos|revisar|muestra|muestrame|mira|miremos|veamos|ve a|vamos a|lee|leeme|leamos|explicame|explica|repasa|repasemos|en el|en la|del|de la)\b/;
function findApp(text, apps) {
  const t = ` ${nrm3(text)} `;
  let best = null;
  for (const a of apps) {
    const name = nrm3(a.nombre);
    if (!name) continue;
    let score = t.includes(` ${name} `) ? 1 : 0;
    if (!score) {
      const words = name.split(" ").filter((w) => w.length >= 3 && !STOP3.has(w));
      if (!words.length) continue;
      score = words.filter((w) => t.includes(` ${w} `)).length / words.length;
    }
    const slug = nrm3(a.slug || "");
    if (slug.length >= 4 && !GENERIC_SLUGS.has(slug) && t.includes(` ${slug} `) && OPEN_VERB.test(nrm3(text))) score = Math.max(score, 0.8);
    if (score > (best?.score || 0) || best && score === best.score && name.length > nrm3(best.app.nombre).length) best = { app: a, score };
  }
  if (!best) return null;
  return best.score >= 0.99 || best.score >= 0.66 || best.score >= 0.5 && OPEN_VERB.test(nrm3(text)) ? best.app : null;
}
function resolveSection(text, app, frags, retrieve) {
  const ids = [app.fuente, ...app.fuentesExtra || []].filter(Boolean);
  const mine = frags.filter((f) => ids.includes(f.sourceId));
  const primary = mine.filter((f) => f.sourceId === app.fuente);
  const q = nrm3(text);
  const wantsSummary = /\bresum/.test(q);
  const broad = wantsSummary || /\b(capitulo|cap|unidad|tema|documento|doc)\b/.test(q);
  const cap = /\b(?:capitulo|cap)\s*(\d{1,2})\b/.exec(q)?.[1];
  const docN = /\b(?:documento|doc)\s*(\d{1,2})\b/.exec(q)?.[1];
  let pool = primary.length ? primary : mine;
  if (docN) {
    const byDoc = pool.filter((f) => new RegExp(`documento\\s*${docN}\\b`, "i").test(nrm3(f.section) + " " + nrm3(f.title)));
    if (byDoc.length) pool = byDoc;
  }
  let hit;
  if (cap) hit = pool.find((f) => new RegExp(`^cap[i\xED]tulo\\s*${cap}\\b`, "i").test(f.title.trim()) || new RegExp(`\\bcap[i\xED]tulo\\s*${cap}\\b`, "i").test(f.title));
  if (!hit) {
    const nameWords = new Set(nrm3(app.nombre).split(" "));
    const clean = q.split(" ").filter((w) => !nameWords.has(w) && !STOP3.has(w)).join(" ");
    const rf2 = clean.trim() ? retrieve(clean, { only: ids }) : null;
    const c = rf2?.citations?.[0];
    if (c) hit = mine.find((f) => f.title === c.title && f.section === (c.section || "")) || { sourceId: c.sourceId, title: c.title, section: c.section || "", text: "" };
  }
  if (!hit) return { partes: [], context: pool.slice(0, 8).map((f) => `### ${f.title}
${f.text}`).join("\n\n").slice(0, 9e3), seccion: app.nombre, resumen: wantsSummary };
  const chapter = hit.title.split("\u2192")[0].trim();
  const leaf = hit.title.split("\u2192").pop().replace(/\(\d+\/\d+\)/, "").trim();
  if (broad || cap) {
    const same = mine.filter((f) => f.title.split("\u2192")[0].trim() === chapter && f.section === hit.section);
    const context = (same.length ? same : [hit]).map((f) => `### ${f.title}
${f.text}`).join("\n\n").slice(0, 9e3);
    return { partes: [chapter, leaf], context, seccion: chapter, resumen: wantsSummary || /resumen/i.test(hit.section) };
  }
  const rf = retrieve(text, { only: ids });
  return { partes: [leaf, chapter], context: (hit.text ? `### ${hit.title}
${hit.text}

` : "") + (rf?.context || ""), seccion: hit.title.replace("\u2192", "\u203A"), resumen: wantsSummary || /resumen/i.test(hit.section) };
}

// src/shared/discordLibrary.ts
init_biblioteca();
init_bibliotecaFicha();
init_sophiaData();
init_search();
var sinTildes3 = (t) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
var WANTS_SHOW = /\b(muestra(me|nos)?|mostrar|ensena(me)?|foto|captura|pantallazo|abre(me)?|abrir)\b/;
async function findSection(question) {
  const { apps, frags, index } = await studyCatalog();
  const app = findApp(question, apps);
  if (!app) return null;
  const retrieve = (q2, o = {}) => {
    const hits2 = index.search(q2, { sources: o.only ? new Set(o.only) : void 0, k: 4, perSource: 4 });
    return { citations: hits2.map((h) => ({ title: h.title, section: h.section, sourceId: h.sourceId })), context: hits2.map((h) => `### ${h.title}
${h.text}`).join("\n\n") };
  };
  const r = resolveSection(question, app, frags, retrieve);
  let partes = r.partes;
  let texto = (r.context || "").trim();
  let seccion = r.seccion || app.nombre;
  const ids = [app.fuente, ...app.fuentesExtra || []].filter(Boolean);
  const mine = frags.filter((f) => ids.includes(f.sourceId));
  const q = sinTildes3(question);
  const docN = /\b(?:documento|doc)\s*(\d{1,2})\b/.exec(q)?.[1];
  if (docN) {
    const nameWords = new Set(sinTildes3(app.nombre).split(/[^a-z0-9ñ]+/));
    const topic = q.replace(/[^a-z0-9ñ ]+/g, " ").split(" ").filter((w) => w.length > 2 && !nameWords.has(w) && !/^(muestra\w*|ensena\w*|mostrar|foto|captura|resumen|resumenes|documento|doc|del|las|los|que|para|completo|entero|todo|toda|app|pagina|abre\w*|ver)$/.test(w) && !/^\d+$/.test(w));
    const docFrags = mine.filter((f) => new RegExp(`documento\\s*${docN}\\b`, "i").test(sinTildes3(f.section)));
    if (docFrags.length && !topic.length) {
      const first = docFrags[0].title.split("\u2192")[0].trim();
      partes = [first];
      seccion = docFrags[0].section;
      texto = docFrags.map((f) => `### ${f.title.replace(/\s*→\s*/g, " \u203A ")}
${f.text}`).join("\n\n");
    } else if (docFrags.length && !partes.some((p2) => docFrags.some((f) => f.title.includes(p2)))) {
      const hit = new SourceIndex(docFrags).search(topic.join(" "), { k: 1, perSource: 1 })[0];
      if (hit) {
        const chapter = hit.title.split("\u2192")[0].trim();
        const leaf = hit.title.split("\u2192").pop().replace(/\(\d+\/\d+\)/, "").trim();
        partes = [leaf, chapter];
        seccion = hit.title.replace(/\s*→\s*/g, " \u203A ");
        texto = docFrags.filter((f) => f.title.split("\u2192")[0].trim() === chapter).map((f) => `### ${f.title.replace(/\s*→\s*/g, " \u203A ")}
${f.text}`).join("\n\n");
      }
    }
  }
  if (!partes.length) texto = "";
  return { app: { slug: app.slug, nombre: app.nombre }, partes, resumen: !!r.resumen, seccion, texto, url: portalAppUrl(app.slug, partes, !!r.resumen) };
}
async function showSection(it, v, quien, pregunta) {
  const files = [];
  let nota2 = "";
  if (cfConfigured()) {
    try {
      files.push({ name: `${v.app.slug}.jpg`, bytes: await screenshotSection(appDirectUrl(v.app.slug), v.partes, v.resumen), mime: "image/jpeg" });
    } catch (e) {
      nota2 = `
-# \u{1F4F7} No pude sacar la foto: ${String(e?.message || e).slice(0, 140)}`;
    }
  } else nota2 = "\n-# \u{1F4F7} Para mandar fotos de las apps falta conectar Cloudflare (CF_ACCOUNT_ID y CF_BROWSER_TOKEN en Netlify).";
  const head = `> **${quien}:** ${pregunta.slice(0, 160).replace(/\n+/g, " ")}
### \u{1F4D6} ${v.app.nombre} \u203A ${v.seccion}
[Abrir en el portal](<${v.url}>)${nota2}

`;
  const pretty = v.texto.replace(/^### (.+)$/gm, "**$1**");
  const body = v.partes.length ? pretty || "_(Esta parte no tiene texto guardado en el buscador; mira la foto o \xE1brela en el portal.)_" : "_Aqu\xED tienes la app. P\xEDdeme una parte concreta (por ejemplo \xABmu\xE9strame el cap\xEDtulo 2 de \u2026\xBB) y te mando su texto._";
  const LIMIT = 8800;
  const long = head.length + body.length > LIMIT;
  if (long) files.push({ name: `${v.app.slug}-${v.seccion.replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").slice(0, 40).toLowerCase() || "seccion"}.md`, bytes: new TextEncoder().encode(`# ${v.app.nombre} \u203A ${v.seccion}

${v.texto}
`), mime: "text/markdown" });
  const shown = long ? body.slice(0, LIMIT - head.length - 200).replace(/\s+\S*$/, "") + "\n\n\u2026 _(sigue en el archivo .md adjunto, con el texto completo)_" : body;
  const full = head + shown;
  await reply(it, full + "\n-# \u{1F338} Cinnabot \xB7 texto de la app", files, 5);
}
var docLine = (d) => `- **${d.nombre}**${d.materia ? ` \xB7 ${d.materia}` : ""} \xB7 ${sizeLabel(d.size)} \xB7 [abrir](<${docUrl(d)}>)`;
function titleFromText(text) {
  const lines = text.split("\n").map((l) => l.trim()).filter((l) => l && !/^-#|^>/.test(l));
  const h = lines.find((l) => /^#{1,4}\s/.test(l)) || lines[0] || "Resumen";
  return h.replace(/^#+\s*/, "").replace(/[*_`~]/g, "").replace(/\s+/g, " ").trim().slice(0, 70) || "Resumen";
}
function cleanAnswer(text) {
  return text.split("\n").filter((l) => !/^-#\s/.test(l.trim())).join("\n").replace(/^> \*\*[^*]+:\*\*.*\n+/, "").trim();
}
async function saveAttachments(atts, extra) {
  const ok = [];
  const fail2 = [];
  for (const [i, a] of atts.slice(0, 5).entries()) {
    const bytes = await fetchAttachment(a.url, 6e7);
    if (!bytes) {
      fail2.push(`${a.filename} (no pude descargarlo)`);
      continue;
    }
    const ext = (/\.[a-z0-9]{1,5}$/i.exec(a.filename)?.[0] || "").toLowerCase();
    const nombre = extra.nombre ? (atts.length > 1 ? `${extra.nombre} ${i + 1}` : extra.nombre) + (/\.[a-z0-9]{1,5}$/i.test(extra.nombre) ? "" : ext) : a.filename;
    try {
      ok.push(await addDocument(bytes, { nombre, tipo: a.content_type, materia: extra.materia, origen: "discord", autor: extra.autor }));
    } catch (e) {
      fail2.push(`${a.filename} (${e?.message || "error"})`);
    }
  }
  return { ok, fail: fail2 };
}
async function saveText(text, extra) {
  const limpio = cleanAnswer(text);
  const titulo = extra.nombre?.replace(/\.(pdf|md)$/i, "") || titleFromText(limpio);
  const resumen = limpio.replace(/[#*_>`-]/g, " ").replace(/\s+/g, " ").slice(0, 500);
  if (cfConfigured()) {
    try {
      const pdf = await htmlToPdf(markdownToHtml(limpio, titulo));
      return await addDocument(pdf, { nombre: `${titulo}.pdf`, tipo: "application/pdf", materia: extra.materia, origen: "discord", autor: extra.autor, resumen });
    } catch (e) {
      if (e instanceof LibraryError) throw e;
    }
  }
  return addDocument(new TextEncoder().encode(`# ${titulo}

${limpio}
`), { nombre: `${titulo}.md`, tipo: "text/markdown", materia: extra.materia, origen: "discord", autor: extra.autor, resumen });
}
var savedMsg = (r) => (r.ok.length ? `\u{1F4DA} **Guardado en la biblioteca:**
${r.ok.map(docLine).join("\n")}` : "No pude guardar nada \u{1F63F}") + (r.fail.length ? `
\u26A0\uFE0F No se guard\xF3: ${r.fail.join(", ")}` : "") + `
-# \u{1F338} Cinnabot \xB7 [ver la biblioteca](<${libraryPageUrl()}>)`;
async function procesarYAvisar(it, docs) {
  for (const d of docs.slice(0, 3)) {
    try {
      const r = await procesarDocumento(d.id);
      if (r.ficha && r.meta) await webhook(it.application_id, it.token, "POST", textoFicha(r.meta, r.ficha));
    } catch (e) {
      console.warn("Ficha desde Discord:", e?.message);
    }
  }
}
async function saveFromMessage(it) {
  const d = it.data || {};
  const m = d.resolved?.messages?.[d.target_id];
  const user = it?.member?.user || it?.user || {};
  const autor = user.global_name || user.username || "Discord";
  if (!m) return reply(it, "No pude leer ese mensaje \u{1F97A}");
  try {
    if (m.attachments?.length) {
      const r = await saveAttachments(m.attachments, { autor });
      await reply(it, savedMsg(r));
      return procesarYAvisar(it, r.ok);
    }
    const text = [m.content, ...(m.embeds || []).map((e) => [e.title, e.description].filter(Boolean).join("\n"))].filter(Boolean).join("\n").trim();
    if (!text) return reply(it, "Ese mensaje no tiene archivos ni texto que guardar \u{1F97A}");
    const doc = await saveText(text, { autor });
    return reply(it, savedMsg({ ok: [doc], fail: [] }) + (doc.nombre.endsWith(".md") ? "\n-# Se guard\xF3 como texto (.md). Con Cloudflare conectado se guarda como PDF." : ""));
  } catch (e) {
    return reply(it, `No pude guardarlo: ${e?.message || e}`);
  }
}
async function saveCommand(it) {
  const d = it.data || {};
  const opt = (n) => (d.options || []).find((o) => o.name === n)?.value;
  const user = it?.member?.user || it?.user || {};
  const att = d.resolved?.attachments?.[opt("archivo")];
  if (!att) return reply(it, "Adjunta el archivo en la opci\xF3n \xABarchivo\xBB \u{1F4CE}");
  const r = await saveAttachments([att], { nombre: opt("nombre") ? String(opt("nombre")) : void 0, materia: opt("materia") ? String(opt("materia")) : void 0, autor: user.global_name || user.username || "Discord" });
  await reply(it, savedMsg(r));
  return procesarYAvisar(it, r.ok);
}
async function listCommand(it) {
  const q = String((it.data?.options || []).find((o) => o.name === "buscar")?.value || "").trim();
  const docs = q ? await searchDocs(q, 12) : (await listDocs()).slice(0, 12);
  const all = await listDocs();
  const head = q ? `### \u{1F4DA} Biblioteca \xB7 \xAB${q}\xBB` : `### \u{1F4DA} Biblioteca de documentos (${all.length})`;
  const body = docs.length ? docs.map(docLine).join("\n") : q ? "No encontr\xE9 nada con ese nombre \u{1F97A}" : "Todav\xEDa est\xE1 vac\xEDa. Guarda algo con `/guardar` o clic derecho \u2192 Apps \u2192 \xABGuardar en la biblioteca\xBB.";
  return reply(it, `${head}
${body}
-# \u{1F338} Cinnabot \xB7 [abrir la biblioteca](<${libraryPageUrl()}>)`);
}
async function fileCommand(it) {
  const q = String((it.data?.options || []).find((o) => o.name === "buscar")?.value || "").trim();
  const found = await searchDocs(q, 4);
  if (!found.length) return reply(it, `No encontr\xE9 \xAB${q}\xBB en la biblioteca \u{1F97A} Usa \`/biblioteca\` para ver la lista.`);
  const [d, ...otros] = found;
  const more = otros.length ? `

\xBFEra otro? ${otros.map((o) => `[${o.nombre}](<${docUrl(o)}>)`).join(" \xB7 ")}` : "";
  const text = `\u{1F4C4} **${d.nombre}**${d.materia ? ` \xB7 ${d.materia}` : ""} \xB7 ${sizeLabel(d.size)}
[Abrir en el navegador](<${docUrl(d)}>)${more}`;
  if (d.size <= DISCORD_MAX_UPLOAD) {
    const full = await readDocument(d.id);
    if (full) {
      try {
        return await reply(it, text, [{ name: d.nombre, bytes: full.bytes, mime: d.tipo }]);
      } catch (e) {
        if (!e?.tooLarge) throw e;
      }
    }
  }
  return reply(it, text + "\n-# Pesa m\xE1s de lo que Discord deja subir: \xE1brelo con el enlace.");
}
async function libraryAttachmentFor(question) {
  const q = sinTildes3(question);
  if (!/\b(biblioteca|pdf|documento guardado|archivo guardado)\b/.test(q)) return null;
  const clean = q.replace(/\b(resume|resumen|resumeme|explica|explicame|analiza|lee|el|la|los|las|de|del|mi|mis|pdf|biblioteca|archivo|documento|que|dice)\b/g, " ");
  if (!clean.trim()) return null;
  const [d] = await searchDocs(clean, 1);
  if (!d || !/^(application\/pdf|image\/)/.test(d.tipo) || d.size > 15e6) return null;
  return readDocument(d.id);
}

// src/shared/discord.ts
init_sophiaData();
var API = () => (getEnv("DISCORD_API_BASE") || "https://discord.com/api/v10").replace(/\/+$/, "");
var MAX_IMG = 4e6;
var MAX_PDF = 15e6;
var DISCORD_COMMANDS = [
  {
    name: "cinnabot",
    type: 1,
    description: "Preg\xFAntale algo a Cinnabot \u{1F338}",
    options: [
      { type: 3, name: "pregunta", description: "\xBFQu\xE9 quieres saber?", required: true, max_length: 1800 },
      { type: 11, name: "archivo", description: "Una foto, captura o PDF para que lo mire (opcional)", required: false },
      { type: 5, name: "pensar", description: "Pensar a fondo (m\xE1s lento y m\xE1s completo)", required: false }
    ],
    integration_types: [0, 1],
    contexts: [0, 1, 2]
  },
  { name: "Preguntar a Cinnabot", type: 3, integration_types: [0, 1], contexts: [0, 1, 2] },
  { name: "Guardar en la biblioteca", type: 3, integration_types: [0, 1], contexts: [0, 1, 2] },
  {
    name: "apuntar",
    type: 1,
    description: "Agrega una nota a un cuaderno \u{1F4D3} (queda subrayada en morado)",
    options: [
      { type: 3, name: "cuaderno", description: "El cuaderno (materia)", required: true, autocomplete: true },
      { type: 3, name: "texto", description: "Lo que quieres anotar", required: true, max_length: 1800 },
      { type: 3, name: "apunte", description: "En qu\xE9 apunte (si no eliges: el \xFAltimo de ese cuaderno)", required: false, autocomplete: true }
    ],
    integration_types: [0, 1],
    contexts: [0, 1, 2]
  },
  {
    name: "guardar",
    type: 1,
    description: "Guarda un archivo en la biblioteca del portal \u{1F4DA}",
    options: [
      { type: 11, name: "archivo", description: "El archivo (PDF, imagen, Word\u2026)", required: true },
      { type: 3, name: "nombre", description: "Nombre para guardarlo (opcional)", required: false, max_length: 100 },
      { type: 3, name: "materia", description: "Materia (opcional)", required: false, max_length: 60 }
    ],
    integration_types: [0, 1],
    contexts: [0, 1, 2]
  },
  {
    name: "biblioteca",
    type: 1,
    description: "Lista los documentos guardados \u{1F4DA}",
    options: [{ type: 3, name: "buscar", description: "Filtrar por nombre o materia (opcional)", required: false, max_length: 100 }],
    integration_types: [0, 1],
    contexts: [0, 1, 2]
  },
  {
    name: "archivo",
    type: 1,
    description: "Te manda un documento de la biblioteca \u{1F4C4}",
    options: [{ type: 3, name: "buscar", description: "Nombre (o parte) del archivo", required: true, max_length: 100 }],
    integration_types: [0, 1],
    contexts: [0, 1, 2]
  },
  {
    name: "horario",
    type: 1,
    description: "Clases de Sophia: ahora, hoy, ma\xF1ana o la semana \u{1F4C5}",
    options: [
      {
        type: 3,
        name: "cuando",
        description: "\xBFQu\xE9 quieres ver?",
        required: false,
        choices: [
          { name: "Ahora", value: "ahora" },
          { name: "Hoy", value: "hoy" },
          { name: "Ma\xF1ana", value: "manana" },
          { name: "Toda la semana", value: "semana" },
          { name: "Recordatorios", value: "recordatorios" }
        ]
      }
    ],
    integration_types: [0, 1],
    contexts: [0, 1, 2]
  },
  {
    name: "notas",
    type: 1,
    description: "Notas de Sophia y qu\xE9 necesita para pasar con 3,0 \u{1F4CA}",
    options: [{ type: 3, name: "materia", description: "Una materia (vac\xEDo = todas)", required: false, max_length: 80 }],
    integration_types: [0, 1],
    contexts: [0, 1, 2]
  }
];
var hexBytes = (h) => new Uint8Array((h.match(/../g) || []).map((b) => parseInt(b, 16)));
async function verifyDiscord(body, signature, timestamp, publicKey) {
  if (!signature || !timestamp || !publicKey || !/^[0-9a-f]{64}$/i.test(publicKey.trim()) || !/^[0-9a-f]+$/i.test(signature)) return false;
  try {
    const key = await crypto.subtle.importKey("raw", hexBytes(publicKey.trim()), { name: "Ed25519" }, false, ["verify"]);
    return await crypto.subtle.verify("Ed25519", key, hexBytes(signature), new TextEncoder().encode(timestamp + body));
  } catch {
    return false;
  }
}
var isPdf = (a) => /application\/pdf/i.test(a?.content_type || "") || /\.pdf$/i.test(a?.filename || "");
var imgsOf = (atts) => (atts || []).filter((a) => typeof a?.url === "string" && (/^image\/(png|jpe?g|webp|gif)/i.test(a?.content_type || "") && Number(a?.size || 0) <= MAX_IMG || isPdf(a) && Number(a?.size || 0) <= MAX_PDF)).slice(0, 3).map((a) => ({ url: a.url, mime: isPdf(a) ? "application/pdf" : String(a.content_type).split(";")[0], size: Number(a.size || 0), name: a.filename }));
function readQuestion(it) {
  const d = it?.data || {};
  const user = it?.member?.user || it?.user || {};
  const quien = user.global_name || user.username || "alguien";
  if (d.type === 3 || d.target_id) {
    const m = d.resolved?.messages?.[d.target_id];
    if (!m) return null;
    const imgs = imgsOf(m.attachments || []);
    const embeds = (m.embeds || []).map((e) => [e.title, e.description].filter(Boolean).join("\n")).filter(Boolean).join("\n");
    const texto = [m.content, embeds].filter(Boolean).join("\n").trim();
    if (!texto && !imgs.length) return null;
    return { texto, imagenes: imgs, pensar: false, quien, uid: user.id, autorCitado: m.author?.global_name || m.author?.username };
  }
  const opt = (n) => (d.options || []).find((o) => o.name === n)?.value;
  const attId = opt("archivo") || opt("imagen");
  const att = attId ? d.resolved?.attachments?.[attId] : null;
  return { texto: String(opt("pregunta") || "").trim(), imagenes: att ? imgsOf([att]) : [], pensar: !!opt("pensar"), quien, uid: user.id };
}
var DISCORD_RULES = `

[RESPONDES EN DISCORD]
- Usa Markdown de Discord: **negrita**, listas con "-", t\xEDtulos cortos con "###". Nada de tablas, HTML, diagramas mermaid ni l\xEDneas IMAGEN/DIAGRAMA.
- S\xE9 clara y directa: lo esencial primero. Normalmente 120\u2013300 palabras; m\xE1s solo si piden detalle o el tema lo exige (m\xE1x. ~550 palabras).
- Si te mandan un PDF, l\xE9elo completo: si piden resumen, haz un resumen ordenado por temas con lo m\xE1s importante para estudiar.
- Si te muestran una imagen, descr\xEDbela con criterio m\xE9dico y aclara que no reemplaza la evaluaci\xF3n de un profesional cuando sea un caso real.
- Si arriba vienen DATOS DEL PORTAL (horario, notas o material de sus apps), resp\xF3ndele con esos datos: son los reales de Sophia. Las cuentas de notas ya vienen hechas: no las recalcules ni inventes notas. Si el material de sus apps responde la pregunta, b\xE1sate en \xE9l y nombra la app. Los enlaces se agregan solos al final: no escribas URLs.`;
var sinTildes4 = (t) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
var WANTS_HORARIO = /\b(clases?|horarios?|toca|entro|salgo|agenda|recordatorios?|pendientes?|hoy|manana|ahora|semana|lunes|martes|miercoles|jueves|viernes|sabado|domingo)\b/;
var WANTS_NOTAS = /\b(notas?|promedios?|calificacion(es)?|aprob\w*|pasar|paso|reprob\w*|como voy|necesito sacar|ramos?|quiz(es)?|parciales)\b/;
var WANTS_CUADERNO = /\b(apuntes?|cuadernos?)\b/;
var WANTS_APP = /\b(muestra(me)?|abre|abrir|ensena(me)?|link|enlace|donde (esta|veo|encuentro))\b/;
async function portalContext(question) {
  const q = sinTildes4(question);
  const blocks = [];
  const links = [];
  let apunte;
  const cuaderno = WANTS_CUADERNO.test(q);
  const horario = WANTS_HORARIO.test(q) && (!cuaderno || /\b(clases?|horarios?|toca|entro|salgo|recordatorios?)\b/.test(q));
  const notas = WANTS_NOTAS.test(q);
  const jobs = [];
  const sobreSophia = contextoSophia().catch(() => "");
  if (horario)
    jobs.push(
      loadSpace().then((d) => void blocks.push(`[HORARIO Y RECORDATORIOS DE SOPHIA]
${scheduleSummary(d, localNow()).text}`)).catch(() => void blocks.push("[HORARIO] No pude leer el horario de la nube ahora mismo."))
    );
  if (notas)
    jobs.push(
      loadGrades().then(({ perfil, materias }) => {
        if (!materias.length) return void blocks.push("[NOTAS] No encontr\xE9 materias en la calculadora.");
        const m = findSubject(q, materias);
        const list2 = m ? [m, ...materias.filter((x) => x !== m)] : materias;
        blocks.push(
          `[NOTAS DE ${String(perfil?.nombre || "Sophia").toUpperCase()} \u2014 calculadora, escala 1,0 a 5,0, se aprueba con 3,0 o m\xE1s. C\xE1lculos ya hechos y exactos: \xFAsalos tal cual]
` + list2.map(subjectLine).join("\n\n")
        );
      }).catch(() => void blocks.push("[NOTAS] No pude leer la calculadora de notas ahora mismo."))
    );
  if (cuaderno)
    jobs.push(
      cuadernoContexto(question).then((r) => {
        blocks.push(r.text);
        links.push(...r.links);
        apunte = r.apunte;
      }).catch(() => void blocks.push("[CUADERNOS] No pude leer los apuntes de la nube ahora mismo."))
    );
  if (!(horario || notas || cuaderno) || q.length > 90)
    jobs.push(
      searchStudy(question, 5).then((hits2) => {
        if (!hits2.length) return;
        let used = 0;
        const body = hits2.map((h) => {
          const t = `[${h.app} \xB7 ${h.section} \u2014 ${h.title}]
${h.text.slice(0, 1500)}`;
          used += t.length;
          return used < 6e3 ? t : "";
        }).filter(Boolean).join("\n\n");
        blocks.push(`[MATERIAL DE LAS APPS Y APUNTES DE SOPHIA que calza con la pregunta]
${body}`);
        const seen = /* @__PURE__ */ new Set();
        for (const h of hits2) {
          if (!/^https?:/.test(h.url) || seen.has(h.url) || links.length >= 3) continue;
          seen.add(h.url);
          links.push({ label: `${h.app} \u203A ${h.title.replace(/\s*→\s*/g, " \u203A ").replace(/\(\d+\/\d+\)/, "").trim()}`, url: h.url });
        }
      }).catch(() => {
      })
    );
  if (WANTS_APP.test(q))
    jobs.push(
      findAppByName(question).then((a) => {
        if (a) links.unshift({ label: a.nombre, url: a.url });
      }).catch(() => {
      })
    );
  await Promise.all(jobs);
  const yo = await sobreSophia;
  if (yo) blocks.push(yo);
  return { text: blocks.join("\n\n"), links: links.slice(0, 4), apunte };
}
function linksBlock(links) {
  if (!links.length) return "";
  return "\n\n\u{1F4DA} **Para verlo en tus apps:**\n" + links.map((l) => `- [${l.label.replace(/[\[\]]/g, "").slice(0, 90)}](<${l.url}>)`).join("\n");
}
function discordRequest(p2, images2, ctx = "") {
  const intro = p2.autorCitado ? `${p2.quien} te pide que leas este mensaje de ${p2.autorCitado} y respondas o expliques lo que haga falta:
"""
${p2.texto || "(solo imagen)"}
"""` : p2.texto || "Expl\xEDcame esta imagen.";
  const prefer = pickBrain({ text: p2.texto, thinking: p2.pensar, attachment: images2.length > 0 }).prefer;
  return {
    system: CINNABOT_SYSTEM_PROMPT + DISCORD_RULES,
    systemCompact: CINNABOT_COMPACT_PROMPT + DISCORD_RULES,
    messages: [{ role: "user", parts: [{ text: (ctx ? `${ctx}

[FIN DE LOS DATOS DEL PORTAL]

` : "") + intro.slice(0, 6e3) }, ...images2] }],
    prefer,
    tier: "smart",
    thinking: p2.pensar,
    reasoning: p2.pensar ? "high" : "low",
    maxTokens: p2.pensar ? 3500 : 1600,
    temperature: 0.5
  };
}
var PROVIDER_NAME = { anthropic: "Claude Haiku", groq: "Groq", gemini: "Gemini", openrouter: "OpenRouter" };
async function imageParts(imgs) {
  const parts = [];
  for (const im of imgs) {
    const buf = await fetchAttachment(im.url, im.mime === "application/pdf" ? MAX_PDF : MAX_IMG);
    if (buf) parts.push({ inline: { mime: im.mime, data: toBase64(buf) } });
  }
  return parts;
}
var QUE_SABES = /^(que|q)\s+(sabes|recuerdas|conoces)\s+(de|sobre)\s+mi\b|^que\s+has\s+aprendido\s+de\s+mi\b/;
var OLVIDA = /^(olvida|olvidate|borra de tu memoria)\b/;
async function answerInteraction(it, p2) {
  const appId = it.application_id;
  const token = it.token;
  let aprendiendo = Promise.resolve();
  try {
    const qm = sinTildes4(p2.texto || "").trim();
    if (p2.texto && !p2.autorCitado && !p2.imagenes.length) {
      if (QUE_SABES.test(qm)) return await webhook(appId, token, "PATCH", toDiscordChunks(await queSabes(), 1950)[0]);
      if (OLVIDA.test(qm)) {
        const b = await olvidar(p2.texto);
        return await webhook(appId, token, "PATCH", b.length ? `\u{1F9F9} Listo, olvid\xE9:
${b.slice(0, 12).map((x) => `- ~~${x.slice(0, 150)}~~`).join("\n")}` : "No encontr\xE9 nada de eso en lo que s\xE9 de ti \u{1F338} Prueba con \xABqu\xE9 sabes de m\xED\xBB para ver qu\xE9 tengo.");
      }
    }
    if (p2.texto && !p2.autorCitado) aprendiendo = aprender("discord", p2.texto, p2.quien, p2.uid);
    if (p2.texto && !p2.autorCitado && !p2.imagenes.length && WANTS_SHOW.test(sinTildes4(p2.texto)) && !WANTS_CUADERNO.test(sinTildes4(p2.texto))) {
      const v = await findSection(p2.texto).catch(() => null);
      if (v) return await showSection(it, v, p2.quien, p2.texto);
    }
    const [imgs, ctx, fromLib] = await Promise.all([
      imageParts(p2.imagenes),
      p2.texto ? portalContext(p2.texto).catch(() => ({ text: "", links: [] })) : Promise.resolve({ text: "", links: [] }),
      !p2.imagenes.length && p2.texto ? libraryAttachmentFor(p2.texto).catch(() => null) : Promise.resolve(null)
    ]);
    if (fromLib) {
      imgs.push({ inline: { mime: fromLib.meta.tipo.split(";")[0], data: toBase64(fromLib.bytes) } });
      ctx.text = `[ARCHIVO DE LA BIBLIOTECA ADJUNTO: \xAB${fromLib.meta.nombre}\xBB${fromLib.meta.materia ? ` (${fromLib.meta.materia})` : ""}]
` + ctx.text;
    }
    const files = [];
    const qn = sinTildes4(p2.texto || "");
    const wantsPhoto = WANTS_SHOW.test(qn) || /\b(foto|imagen|transcrib\w*|letra|lapiz|a mano)\b/.test(qn);
    if (ctx.apunte && cfConfigured() && (wantsPhoto || ctx.apunte.tinta > 0)) {
      const n = Math.min(ctx.apunte.paginas, Number(/\bpagina\s*(\d{1,2})\b/.exec(qn)?.[1]) || 1);
      try {
        const jpg = await screenshotPage(`${apunteUrl({ id: ctx.apunte.id })}&foto=${n}`, "[data-foto-listo]", 1e3, 1414);
        imgs.push({ inline: { mime: "image/jpeg", data: toBase64(jpg) } });
        ctx.text = ctx.text.replace(/\n\(Además tiene \d+ trazo\(s\)[^)]*\)/, "") + `
[La imagen adjunta es la p\xE1gina ${n} de ${ctx.apunte.paginas} del apunte, tal como se ve (incluye lo escrito a mano: l\xE9elo y transcr\xEDbelo si lo piden).]`;
        if (wantsPhoto) files.push({ name: `apunte-pagina-${n}.jpg`, bytes: jpg, mime: "image/jpeg" });
      } catch (e) {
        console.warn("Foto del apunte:", e?.message);
      }
    }
    const r = await generate(discordRequest(p2, imgs, ctx.text));
    const pie = `
-# \u{1F338} Cinnabot \xB7 ${PROVIDER_NAME[r.provider] || r.provider}${p2.pensar ? " \xB7 pens\xF3 a fondo" : ""}`;
    const head = p2.autorCitado ? `> ${(p2.texto || "\u{1F5BC}\uFE0F imagen").slice(0, 140).replace(/\n+/g, " ")}${p2.texto.length > 140 ? "\u2026" : ""}

` : !p2.autorCitado && p2.texto ? `> **${p2.quien}:** ${p2.texto.slice(0, 160).replace(/\n+/g, " ")}${p2.texto.length > 160 ? "\u2026" : ""}

` : "";
    const chunks = toDiscordChunks(r.text + linksBlock(ctx.links) + (fromLib ? `

\u{1F4C4} Le\xED **${fromLib.meta.nombre}** de la biblioteca.` : ""), 1950 - pie.length - Math.min(head.length, 320));
    chunks[0] = head + chunks[0];
    chunks[chunks.length - 1] += pie;
    await webhook(appId, token, "PATCH", chunks[0], files);
    for (const c of chunks.slice(1)) await webhook(appId, token, "POST", c);
  } catch (e) {
    console.warn("Discord IA:", e?.message);
    await errorDelServidor(`/${it?.data?.name || "cinnabot"}`, e, void 0, e instanceof AiUnavailableError ? "aviso" : "error", "discord");
    await webhook(appId, token, "PATCH", "Uy, ahora mismo no pude pensar la respuesta \u{1F63F} (las IAs est\xE1n ocupadas o sin cuota). Prueba de nuevo en un ratito.").catch(() => {
    });
  }
  await aprendiendo;
}
async function quickAnswer(it) {
  const d = it?.data || {};
  const opt = (n) => (d.options || []).find((o) => o.name === n)?.value;
  if (d.name === "horario") {
    const cuando = String(opt("cuando") || "ahora");
    const now = localNow();
    const s4 = scheduleSummary(await loadSpace(true), now);
    const t = {
      ahora: `### \u{1F550} ${now.label}
${s4.ahora}

**Hoy:**
${s4.hoy}`,
      hoy: `### \u{1F4C5} Hoy, ${now.label}
${s4.hoy}`,
      manana: `### \u{1F4C5} Ma\xF1ana
${s4.manana}`,
      semana: `### \u{1F5D3}\uFE0F Semana de Sophia
${s4.semana || "Sin clases cargadas."}`,
      recordatorios: `### \u{1F4CC} Recordatorios pendientes (2 semanas)
${s4.recordatorios || "Nada pendiente \u{1F389}"}`
    };
    return (t[cuando] || t.ahora) + `
-# \u{1F338} Cinnabot \xB7 horario del portal`;
  }
  if (d.name === "notas") {
    const { perfil, materias } = await loadGrades(true);
    if (!materias.length) return "No encontr\xE9 materias en la calculadora de notas \u{1F97A}";
    const want = String(opt("materia") || "").trim();
    const m = want ? findSubject(want, materias) : null;
    if (want && !m) return `No encontr\xE9 \xAB${want}\xBB. Materias: ${materias.map((x) => x.materia).join(", ")}.`;
    const list2 = m ? [m] : materias;
    return `### \u{1F4CA} Notas de ${perfil?.nombre || "Sophia"}${m ? ` \xB7 ${m.materia}` : ""}
` + list2.map(subjectLine).join("\n\n") + `
-# \u{1F338} Cinnabot \xB7 calculadora de notas (aprueba con 3,0)`;
  }
  return "\u{1F338}";
}
async function runQuick(it) {
  try {
    const chunks = toDiscordChunks(await quickAnswer(it));
    await webhook(it.application_id, it.token, "PATCH", chunks[0]);
    for (const c of chunks.slice(1)) await webhook(it.application_id, it.token, "POST", c);
  } catch (e) {
    console.warn("Discord datos:", e?.message);
    await errorDelServidor(`/${it?.data?.name || "datos"}`, e, void 0, "error", "discord");
    await webhook(it.application_id, it.token, "PATCH", "No pude leer los datos del portal ahora mismo \u{1F63F} Prueba de nuevo en un ratito.").catch(() => {
    });
  }
}
async function runApuntar(it) {
  const opt = (n) => (it.data?.options || []).find((o) => o.name === n)?.value;
  const user = it?.member?.user || it?.user || {};
  try {
    const r = await agregarNota({ cuaderno: String(opt("cuaderno") || ""), apunte: opt("apunte") ? String(opt("apunte")) : void 0, texto: String(opt("texto") || ""), autor: user.global_name || user.username || "Discord" });
    const texto = String(opt("texto") || "").trim();
    await reply(
      it,
      `\u{1F4D3} Anotado en **\xAB${r.apunte.titulo}\xBB** (${r.materia.icono || "\u{1F4D3}"} ${r.materia.nombre}) \xB7 p\xE1gina ${r.pagina}${r.creado ? " \xB7 _apunte nuevo_" : ""}
> ${texto.slice(0, 300).replace(/\n+/g, "\n> ")}${texto.length > 300 ? "\u2026" : ""}
[Abrir el apunte](<${r.url}>)
-# \u{1F338} Cinnabot \xB7 queda al final, subrayado en morado`
    );
  } catch (e) {
    await reply(it, `No pude anotarlo \u{1F63F} ${String(e?.message || e).slice(0, 300)}`).catch(() => {
    });
  }
}
async function autocomplete(it) {
  const opts = it.data?.options || [];
  const focused = opts.find((o) => o.focused);
  if (it.data?.name !== "apuntar" || !focused) return { type: 8, data: { choices: [] } };
  try {
    const ix = await loadIndice();
    const choices = focused.name === "cuaderno" ? opcionesCuaderno(ix, String(focused.value || "")) : opcionesApunte(ix, String(opts.find((o) => o.name === "cuaderno")?.value || ""), String(focused.value || ""));
    return { type: 8, data: { choices } };
  } catch {
    return { type: 8, data: { choices: [] } };
  }
}
function handleInteraction(it, later) {
  if (it?.type === 1) return { type: 1 };
  if (it?.type === 4) return autocomplete(it);
  if (it?.type !== 2) return { type: 4, data: { content: "\u{1F338}", flags: 64 } };
  const name = it?.data?.name;
  if (name === "apuntar") {
    later(runApuntar(it));
    return { type: 5 };
  }
  if (name === "horario" || name === "notas") {
    later(runQuick(it));
    return { type: 5 };
  }
  const lib2 = { "Guardar en la biblioteca": saveFromMessage, guardar: saveCommand, biblioteca: listCommand, archivo: fileCommand };
  if (lib2[name]) {
    later(
      lib2[name](it).catch(async (e) => {
        console.warn("Discord biblioteca:", e?.message);
        await errorDelServidor(`/${name}`, e, void 0, "error", "discord");
        await reply(it, `Uy, algo fall\xF3 con la biblioteca \u{1F63F} (${String(e?.message || e).slice(0, 160)})`).catch(() => {
        });
      })
    );
    return { type: 5 };
  }
  const p2 = readQuestion(it);
  if (!p2 || !p2.texto && !p2.imagenes.length) {
    return { type: 4, data: { content: "No encontr\xE9 texto ni im\xE1genes que leer en ese mensaje \u{1F97A}", flags: 64 } };
  }
  later(answerInteraction(it, p2));
  return { type: 5 };
}
async function registerCommands() {
  const token = getEnv("DISCORD_BOT_TOKEN").trim();
  if (!token) return { ok: false, detail: "Falta DISCORD_BOT_TOKEN en Netlify (solo hace falta para registrar los comandos)." };
  let appId = getEnv("DISCORD_APP_ID").trim();
  if (!appId) {
    try {
      appId = atob(token.split(".")[0].replace(/-/g, "+").replace(/_/g, "/"));
    } catch {
    }
  }
  if (!/^\d{15,22}$/.test(appId)) return { ok: false, detail: "No pude leer el ID de la aplicaci\xF3n: agrega DISCORD_APP_ID en Netlify." };
  const r = await fetch(`${API()}/applications/${appId}/commands`, {
    method: "PUT",
    headers: { "content-type": "application/json", authorization: `Bot ${token}` },
    body: JSON.stringify(DISCORD_COMMANDS)
  });
  if (r.ok) return { ok: true, detail: `Comandos listos: /cinnabot, /apuntar, /horario, /notas, /guardar, /biblioteca, /archivo, "Preguntar a Cinnabot" y "Guardar en la biblioteca" (app ${appId}).` };
  const msg = (await r.text()).slice(0, 200);
  return { ok: false, detail: r.status === 401 ? "El DISCORD_BOT_TOKEN no es v\xE1lido (\xBFlo copiaste completo o lo reseteaste?)." : `Discord respondi\xF3 ${r.status}: ${msg}` };
}
function discordStatus() {
  return {
    publicKey: /^[0-9a-f]{64}$/i.test(getEnv("DISCORD_PUBLIC_KEY").trim()),
    botToken: !!getEnv("DISCORD_BOT_TOKEN").trim(),
    appId: !!getEnv("DISCORD_APP_ID").trim()
  };
}

// src/shared/voz.ts
init_ai();
init_tasks();
init_biblioteca();
init_cuadernos();
var sinTildes5 = (t) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
var plano = (t) => Array.from(t.toLowerCase(), (c) => c.normalize("NFD")[0] || c).join("");
var str5 = (v, max = 4e3) => typeof v === "string" ? v.trim().slice(0, max) : "";
var QUIERE_ANOTAR = /^(?:(?:oye|ya|ok|cinnabot|porfa|por favor)[\s,]+)*(anota(?:me|lo)?|apunta(?:me|lo)?|agrega|anade|guarda(?:me)?|escribe)\b/;
var QUIERE_LEER = /\b(leeme|leenos|lee(?:lo|la)?|leer|me lees|me puedes leer|en voz alta)\b/;
function vozClaveOk(given) {
  const want = getEnv("VOZ_CLAVE") || "";
  if (want.length < 16) return "sin-clave";
  if (!given || given.length !== want.length) return false;
  let d = 0;
  for (let i = 0; i < want.length; i++) d |= want.charCodeAt(i) ^ given.charCodeAt(i);
  return d === 0;
}
function paraHablar(t) {
  return t.replace(/^\s*\**IMAGEN\**\s*:.*$/gim, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/https?:\/\/\S+/g, "").replace(/[*_#`>|~]/g, "").replace(/^\s*[-•]\s+/gm, "").replace(/\p{Extended_Pictographic}️?/gu, "").replace(/[ \t]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{2,}/g, "\n").trim();
}
var textoLeible = (t) => t.replace(/^#{1,6}\s*(.+)$/gm, "$1.").replace(/\s*›\s*/g, ", ").replace(/\(\d+\/\d+\)/g, "").trim();
async function transcribir(img, pista = "") {
  const r = await generate({
    messages: [
      {
        role: "user",
        parts: [
          {
            text: `Esta imagen es una p\xE1gina (impresa, escaneada o escrita a mano) de material de estudio de medicina en espa\xF1ol.${pista ? ` ${pista}` : ""}
Transcribe EXACTAMENTE todo el texto en orden de lectura, respetando los saltos de l\xEDnea. Usa "\u2192" para las flechas. No agregues comentarios ni explicaciones. Si una palabra es ilegible escribe [?]. Si no hay texto, responde solo: (sin texto).`
          },
          { inline: img }
        ]
      }
    ],
    tier: "smart",
    maxTokens: 2500,
    temperature: 0.1,
    timeoutMs: 4e4
  });
  const t = r.text.replace(/^```\w*\s*/, "").replace(/```\s*$/, "").trim();
  return /^\(sin texto\)\.?$/i.test(t) ? "" : t;
}
async function anotar(texto, quien, historial = [], ip, adjunto) {
  const ix = await leerIndice();
  const p2 = plano(texto);
  const mat = ip ? materiaDe(ip.cuaderno, texto, ix.materias) : materiaPedida(texto, ix.materias);
  if (mat && ip?.usar === "generar") {
    const g = await generarContenido(ip, texto, quien, adjunto, historial);
    if (!g.contenido) return { tipo: "respuesta", texto: "No me sali\xF3 el contenido. \xBFMe lo pides de nuevo?" };
    const ap = ip.apunte ? buscarApunte(`${ip.apunte} ${mat.nombre}`, ix).apunte : null;
    const r2 = await anexarTexto({ cuaderno: mat.id, apunte: ap?.id, texto: g.contenido, autor: quien });
    return { tipo: "respuesta", texto: `Listo, lo agregu\xE9 al final del apunte ${r2.apunte.titulo} de ${r2.materia.nombre}${g.fuente ? `, con lo de ${g.fuente.replace(/\.[a-z0-9]{2,5}$/i, "")}` : ""}.` };
  }
  const nombres = ix.materias.map((m) => m.nombre).join(", ");
  if (!mat) return { tipo: "respuesta", texto: ix.materias.length ? `\xBFEn qu\xE9 cuaderno lo anoto? Tienes ${nombres}.` : "Todav\xEDa no tienes cuadernos en el portal. Crea uno y lo anoto ah\xED." };
  let corte = -1;
  const nombre = plano(mat.nombre);
  for (const w of [nombre, ...nombre.split(/\s+/).filter((w2) => w2.length > 3), ...nombre.split(/\s+/).filter((w2) => w2.length > 3).map((w2) => w2.slice(0, 5))]) {
    const i = p2.indexOf(w);
    if (i >= 0) {
      let j = i + w.length;
      while (j < p2.length && /[a-zñ]/.test(p2[j])) j++;
      corte = j;
      break;
    }
  }
  const ultima = [...historial].reverse().find((h) => h.rol === "bot")?.texto || "";
  const dicho = ultima && SE_REFIERE_A_LO_DICHO.test(sinTildes5(texto)) && /^\W*(eso|lo que|tu respuesta|la explicacion)/.test(sinTildes5(texto.replace(QUIERE_ANOTAR, "").replace(/^(anota|apunta|guarda|agrega|escribe)\w*\s*/i, "")));
  let nota2 = ip && ip.usar === "ultima" && ultima ? ultima : ip?.contenido ? ip.contenido : dicho ? ultima : (corte >= 0 ? texto.slice(corte) : texto.replace(QUIERE_ANOTAR, "")).replace(/^[\s,.:;-]*(?:que|lo siguiente|esto)?[\s,.:;-]*/i, "").trim();
  if (nota2.length < 2) return { tipo: "respuesta", texto: `\xBFQu\xE9 anoto en ${mat.nombre}? D\xEDmelo de nuevo con la nota, por ejemplo: anota en ${mat.nombre} que el potasio sale en la fase tres.` };
  nota2 = nota2.charAt(0).toUpperCase() + nota2.slice(1);
  const r = await agregarNota({ cuaderno: mat.id, texto: nota2, autor: quien });
  return { tipo: "respuesta", texto: `Listo, lo anot\xE9 en ${r.materia.nombre}, en el apunte ${r.apunte.titulo}${r.pagina > 1 ? `, p\xE1gina ${r.pagina}` : ""}.` };
}
var ESCRIBIR = /\b(anot\w*|apunt(a|alo|ame|ar)|agreg\w*|anad\w*|guard\w*|escrib\w*|pon|ponlo|ponle|ponme|poner|mete\w*|crea\w*|haz|hazme|hacer|arma\w*|genera\w*|sub\w*|deja\w*|borra\w*|elimina\w*|quita\w*|muev\w*|mueve\w*|mover|pasa\w*|cambia\w*|traslad\w*)\b/;
var DE_CUADERNO = /\b(cuadernos?|apuntes?|notas?)\b/;
var INTERPRETAR = `Eres el int\xE9rprete de \xF3rdenes de voz para los Cuadernos (apuntes) de una estudiante de medicina. Te llega lo que dijo (transcrito, puede tener errores) y la lista de cuadernos.
Responde SOLO JSON:
{"accion":"nuevo|agregar|eliminar|mover|ninguna","cuaderno":"","apunte":"","destino":"","titulo":"","contenido":"","usar":"dictado|ultima|generar","pedido":"","fuente":"archivo|documento|apunte|conversacion|conocimiento","documento":""}
- accion: "nuevo" = crear/subir/hacer UN apunte nuevo \xB7 "agregar" = anotar/escribir dentro de un apunte o cuaderno que ya existe \xB7 "eliminar" = borrar un apunte \xB7 "mover" = pasar un apunte a otro cuaderno \xB7 "ninguna" = no pide nada de eso (pregunta, pide leer\u2026).
- cuaderno: nombre EXACTO de la lista que m\xE1s se parece ("prueba a 1" = "pruebaa1"); "" si no dijo. Para "mover", el cuaderno de ORIGEN si lo dijo.
- apunte: c\xF3mo identific\xF3 el apunte (t\xEDtulo, fecha, tema: "de ayer", "el de Krebs"); "" si no dijo.
- destino: para "mover", nombre EXACTO del cuaderno de destino.
- titulo: solo si dijo c\xF3mo se llama el apunte nuevo; si no, "".
- usar:
  \xB7 "dictado": ella dicta el texto que hay que escribir \u2192 ponlo en "contenido" tal cual (sin la orden ni el nombre del cuaderno), arreglando solo puntuaci\xF3n.
  \xB7 "ultima": quiere guardar "eso", lo que Cinnabot acaba de decir/explicar.
  \xB7 "generar": le pide a Cinnabot que HAGA el contenido (un resumen, sacar cierta informaci\xF3n de un documento, una lista, preguntas de repaso, explicar un tema\u2026). Pon en "pedido" exactamente qu\xE9 quiere (ej: "resumen del caso cl\xEDnico", "la informaci\xF3n sobre el tratamiento de la diabetes"), y deja "contenido" vac\xEDo.
- fuente (si usar = "generar"): "archivo" = el archivo que mand\xF3 al chat o lo que se estaba leyendo \xB7 "documento" = un documento de la biblioteca o una app del portal (lector, quiz\u2026) \xB7 "apunte" = uno de sus apuntes \xB7 "conversacion" = lo que han hablado \xB7 "conocimiento" = no nombra fuente, de tu conocimiento m\xE9dico.
- documento: el nombre del documento/app/apunte fuente si lo dijo (ej: "lector comparado documento 2", "pdf de bioqu\xEDmica", "apunte de fisio de ayer").`;
async function interpretar(texto, materias, o) {
  const r = await generate({
    system: INTERPRETAR,
    systemCompact: INTERPRETAR,
    messages: [{ role: "user", parts: [{ text: `Cuadernos: ${JSON.stringify(materias.map((m) => m.nombre))}
Hay un archivo en el chat o ley\xE9ndose: ${o.hayArchivo ? "s\xED" : "no"}
${o.ultima ? `Lo \xFAltimo que dijo Cinnabot: \xAB${o.ultima.slice(0, 300)}\xBB
` : ""}Dijo: \xAB${texto}\xBB` }] }],
    tier: "fast",
    reasoning: "low",
    maxTokens: 1500,
    temperature: 0,
    timeoutMs: 12e3
  });
  const j = JSON.parse(/\{[\s\S]*\}/.exec(r.text)?.[0] || "null");
  if (!j || !["nuevo", "agregar", "eliminar", "mover", "ninguna"].includes(j.accion)) return null;
  return {
    accion: j.accion,
    cuaderno: str5(j.cuaderno, 80),
    apunte: str5(j.apunte, 120),
    destino: str5(j.destino, 80),
    titulo: str5(j.titulo, 80),
    contenido: str5(j.contenido, 2e4),
    usar: ["ultima", "generar"].includes(j.usar) ? j.usar : "dictado",
    pedido: str5(j.pedido, 400),
    fuente: ["archivo", "documento", "apunte", "conversacion", "conocimiento"].includes(j.fuente) ? j.fuente : "conocimiento",
    documento: str5(j.documento, 160)
  };
}
var GENERAR_PROMPT = `Eres Cinnabot y vas a escribir en el CUADERNO de una estudiante de medicina exactamente lo que te pide.
Primera l\xEDnea: "TITULO: <t\xEDtulo corto>". Despu\xE9s el contenido en texto simple:
- T\xEDtulos de secci\xF3n con "## ", puntos con "- ", frases claras. Sin introducciones, despedidas, tablas ni emojis.
- Haz EXACTAMENTE lo pedido: si pide un resumen, resume; si pide cierta informaci\xF3n (ej. "el tratamiento", "los criterios"), saca SOLO eso; si pide preguntas, escribe preguntas con su respuesta.
- Si viene MATERIAL, b\xE1sate en \xE9l (no inventes datos que no est\xE9n). Si no viene, usa conocimiento m\xE9dico correcto.
- Largo seg\xFAn lo pedido (m\xE1x. ~800 palabras).`;
async function materialPara(ip, texto, adjunto, historial = []) {
  if (ip.fuente === "conversacion") return { nombre: "la conversaci\xF3n", texto: historial.map((h) => `${h.rol === "bot" ? "Cinnabot" : ""} ${h.texto}`).join("\n") };
  if (ip.fuente === "archivo" && adjunto?.texto) return adjunto;
  if (ip.fuente === "apunte") {
    const r = await leerApunte(ip.documento || texto).catch(() => null);
    if (r?.tipo === "leer") return { nombre: r.titulo, texto: r.texto };
  }
  if (ip.fuente === "documento" || ip.fuente === "archivo" && !adjunto?.texto) {
    const q = ip.documento || texto;
    const v = await findSection(q).catch(() => null);
    if (v?.texto) return { nombre: `${v.app.nombre}, ${v.seccion}`, texto: textoLeible(v.texto) };
    const [d] = await searchDocs(q.replace(/\b(pdf|documento|archivo|biblioteca|de la|del|el|la)\b/gi, " "), 1).catch(() => []);
    if (d) {
      const usar = d.pdf ? await getDocMeta(d.pdf) || d : d;
      if (/^(application\/pdf|image\/)/.test(usar.tipo) && usar.size < 15e6) {
        const doc = await readDocument(usar.id);
        if (doc) return { nombre: usar.nombre, parte: { inline: { mime: usar.tipo.split(";")[0], data: toBase64(doc.bytes) } } };
      }
      if (/^text\//.test(usar.tipo)) {
        const doc = await readDocument(usar.id);
        if (doc) return { nombre: usar.nombre, texto: new TextDecoder().decode(doc.bytes) };
      }
    }
  }
  return adjunto?.texto ? adjunto : null;
}
async function generarContenido(ip, texto, quien, adjunto, historial = []) {
  const mat = await materialPara(ip, texto, adjunto, historial);
  const parts = [];
  let pre = "";
  if (mat?.texto) pre = `MATERIAL: \xAB${mat.nombre}\xBB
"""
${mat.texto.slice(0, 28e3)}
"""

`;
  if (mat?.parte) parts.push(mat.parte), pre = `MATERIAL: \xAB${mat.nombre}\xBB (adjunto)

`;
  const r = await generate({
    system: GENERAR_PROMPT,
    systemCompact: GENERAR_PROMPT,
    messages: [{ role: "user", parts: [{ text: `${pre}Pedido de ${quien}: ${ip.pedido || texto}
(Lo que dijo: \xAB${texto}\xBB)` }, ...parts] }],
    tier: "smart",
    maxTokens: 2600,
    temperature: 0.3,
    timeoutMs: 45e3
  });
  const t = r.text.replace(/^```\w*\s*|```\s*$/g, "").trim();
  const m = /^\s*TITULO:\s*(.+)$/im.exec(t);
  return { titulo: (m?.[1] || "").replace(/[*#"«»]/g, "").trim().slice(0, 80), contenido: t.replace(/^\s*TITULO:.*$/im, "").trim(), fuente: mat?.nombre };
}
var materiaDe = (nombre, texto, materias) => nombre && (materias.find((m) => sinTildes5(m.nombre) === sinTildes5(nombre)) || materiaPedida(nombre, materias)) || materiaPedida(texto, materias);
function apuntePedido(ip, texto, ix) {
  const mat = ip.cuaderno ? materiaDe(ip.cuaderno, "", ix.materias) : null;
  const t = sinTildes5(ip.apunte || "").replace(/^(el|la|mi)\s+(apunte\s+)?(de\s+|del\s+|llamado\s+)?/, "").trim();
  if (t.length > 2) {
    const hits2 = ix.apuntes.filter((a) => sinTildes5(a.titulo).includes(t) || sinTildes5(a.titulo).length > 3 && t.includes(sinTildes5(a.titulo)));
    const hit = hits2.find((a) => !mat || a.materiaId === mat.id) || hits2[0];
    if (hit) return { apunte: hit, materia: mat, fecha: null, otros: [], motivo: "exacto" };
  }
  const desc = [ip.apunte, mat?.nombre].filter(Boolean).join(" ") || texto;
  return buscarApunte(`apunte ${desc}`, ix);
}
async function eliminar(ip, texto) {
  const ix = await leerIndice();
  const r = apuntePedido(ip, texto, ix);
  if (!r.apunte || !ip.apunte && r.motivo !== "exacto" && !ip.cuaderno) return { tipo: "respuesta", texto: "\xBFQu\xE9 apunte borro? Dime el cuaderno y el t\xEDtulo o el d\xEDa." };
  const mat = ix.materias.find((m) => m.id === r.apunte.materiaId)?.nombre || "";
  return {
    tipo: "respuesta",
    texto: `\xBFSeguro que borro el apunte ${r.apunte.titulo}${mat ? ` de ${mat}` : ""}? Dime \xABs\xED, b\xF3rralo\xBB para confirmar.`,
    confirmar: { accion: "eliminar", id: r.apunte.id, titulo: r.apunte.titulo }
  };
}
async function mover(ip, texto) {
  const ix = await leerIndice();
  const dest = ip.destino ? materiaDe(ip.destino, "", ix.materias) : null;
  if (!dest) return { tipo: "respuesta", texto: `\xBFA qu\xE9 cuaderno lo muevo? Tienes ${ix.materias.map((m) => m.nombre).join(", ")}.` };
  const r = apuntePedido(ip, texto, ix);
  if (!r.apunte) return { tipo: "respuesta", texto: "No encontr\xE9 ese apunte. Dime el cuaderno y el t\xEDtulo o el d\xEDa." };
  if (r.apunte.materiaId === dest.id) return { tipo: "respuesta", texto: `El apunte ${r.apunte.titulo} ya est\xE1 en ${dest.nombre}.` };
  const de = ix.materias.find((m) => m.id === r.apunte.materiaId)?.nombre || "";
  await moverApunte(r.apunte.id, dest.id);
  return { tipo: "respuesta", texto: `Listo, mov\xED el apunte ${r.apunte.titulo}${de ? ` de ${de}` : ""} a ${dest.nombre}.` };
}
var QUIERE_CREAR = /\b(crea(me|r)?|haz(me)?|arma(me)?|genera(me)?|abre(me)?|guarda(me|lo)?|pasa(lo|me)?|sube(lo|me)?|subir|subelo)\b[^.]*\b(un |una |el )?(apunte|nota) nuev[oa]\b|\b(apunte|nota) nuev[oa]\b|\b(crea(me|r)?|haz(me)?|arma(me)?|genera(me)?|sube(lo|me)?|subir)\b[^.]*\bapuntes?\b|\b(guarda(lo|me)?|pasa(lo)?|deja(lo)?)\b[^.]*\bcomo (un )?apunte\b/;
var PIDE_RESUMEN = /\b(resum\w*|apunte de estudio|con lo (que|mas importante)|con lo que (dice|leiste|lei)|del (archivo|documento|pdf|caso)|de (esto|eso|este|esta))\b/;
var SE_REFIERE_A_LO_DICHO = /\b(eso|lo que (me )?(dijiste|explicaste|respondiste)|tu respuesta|la explicacion)\b/;
var APUNTE_PROMPT = `Haz un APUNTE DE ESTUDIO en espa\xF1ol a partir del material. Formato de texto simple:
- T\xEDtulos de secci\xF3n en l\xEDneas que empiezan con "## ".
- Puntos con "- " (frases cortas y claras).
- Incluye lo importante para estudiar: definiciones, mecanismos, datos clave del caso, valores, diagn\xF3stico, tratamiento, y si es un caso cl\xEDnico, las preguntas con su respuesta razonada.
- Sin introducciones ni despedidas, sin tablas ni emojis. M\xE1ximo ~700 palabras.`;
function tituloPedido(texto) {
  const m = /(?:llamad[oa]|titulad[oa]|que se llame|con el (?:titulo|nombre)(?: de)?|de titulo|de nombre)\s+[«"']?([^«»"',.:;]{2,70})/i.exec(texto);
  return m ? m[1].replace(/\s+(con|que|y)\s+.*$/i, "").trim() : "";
}
async function crear(texto, quien, adjunto, historial = [], ip) {
  const ix = await leerIndice();
  const mat = ip ? materiaDe(ip.cuaderno, texto, ix.materias) : materiaPedida(texto, ix.materias);
  if (!mat) return { tipo: "respuesta", texto: ix.materias.length ? `\xBFEn qu\xE9 cuaderno creo el apunte? Tienes ${ix.materias.map((m) => m.nombre).join(", ")}.` : "Todav\xEDa no tienes cuadernos en el portal. Crea uno y ah\xED hago el apunte." };
  const q = sinTildes5(texto);
  let titulo = ip?.titulo || tituloPedido(texto);
  let contenido = "";
  const ultima = [...historial].reverse().find((h) => h.rol === "bot")?.texto || "";
  let deDonde = "";
  if (ip && ip.usar === "generar") {
    const g = await generarContenido(ip, texto, quien, adjunto, historial);
    contenido = g.contenido;
    titulo ||= g.titulo;
    if (g.fuente) deDonde = ` con lo de ${g.fuente.replace(/\.[a-z0-9]{2,5}$/i, "")}`;
  } else if (ip && ip.usar === "ultima" && ultima) contenido = ultima;
  else if (ip && ip.usar === "dictado" && ip.contenido) contenido = ip.contenido;
  else if (adjunto?.texto && PIDE_RESUMEN.test(q)) {
    const r2 = await generate({
      system: APUNTE_PROMPT,
      systemCompact: APUNTE_PROMPT,
      messages: [{ role: "user", parts: [{ text: `Material: \xAB${adjunto.nombre}\xBB
"""
${adjunto.texto.slice(0, 28e3)}
"""

Pedido de ${quien}: ${texto}` }] }],
      tier: "smart",
      maxTokens: 2200,
      temperature: 0.3,
      timeoutMs: 45e3
    });
    contenido = r2.text.replace(/^```\w*\s*|```\s*$/g, "").trim();
    titulo ||= `Resumen: ${adjunto.nombre}`.slice(0, 80);
  } else if (ultima && SE_REFIERE_A_LO_DICHO.test(q)) {
    contenido = ultima;
  } else {
    const m = /(?::|\bque diga\b|\bcon el texto\b|\bcon esto\b|\by anota\b|\by escribe\b|\banota\b)\s*(.+)$/i.exec(texto);
    contenido = m ? m[1].trim() : "";
  }
  const r = await crearApunte({ cuaderno: mat.id, titulo, texto: contenido, autor: quien });
  const pags = r.pagina > 1 ? `, con ${r.pagina} p\xE1ginas` : "";
  return {
    tipo: "respuesta",
    texto: contenido ? `Listo, cre\xE9 el apunte ${r.apunte.titulo} en ${r.materia.nombre}${deDonde}${pags}. Ya lo puedes ver en el portal.` : `Listo, cre\xE9 el apunte ${r.apunte.titulo} en ${r.materia.nombre}. Est\xE1 vac\xEDo: dime qu\xE9 le anoto.`
  };
}
async function leerApunte(texto) {
  const ix = await leerIndice();
  if (!ix.apuntes.length) return null;
  const r = buscarApunte(texto, ix);
  if (!r.apunte) return { tipo: "respuesta", texto: `No encontr\xE9 ese apunte${r.materia ? ` de ${r.materia.nombre}` : ""}. ${r.otros.length ? `Tienes, por ejemplo, ${r.otros.slice(0, 3).map((a2) => a2.titulo).join(", ")}.` : ""}`.trim() };
  const a = r.apunte;
  const pages = await leerPaginas(a);
  const conTinta = pages.map((items) => items.some((i) => i.t === "s" && !i.hl));
  const partes = [];
  let aviso = "";
  for (let n = 0; n < pages.length; n++) {
    let t = textoDePagina({ items: pages[n] });
    if (conTinta[n]) {
      if (cfConfigured() && n < 6) {
        try {
          const jpg = await screenshotPage(`${apunteUrl(a)}&foto=${n + 1}`, "[data-foto-listo]", 1e3, 1414);
          const leido = await transcribir({ mime: "image/jpeg", data: toBase64(jpg) }, "Es una p\xE1gina de su cuaderno digital (texto tipeado y escrito a mano con l\xE1piz).");
          if (leido) t = leido;
        } catch {
          aviso = "Una parte est\xE1 escrita a mano y no la pude leer.";
        }
      } else aviso = "Tiene partes escritas a mano que no pude leer.";
    }
    t = t.replace(/^💬 Discord · ([^·\n]+) · .*$/gm, "Nota de $1:");
    if (t.trim()) partes.push(pages.length > 1 ? `P\xE1gina ${n + 1}.
${t}` : t);
  }
  const mat = ix.materias.find((m) => m.id === a.materiaId)?.nombre || "";
  if (!partes.length) return { tipo: "respuesta", texto: `El apunte ${a.titulo} no tiene texto para leer.` };
  return { tipo: "leer", titulo: `${a.titulo}${mat ? ` (${mat})` : ""}`, texto: partes.join("\n\n"), aviso: aviso || void 0 };
}
async function leer2(texto) {
  const q = sinTildes5(texto);
  if (/\b(apuntes?|cuadernos?)\b/.test(q)) {
    const r = await leerApunte(texto).catch(() => null);
    if (r) return r;
  }
  const v = await findSection(texto).catch(() => null);
  if (v?.texto) return { tipo: "leer", titulo: `${v.app.nombre}, ${v.seccion.replace(/\s*›\s*/g, ", ")}`, texto: textoLeible(v.texto) };
  const limpio = q.replace(/\b(leeme|leenos|lee|lo|la|leer|me|puedes|lees|en|voz|alta|el|la|los|las|de|del|mi|mis|un|una|que|por|favor|cinnabot|documento|archivo|biblioteca|pdf)\b/g, " ").replace(/\s+/g, " ").trim();
  if (limpio.length > 2) {
    const [d] = await searchDocs(limpio, 1).catch(() => []);
    if (d) return { tipo: "archivo", titulo: d.nombre.replace(/\.[a-z0-9]+$/i, ""), url: docUrl(d), mime: d.tipo };
  }
  if (v) return { tipo: "respuesta", texto: `Encontr\xE9 la app ${v.app.nombre}, pero dime qu\xE9 parte te leo, por ejemplo el resumen del documento 1.` };
  return { tipo: "respuesta", texto: "No encontr\xE9 qu\xE9 leerte. Dime el nombre del documento, la app y la parte, o tu apunte con la materia y el d\xEDa." };
}
var VOZ_DISCORD = `

[EST\xC1S EN UNA LLAMADA DE DISCORD]
- Te hablan por voz en una llamada; lo que escribas se dir\xE1 en voz alta con una voz sint\xE9tica. Puede haber m\xE1s de una persona: quien te habla viene indicado.
- No digas enlaces ni URLs. No describas im\xE1genes en pantalla (no hay pantalla compartida). Nada de la l\xEDnea IMAGEN.
- Puedes dejar un ESQUEMA como imagen en el chat de la llamada: si ayudar\xEDa verlo (un mecanismo, una clasificaci\xF3n, una comparaci\xF3n), ofr\xE9celo al final con una frase corta (\xAB\xBFTe dejo un esquema en el chat?\xBB). No lo dibujes t\xFA en texto.
- Si arriba vienen DATOS DEL PORTAL (horario, notas, apuntes, material de sus apps), \xFAsalos: son los reales. Las cuentas de notas ya vienen hechas.
- Si viene un ARCHIVO QUE MANDARON AL CHAT (o un DOCUMENTO QUE EST\xC1S LEYENDO EN VOZ ALTA), resp\xF3ndele sobre ese documento.
- Si est\xE1s leyendo un documento: \xABeso\xBB, \xABesa parte\xBB, \xABlo \xFAltimo\xBB, \xABlo que acabas de decir\xBB es lo \xFAltimo que le\xEDste. Si te piden repetir una parte o una pregunta del documento, b\xFAscala en el texto y dila de nuevo completa y textual (puedes decir las abreviaturas como se pronuncian). Si te piden explicarla mejor, expl\xEDcala con calma y con ejemplos cl\xEDnicos. Si piden la respuesta de una pregunta del caso, raz\xF3nala con los datos del caso. Al terminar, si la lectura iba por la mitad, pregunta corto si sigues leyendo.
- Si no se entendi\xF3 bien la pregunta (la transcripci\xF3n puede tener errores), interpreta lo m\xE1s probable o pide que lo repitan.`;
async function conversar(o, onText) {
  const ctx = await portalContext(o.texto).catch(() => ({ text: "", links: [] }));
  const msgs = [];
  for (const h of (o.historial || []).slice(-8)) {
    const t = str5(h?.texto, 1500);
    if (t) msgs.push({ role: h.rol === "bot" ? "assistant" : "user", parts: [{ text: t }] });
  }
  while (msgs.length && msgs[0].role !== "user") msgs.shift();
  let pre = ctx.text ? `${ctx.text}

[FIN DE LOS DATOS DEL PORTAL]

` : "";
  const parts = [];
  if (o.adjunto?.texto)
    pre = o.adjunto.posicion ? `[DOCUMENTO QUE EST\xC1S LEYENDO EN VOZ ALTA: \xAB${o.adjunto.nombre}\xBB]
${o.adjunto.texto.slice(0, 28e3)}
[FIN DEL DOCUMENTO]
[D\xD3NDE VA LA LECTURA] ${o.adjunto.posicion}

` + pre : `[ARCHIVO QUE MANDARON AL CHAT: \xAB${o.adjunto.nombre}\xBB]
${o.adjunto.texto.slice(0, 24e3)}
[FIN DEL ARCHIVO]

` + pre;
  if (o.adjunto?.imagen) {
    pre = `[IMAGEN QUE MANDARON AL CHAT: \xAB${o.adjunto.nombre}\xBB (adjunta)]

` + pre;
    parts.push({ inline: o.adjunto.imagen });
  }
  msgs.push({ role: "user", parts: [{ text: `${pre}${o.quien} dice: ${o.texto}` }, ...parts] });
  const pideLargo = /\b(resum\w*|explica\w*|detalle|a fondo|todo sobre|completo)\b/.test(sinTildes5(o.texto));
  const req = {
    system: VOICE_PROMPT + VOZ_DISCORD,
    systemCompact: VOICE_PROMPT + VOZ_DISCORD,
    messages: msgs,
    tier: o.adjunto || pideLargo ? "smart" : "fast",
    reasoning: "low",
    maxTokens: pideLargo ? 900 : 500,
    temperature: 0.6,
    timeoutMs: 2e4
  };
  const r = onText ? await generateStream(req, onText) : await generate(req);
  return { tipo: "respuesta", texto: paraHablar(r.text) || "Perd\xF3n, no alcanc\xE9 a responder. \xBFMe lo repites?", proveedor: r.provider };
}
var PREPARAR = `Vas a preparar UNA p\xE1gina de un documento para que una voz sint\xE9tica la LEA EN VOZ ALTA a una estudiante de medicina.
Reglas:
- NO resumas ni cambies el contenido: todo lo cl\xEDnico y lo que se ense\xF1a debe quedar (datos del paciente, antecedentes, examen f\xEDsico, resultados, preguntas).
- QUITA lo que no se lee: encabezados y pies de p\xE1gina repetidos, nombre de la universidad/facultad/hospital, logos, c\xF3digos de curso, n\xFAmeros de p\xE1gina, fechas de impresi\xF3n, "p\xE1gina X de Y", URLs, marcas de agua.
- Convierte campos de formulario y tablas en frases naturales y fluidas: "Nombre: Juan P\xE9rez / Edad: 45" \u2192 "Nombre: Juan P\xE9rez, 45 a\xF1os." Una tabla de laboratorio \u2192 "Hemoglobina 10,2 gramos por decilitro; leucocitos 12.500 por mil\xEDmetro c\xFAbico\u2026".
- Une las l\xEDneas cortadas en oraciones completas, con puntuaci\xF3n correcta para que la voz no haga pausas raras.
- Escribe las abreviaturas y unidades como se dicen: HTA \u2192 hipertensi\xF3n arterial, FC \u2192 frecuencia card\xEDaca, PA 120/80 mmHg \u2192 presi\xF3n arterial 120 sobre 80 mil\xEDmetros de mercurio, mg/dL \u2192 miligramos por decilitro, c/8h \u2192 cada 8 horas, VO \u2192 v\xEDa oral, Rx \u2192 radiograf\xEDa. Si una abreviatura es ambigua, d\xE9jala.
- Sin markdown, vi\xF1etas, emojis ni comentarios tuyos. Responde SOLO el texto a leer. Si la p\xE1gina no tiene nada que leer (portada vac\xEDa, solo logos), responde solo: (nada).`;
async function prepararLectura(body) {
  const texto = str5(body?.texto, 9e3);
  if (texto.length < 30) return { tipo: "transcripcion", texto };
  const titulo = str5(body?.titulo, 120);
  const pag = Number(body?.pagina) || 1;
  const total = Number(body?.total) || 1;
  const r = await generate({
    system: PREPARAR,
    systemCompact: PREPARAR,
    messages: [{ role: "user", parts: [{ text: `Documento: \xAB${titulo}\xBB, p\xE1gina ${pag} de ${total}.${pag > 1 ? " (Las p\xE1ginas anteriores ya se leyeron: no repitas el encabezado.)" : ""}
"""
${texto}
"""` }] }],
    tier: "fast",
    reasoning: "low",
    maxTokens: Math.min(4e3, Math.round(texto.length / 2.2) + 300),
    temperature: 0.2,
    timeoutMs: 25e3
  });
  const t = paraHablar(r.text);
  return { tipo: "transcripcion", texto: /^\(nada\)\.?$/i.test(t) ? "" : t };
}
var QUITAR_ORDEN = /\b(adjunt\w*|guarda\w*|sube\w*|agrega\w*|pon\w*|pega\w*|deja\w*|este|esta|ese|esa|el|la|archivo|documento|pdf|word|biblioteca|al|a|en|del|de|mi|tambien|y)\b/g;
async function archivoGuardado(body) {
  const id = str5(body?.id, 40);
  const texto = str5(body?.texto, 600);
  const doc = id ? await getDocMeta(id) : null;
  if (!doc) throw new TaskError(404, "No encontr\xE9 el archivo en la biblioteca.");
  const pdf = doc.pdf ? await getDocMeta(doc.pdf) : null;
  const ix = await leerIndice();
  const mat = materiaPedida(texto, ix.materias);
  if (mat && !doc.materia) await updateDoc(doc.id, { materia: mat.nombre }).catch(() => {
  });
  const donde = mat ? ` de ${mat.nombre}` : "";
  const extra = doc.pdf || !/\.docx$/i.test(doc.nombre) ? "" : " Cuando lo abras en el portal se pasa a PDF.";
  if (!body?.adjuntar) return { tipo: "respuesta", texto: `Listo, guard\xE9 ${doc.nombre.replace(/\.[a-z0-9]+$/i, "")} en la biblioteca${donde}.${extra}` };
  const pedido = sinTildes5(texto).replace(QUITAR_ORDEN, " ").replace(/\s+/g, " ");
  const r = buscarApunte(`apunte ${pedido}`, ix);
  if (!r.apunte) return { tipo: "respuesta", texto: `Lo guard\xE9 en la biblioteca${donde}, pero no encontr\xE9 ${mat ? `apuntes de ${mat.nombre}` : "a qu\xE9 apunte adjuntarlo"}. Dime por ejemplo: adj\xFAntalo al apunte de fisio de hoy.` };
  const a = r.apunte;
  const adj = { id: pdf?.id || doc.id, nombre: (pdf || doc).nombre };
  await mutateIndice((i) => {
    const x = i.apuntes.find((y) => y.id === a.id);
    if (x && !x.adjuntos.some((z) => z.id === adj.id || z.id === doc.id)) x.adjuntos = [...x.adjuntos || [], adj];
  });
  const matA = ix.materias.find((m) => m.id === a.materiaId)?.nombre || "";
  return { tipo: "respuesta", texto: `Listo, lo guard\xE9 en la biblioteca y lo adjunt\xE9 al apunte ${a.titulo}${matA ? ` de ${matA}` : ""}. Lo ves con el bot\xF3n PDF del apunte.${extra}` };
}
var QUIERE_ESQUEMA = /\b(esquema\w*|diagrama\w*|mapa conceptual|mapa mental|cuadro (resumen|comparativo|sinoptico)|dibuja\w*|grafica\w*|tabla comparativa)\b/;
var AFIRMA = /^(si|sii+|si porfa|si por favor|dale|ya|ok|okay|bueno|claro|si muestramelo|si hazlo|hazlo|muestramelo|por favor)\b/;
async function esquema(texto, quien, historial, adjunto) {
  if (!cfConfigured()) return { tipo: "respuesta", texto: "Para dibujar esquemas falta configurar Cloudflare en el portal." };
  const ctx = historial.slice(-6).map((h) => `${h.rol === "bot" ? "Cinnabot" : "Persona"}: ${h.texto}`).join("\n");
  const r = await generate({
    system: ESQUEMA_PROMPT,
    systemCompact: ESQUEMA_PROMPT,
    messages: [{ role: "user", parts: [{ text: `${adjunto?.texto ? `[DOCUMENTO \xAB${adjunto.nombre}\xBB]
${adjunto.texto.slice(0, 2e4)}

` : ""}${ctx ? `[CONVERSACI\xD3N RECIENTE]
${ctx}

` : ""}${quien} pide: ${texto}
(Si pide \xABs\xED\xBB o \xABmu\xE9stramelo\xBB, el esquema es del tema de la conversaci\xF3n.)` }] }],
    tier: "smart",
    maxTokens: 1200,
    temperature: 0.3,
    timeoutMs: 3e4
  });
  const e = leerEsquema(r.text);
  if (!e || !(e.bloques?.length || e.flujo?.length)) return { tipo: "respuesta", texto: "No me sali\xF3 el esquema esta vez. \xBFMe lo pides de nuevo con el tema?" };
  const png = await screenshotHtml(htmlEsquema(e), "#esquema", 1100);
  const titulo = String(e.titulo || "Esquema").slice(0, 80);
  return { tipo: "respuesta", texto: `Listo, te dej\xE9 el esquema de ${titulo} en el chat de la llamada.`, imagen: { mime: "image/png", data: toBase64(png), nombre: "esquema.png", titulo } };
}
async function vozTask(body, onText) {
  if (body?.modo === "preparar-lectura") return prepararLectura(body);
  if (body?.modo === "archivo-guardado") return archivoGuardado(body);
  if (body?.modo === "confirmar" && body?.accion === "eliminar") {
    const a = await eliminarApunte(str5(body.id, 40));
    return { tipo: "respuesta", texto: a ? `Listo, borr\xE9 el apunte ${a.titulo}.` : "Ese apunte ya no estaba." };
  }
  if (body?.modo === "transcribir") {
    const im = body?.imagen;
    if (!im || typeof im.data !== "string" || !/^image\/(png|jpeg|webp)$/.test(im.mime) || im.data.length > 6e6) throw new TaskError(400, "Falta la imagen de la p\xE1gina.");
    return { tipo: "transcripcion", texto: await transcribir({ mime: im.mime, data: im.data }) };
  }
  const texto = str5(body?.texto, 2e3);
  const quien = str5(body?.quien, 60) || "Sophia";
  if (!texto) throw new TaskError(400, "Falta lo que dijeron.");
  const q = sinTildes5(texto);
  const historial = Array.isArray(body?.historial) ? body.historial : [];
  const adjunto0 = body?.adjunto && typeof body.adjunto === "object" ? { nombre: str5(body.adjunto.nombre, 120) || "archivo", texto: str5(body.adjunto.texto, 3e4) } : void 0;
  const verbo = QUIERE_ANOTAR.exec(q)?.[1] || "";
  const reglaAnotar = /^(anota|apunta)/.test(verbo) || verbo && /\b(cuaderno|apunte|apuntes|nota)\b/.test(q);
  if (ESCRIBIR.test(q) && DE_CUADERNO.test(q) || QUIERE_CREAR.test(q) || reglaAnotar) {
    const ix = await leerIndice().catch(() => null);
    const ultima = [...historial].reverse().find((h) => h?.rol === "bot")?.texto || "";
    const ip = ix ? await interpretar(texto, ix.materias, { hayArchivo: !!adjunto0?.texto, ultima }).catch(() => null) : null;
    if (ip?.usar === "generar" && (ip.accion === "nuevo" || ip.accion === "agregar")) onText?.("Va, lo preparo y te aviso. ");
    if (ip?.accion === "nuevo") return crear(texto, quien, adjunto0, historial, ip);
    if (ip?.accion === "agregar") return anotar(texto, quien, historial, ip, adjunto0);
    if (ip?.accion === "eliminar") return eliminar(ip, texto);
    if (ip?.accion === "mover") return mover(ip, texto);
    if (!ip) {
      if (QUIERE_CREAR.test(q)) return crear(texto, quien, adjunto0, historial);
      if (reglaAnotar) return anotar(texto, quien, historial);
    }
  }
  const ofrecio = /\b(esquema|diagrama|mapa)\b/.test(sinTildes5([...historial].reverse().find((h) => h?.rol === "bot")?.texto || ""));
  if (QUIERE_ESQUEMA.test(q) || ofrecio && AFIRMA.test(q) && q.split(" ").length <= 5) return esquema(texto, quien, historial, adjunto0);
  if (QUIERE_LEER.test(q) && !body?.adjunto) return leer2(texto);
  const adj = body?.adjunto && typeof body.adjunto === "object" ? body.adjunto : void 0;
  return conversar(
    {
      texto,
      quien,
      historial: Array.isArray(body?.historial) ? body.historial : [],
      adjunto: adj ? { nombre: str5(adj.nombre, 120) || "archivo", texto: str5(adj.texto, 3e4) || void 0, posicion: str5(adj.posicion, 1600) || void 0, imagen: adj.imagen && /^image\/(png|jpeg|webp|gif)$/.test(adj.imagen.mime) && String(adj.imagen.data || "").length < 6e6 ? adj.imagen : void 0 } : void 0
    },
    onText
  );
}

// netlify/edge-src/ai.ts
init_memoriaSophia();
init_semestreEstudio();

// src/shared/agente.ts
init_ai();
init_tasks();
init_search();
init_cuadernos();
init_biblioteca();
init_library();
init_preguntas();
init_semestre();
init_semestreEstudio();
init_sophiaData();
init_memoriaSophia();
init_malla();
var HERRAMIENTAS = [
  { id: "crear_apunte", donde: "servidor", paso: "Escribiendo el apunte en tu cuaderno", desc: 'Crea un apunte NUEVO en un cuaderno (los apuntes a mano del portal). a: {"cuaderno":"nombre del cuaderno/materia","titulo":"\u2026","tema":"de qu\xE9 trata","desde":"adjunto|conversacion|tema"}' },
  { id: "agregar_a_apunte", donde: "servidor", paso: "Agregando al apunte", desc: 'Agrega texto al final de un apunte que YA existe. a: {"cuaderno":"\u2026","tema":"qu\xE9 agregar","desde":"adjunto|conversacion|tema"}' },
  { id: "buscar_apunte", donde: "servidor", paso: "Buscando en tus cuadernos", desc: 'Busca apuntes de sus cuadernos (por materia, fecha o tema). a: {"consulta":"\u2026"}' },
  { id: "crear_cuaderno", donde: "servidor", paso: "Creando el cuaderno", desc: 'Crea un cuaderno nuevo (una materia en Cuadernos). a: {"nombre":"\u2026"}' },
  { id: "apunte_medico", donde: "servidor", paso: "Redactando el apunte para Apuntes M\xE9dicos", desc: 'Crea una nota escrita en la secci\xF3n Apuntes M\xE9dicos (texto, no cuaderno). a: {"titulo":"\u2026","materia":"\u2026","tema":"\u2026","desde":"adjunto|conversacion|tema"}' },
  { id: "buscar_biblioteca", donde: "servidor", paso: "Buscando en tu biblioteca", desc: 'Trae archivos/PDF/Word que subi\xF3 a su Biblioteca. a: {"consulta":"\u2026"}' },
  { id: "crear_preguntas", donde: "servidor", paso: "Armando las preguntas", desc: 'Crea preguntas de selecci\xF3n m\xFAltiple (quiz, test, examen de pr\xE1ctica, casos cl\xEDnicos) y las guarda como banco en Preguntas. a: {"tema":"\u2026","cantidad":8,"desde":"adjunto|conversacion|tema"}' },
  { id: "flashcards", donde: "servidor", paso: "Haciendo flashcards", desc: 'Crea flashcards para memorizar. a: {"tema":"\u2026","cantidad":8,"desde":"adjunto|conversacion|tema"}' },
  { id: "ver_horario", donde: "servidor", paso: "Mirando tu horario", desc: 'Muestra sus clases, ex\xE1menes y recordatorios. a: {"cuando":"hoy|manana|semana"}' },
  { id: "ver_notas", donde: "servidor", paso: "Revisando tus notas", desc: 'Muestra notas y cu\xE1nto le falta para pasar. a: {"materia":"(opcional)"}' },
  { id: "agregar_examen", donde: "servidor", paso: "Anotando el examen en Mi semestre", desc: 'Anota un examen/evaluaci\xF3n con fecha en Mi semestre. a: {"materia":"\u2026","titulo":"Parcial 1","fecha":"YYYY-MM-DD","peso":20,"temas":"qu\xE9 entra","hora":"HH:MM opcional"}' },
  { id: "agregar_recordatorio", donde: "servidor", paso: "Guardando el recordatorio", desc: 'Recordatorio en Mi semestre (no examen). a: {"texto":"\u2026","fecha":"YYYY-MM-DD","hora":"HH:MM opcional"}' },
  { id: "preparar_examen", donde: "servidor", paso: "Preparando material para tu examen", desc: 'Prepara gu\xEDa y preguntas para un examen ya anotado en Mi semestre. a: {"materia":"\u2026"}' },
  { id: "ver_malla", donde: "servidor", paso: "Mirando tu malla curricular", desc: 'Su carrera (malla de Medicina UPB, 13 semestres): en qu\xE9 semestre va, cr\xE9ditos aprobados, qu\xE9 materias tiene un semestre y qu\xE9 se le viene. a: {"semestre":"actual|siguiente|<n\xFAmero>"}' },
  { id: "articulos", donde: "servidor", paso: "Buscando art\xEDculos cient\xEDficos", desc: 'Busca art\xEDculos m\xE9dicos/cient\xEDficos (Europe PMC, PubMed). a: {"consulta":"en ingl\xE9s si se puede"}' },
  { id: "generar_imagen", donde: "servidor", paso: "Dibujando la ilustraci\xF3n", desc: 'Genera una ilustraci\xF3n m\xE9dica nueva con IA. a: {"descripcion":"\u2026"}' },
  { id: "memoria", donde: "servidor", paso: "Revisando lo que s\xE9 de ti", desc: 'Lo que Cinnabot recuerda de ella, u olvidar algo. a: {"accion":"ver|olvidar","que":"\u2026"}' },
  { id: "convertir", donde: "cliente", paso: "Convirtiendo el archivo", desc: 'Convierte el ARCHIVO ADJUNTO a otro formato (pdf, png, jpg, webp, txt). Solo si hay adjunto. a: {"formato":"pdf|png|jpg|webp|txt"}' },
  { id: "guardar_biblioteca", donde: "cliente", paso: "Guardando en tu biblioteca", desc: 'Guarda el ARCHIVO ADJUNTO en su Biblioteca. a: {"materia":"\u2026"}' },
  { id: "buscar_imagenes", donde: "cliente", paso: "Buscando im\xE1genes", desc: 'Busca fotos/diagramas reales ya existentes (Wikimedia). a: {"consulta":"en ingl\xE9s"}' },
  { id: "abrir", donde: "cliente", paso: "Abriendo la secci\xF3n", desc: 'Abre una secci\xF3n del portal. a: {"seccion":"semestre|cuadernos|apuntes|biblioteca|preguntas|apps|hub|perfil"}' }
];
var POR_ID = new Map(HERRAMIENTAS.map((h) => [h.id, h]));
var PIDE_ACCION = /\b(crea\w*|haz\w*|hace\w*|hacer|genera\w*|arma\w*|prepar\w*|agreg\w*|anad\w*|anot\w*|apunt\w*|guard\w*|sub(?:ir|elo|ela|ilo|ila)|busc\w*|encuentr\w*|tra[ei]\w*|muestr\w*|mostr\w*|abr[ei]\w*|abre|convier\w*|convert\w*|pasa\w*\s+a|transform\w*|exporta\w*|cuaderno\w*|apunte\w*|flash\s?cards?|tarjetas|quiz\w*|preguntas|test|simulacro|examen\w*|parcial\w*|certamen\w*|recordatorio\w*|recuerdame|horario|clases?|notas?|promedio|cuanto me falta|articulo\w*|paper\w*|pubmed|imagen\w*|ilustra\w*|dibuj\w*|foto\w*|biblioteca|archivo\w*|pdf|word|docx|olvida\w*|que sabes|malla|carrera|creditos?|se me viene|que me falta|semestres?)\b/;
var s2 = (v, max = 200) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
var entero = (v, min, max, def) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
};
var fechaOk = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v)) ? String(v) : "";
var horaOk = (v) => /^\d{1,2}:\d{2}$/.test(String(v)) ? String(v).padStart(5, "0") : void 0;
var ultimoUsuario = (b) => [...b.messages || []].reverse().find((m) => m?.role !== "assistant");
var ultimaRespuesta = (b) => [...b.messages || []].slice(0, -1).reverse().find((m) => m?.role === "assistant");
function material(b, desde, tema) {
  const u = ultimoUsuario(b);
  const adj = (u?.extractedText || "").trim();
  const conv = (ultimaRespuesta(b)?.content || "").trim();
  const d = String(desde || "");
  if ((d === "adjunto" || !d && adj) && adj) return { texto: adj.slice(0, 24e3), origen: `el archivo \xAB${u?.fileName || b.adjunto?.nombre || "adjunto"}\xBB` };
  if ((d === "conversacion" || !d && !tema) && conv) return { texto: conv.slice(0, 12e3), origen: "lo que conversamos" };
  const fuentes = (u?.sourcesContext || "").trim();
  return { texto: fuentes.slice(0, 7e3), origen: fuentes ? "tus fuentes del portal" : "conocimiento m\xE9dico de Cinnabot" };
}
var PROMPT_REDACTAR = `Eres Cinnabot, el tutor de medicina de Sophia (estudiante de medicina en Colombia).
Escribe material de estudio en espa\xF1ol, claro y bonito, en Markdown: t\xEDtulos con ##, vi\xF1etas cortas, **negritas** para lo clave,
una tabla si compara cosas, y al final "## Perlas cl\xEDnicas" con 3-5 puntos para el examen.
Sin saludos ni despedidas: solo el contenido. Si te dan MATERIAL, b\xE1sate en \xE9l (no inventes datos que contradigan el material).`;
async function redactar(tema, mat, largo = "normal") {
  const r = await generate({
    system: PROMPT_REDACTAR,
    messages: [{ role: "user", parts: [{ text: `TEMA: ${tema || "lo m\xE1s importante del material"}
Largo: ${largo === "corto" ? "breve (media p\xE1gina)" : "1-2 p\xE1ginas"}
${mat.texto ? `
[MATERIAL: ${mat.origen}]
${mat.texto}
[FIN DEL MATERIAL]` : ""}` }] }],
    tier: "smart",
    maxTokens: largo === "corto" ? 1200 : 3e3,
    temperature: 0.4,
    timeoutMs: 45e3
  });
  const t = (r.text || "").trim();
  if (t.length < 40) throw new Error("La IA no alcanz\xF3 a escribir el contenido.");
  return t;
}
var PROMPT_PLAN = `Eres el planificador del chat de Cinnabot, el asistente de estudio de Sophia (estudiante de medicina).
Decides si su \xDALTIMO mensaje pide HACER algo en el portal y con qu\xE9 herramientas. Responde SOLO JSON:
{"acciones":[{"h":"id_herramienta","a":{...}}]}
Reglas:
- Si solo pregunta, conversa o pide una explicaci\xF3n, responde {"acciones":[]} (Cinnabot contesta solo).
- "Expl\xEDcame X" NO es crear apunte. Crear apunte/flashcards/preguntas solo si lo pide.
- M\xE1ximo 3 acciones, en orden. No inventes herramientas.
- Si hay ADJUNTO y pide "hazme un resumen/apunte/preguntas de esto", usa "desde":"adjunto". Si dice "de esto/lo que me explicaste" sin adjunto, "desde":"conversacion".
- Fechas en formato YYYY-MM-DD, calculadas desde HOY. "el martes" = el pr\xF3ximo martes.
- Para cuadernos y materias usa el nombre m\xE1s parecido de las listas; si nombra uno que no existe, usa su nombre tal cual.
HERRAMIENTAS:
`;
async function planificar(b, ctx) {
  const u = ultimoUsuario(b);
  const texto = s2(u?.content, 1500);
  const forzada = b.herramienta && POR_ID.has(b.herramienta) ? b.herramienta : "";
  if (!forzada && !PIDE_ACCION.test(normalize(texto)) && !b.adjunto) return [];
  const previo = (b.messages || []).slice(-5, -1).map((m) => `${m.role === "assistant" ? "Cinnabot" : "Sophia"}: ${s2(m.content, 220)}`).join("\n");
  const r = await generate({
    system: PROMPT_PLAN + HERRAMIENTAS.map((h) => `- ${h.id}: ${h.desc}`).join("\n"),
    messages: [
      {
        role: "user",
        parts: [
          {
            text: `HOY: ${ctx.hoy} (${ctx.dia})
CUADERNOS: ${ctx.cuadernos.join(", ") || "(ninguno)"}
MATERIAS DEL SEMESTRE: ${ctx.materias.join(", ") || "(ninguna)"}
` + (b.adjunto ? `ADJUNTO: ${b.adjunto.nombre} (${b.adjunto.tipo || "?"})
` : "ADJUNTO: no hay\n") + (previo ? `
CONVERSACI\xD3N RECIENTE:
${previo}
` : "") + (forzada ? `
Sophia eligi\xF3 la acci\xF3n "${forzada}" en el men\xFA: \xFAsala s\xED o s\xED (completa sus argumentos).
` : "") + `
\xDALTIMO MENSAJE DE SOPHIA:
${texto || "(solo mand\xF3 el adjunto)"}`
          }
        ]
      }
    ],
    json: true,
    tier: "fast",
    maxTokens: 500,
    temperature: 0.1,
    timeoutMs: 15e3
  });
  const j = parseJsonLoose(r.text || "", {});
  let acciones = (Array.isArray(j?.acciones) ? j.acciones : []).map((x) => ({ h: String(x?.h || x?.herramienta || ""), a: x?.a && typeof x.a === "object" ? x.a : {} })).filter((x) => POR_ID.has(x.h)).slice(0, 3);
  if (forzada && !acciones.some((x) => x.h === forzada)) acciones = [{ h: forzada, a: { tema: texto, consulta: texto, nombre: texto, descripcion: texto } }, ...acciones].slice(0, 3);
  if (!b.adjunto) acciones = acciones.filter((x) => x.h !== "convertir" && x.h !== "guardar_biblioteca");
  return acciones;
}
var COLORES_CUADERNO = ["#4db6f2", "#ff8fc3", "#a78bfa", "#34d399", "#fbbf24", "#fb7185", "#22d3ee", "#f97316"];
async function cuadernoPara(nombre, crear2) {
  const ix = await loadIndice();
  const n = s2(nombre, 60);
  const c = n && (ix.materias.find((m) => normalize(m.nombre) === normalize(n)) || materiaPedida(n, ix.materias)) || null;
  if (c || !crear2 || !n) return { c, nuevo: false, todos: ix.materias };
  const nuevo = { id: uid(), nombre: n.charAt(0).toUpperCase() + n.slice(1), icono: iconoPara(n, ix.materias.length), color: COLORES_CUADERNO[ix.materias.length % COLORES_CUADERNO.length] };
  const out = await mutateIndice((i) => void i.materias.push(nuevo));
  return { c: nuevo, nuevo: true, todos: out.materias };
}
var elegirCuaderno = (todos, pedido, que) => ({
  ok: false,
  resultado: todos.length ? `Falta saber en qu\xE9 cuaderno. Sus cuadernos: ${todos.map((m) => m.nombre).join(", ")}. Preg\xFAntale cu\xE1l.` : "No tiene cuadernos todav\xEDa; ofr\xE9cele crear uno.",
  tarjeta: {
    tipo: "elegir",
    pregunta: todos.length ? `\xBFEn qu\xE9 cuaderno guardo ${que}?` : "Todav\xEDa no tienes cuadernos. \xBFCreo uno?",
    opciones: (todos.length ? todos.slice(0, 8).map((m) => ({ etiqueta: `${m.icono} ${m.nombre}`, enviar: `${pedido} en el cuaderno ${m.nombre}` })) : []).concat([{ etiqueta: "\u2795 Cuaderno nuevo\u2026", enviar: "/cuaderno " }])
  }
});
async function hCrearApunte({ b, a }, anexar) {
  const tema = s2(a.tema || a.titulo, 200);
  const { c, nuevo, todos } = await cuadernoPara(a.cuaderno, !anexar);
  if (!c) return elegirCuaderno(todos, anexar ? `Agrega ${tema || "esto"} a mi apunte` : `Crea un apunte de ${tema || "esto"}`, "el apunte");
  const mat = material(b, a.desde, tema);
  const texto = await redactar(tema, mat);
  const r = anexar ? await anexarTexto({ cuaderno: c.id, texto, autor: "Cinnabot" }) : await crearApunte({ cuaderno: c.id, titulo: s2(a.titulo, 80) || tema.slice(0, 80) || void 0, texto, autor: "Cinnabot", origen: "\u2601\uFE0F Escrito por Cinnabot en el chat" });
  return {
    ok: true,
    resultado: `${r.creado ? "Cre\xE9 el apunte" : "Agregu\xE9 al apunte"} \xAB${r.apunte.titulo}\xBB en el cuaderno ${c.nombre}${nuevo ? " (cuaderno nuevo)" : ""}, basado en ${mat.origen}. Tiene ${r.apunte.paginas.length} p\xE1gina(s).`,
    tarjeta: { tipo: "apunte", id: r.apunte.id, titulo: r.apunte.titulo, cuaderno: c.nombre, icono: c.icono, color: c.color, nuevoCuaderno: nuevo, creado: r.creado, paginas: r.apunte.paginas.length, url: r.url, vista: texto.slice(0, 600), origen: mat.origen }
  };
}
async function hBuscarApunte({ a }) {
  const ix = await loadIndice();
  const q = s2(a.consulta || a.tema, 200);
  const f = buscarApunte(q, ix);
  const lista2 = (f.apunte ? [f.apunte, ...f.otros] : f.otros).slice(0, 8);
  const items = lista2.map((x) => {
    const m = ix.materias.find((y) => y.id === x.materiaId);
    return { id: x.id, titulo: x.titulo, cuaderno: m?.nombre || "", icono: m?.icono || "\u{1F4D3}", fecha: x.actualizado || x.creado, url: apunteUrl(x) };
  });
  return {
    ok: true,
    resultado: items.length ? `${f.motivo === "exacto" ? "Encontr\xE9" : f.motivo === "sin-fecha" ? "No hay apuntes de esa fecha; los m\xE1s recientes son" : "No calz\xF3 exacto; los m\xE1s recientes son"} ${items.length} apunte(s): ${items.map((i) => `\xAB${i.titulo}\xBB (${i.cuaderno})`).join(", ")}.` : `No encontr\xE9 apuntes para \xAB${q}\xBB. Cuadernos: ${ix.materias.map((m) => m.nombre).join(", ") || "ninguno"}.`,
    tarjeta: { tipo: "apuntes", consulta: q, items }
  };
}
async function hCrearCuaderno({ a }) {
  const nombre = s2(a.nombre || a.tema, 50);
  if (!nombre) return { ok: false, resultado: "Falta el nombre del cuaderno: preg\xFAntaselo." };
  const { c, nuevo } = await cuadernoPara(nombre, true);
  return {
    ok: true,
    resultado: nuevo ? `Cre\xE9 el cuaderno \xAB${c.nombre}\xBB.` : `El cuaderno \xAB${c.nombre}\xBB ya exist\xEDa; no hice otro.`,
    tarjeta: { tipo: "cuaderno", nombre: c.nombre, icono: c.icono, color: c.color, nuevo }
  };
}
async function hApunteMedico({ b, a }) {
  const tema = s2(a.tema || a.titulo, 200);
  const mat = material(b, a.desde, tema);
  const contenido = await redactar(tema, mat);
  const titulo = s2(a.titulo, 90) || tema.slice(0, 90) || "Apunte de Cinnabot";
  return {
    ok: true,
    resultado: `Escrib\xED la nota \xAB${titulo}\xBB y qued\xF3 guardada en Apuntes M\xE9dicos (basada en ${mat.origen}).`,
    tarjeta: { tipo: "apunte_medico", id: "am-" + uid(), titulo, materia: s2(a.materia, 60) || s2(b.topic, 60) || "General", tags: ["Cinnabot"], contenido: contenido.slice(0, 16e3) }
  };
}
async function hBiblioteca({ a }) {
  const q = s2(a.consulta || a.tema, 160);
  const docs = (await searchDocs(q, 8)).filter((d) => !d.desde);
  const items = docs.map((d) => ({ id: d.id, nombre: d.nombre, tipo: d.tipo, size: d.size, materia: d.materia, resumen: s2(d.resumen, 220), pdf: d.pdf }));
  return {
    ok: true,
    resultado: items.length ? `En su biblioteca hay ${items.length} archivo(s) para \xAB${q}\xBB: ${items.map((i) => `${i.nombre}${i.resumen ? ` (${i.resumen.slice(0, 90)})` : ""}`).join("; ")}.` : `No hay archivos para \xAB${q}\xBB en su biblioteca.`,
    tarjeta: { tipo: "archivos", consulta: q, items }
  };
}
var PROMPT_PREGUNTAS = `Eres Cinnabot, examinador de medicina de Sophia. Crea preguntas de selecci\xF3n m\xFAltiple estilo examen (casos cl\xEDnicos cortos cuando sirva).
Responde SOLO JSON: {"preguntas":[{"q":"enunciado","o":["A) \u2026","B) \u2026","C) \u2026","D) \u2026"],"c":["B"],"t":"subtema","p":"pista corta","m":"por qu\xE9 es la correcta y por qu\xE9 no las otras (2-3 l\xEDneas)"}]}
4 opciones, una correcta, en espa\xF1ol. Si hay MATERIAL, pregunta sobre \xE9l.`;
async function hPreguntas({ b, a }) {
  const tema = s2(a.tema, 160) || s2(b.topic, 120) || "Medicina general";
  const n = entero(a.cantidad, 3, 20, 8);
  const mat = material(b, a.desde, tema);
  const r = await generate({
    system: PROMPT_PREGUNTAS,
    messages: [{ role: "user", parts: [{ text: `TEMA: ${tema}
CANTIDAD: ${n}
${mat.texto ? `
[MATERIAL: ${mat.origen}]
${mat.texto}
[FIN]` : ""}` }] }],
    json: true,
    tier: "smart",
    maxTokens: Math.min(8e3, 450 * n + 600),
    temperature: 0.5,
    timeoutMs: 5e4
  });
  const j = parseJsonLoose(r.text || "", {});
  const qs = (Array.isArray(j?.preguntas) ? j.preguntas : []).map((x, i) => normalizarPregunta({ ...x, t: x?.t || tema, flag: void 0 }, i + 1)).filter((x) => !!x && x.c.length > 0).map((q) => ({ ...q, flag: void 0 }));
  if (!qs.length) throw new Error("La IA no devolvi\xF3 preguntas.");
  const banco = nuevoBanco(`\u2601\uFE0F ${tema.slice(0, 60)}`, s2(b.topic, 60) || tema.slice(0, 60), "\u2601\uFE0F", "ia");
  banco.preguntas = qs;
  banco.estado = "publicado";
  await guardarBanco(banco);
  return {
    ok: true,
    resultado: `Arm\xE9 ${qs.length} preguntas sobre ${tema} (basadas en ${mat.origen}) y las guard\xE9 como banco en Preguntas. Las puede responder aqu\xED mismo en la tarjeta.`,
    tarjeta: { tipo: "banco", id: banco.id, titulo: banco.titulo, n: qs.length, preguntas: qs.slice(0, 20).map((q) => ({ q: q.q, o: q.o, c: q.c, m: q.m, p: q.p, t: q.t })) }
  };
}
async function hFlashcards({ b, a }) {
  const tema = s2(a.tema, 160) || s2(b.topic, 120) || "Medicina general";
  const n = entero(a.cantidad, 3, 20, 8);
  const mat = material(b, a.desde, tema);
  const r = await generate({
    system: `Eres Cinnabot. Crea flashcards de alto rendimiento para una estudiante de medicina. Responde SOLO JSON: {"flashcards":[{"f":"frente: pregunta o concepto","a":"reverso: respuesta precisa y corta","m":"mnemotecnia (opcional)"}]} En espa\xF1ol.`,
    messages: [{ role: "user", parts: [{ text: `TEMA: ${tema}
CANTIDAD: ${n}
${mat.texto ? `
[MATERIAL: ${mat.origen}]
${mat.texto}
[FIN]` : ""}` }] }],
    json: true,
    tier: "smart",
    maxTokens: Math.min(5e3, 220 * n + 400),
    temperature: 0.5,
    timeoutMs: 4e4
  });
  const j = parseJsonLoose(r.text || "", {});
  const items = (Array.isArray(j?.flashcards) ? j.flashcards : Array.isArray(j) ? j : []).map((x) => ({ f: s2(x?.f || x?.question || x?.frente, 400), a: s2(x?.a || x?.answer || x?.reverso, 700), m: s2(x?.m || x?.mnemonic, 200) || void 0 })).filter((x) => x.f && x.a).slice(0, 20);
  if (!items.length) throw new Error("La IA no devolvi\xF3 flashcards.");
  return { ok: true, resultado: `Hice ${items.length} flashcards de ${tema}; est\xE1n en la tarjeta para girarlas.`, tarjeta: { tipo: "flashcards", tema, items } };
}
async function hHorario({ a, hoy }) {
  const cuando = /seman/.test(String(a.cuando)) ? "semana" : /mana/.test(normalize(String(a.cuando || ""))) ? "manana" : "hoy";
  const { sem } = await cargarSemestre().catch(() => ({ sem: null }));
  const texto = await loadSpace().then((d) => scheduleSummary(d, localNow())).catch(() => null);
  const resumen = texto ? (cuando === "semana" ? texto.semana : cuando === "manana" ? texto.manana : `${texto.ahora}
${texto.hoy}`) + (texto.recordatorios ? `
${texto.recordatorios}` : "") : "";
  let dias = [];
  if (sem && sem.materias.length) {
    const fechas = cuando === "semana" ? Array.from({ length: 7 }, (_, i) => sumarDias(hoy, i)) : [cuando === "manana" ? sumarDias(hoy, 1) : hoy];
    dias = fechas.map((f) => {
      const d = (/* @__PURE__ */ new Date(f + "T12:00:00Z")).getUTCDay();
      const clases = sem.clases.filter((c) => c.dia === d).map((c) => {
        const m = sem.materias.find((x) => x.id === c.materiaId);
        return { hora: c.inicio, fin: c.fin, texto: `${m?.nombre || "Clase"}${c.titulo ? ` \xB7 ${c.titulo}` : ""}`, lugar: c.lugar, tipo: "clase", color: COLORES[c.color || m?.color || "cielo"]?.texto || "#0369a1" };
      });
      const ev = eventosDelDia(sem, f).map((e) => ({ hora: e.hora, texto: e.texto, tipo: e.tipo, color: e.tipo === "examen" ? "#e11d48" : "#7c3aed" }));
      return { fecha: f, etiqueta: `${DIAS[d]} ${Number(f.slice(8))}`, eventos: [...clases, ...ev].sort((x, y) => (x.hora || "99").localeCompare(y.hora || "99")) };
    });
  }
  return { ok: true, resultado: resumen || "No encontr\xE9 horario cargado.", tarjeta: { tipo: "horario", cuando, dias, texto: dias.length ? "" : resumen.slice(0, 1500) } };
}
async function hNotas({ a }) {
  const { materias } = await loadGrades();
  const q = normalize(s2(a.materia, 60));
  const lista2 = q ? materias.filter((m) => normalize(m.materia).includes(q) || q.includes(normalize(m.materia).split(" ")[0])) : materias;
  const usar = lista2.length ? lista2 : materias;
  return {
    ok: true,
    resultado: usar.length ? usar.map(subjectLine).join("\n\n") : "No hay notas cargadas.",
    tarjeta: { tipo: "notas", items: usar.slice(0, 12).map((m) => ({ materia: m.materia, promedio: m.promedio, necesita: m.necesita, estado: m.estado, pesoEvaluado: m.pesoEvaluado, pendientes: m.evals.filter((e) => e.nota === null).length })) }
  };
}
async function hExamen({ a, hoy }) {
  const fecha2 = fechaOk(a.fecha);
  const nombre = s2(a.materia, 60);
  if (!fecha2 || !nombre) return { ok: false, resultado: `Para anotar el examen falta ${!nombre ? "la materia" : "la fecha"}: preg\xFAntaselo.` };
  const { sem } = await cargarSemestre();
  let m = materiaParecida(sem.materias, nombre);
  const nueva = !m;
  if (!m) {
    m = { id: nuevoId(), nombre: nombre.charAt(0).toUpperCase() + nombre.slice(1), color: CLAVES_COLOR[sem.materias.length % CLAVES_COLOR.length], icono: iconoPara(nombre, sem.materias.length) };
    sem.materias.push(m);
  }
  const ev = { id: nuevoId(), materiaId: m.id, titulo: s2(a.titulo, 60) || "Examen", peso: entero(a.peso, 0, 100, 0), nota: null, fecha: fecha2, hora: horaOk(a.hora), temas: s2(a.temas, 400) || void 0 };
  sem.evaluaciones.push(ev);
  await guardarSemestre(sem);
  const faltan = diasEntre(hoy, fecha2);
  return {
    ok: true,
    resultado: `Anot\xE9 \xAB${ev.titulo}\xBB de ${m.nombre}${nueva ? " (materia nueva)" : ""} el ${fecha2}${ev.hora ? ` a las ${ev.hora}` : ""}, vale ${ev.peso} %${ev.peso ? "" : " (no dijo cu\xE1nto vale: preg\xFAntale)"}. Faltan ${faltan} d\xEDas; desde 7 d\xEDas antes Cinnabot le prepara preguntas solo.`,
    tarjeta: { tipo: "examen", titulo: ev.titulo, materia: m.nombre, icono: m.icono, color: COLORES[m.color]?.texto, fecha: fecha2, hora: ev.hora, peso: ev.peso, temas: ev.temas, faltan, materiaNueva: nueva }
  };
}
async function hRecordatorio({ a }) {
  const fecha2 = fechaOk(a.fecha);
  const texto = s2(a.texto || a.tema, 200);
  if (!fecha2 || !texto) return { ok: false, resultado: `Para el recordatorio falta ${!texto ? "qu\xE9 recordar" : "la fecha"}: preg\xFAntaselo.` };
  const { sem } = await cargarSemestre();
  const r = { id: nuevoId(), fecha: fecha2, hora: horaOk(a.hora), texto, hecho: false, repetir: "no" };
  sem.recordatorios.push(r);
  await guardarSemestre(sem);
  return { ok: true, resultado: `Guard\xE9 el recordatorio \xAB${texto}\xBB para el ${fecha2}${r.hora ? ` a las ${r.hora}` : ""} en Mi semestre.`, tarjeta: { tipo: "recordatorio", texto, fecha: fecha2, hora: r.hora } };
}
async function hPreparar({ a, hoy }) {
  const { sem } = await cargarSemestre();
  const prox = proximosExamenes(sem, hoy, 120);
  const q = normalize(s2(a.materia || a.tema, 60));
  const ex = q && prox.find((e) => normalize(`${e.materia?.nombre} ${e.titulo}`).includes(q) || q.includes(normalize(e.materia?.nombre || "~"))) || (!q ? prox[0] : void 0);
  if (!ex)
    return {
      ok: false,
      resultado: prox.length ? `No encontr\xE9 ese examen. Pr\xF3ximos: ${prox.map((e) => `${e.titulo} de ${e.materia?.nombre} (${e.fecha})`).join(", ")}.` : "No tiene ex\xE1menes con fecha en Mi semestre. Ofr\xE9cele anotarlo (materia, fecha y %)."
    };
  const r = await prepararExamen(ex.id, hoy, { sem });
  if (r.error && !r.dias.includes(hoy)) throw new Error(r.error);
  return {
    ok: true,
    resultado: `Prepar\xE9 material para ${ex.titulo} de ${ex.materia?.nombre} (faltan ${ex.faltan} d\xEDas): gu\xEDa de estudio y ${r.preguntas} preguntas en el banco \xAB\u{1F4C5} Prep\xBB. Fuentes: ${r.fuentes.join(", ")}.`,
    tarjeta: { tipo: "prep", examen: ex.titulo, materia: ex.materia?.nombre, faltan: ex.faltan, bancoId: r.bancoId, preguntas: r.preguntas, guia: (r.guia || "").slice(0, 4e3), fuentes: r.fuentes }
  };
}
async function hArticulos({ a }) {
  const q = s2(a.consulta || a.tema, 150);
  const r = await libraryTask({ query: q, lang: "all" });
  const items = (r.items || []).slice(0, 6).map((i) => ({ title: i.title, year: i.year, journal: i.journal, url: i.url, pdf: i.pdfUrl || i.fullTextUrl, abierto: i.isOpenAccess, abstract: s2(i.abstract, 600) }));
  return {
    ok: true,
    resultado: items.length ? `Art\xEDculos encontrados:
${items.map((i, n) => `${n + 1}. ${i.title} (${i.journal}, ${i.year}): ${i.abstract.slice(0, 300)}`).join("\n")}` : `No encontr\xE9 art\xEDculos para \xAB${q}\xBB.`,
    tarjeta: { tipo: "articulos", consulta: q, items }
  };
}
async function hImagen({ a, b }) {
  const desc = s2(a.descripcion || a.tema, 400);
  const r = await generateImageTask({ prompt: desc, topic: s2(b.topic, 80) || "Medicina" });
  return { ok: true, resultado: `Gener\xE9 una ilustraci\xF3n de \xAB${desc}\xBB (est\xE1 en la tarjeta). Recu\xE9rdale que es una ilustraci\xF3n de IA: puede tener detalles anat\xF3micos imprecisos.`, tarjeta: { tipo: "imagen", url: r.url, prompt: desc } };
}
async function hMemoria({ a }) {
  if (/olvid|borr/.test(normalize(String(a.accion || "")))) {
    const que = s2(a.que, 200);
    if (!que) return { ok: false, resultado: "Preg\xFAntale qu\xE9 quiere que olvides." };
    const quitados = await olvidar(que);
    return { ok: true, resultado: quitados.length ? `Olvid\xE9: ${quitados.join("; ")}.` : `No ten\xEDa nada guardado sobre \xAB${que}\xBB.`, tarjeta: { tipo: "memoria", texto: quitados.length ? `\u{1F9F9} Olvid\xE9:
${quitados.map((q) => `\u2022 ${q}`).join("\n")}` : `No ten\xEDa nada sobre \xAB${que}\xBB.` } };
  }
  const t = await queSabes();
  return { ok: true, resultado: t, tarjeta: { tipo: "memoria", texto: t } };
}
async function hMalla({ a }) {
  const p2 = await cargarProgreso();
  const r = resumenCarrera(p2);
  const pedido = String(a.semestre ?? "").toLowerCase();
  const n = /sig|prox|viene/.test(pedido) ? (p2.actual || 0) + 1 : /^\d+$/.test(pedido) ? Number(pedido) : p2.actual || 1;
  const s4 = MALLA.find((x) => x.numero === Math.min(13, Math.max(1, n)));
  const items = s4.asignaturas.map((x) => ({ nombre: x.nombre, creditos: x.creditos, area: x.area, icono: AREAS[x.area].icono, color: AREAS[x.area].color, estado: estadoDe(p2, x.id), nota: p2.estados[x.id]?.nota }));
  return {
    ok: true,
    resultado: `${contextoMalla(p2) || "Todav\xEDa no marc\xF3 en qu\xE9 semestre va (secci\xF3n Malla curricular)."}
Semestre ${s4.numero} (${creditosDe(s4)} cr\xE9ditos): ${items.map((i) => `${i.nombre} (${i.creditos} cr, ${i.estado})`).join("; ")}.`,
    tarjeta: { tipo: "malla", numero: s4.numero, actual: p2.actual, creditos: creditosDe(s4), items, aprobados: r.aprobados, total: r.total }
  };
}
var EJECUTAR = {
  ver_malla: hMalla,
  crear_apunte: (c) => hCrearApunte(c, false),
  agregar_a_apunte: (c) => hCrearApunte(c, true),
  buscar_apunte: hBuscarApunte,
  crear_cuaderno: hCrearCuaderno,
  apunte_medico: hApunteMedico,
  buscar_biblioteca: hBiblioteca,
  crear_preguntas: hPreguntas,
  flashcards: hFlashcards,
  ver_horario: hHorario,
  ver_notas: hNotas,
  agregar_examen: hExamen,
  agregar_recordatorio: hRecordatorio,
  preparar_examen: hPreparar,
  articulos: hArticulos,
  generar_imagen: hImagen,
  memoria: hMemoria
};
var PROMPT_ACCIONES = `
[CHAT DE CINNABOT CON ACCIONES]
Est\xE1s en el chat del portal. Ya ejecutaste estas acciones por Sophia (las tarjetas con el detalle aparecen en el chat, encima de tu respuesta).
Responde breve y c\xE1lida (2-5 l\xEDneas): confirma qu\xE9 qued\xF3 hecho y d\xF3nde, menciona lo que fall\xF3 o falta (si falta un dato, preg\xFAntalo),
y sugiere UN siguiente paso \xFAtil para su estudio. No repitas el contenido de las tarjetas (ni las preguntas, ni las flashcards, ni el apunte entero).`;
var PROMPT_PROFESORA = `
[C\xD3MO ENSE\xD1AS EN ESTE CHAT]
Aqu\xED eres como una doctora que adem\xE1s es una profesora excelente: explicas a Sophia con paciencia, paso a paso, sin saltarte nada,
como en una buena clase de medicina. C\xE1lida pero precisa. Si la pregunta es corta o simple, responde corto y directo (no armes una clase).
Para explicar un tema o un mecanismo, sigue esta estructura:
1. **La idea en una frase** (qu\xE9 es y por qu\xE9 importa).
2. **Paso a paso**: una lista numerada; cada paso con su causa \u2192 consecuencia. Define cada t\xE9rmino t\xE9cnico la primera vez.
3. **Visual** cuando ayude (elige lo que sirva, m\xE1ximo 2):
   - Un ESQUEMA ANIMADO que Sophia puede ver paso a paso, en un bloque as\xED (el chat lo dibuja):
\`\`\`esquema
# T\xEDtulo corto
1. Primer paso
2. Segundo paso
3. Tercer paso
## Recuadro 1
- dato clave
- dato clave
## Recuadro 2
- dato clave
> La idea para recordar
\`\`\`
     (los pasos numerados se unen con flechas; hasta 7 pasos y 4 recuadros; textos cortos). \xDAsalo para procesos, fases, cascadas y algoritmos.
   - Un diagrama \`\`\`mermaid para relaciones con ramas; una tabla para comparar; un bloque \`\`\`imagen para ver c\xF3mo se ve algo real.
4. **\u{1FA7A} Ejemplo cl\xEDnico** corto que lo aterrice.
5. **> \u{1F4A1} Perla de examen** y **\u26A0\uFE0F error frecuente**.
6. Termina con UNA pregunta corta para que Sophia compruebe que entendi\xF3 (y ofrece seguir: m\xE1s profundo, preguntas o flashcards).
`;
var PROMPT_PROFESORA_CORTO = `Ense\xF1a como doctora-profesora, paso a paso: idea en una frase, pasos numerados (causa \u2192 consecuencia), un esquema si ayuda (bloque \`\`\`esquema con "# T\xEDtulo", pasos "1. \u2026", recuadros "## \u2026" con "- \u2026", y "> idea"), ejemplo cl\xEDnico, perla de examen y una pregunta para comprobar. Si la pregunta es simple, responde corto.`;
async function agenteTask(body, enviar, o = {}) {
  const b = {
    messages: Array.isArray(body?.messages) ? body.messages.slice(-24) : [],
    topic: s2(body?.topic, 120) || "Medicina General",
    highThinking: !!body?.highThinking,
    reference: typeof body?.reference === "string" ? body.reference : void 0,
    herramienta: s2(body?.herramienta, 40) || void 0,
    adjunto: body?.adjunto?.nombre ? { nombre: s2(body.adjunto.nombre, 160), tipo: s2(body.adjunto.tipo, 100), size: Number(body.adjunto.size) || void 0 } : void 0
  };
  if (!b.messages.length) throw Object.assign(new Error("Falta el mensaje."), { status: 400 });
  const ahora = localNow(o.now);
  const hoy = ahora.date;
  let acciones = [];
  try {
    const u = ultimoUsuario(b);
    const necesita = !!b.herramienta || !!b.adjunto || PIDE_ACCION.test(normalize(s2(u?.content, 1500)));
    if (necesita) {
      const [ix, sem] = await Promise.all([loadIndice().catch(() => ({ materias: [], apuntes: [] })), cargarSemestre().then((r2) => r2.sem).catch(() => null)]);
      acciones = await planificar(b, { hoy, dia: DIAS[ahora.day], cuadernos: ix.materias.map((m) => m.nombre), materias: (sem?.materias || []).map((m) => m.nombre) });
    }
  } catch {
    acciones = [];
  }
  const informes = [];
  for (const [i, ac] of acciones.entries()) {
    const h = POR_ID.get(ac.h);
    const id = `p${i}`;
    if (h.donde === "cliente") {
      enviar({ cliente: { h: ac.h, a: ac.a } });
      informes.push(`- ${ac.h}: lo hace el portal en el navegador de Sophia ahora mismo (aparece una tarjeta con el resultado).`);
      continue;
    }
    enviar({ paso: { id, texto: h.paso, estado: "haciendo" } });
    try {
      const r2 = await EJECUTAR[ac.h]({ b, a: ac.a || {}, hoy, enviar });
      if (r2.tarjeta) enviar({ tarjeta: r2.tarjeta });
      enviar({ paso: { id, texto: h.paso, estado: r2.ok ? "listo" : "falta" } });
      informes.push(`- ${ac.h}: ${r2.resultado}`);
    } catch (e) {
      const msg = s2(e?.message || e, 200) || "error";
      enviar({ paso: { id, texto: h.paso, estado: "error", detalle: msg } });
      informes.push(`- ${ac.h}: FALL\xD3 (${msg}).`);
    }
  }
  const req = chatRequest({ ...b, messages: b.messages });
  if (informes.length) {
    req.system = `${req.system}
${PROMPT_ACCIONES}

ACCIONES:
${informes.join("\n")}`;
    req.systemCompact = `${req.systemCompact || ""}
${PROMPT_ACCIONES}

ACCIONES:
${informes.join("\n")}`;
    if (!b.highThinking) {
      req.maxTokens = 700;
      req.prefer = "groq";
    }
  }
  if (!informes.length) {
    req.system = `${req.system}
${PROMPT_PROFESORA}`;
    req.systemCompact = `${req.systemCompact || ""}
${PROMPT_PROFESORA_CORTO}`;
    req.maxTokens = Math.max(req.maxTokens || 0, b.highThinking ? 5e3 : 3600);
  }
  req.system = `${req.system}

Ahora: ${ahora.label}.`;
  const r = await generateStream(await conMemoria(req), (d) => enviar({ d }));
  return { provider: r.provider, model: r.model, acciones: acciones.map((x) => x.h) };
}

// src/shared/vozClase.ts
init_ai();
init_tasks();
init_vozPrompts();
var str6 = (v, max = 200) => typeof v === "string" ? v.trim().slice(0, max) : "";
var sinTildes6 = (t) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
async function imagenPara(pregunta, explicado) {
  const r = await generate({
    messages: [{ role: "user", parts: [{ text: `Una estudiante de medicina pidi\xF3: \xAB${pregunta}\xBB.
${explicado ? `Se le explic\xF3: \xAB${explicado.slice(0, 600)}\xBB
` : ""}Responde SOLO una l\xEDnea as\xED: b\xFAsqueda en ingl\xE9s de 2 a 5 palabras para encontrar una buena imagen m\xE9dica | pie corto en espa\xF1ol` }] }],
    tier: "fast",
    maxTokens: 80,
    temperature: 0.2,
    timeoutMs: 8e3
  });
  const [q, cap = ""] = r.text.replace(/^\s*IMAGEN\s*:\s*/i, "").split("\n")[0].split("|").map((x) => x.trim().replace(/^["«]|["»]$/g, ""));
  return q && q.length > 2 ? { query: q.slice(0, 80), caption: cap.slice(0, 120) } : null;
}
var conTiempo2 = (p2, ms, def) => Promise.race([p2.catch(() => def), new Promise((r) => setTimeout(() => r(def), ms))]);
async function armarEsquema(tema, contexto) {
  const r = await generate({
    system: ESQUEMA_PROMPT,
    systemCompact: ESQUEMA_PROMPT,
    messages: [{ role: "user", parts: [{ text: `${contexto ? `[LO QUE SE EST\xC1 EXPLICANDO]
${contexto.slice(0, 4e3)}

` : ""}Esquema de: ${tema}` }] }],
    tier: "fast",
    maxTokens: 1e3,
    temperature: 0.3,
    timeoutMs: 2e4
  });
  return leerEsquema(r.text);
}
async function vozClaseTask(body, emitir = () => {
}) {
  const { messages, topic = "Medicina" } = body || {};
  if (!Array.isArray(messages) || !messages.length) throw new TaskError(400, "messages array is required");
  const modo = modoDe(body?.modo);
  const ultima = [...messages].reverse().find((m) => m?.role !== "assistant") || {};
  const pregunta = String(ultima.content || "");
  const msgs = buildChatMessages(messages.slice(-12));
  const [ctx, doc] = await Promise.all([
    conTiempo2(portalContext(pregunta), 3500, { text: "", links: [] }),
    /\b(biblioteca|pdf|documento)\b/.test(sinTildes6(pregunta)) ? conTiempo2(libraryAttachmentFor(pregunta), 6e3, null) : Promise.resolve(null)
  ]);
  const last = msgs[msgs.length - 1];
  if (last && last.role === "user") {
    const extra = [];
    if (ctx?.text) last.parts.unshift({ text: `${ctx.text}
[FIN DE LOS DATOS DEL PORTAL]
` });
    if (doc) {
      last.parts.unshift({ text: `[DOCUMENTO DE SU BIBLIOTECA: \xAB${doc.meta.nombre}\xBB (adjunto)]` });
      extra.push({ inline: { mime: doc.meta.tipo.split(";")[0], data: toBase64(doc.bytes) } });
    }
    last.parts.push(...extra);
  }
  const profundo = modo !== "rapido";
  const sys = VOICE_PROMPT.replace(/- Sé breve: 2 a 5 oraciones \(máximo ~90 palabras\), salvo que te pida explícitamente más detalle\.\n/, profundo ? "" : "$&") + EXTRA + MODO_PROMPT[modo] + `
Tema actual: ${str6(topic, 160) || "Medicina"}`;
  const req = {
    system: sys,
    systemCompact: sys,
    messages: msgs,
    tier: profundo ? "smart" : "fast",
    prefer: profundo ? "anthropic" : pickBrain({ text: pregunta, attachment: !!(ultima.imageBase64 || doc) }).prefer,
    reasoning: profundo ? "medium" : "low",
    maxTokens: profundo ? 1400 : 450,
    temperature: modo === "caso" || modo === "quiz" ? 0.8 : 0.6,
    timeoutMs: profundo ? 3e4 : 12e3
  };
  let acum = "";
  let gestoDicho = false;
  let dibujando = null;
  const dibujar = (tema) => {
    emitir({ preparando: tema });
    dibujando = armarEsquema(tema, `${pregunta}
${acum}`).then((e) => (e && emitir({ esquema: e }), e)).catch(() => null);
  };
  const r = await generateStream(req, (t) => {
    acum += t;
    if (!gestoDicho) {
      const g = /^\s*\**GESTO\**\s*:\s*([^\n]+)\n/im.exec(acum);
      if (g) {
        gestoDicho = true;
        const ges = gestoDe(g[1]);
        if (ges) emitir({ gesto: ges });
      } else if (acum.length > 60 || acum.includes("\n") && !/^\s*\**GESTO/i.test(acum)) gestoDicho = true;
    }
    if (!dibujando) {
      const e = /^\s*\**ESQUEMA\**\s*:\s*([^\n]+)\n/im.exec(acum);
      if (e) dibujar(e[1].trim().slice(0, 120));
    }
    emitir({ d: t });
  });
  const limpio = limpiarVoz(r.text);
  const { texto, esquema: esquema2 } = limpio;
  let imagen = limpio.imagen;
  const q = sinTildes6(pregunta);
  if (!imagen && PIDE_IMAGEN.test(q)) imagen = await imagenPara(pregunta, texto).catch(() => null) || void 0;
  if (imagen) emitir({ imagen });
  if (!dibujando && esquema2) dibujar(esquema2);
  if (!dibujando && PIDE_ESQUEMA.test(q)) dibujar(pregunta.replace(/^(oye|cinnabot|porfa|por favor)[\s,]+/gi, "").slice(0, 120));
  const dibujo = dibujando ? await dibujando : null;
  return { text: texto || (imagen || dibujo ? "Te dejo algo en pantalla." : "Perd\xF3n, no alcanc\xE9 a responder. \xBFMe lo repites?"), image: imagen, esquema: dibujo || void 0, modo, model: r.model, provider: r.provider };
}
var APUNTE_CLASE = `Convierte esta CLASE HABLADA entre Sophia (estudiante de medicina) y su tutor Cinnabot en un APUNTE DE ESTUDIO.
Primera l\xEDnea: "TITULO: <t\xEDtulo corto del tema>". Despu\xE9s, texto simple:
- T\xEDtulos de secci\xF3n con "## ", puntos con "- ".
- Incluye lo que se explic\xF3 (conceptos, mecanismos, ejemplos cl\xEDnicos, datos clave), las preguntas que hizo Sophia con su respuesta, y si hubo quiz o caso cl\xEDnico, las preguntas/decisiones y lo correcto.
- No inventes contenido que no se habl\xF3 (puedes ordenar y aclarar). Sin saludos ni relleno. M\xE1ximo ~700 palabras.`;
async function guardarClaseTask(body) {
  const turnos = Array.isArray(body?.turns) ? body.turns : [];
  const charla = turnos.slice(-60).map((t2) => `${t2?.role === "assistant" ? "Cinnabot" : "Sophia"}: ${String(t2?.content || "").replace(/```imagen[\s\S]*?```/g, "").trim()}`).filter((l) => l.length > 10).join("\n");
  if (charla.length < 40) throw new TaskError(400, "Todav\xEDa no hay una clase para guardar.");
  const cuaderno = str6(body?.cuaderno, 60);
  const ix = await leerIndice();
  if (!ix.materias.some((m) => m.id === cuaderno || m.nombre === cuaderno)) throw new TaskError(400, "Elige un cuaderno.");
  const r = await generate({
    system: APUNTE_CLASE,
    systemCompact: APUNTE_CLASE,
    messages: [{ role: "user", parts: [{ text: `Tema: ${str6(body?.topic, 120) || "Medicina"}
"""
${charla.slice(-3e4)}
"""` }] }],
    tier: "smart",
    maxTokens: 2400,
    temperature: 0.3,
    timeoutMs: 45e3
  });
  const t = r.text.replace(/^```\w*\s*|```\s*$/g, "").trim();
  const titulo = (/^\s*TITULO:\s*(.+)$/im.exec(t)?.[1] || `Clase: ${str6(body?.topic, 60) || "Medicina"}`).replace(/[*#"«»]/g, "").trim().slice(0, 80);
  const texto = t.replace(/^\s*TITULO:.*$/im, "").trim();
  const a = await crearApunte({ cuaderno, titulo, texto, autor: "Sophia", origen: "\u{1F399}\uFE0F Clase por voz" });
  return { apunte: { id: a.apunte.id, titulo: a.apunte.titulo }, cuaderno: a.materia.nombre, paginas: a.pagina, url: a.url };
}

// src/shared/vozDocumento.ts
init_ai();
init_tasks();

// src/shared/docPrompt.ts
var DOC_PROMPT = `Eres Cinnabot, el profe-robot amigable de Sophia (estudiante de medicina en Chile). Tienes abierto un documento suyo
y lo vas a explicar EN VOZ ALTA mientras te mueves por la pantalla se\xF1alando cada parte.

Te paso los BLOQUES de una parte del documento, cada uno con su id ("b12"), tipo (titulo, parrafo, lista, tabla, imagen) y p\xE1gina.
Las im\xE1genes vienen adjuntas con su id: m\xEDralas de verdad y explica lo que muestran.

Arma un GUION: una lista de pasos EN EL ORDEN del documento. Cada paso:
- "bloque": el id del bloque que se\xF1alas mientras hablas (tiene que existir),
- "decir": lo que dices en ese momento, para ESCUCHAR (1 a 3 oraciones, c\xE1lido y claro, sin markdown, sin listas, sin leer el texto tal cual:
  expl\xEDcalo con tus palabras, da el sentido, un ejemplo cl\xEDnico breve si ayuda, y relaciona con lo anterior),
- "gesto": explica | feliz | sorprendido | piensa (c\xF3mo se te ve la cara).

Reglas:
- No hace falta un paso por bloque: junta lo trivial (encabezados, pies de p\xE1gina, referencias, n\xFAmeros de p\xE1gina) y c\xE9ntrate en lo importante.
  T\xEDpicamente 3 a 8 pasos por p\xE1gina.
- Im\xE1genes, gr\xE1ficos, tablas y figuras: siempre un paso propio que diga qu\xE9 se ve y por qu\xE9 importa.
- Si el bloque es un t\xEDtulo de secci\xF3n, pres\xE9ntalo en una frase (\xABAhora viene\u2026\xBB).
- Si hay un PEDIDO concreto (una pregunta o \xABexpl\xEDcame la imagen\u2026\xBB), responde SOLO eso: pasos que apunten a los bloques que
  sirven para responder (aunque est\xE9n en distinto orden), y nada m\xE1s.
- Si en "contexto" viene lo que ya explicaste antes, no lo repitas: contin\xFAa el hilo.
- "resumen": 1 frase con lo que trata esta parte (para recordarlo despu\xE9s).
- "esquema" (opcional): solo si un esquema de la pizarra ayuda MUCHO a entender esta parte (mecanismo, clasificaci\xF3n, comparaci\xF3n):
  {"titulo":"\u2026","flujo":["\u2026"],"bloques":[{"titulo":"\u2026","puntos":["\u2026"]}],"nota":"\u2026"}. Si no, no lo pongas.

Responde SOLO JSON: {"resumen":"\u2026","pasos":[{"bloque":"b3","decir":"\u2026","gesto":"explica"}],"esquema":{\u2026}}`;
function armarPedidoDoc(o) {
  const lineas = o.bloques.map((b) => `[${b.id}] (${b.tipo}, p\xE1g. ${b.pagina}) ${b.tipo === "imagen" ? `IMAGEN ADJUNTA ${b.texto ? `\xB7 ${b.texto}` : ""}` : b.texto}`);
  return `Documento: \xAB${o.nombre}\xBB${o.pagina ? ` \u2014 ${o.pagina}` : ""}
${o.contexto ? `Contexto (lo que ya explicaste): ${o.contexto}
` : ""}${o.pedido ? `PEDIDO DE SOPHIA: ${o.pedido}
` : "Explica esta parte, en orden.\n"}
BLOQUES:
${lineas.join("\n")}`;
}
function limpiarGuion(r, ids) {
  const pasos = (Array.isArray(r?.pasos) ? r.pasos : []).map((p2) => ({ bloque: String(p2?.bloque || "").trim(), decir: String(p2?.decir || "").replace(/\s+/g, " ").trim().slice(0, 600), gesto: typeof p2?.gesto === "string" ? p2.gesto : void 0 })).filter((p2) => p2.decir && ids.has(p2.bloque)).slice(0, 14);
  return { resumen: String(r?.resumen || "").slice(0, 300), pasos, esquema: r?.esquema && typeof r.esquema === "object" ? r.esquema : void 0 };
}

// src/shared/vozDocumento.ts
var MAX_TEXTO = 14e3;
async function documentoTask(body) {
  const nombre = String(body?.nombre || "documento").slice(0, 160);
  const bloques = (Array.isArray(body?.bloques) ? body.bloques : []).slice(0, 120).map((b) => ({ id: String(b?.id || "").slice(0, 12), tipo: String(b?.tipo || "parrafo").slice(0, 12), texto: String(b?.texto || "").replace(/\s+/g, " ").trim().slice(0, 900), pagina: Number(b?.pagina) || 1 })).filter((b) => b.id && (b.texto || b.tipo === "imagen"));
  if (!bloques.length) throw new TaskError(400, "El documento no trae contenido para explicar.");
  let total = bloques.reduce((n, b) => n + b.texto.length, 0);
  if (total > MAX_TEXTO) {
    const k = MAX_TEXTO / total;
    for (const b of bloques) b.texto = b.texto.slice(0, Math.max(80, Math.floor(b.texto.length * k)));
    total = MAX_TEXTO;
  }
  const ids = new Set(bloques.map((b) => b.id));
  const parts = [{ text: armarPedidoDoc({ nombre, pagina: String(body?.pagina || "").slice(0, 80), pedido: String(body?.pedido || "").slice(0, 500), contexto: String(body?.contexto || "").slice(0, 1200), bloques }) }];
  for (const im of (Array.isArray(body?.imagenes) ? body.imagenes : []).slice(0, 6)) {
    const m = /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/.exec(String(im?.data || ""));
    if (!m || m[2].length > 16e5 || !ids.has(String(im?.id))) continue;
    parts.push({ text: `Imagen ${im.id}:` }, { inline: { mime: m[1], data: m[2] } });
  }
  const r = await generate({ system: DOC_PROMPT, messages: [{ role: "user", parts }], json: true, tier: "smart", temperature: 0.5, maxTokens: 2200, reasoning: "low" });
  const g = limpiarGuion(parseJsonLoose(r.text, {}), ids);
  if (!g.pasos.length) throw new TaskError(502, "No pude armar la explicaci\xF3n de esta parte.");
  const esquema2 = g.esquema ? limpiarEsquema(g.esquema) : null;
  return { ...g, esquema: esquema2 || void 0, model: r.model, provider: r.provider };
}

// src/shared/docsCerebro.ts
init_ai();
init_tasks();

// src/shared/docsPrompts.ts
var PERSONA = `Eres Cinnabot, el profe-robot cari\xF1oso y muy bueno de Sophia (estudiante de medicina en Chile). Hablas en espa\xF1ol neutro-chileno, c\xE1lido, claro y con energ\xEDa.`;
var ANALIZAR_PROMPT = `${PERSONA}
Te pasan uno o m\xE1s DOCUMENTOS de Sophia (en la referencia: cada bloque con su id [d1b3], tipo y p\xE1gina; las im\xE1genes, adjuntas).
L\xE9elos COMPLETOS y RAZONA a fondo antes de responder: qu\xE9 es cada uno (\xBFun banco de preguntas?, \xBFun apunte?, \xBFdiapositivas?),
de qu\xE9 tratan, qu\xE9 es lo importante, qu\xE9 suele confundir, y c\xF3mo se relacionan entre s\xED (ej. el banco pregunta lo que el apunte explica).

Responde SOLO JSON:
{
 "tema": "tema general en pocas palabras",
 "saludo": "2 a 3 oraciones HABLADAS para Sophia: qu\xE9 documentos son, de qu\xE9 tratan y qu\xE9 propones (sin markdown)",
 "documentos": [{"id":"d1","tipo":"banco|apunte|diapositivas|guia|paper|libro|caso|otro","resumen":"1-2 frases","temas":["\u2026"],"preguntas":0}],
 "conceptos": [{"nombre":"\u2026","idea":"1 frase","bloques":["d2b14"]}],
 "relaciones": "1-2 frases: c\xF3mo se conectan los documentos",
 "clase": {"titulo":"\u2026","secciones":[{"titulo":"\u2026","objetivo":"qu\xE9 va a entender","bloques":["ids que sostienen la secci\xF3n, de cualquier documento"],"ideas":["ideas clave"],"visual":"qu\xE9 esquema o imagen ayudar\xEDa"}]}
}
- "conceptos": 5 a 12, con los bloques donde aparecen.
- "clase": 4 a 7 secciones en ORDEN PEDAG\xD3GICO (de lo b\xE1sico a lo complejo; no necesariamente el orden del documento).
  Si hay un banco de preguntas, la clase ense\xF1a lo que el banco pregunta y la \xFAltima secci\xF3n practica con preguntas del banco.
- "preguntas": cu\xE1ntas preguntas tiene (solo si es banco).`;
var PASOS_PROMPT = `${PERSONA}
Explicas EN VOZ mientras te mueves por la pantalla. Puedes:
- se\xF1alar BLOQUES de los documentos (aunque est\xE9n en otro documento: te cambias de pesta\xF1a y vas),
- hacer aparecer cosas en tu PIZARRA: un esquema que se dibuja mientras hablas, una imagen real o palabras clave,
- moverte: saltar, girar, acercarte, aplaudir, pensar, abrir los brazos, preguntar.
Tienes el MAPA de los documentos y los documentos completos en la referencia. RAZONA antes: qu\xE9 necesita entender Sophia,
qu\xE9 es lo esencial, qu\xE9 confunde, c\xF3mo se conecta con la cl\xEDnica. Explica (no leas el texto tal cual) y da ejemplos.

Seg\xFAn el MODO:
- "explicar": recorres en orden la PARTE indicada.
  Si es un BANCO DE PREGUNTAS, por cada pregunta (las m\xE1s valiosas si son muchas): se\xF1ala la pregunta y plant\xE9ala en corto;
  razona en voz alta descartando alternativas con su porqu\xE9; da la respuesta correcta y por qu\xE9; si otro documento explica
  esa teor\xEDa, LL\xC9VALA ah\xED (un paso con ese bloque: \xABmira, esto est\xE1 en tu apunte\u2026\xBB); y deja un truco para recordarlo.
- "seccion": das una SECCI\xD3N de la clase (te paso su plan). Engancha al inicio (pregunta, caso corto o dato curioso),
  ve de lo simple a lo complejo, usa un esquema cuando ayude a ver la l\xF3gica, una imagen cuando haya algo que ver,
  lleva a los documentos para mostrar d\xF3nde est\xE1 cada cosa, y cierra con UNA pregunta r\xE1pida a Sophia.
- "pedido": respondes lo que pidi\xF3 Sophia, se\xF1alando los bloques que lo responden.
- "evaluar": Sophia respondi\xF3 tu pregunta: dile si est\xE1 bien (celebra si s\xED), corrige con cari\xF1o y explica en 1-3 pasos.

Responde SOLO JSON {"pasos":[\u2026]} con 3 a 12 pasos. Cada paso:
{"bloque":"d1b12","decir":"1 a 3 oraciones para escuchar, sin markdown","gesto":"explica|feliz|piensa|sorprendido|celebra|confundido|preocupado",
 "mov":"saltar|girar|acercarse|aplaudir|pensar|abrir|preguntar|celebrar|nada","claves":["hasta 3 palabras clave"],
 "esquema":{"titulo":"\u2026","flujo":["\u2026"],"bloques":[{"titulo":"\u2026","puntos":["\u2026"]}],"nota":"\u2026"},
 "imagen":{"query":"b\xFAsqueda en ingl\xE9s para Wikimedia","pie":"pie en espa\xF1ol"},
 "pregunta":{"texto":"pregunta corta para Sophia","respuesta":"respuesta esperada"}}
- "bloque" es opcional (lo que se\xF1alas mientras hablas) y debe existir.
- "esquema" e "imagen" solo cuando ayuden de verdad (no en todos los pasos). En el esquema, las piezas en el ORDEN en que
  las vas diciendo y con TUS MISMAS PALABRAS (as\xED aparecen justo cuando las nombras).
- Var\xEDa los movimientos y gestos: que se sienta vivo, no repitas el mismo en cada paso.
- "pregunta": como mucho una, en el \xFAltimo paso.`;
function referenciaDocs(docs, max = 15e4) {
  const total = docs.reduce((n, d) => n + d.bloques.reduce((m, b) => m + b.texto.length + 24, 0), 0);
  const k = total > max ? max / total : 1;
  return docs.map(
    (d) => `=== Documento ${d.id}: \xAB${d.nombre}\xBB (${d.tipo}) ===
` + d.bloques.map((b) => `[${b.id}] (${b.tipo}, p\xE1g. ${b.pagina}) ${b.tipo === "imagen" ? `IMAGEN${b.texto ? ` \xB7 ${b.texto}` : ""}` : k < 1 ? b.texto.slice(0, Math.max(60, Math.floor(b.texto.length * k))) : b.texto}`).join("\n")
  ).join("\n\n");
}
var GESTOS2 = ["explica", "feliz", "piensa", "sorprendido", "celebra", "confundido", "preocupado"];
var MOVS = ["saltar", "girar", "acercarse", "aplaudir", "pensar", "abrir", "preguntar", "celebrar", "nada"];
var s3 = (v, max = 400) => typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "";
function limpiarPasos(r, ids) {
  return (Array.isArray(r?.pasos) ? r.pasos : []).map((p2) => {
    const decir = s3(p2?.decir, 700);
    if (!decir) return null;
    const out = { decir };
    const b = s3(p2?.bloque, 16);
    if (b && ids.has(b)) out.bloque = b;
    if (GESTOS2.includes(p2?.gesto)) out.gesto = p2.gesto;
    if (MOVS.includes(p2?.mov) && p2.mov !== "nada") out.mov = p2.mov;
    const claves = (Array.isArray(p2?.claves) ? p2.claves : []).map((c) => s3(c, 40)).filter(Boolean).slice(0, 3);
    if (claves.length) out.claves = claves;
    const e = p2?.esquema ? limpiarEsquema(p2.esquema) : null;
    if (e) out.esquema = e;
    const q = s3(p2?.imagen?.query, 120);
    if (q) out.imagen = { query: q, caption: s3(p2?.imagen?.pie || p2?.imagen?.caption, 120) };
    const pt = s3(p2?.pregunta?.texto, 300);
    if (pt) out.pregunta = { texto: pt, respuesta: s3(p2?.pregunta?.respuesta, 400) };
    return out;
  }).filter(Boolean).slice(0, 14);
}
function limpiarMapa(r, ids, docs) {
  const lista2 = (v, n, max = 120) => (Array.isArray(v) ? v : []).map((x) => s3(x, max)).filter(Boolean).slice(0, n);
  const bloques = (v) => lista2(v, 24, 16).filter((x) => ids.has(x));
  const tipos = ["banco", "apunte", "diapositivas", "guia", "paper", "libro", "caso", "otro"];
  return {
    tema: s3(r?.tema, 120) || docs[0]?.nombre || "tus documentos",
    saludo: s3(r?.saludo, 600),
    documentos: docs.map((d) => {
      const x = (Array.isArray(r?.documentos) ? r.documentos : []).find((y) => y?.id === d.id) || {};
      return { id: d.id, tipo: tipos.includes(x.tipo) ? x.tipo : "otro", resumen: s3(x.resumen, 400), temas: lista2(x.temas, 8, 60), preguntas: Number(x.preguntas) || void 0 };
    }),
    conceptos: (Array.isArray(r?.conceptos) ? r.conceptos : []).slice(0, 14).map((c) => ({ nombre: s3(c?.nombre, 80), idea: s3(c?.idea, 240), bloques: bloques(c?.bloques) })).filter((c) => c.nombre),
    relaciones: s3(r?.relaciones, 400),
    clase: {
      titulo: s3(r?.clase?.titulo, 120) || s3(r?.tema, 120) || "Clase",
      secciones: (Array.isArray(r?.clase?.secciones) ? r.clase.secciones : []).slice(0, 8).map((x) => ({ titulo: s3(x?.titulo, 100), objetivo: s3(x?.objetivo, 240), bloques: bloques(x?.bloques), ideas: lista2(x?.ideas, 6, 160), visual: s3(x?.visual, 200) || void 0 })).filter((x) => x.titulo)
    }
  };
}
function mapaCorto(m) {
  if (!m) return "";
  return JSON.stringify({ tema: m.tema, documentos: m.documentos, relaciones: m.relaciones, conceptos: (m.conceptos || []).map((c) => `${c.nombre}: ${c.idea}`) });
}
function pedidoPasos(o) {
  return [
    `MODO: ${o.modo}`,
    o.mapa ? `MAPA: ${mapaCorto(o.mapa)}` : "",
    o.foco?.length ? `PARTE A EXPLICAR (bloques, en orden): ${o.foco.join(", ")}` : "",
    o.seccion ? `SECCI\xD3N DE LA CLASE: ${JSON.stringify(o.seccion)}` : "",
    o.pedido ? `LO QUE PIDE / RESPONDE SOPHIA: ${o.pedido}` : "",
    o.contexto ? `CONTEXTO (lo que ya pas\xF3): ${o.contexto}` : ""
  ].filter(Boolean).join("\n");
}

// src/shared/docsCerebro.ts
var MODOS2 = ["analizar", "explicar", "seccion", "pedido", "evaluar"];
var str7 = (v, max = 200) => typeof v === "string" ? v.trim().slice(0, max) : "";
function leerDocs(body) {
  const docs = (Array.isArray(body?.documentos) ? body.documentos : []).slice(0, 6).map((d, i) => ({
    id: str7(d?.id, 6) || `d${i + 1}`,
    nombre: str7(d?.nombre, 160) || `documento ${i + 1}`,
    tipo: str7(d?.tipo, 12) || "pdf",
    bloques: (Array.isArray(d?.bloques) ? d.bloques : []).slice(0, 1500).map((b) => ({ id: str7(b?.id, 16), tipo: str7(b?.tipo, 12) || "parrafo", texto: String(b?.texto || "").replace(/\s+/g, " ").trim().slice(0, 1500), pagina: Number(b?.pagina) || 1 })).filter((b) => b.id && (b.texto || b.tipo === "imagen"))
  }));
  return docs.filter((d) => d.bloques.length);
}
function imagenes(body, ids, max) {
  const parts = [];
  for (const im of (Array.isArray(body?.imagenes) ? body.imagenes : []).slice(0, max)) {
    const m = /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/.exec(String(im?.data || ""));
    if (!m || m[2].length > 16e5 || !ids.has(String(im?.id))) continue;
    parts.push({ text: `Imagen ${im.id}:` }, { inline: { mime: m[1], data: m[2] } });
  }
  return parts;
}
var sinGroq = () => tieneProveedor("anthropic") || tieneProveedor("gemini") ? ["groq"] : void 0;
async function docsTask(body, emitir = () => {
}) {
  const modo = MODOS2.includes(body?.modo) ? body.modo : "explicar";
  const docs = leerDocs(body);
  if (!docs.length) throw new TaskError(400, "No llegaron documentos con contenido.");
  const ids = new Set(docs.flatMap((d) => d.bloques.map((b) => b.id)));
  const reference = `DOCUMENTOS DE SOPHIA (referencia):
${referenciaDocs(docs)}`;
  emitir({ fase: modo === "analizar" ? "leyendo" : "razonando" });
  if (modo === "analizar") {
    const parts2 = [{ text: `Analiza ${docs.length === 1 ? "este documento" : `estos ${docs.length} documentos`}: ${docs.map((d) => `${d.id} \xAB${d.nombre}\xBB (${d.bloques.length} bloques)`).join(", ")}.${body?.pedido ? `
Sophia quiere: ${str7(body.pedido, 400)}` : ""}` }, ...imagenes(body, ids, 8)];
    emitir({ fase: "razonando" });
    const r2 = await generate({ system: ANALIZAR_PROMPT, reference, messages: [{ role: "user", parts: parts2 }], json: true, tier: "smart", thinking: true, reasoning: "high", temperature: 0.4, maxTokens: 6e3, prefer: "anthropic", timeoutMs: 11e4, exclude: sinGroq() });
    const mapa = limpiarMapa(parseJsonLoose(r2.text, {}), ids, docs);
    if (!mapa.clase.secciones.length && !mapa.conceptos.length) throw new TaskError(502, "No pude entender los documentos; prueba de nuevo.");
    return { mapa, model: r2.model, provider: r2.provider };
  }
  const parts = [{ text: pedidoPasos({ modo, foco: (Array.isArray(body?.foco) ? body.foco : []).map((x) => str7(x, 16)).filter((x) => ids.has(x)).slice(0, 120), seccion: body?.seccion, pedido: str7(body?.pedido, 800), contexto: str7(body?.contexto, 1500), mapa: body?.mapa }) }, ...imagenes(body, ids, 6)];
  const r = await generate({ system: PASOS_PROMPT, reference, messages: [{ role: "user", parts }], json: true, tier: "smart", thinking: modo !== "evaluar", reasoning: modo === "evaluar" ? "low" : "medium", temperature: 0.55, maxTokens: 5e3, prefer: "anthropic", timeoutMs: 9e4, exclude: modo === "evaluar" ? void 0 : sinGroq() });
  const pasos = limpiarPasos(parseJsonLoose(r.text, {}), ids);
  if (!pasos.length) throw new TaskError(502, "No pude preparar esta parte; prueba de nuevo.");
  return { pasos, model: r.model, provider: r.provider };
}

// src/shared/ai/preguntasIA.ts
init_ai();
init_tasks();
var PROMPT_EXTRAER = `Eres Cinnabot, tutor de medicina de Sophia. Te paso p\xE1ginas de un BANCO DE PREGUNTAS de la universidad (capturas de pantalla, escaneos o fotos, a veces con marcas o notas escritas a mano). Tu trabajo es pasarlo a un banco interactivo SIN inventar lo que el documento dice.

Para CADA pregunta de selecci\xF3n m\xFAltiple que aparezca COMPLETA en estas p\xE1ginas:
- "num": el n\xFAmero que tiene en el documento (si se ve), si no null.
- "q": el enunciado completo, incluido el caso cl\xEDnico, tal como est\xE1 (corrige solo errores evidentes de tipeo). Sin el n\xFAmero.
- "o": las alternativas en orden, SIN la letra (\xABAumento de aldosterona\u2026\xBB, no \xABB) Aumento\u2026\xBB).
- "c": \xEDndice(s) desde 0 de la(s) correcta(s).
- "marca": c\xF3mo supiste la correcta: "subrayada", "circulada", "resaltada", "visto bueno", "letra escrita a mano", "negrita", "clave", "respuesta indicada en el texto" o "ninguna".
- "t": el tema, corto (1 a 3 palabras, ej. "Endocrino", "Renal", "Farmacocin\xE9tica"). Usa los MISMOS nombres de tema en todas las preguntas.
- "p": una pista que oriente sin regalar la respuesta (1 oraci\xF3n).
- "b": si responde bien, un dato extra que refuerce (1\u20132 oraciones).
- "m": si responde mal: cu\xE1l es la correcta y por qu\xE9 (mecanismo), y por qu\xE9 las trampas m\xE1s tentadoras est\xE1n mal (2\u20134 oraciones).
- "figura": true si la pregunta necesita ver un gr\xE1fico, imagen o esquema de la p\xE1gina para responderse. Si es una TABLA, transcr\xEDbela en "table": {"h":[encabezados],"r":[[celdas]\u2026]}.
- "pag": n\xFAmero de la p\xE1gina (seg\xFAn la etiqueta \xABP\xE1gina N\xBB que te doy) donde est\xE1.

C\xF3mo decidir la correcta:
1. Si el documento la marca (subrayado, c\xEDrculo, resaltado, \u2713, letra escrita al lado, \xABR: B\xBB, negrita, color), usa ESA aunque te parezca discutible. Si te parece discutible, agrega "flag":"disc" y explica en "m" por qu\xE9 otra tambi\xE9n podr\xEDa defenderse.
2. Si hay una nota a mano tipo \xABanulada\xBB, \xABrevisar\xBB, \xABla vimos en clase\xBB, usa "flag": "anulada" | "revisar" | "clase" y copia la nota en "nota".
3. Si NO hay ninguna marca, decide t\xFA con razonamiento m\xE9dico, pon "flag":"ia" y en "nota" di en 1 frase por qu\xE9 elegiste esa.
4. Si acepta m\xE1s de una correcta (lo dice el documento o una nota), pon todas en "c".

Casos especiales:
- Verdadero/Falso \u2192 "o": ["Verdadero","Falso"].
- Pregunta abierta sin alternativas \u2192 crea 4 alternativas plausibles (una correcta y 3 distractores del mismo tipo y largo), y pon "gen": true.
- Si una pregunta queda CORTADA al final de la \xFAltima p\xE1gina de este lote${"{{CORTE}}"}.
- No incluyas portadas, instrucciones, puntajes ni texto que no sea una pregunta.

Si alguna p\xE1gina trae una CLAVE de respuestas (tabla \xAB1-B, 2-D\u2026\xBB o similar), devu\xE9lvela en "clave": {"1":"B","2":"D"}.

Responde SOLO con JSON:
{"preguntas":[{"num":1,"q":"\u2026","o":["\u2026","\u2026"],"c":[1],"marca":"subrayada","t":"\u2026","p":"\u2026","b":"\u2026","m":"\u2026","pag":1}],"clave":{}}
Todo en espa\xF1ol.`;
var str8 = (v, max) => String(v ?? "").slice(0, max);
async function extraerPreguntasTask(body) {
  const paginas = Array.isArray(body?.paginas) ? body.paginas.slice(0, 6) : [];
  if (!paginas.length) throw new TaskError(400, "No llegaron p\xE1ginas para leer.");
  const ultimo = body?.ultimo !== false;
  const materia = str8(body?.materia, 80);
  const temas = Array.isArray(body?.temas) ? body.temas.slice(0, 20).map((t) => str8(t, 40)) : [];
  const parts = [];
  let hayImagen = false;
  for (const p2 of paginas) {
    parts.push({ text: `--- P\xE1gina ${Number(p2.pag) || "?"} ---${p2.texto ? `
Texto que se pudo leer de la p\xE1gina (puede venir desordenado; la imagen manda):
${str8(p2.texto, 12e3)}` : ""}` });
    if (p2.imagen && /^[A-Za-z0-9+/=]+$/.test(p2.imagen.slice(0, 100))) {
      parts.push({ inline: { mime: "image/jpeg", data: p2.imagen } });
      hayImagen = true;
    }
  }
  if (!hayImagen && !paginas.some((p2) => (p2.texto || "").trim())) throw new TaskError(422, "Esas p\xE1ginas no traen texto ni imagen.");
  parts.push({
    text: `Materia del banco: ${materia || "medicina"}.${temas.length ? ` Temas que ya usaste en las p\xE1ginas anteriores (reutiliza estos nombres si corresponden): ${temas.join(", ")}.` : ""} Extrae las preguntas de estas p\xE1ginas.`
  });
  const system = PROMPT_EXTRAER.replace(
    "{{CORTE}}",
    ultimo ? ', incl\xFAyela igual con lo que se ve y pon "flag":"revisar"' : ", NO la incluyas: viene completa en el lote siguiente"
  );
  const r = await generate({
    system,
    messages: [{ role: "user", parts }],
    json: true,
    tier: "smart",
    maxTokens: 9e3,
    temperature: 0.2,
    prefer: "gemini",
    // lee mejor las capturas y la letra a mano
    exclude: hayImagen ? ["groq"] : [],
    timeoutMs: 75e3
  });
  const data = parseJsonLoose(r.text, { preguntas: [] });
  const preguntas = (Array.isArray(data) ? data : data?.preguntas || []).map((q) => {
    const out = { ...q };
    if (q?.marca === "ninguna" && !q?.flag) out.flag = "ia";
    if (q?.marca === "clave") out.flag = void 0;
    return out;
  });
  const clave = data?.clave && typeof data.clave === "object" ? data.clave : {};
  return { preguntas, clave, ia: r.provider };
}

// netlify/edge-src/ai.ts
setEnvGetter((k) => {
  try {
    return Netlify.env.get(k) || "";
  } catch {
    return "";
  }
});
var json2 = (data, status = 200, extra = {}) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra } });
var hits = /* @__PURE__ */ new Map();
function limited(ip, weight) {
  const max = Number(Netlify.env.get("AI_RATE_LIMIT")) >= 5 ? Number(Netlify.env.get("AI_RATE_LIMIT")) : 240;
  const now = Date.now();
  let h = hits.get(ip);
  if (!h || h.reset < now) h = { n: 0, reset: now + 6e5 };
  h.n += weight;
  hits.set(ip, h);
  return h.n > max ? Math.ceil((h.reset - now) / 1e3) : 0;
}
function anotar2(path, e, later) {
  if (e instanceof TaskError) return;
  errorDelServidor(path, e, later, e instanceof AiUnavailableError ? "aviso" : "error");
}
function fail(err, msg) {
  if (err instanceof TaskError) return json2({ error: err.message }, err.status);
  if (err instanceof AiUnavailableError) {
    console.warn("IA no disponible:", err.attempts.join(" | "));
    return json2(
      { error: msg, details: err.message, retryAfterSec: err.retryAfterSec, tried: err.attempts },
      503,
      err.retryAfterSec ? { "retry-after": String(err.retryAfterSec) } : {}
    );
  }
  console.error(msg, err);
  return json2({ error: msg, details: err?.message || String(err) }, 500);
}
var POST = {
  "/api/gemini/chat": [1, "Error procesando la consulta con Cinnabot", chatTask],
  "/api/gemini/flashcards": [1, "Error generando flashcards", flashcardsTask],
  "/api/gemini/quiz": [1, "Error generando quiz", quizTask],
  "/api/gemini/comprehensive-test": [3, "Error generando examen", comprehensiveTestTask],
  "/api/gemini/transcribe-note-images": [2, "Error transcribiendo las im\xE1genes del apunte", transcribeTask],
  "/api/gemini/generate-image": [1, "Error generando imagen m\xE9dica", generateImageTask],
  "/api/gemini/generate-full-note": [1, "Error generando apunte completo", fullNoteTask],
  "/api/gemini/enhance-note": [1, "Error mejorando apunte", enhanceNoteTask],
  "/api/library/summarize": [1, "Error resumiendo el art\xEDculo", summarizeLibraryTask],
  "/api/voice/transcribe": [0.5, "No pude escuchar el audio", voiceTranscribeTask],
  "/api/voice/chat": [1, "Cinnabot no pudo responder", voiceChatTask],
  "/api/voice/speak": [0.25, "No pude generar la voz", voiceSpeakTask],
  "/api/voice/guardar": [1, "No pude guardar la clase", guardarClaseTask],
  "/api/voice/documento": [2, "Cinnabot no pudo leer esa parte del documento", documentoTask],
  "/api/cuaderno/leer": [1, "No pude leer la letra", leerLetraTask],
  "/api/cuaderno/imagen": [0.5, "No pude buscar la imagen", imagenEjemploTask],
  "/api/clase/turn": [1, "Cinnabot no pudo preparar esta parte de la clase", claseTurnTask],
  "/api/clase/video": [0.5, "No pude buscar el video", claseVideoTask]
};
async function handler(req, context) {
  const url2 = new URL(req.url);
  const path = url2.pathname.replace(/\/+$/, "");
  const ip = context?.ip || "x";
  const later = (p2) => context?.waitUntil ? context.waitUntil(p2) : p2.catch(() => {
  });
  const failR = (e, msg) => (anotar2(path, e, later), fail(e, msg));
  try {
    if (path === "/api/errores") {
      if (req.method === "POST") {
        const wait = limited(ip + ":err", 0.5);
        if (wait) return new Response(null, { status: 204 });
      }
      return await erroresRoute(req, later);
    }
    if (path === "/api/discord") {
      if (req.method === "GET") {
        const st = discordStatus();
        const wait = limited(ip + ":discord", 10);
        const reg = st.botToken && !wait ? await registerCommands() : { ok: false, detail: st.botToken ? "Espera unos minutos para volver a registrar." : "Falta DISCORD_BOT_TOKEN (solo para registrar los comandos)." };
        return json2({ ...st, cloudflareFotos: cfConfigured(), comandos: reg.detail, listo: st.publicKey && reg.ok });
      }
      if (req.method !== "POST") return json2({ error: "M\xE9todo no permitido" }, 405);
      const body = await req.text();
      const pk = Netlify.env.get("DISCORD_PUBLIC_KEY") || "";
      if (!await verifyDiscord(body, req.headers.get("x-signature-ed25519"), req.headers.get("x-signature-timestamp"), pk)) {
        return new Response("firma inv\xE1lida", { status: 401 });
      }
      return json2(await handleInteraction(JSON.parse(body), later));
    }
    if (path === "/api/voice/clase" && req.method === "POST") {
      const wait = limited(ip + ":vozclase", 1);
      if (wait) return json2({ error: "Demasiadas preguntas seguidas; espera un poco.", retryAfterSec: wait }, 429);
      let body = {};
      try {
        body = await req.json();
      } catch {
        return json2({ error: "Pedido inv\xE1lido" }, 400);
      }
      later(aprender(body?.origen === "3d" ? "3d" : "voz", ultimoTexto(body)));
      const enc2 = new TextEncoder();
      const stream = new ReadableStream({
        async start(ctl) {
          const send = (o) => ctl.enqueue(enc2.encode(JSON.stringify(o) + "\n"));
          const vivo = setInterval(() => send({ k: 1 }), 8e3);
          try {
            send({ done: true, ...await vozClaseTask(body, send) });
          } catch (e) {
            anotar2(path, e, later);
            send({ error: e?.message || "Cinnabot no pudo responder", retryAfterSec: e?.retryAfterSec });
          } finally {
            clearInterval(vivo);
          }
          ctl.close();
        }
      });
      return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" } });
    }
    if (path === "/api/cinnabot" && req.method === "POST") {
      const wait = limited(ip + ":cinnabot", 1);
      if (wait) return json2({ error: "Demasiados mensajes seguidos; espera un poquito.", retryAfterSec: wait }, 429);
      let body = {};
      try {
        body = await req.json();
      } catch {
        return json2({ error: "Pedido inv\xE1lido" }, 400);
      }
      later(aprender("chat", ultimoTexto(body)));
      const enc2 = new TextEncoder();
      const stream = new ReadableStream({
        async start(ctl) {
          const send = (o) => ctl.enqueue(enc2.encode(JSON.stringify(o) + "\n"));
          const vivo = setInterval(() => send({ k: 1 }), 8e3);
          try {
            send({ done: true, ...await agenteTask(body, send) });
          } catch (e) {
            anotar2(path, e, later);
            send({ error: e?.message || "Cinnabot no pudo responder", retryAfterSec: e?.retryAfterSec });
          } finally {
            clearInterval(vivo);
          }
          ctl.close();
        }
      });
      return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" } });
    }
    if (path === "/api/semestre/preparar" && req.method === "POST") {
      const wait = limited(ip + ":prep", 1);
      if (wait) return json2({ error: "Espera un poco antes de pedir m\xE1s material.", retryAfterSec: wait }, 429);
      let body = {};
      try {
        body = await req.json();
      } catch {
        return json2({ error: "Pedido inv\xE1lido" }, 400);
      }
      const enc2 = new TextEncoder();
      const stream = new ReadableStream({
        async start(ctl) {
          const send = (o) => ctl.enqueue(enc2.encode(JSON.stringify(o) + "\n"));
          const vivo = setInterval(() => send({ k: 1 }), 8e3);
          try {
            send({ done: true, ...await prepararExamenTask(body) });
          } catch (e) {
            anotar2(path, e, later);
            send({ error: e?.message || "Cinnabot no pudo preparar el material", retryAfterSec: e?.retryAfterSec });
          } finally {
            clearInterval(vivo);
          }
          ctl.close();
        }
      });
      return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" } });
    }
    if (path === "/api/preguntas/extraer" && req.method === "POST") {
      const wait = limited(ip + ":preg", 1);
      if (wait) return json2({ error: "Demasiados lotes seguidos; espera un poco.", retryAfterSec: wait }, 429);
      let body = {};
      try {
        body = await req.json();
      } catch {
        return json2({ error: "Pedido inv\xE1lido (\xBFlas p\xE1ginas pesan demasiado?)" }, 400);
      }
      const enc2 = new TextEncoder();
      const stream = new ReadableStream({
        async start(ctl) {
          const send = (o) => ctl.enqueue(enc2.encode(JSON.stringify(o) + "\n"));
          const vivo = setInterval(() => send({ k: 1 }), 8e3);
          try {
            send({ done: true, ...await extraerPreguntasTask(body) });
          } catch (e) {
            anotar2(path, e, later);
            send({ error: e?.message || "Cinnabot no pudo leer esas p\xE1ginas", retryAfterSec: e?.retryAfterSec });
          } finally {
            clearInterval(vivo);
          }
          ctl.close();
        }
      });
      return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" } });
    }
    if (path === "/api/voice/docs" && req.method === "POST") {
      let body = {};
      try {
        body = await req.json();
      } catch {
        return json2({ error: "Pedido inv\xE1lido" }, 400);
      }
      const wait = limited(ip + ":vozdocs", body?.modo === "analizar" ? 3 : 2);
      if (wait) return json2({ error: "Demasiados pedidos seguidos; espera un poco.", retryAfterSec: wait }, 429);
      const enc2 = new TextEncoder();
      const stream = new ReadableStream({
        async start(ctl) {
          const send = (o) => ctl.enqueue(enc2.encode(JSON.stringify(o) + "\n"));
          const vivo = setInterval(() => send({ k: 1 }), 8e3);
          try {
            send({ done: true, ...await docsTask(body, send) });
          } catch (e) {
            anotar2(path, e, later);
            send({ error: e?.message || "Cinnabot no pudo leer los documentos", retryAfterSec: e?.retryAfterSec });
          } finally {
            clearInterval(vivo);
          }
          ctl.close();
        }
      });
      return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" } });
    }
    if (path === "/api/voz") {
      const ok = vozClaveOk(req.headers.get("x-voz-clave"));
      if (req.method === "GET") return json2({ claveConfigurada: ok !== "sin-clave", claveCorrecta: ok === true });
      if (req.method !== "POST") return json2({ error: "M\xE9todo no permitido" }, 405);
      if (ok === "sin-clave") return json2({ error: "Falta VOZ_CLAVE en Netlify (la misma del .env del PC)." }, 503);
      if (!ok) return json2({ error: "Clave incorrecta." }, 401);
      const wait = limited(ip + ":voz", 1);
      if (wait) return json2({ error: "Demasiadas preguntas seguidas; espera un poco.", retryAfterSec: wait }, 429);
      let body = {};
      try {
        body = await req.json();
      } catch {
        return json2({ error: "Pedido inv\xE1lido" }, 400);
      }
      if (!body?.modo && body?.texto) later(aprender("pc", String(body.texto), String(body.quien || "")));
      if (!body?.stream)
        try {
          return json2(await vozTask(body));
        } catch (e) {
          return failR(e, "Cinnabot no pudo responder");
        }
      const enc2 = new TextEncoder();
      const stream = new ReadableStream({
        async start(ctl) {
          const send = (o) => ctl.enqueue(enc2.encode(JSON.stringify(o) + "\n"));
          const vivo = setInterval(() => send({ k: 1 }), 8e3);
          try {
            send({ done: true, ...await vozTask(body, (t) => send({ d: t })) });
          } catch (e) {
            anotar2(path, e, later);
            send({ error: e?.message || "Cinnabot no pudo responder", retryAfterSec: e?.retryAfterSec });
          } finally {
            clearInterval(vivo);
          }
          ctl.close();
        }
      });
      return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" } });
    }
    if (path.startsWith("/api/biblioteca")) {
      if (req.method !== "GET" && req.method !== "HEAD") {
        const wait = limited(ip + ":bib", req.method === "POST" ? 1 : 2);
        if (wait) return json2({ error: "Demasiadas acciones seguidas; espera unos minutos.", retryAfterSec: wait }, 429);
      }
      return await bibliotecaRoute(req, path);
    }
    if (req.method === "GET") {
      if (path === "/api/health") return json2({ ok: true, time: (/* @__PURE__ */ new Date()).toISOString(), runtime: "edge" });
      if (path === "/api/ai/status") return json2({ ...aiStatus(), runtime: "edge" });
      if (path === "/api/ai/diag") {
        const wait = limited(ip + ":diag", 4);
        if (wait) return json2({ error: "Espera unos minutos para volver a diagnosticar", retryAfterSec: wait }, 429);
        return json2(await diagnoseAi({ tts: url2.searchParams.get("tts") === "1" }));
      }
      const q = Object.fromEntries(url2.searchParams);
      if (path === "/api/medical/pubmed-search" || path === "/api/library/search") {
        const wait = limited(ip, 1);
        if (wait) return json2({ error: "Demasiadas consultas seguidas. Espera un momento \u{1F338}", retryAfterSec: wait }, 429, { "retry-after": String(wait) });
        try {
          return json2(path === "/api/library/search" ? await libraryTask(q) : await pubmedTask({ term: q.term, query: q.query, limit: q.limit, translate: q.translate }));
        } catch (e) {
          return failR(e, path === "/api/library/search" ? "Error consultando la biblioteca m\xE9dica" : "Error consultando PubMed");
        }
      }
    }
    if (req.method === "POST" && path === "/api/gemini/chat/stream") {
      const len = Number(req.headers.get("content-length") || 0);
      if (len > 4e6) return context.next();
      const wait = limited(ip, 1);
      if (wait) return json2({ error: "Demasiadas consultas seguidas. Espera un momento \u{1F338}", retryAfterSec: wait }, 429, { "retry-after": String(wait) });
      let body = {};
      try {
        body = await req.json();
      } catch {
        return json2({ error: "Pedido inv\xE1lido" }, 400);
      }
      later(aprender("chat", ultimoTexto(body)));
      const enc2 = new TextEncoder();
      const stream = new ReadableStream({
        async start(ctl) {
          const send = (o) => ctl.enqueue(enc2.encode(JSON.stringify(o) + "\n"));
          try {
            const meta = await chatStreamTask(body, (t) => send({ d: t }));
            send({ done: true, ...meta });
          } catch (e) {
            anotar2(path, e, later);
            if (e instanceof AiUnavailableError) console.warn("IA no disponible:", e.attempts.join(" | "));
            send({ error: e?.message || "Error procesando la consulta con Cinnabot", retryAfterSec: e?.retryAfterSec });
          }
          ctl.close();
        }
      });
      return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" } });
    }
    if (req.method === "POST" && path === "/api/clase/animation") {
      const wait = limited(ip, 1);
      if (wait) return json2({ error: "Demasiadas consultas seguidas. Espera un momento \u{1F338}", retryAfterSec: wait }, 429, { "retry-after": String(wait) });
      let body = {};
      try {
        body = await req.json();
      } catch {
        return json2({ error: "Pedido inv\xE1lido" }, 400);
      }
      const enc2 = new TextEncoder();
      const stream = new ReadableStream({
        async start(ctl) {
          const send = (o) => ctl.enqueue(enc2.encode(JSON.stringify(o) + "\n"));
          let last = 0;
          send({ p: 0 });
          try {
            const r = await claseAnimationTask(body, (n) => {
              if (n - last > 400) send({ p: last = n });
            });
            send({ done: true, ...r });
          } catch (e) {
            anotar2(path, e, later);
            send({ error: e?.message || "No pude crear la animaci\xF3n" });
          }
          ctl.close();
        }
      });
      return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" } });
    }
    if (req.method === "POST" && POST[path]) {
      const len = Number(req.headers.get("content-length") || 0);
      if (len > 4e6) return context.next();
      const [weight, msg, task] = POST[path];
      const wait = limited(ip, weight);
      if (wait) return json2({ error: "Demasiadas consultas seguidas. Espera un momento \u{1F338}", retryAfterSec: wait }, 429, { "retry-after": String(wait) });
      let body = {};
      try {
        body = await req.json();
      } catch {
        return json2({ error: "Pedido inv\xE1lido" }, 400);
      }
      try {
        return json2(await task(body));
      } catch (e) {
        return failR(e, msg);
      }
    }
  } catch (e) {
    return failR(e, "Error en el servidor de IA");
  }
  return context.next();
}
var config2 = { path: "/api/*" };
export {
  config2 as config,
  handler as default
};

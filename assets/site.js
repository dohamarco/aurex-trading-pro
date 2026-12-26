"use strict";
const CFG = window.AUREX, LANG = document.documentElement.lang, AR = LANG === "ar";
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const tr = (en, ar) => (AR ? ar : en);

/* language choice, remembered in this browser only */
$$("[data-lang]").forEach(a => a.addEventListener("click", () => { try { localStorage.setItem("lang", a.dataset.lang); } catch (e) {} }));
/* phone menu: closes after a choice, a press outside, or Escape */
const menu = $(".menu");
if (menu) {
  addEventListener("click", e => { if (menu.open && (!menu.contains(e.target) || e.target.closest("a"))) menu.open = false; });
  addEventListener("keydown", e => { if (e.key === "Escape" && menu.open) { menu.open = false; $("summary", menu).focus(); } });
}

let sayT;
function say(text) {
  let el = $(".say");
  if (!el) { el = document.createElement("div"); el.className = "say"; el.setAttribute("role", "status"); document.body.append(el); }
  requestAnimationFrame(() => { el.textContent = text; el.classList.add("on"); });
  clearTimeout(sayT);
  sayT = setTimeout(() => el.classList.remove("on"), 2200);
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); say(tr("Copied: ", "اتنسخ: ") + text); }
  catch (e) { say(text); }
}
$$("[data-support]").forEach(b => b.addEventListener("click", () => CFG.supportUrl ? window.open(CFG.supportUrl, "_blank", "noopener") : copy(CFG.support)));
$$("[data-copy]").forEach(b => b.addEventListener("click", () => copy($(b.dataset.copy).textContent.trim())));
$$("[data-channel]").forEach(a => { if (CFG.channel) { a.href = CFG.channel; a.hidden = false; } });

/* sends this page's address to another device */
$$("[data-share]").forEach(b => b.addEventListener("click", async () => {
  const url = location.href.split(/[?#]/)[0];
  if (!navigator.share) return copy(url);
  try { await navigator.share({ title: document.title, url }); } catch (e) { if (e.name !== "AbortError") copy(url); }
}));

/* videos: nothing is asked from YouTube before the visitor presses play */
$$("[data-video]").forEach(box => {
  const id = CFG.videos[box.dataset.video];
  if (!/^[\w-]{11}$/.test(id || "")) return;
  $("a", box).addEventListener("click", e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    const f = document.createElement("iframe");
    f.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&hl=${LANG}&cc_lang_pref=${LANG}`;
    f.title = box.dataset.title; f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen"; f.allowFullscreen = true;
    f.referrerPolicy = "strict-origin-when-cross-origin";
    box.replaceChildren(f); f.focus();
  });
});

/* numbered pictures: a number and its text light up together, and a press brings the picture closer to that place.
   On a phone the picture follows the text while the visitor scrolls. */
const phone = matchMedia("(max-width: 960px)");
$$(".screen").forEach(s => {
  const pins = $$(".pin", s), boxes = $$(".box", s), rows = $$(".points li", s), inner = $(".shot-in", s), full = $(".full", s);
  if (!pins.length) return;
  const side = s.classList.contains("side");
  let at = -1;
  const light = i => [pins, boxes, rows].forEach(set => set.forEach(el => el.classList.toggle("on", +el.dataset.i === i)));
  const show = i => {
    at = i; light(i);
    const b = boxes.find(x => +x.dataset.i === i);
    let z = 1, x = 0, y = 0;
    if (b && !side) {
      const [l, t, w, h] = ["left", "top", "width", "height"].map(k => parseFloat(b.style[k]));
      z = Math.max(1, Math.min(phone.matches ? 3.6 : 2.3, 78 / w, 78 / h));
      const keep = v => Math.max(0, Math.min(100 - 100 / z, v));
      if (h > 40 && w < 20) { z = 2; x = keep(l + w / 2 - 25); y = keep(t - 4); }   // a tall strip: its top part, large enough to see
      else { x = keep(l + w / 2 - 50 / z); y = keep(t + h / 2 - 50 / z); }
    }
    inner.style.setProperty("--z", z);
    inner.style.transform = z > 1 ? `scale(${z}) translate(${-x}%, ${-y}%)` : "";
    full.hidden = z === 1; inner.classList.toggle("near", z > 1);
  };
  [...pins, ...rows].forEach(el => {
    const i = +el.dataset.i;
    el.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") light(i); });
    el.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") light(at); });
    el.addEventListener("click", () => {
      const next = at === i ? -1 : i; show(next);
      if (next >= 0 && phone.matches && !side && el.matches(".pin")) {   // brings the text to the reading line, where the scrolling would pick it too
        hold = Date.now() + 1200;
        const r = rows[i].getBoundingClientRect(), top = $(".top").offsetHeight + inner.parentNode.offsetHeight;
        scrollBy(0, (r.top + r.bottom) / 2 - ((top + innerHeight) / 2 - 40));
      }
    });
  });
  full.addEventListener("click", () => { show(-1); hold = Infinity; });
  let hold = 0;   // a press wins over the scrolling for a moment
  if (side) return;
  let wait = false;
  addEventListener("scroll", () => {
    if (wait || !phone.matches) return;
    wait = true;
    requestAnimationFrame(() => {
      wait = false;
      const list = rows[0].parentNode.getBoundingClientRect();
      if (list.bottom < 0 || list.top > innerHeight) { hold = 0; return; }
      if (Date.now() < hold) return;
      const line = (inner.parentNode.getBoundingClientRect().bottom + innerHeight) / 2 - 40;
      const now = list.top > line ? -1 : rows.findIndex(r => r.getBoundingClientRect().bottom >= line);
      const i = now < 0 && list.top <= line ? rows.length - 1 : now;
      if (i !== at) show(i);
    });
  }, { passive: true });
});

/* download page: version, notes and code come from the file the app itself reads */
const dl = $("#dl");
if (dl) (async () => {
  const btn = $("#dlBtn"), state = $("#dlState");
  let d;
  try {
    const r = await fetch(CFG.updateJson, { cache: "no-cache" });
    if (r.status === 404) return;   // nothing published yet: the page already says so
    d = JSON.parse((await r.json()).data);
    if (!/^[0-9.]{5,14}$/.test(d.version) || !/^[0-9a-f]{64}$/.test(d.sha256)) throw 0;
  } catch (e) { d = null; }
  btn.href = CFG.download;
  btn.removeAttribute("aria-disabled");
  if (!d) { state.textContent = ""; return; }
  state.textContent = `${dl.dataset.ver} ${d.version} · \u2066${Math.round(d.size / 1048576)} MB\u2069 · ${dl.dataset.date} ${new Date(d.date + "T00:00:00").toLocaleDateString(AR ? "ar-EG-u-nu-latn" : "en-GB", { day: "numeric", month: "long", year: "numeric" })}`;
  const notes = (d.notes[LANG] || []).length ? d.notes[LANG] : d.notes.en;
  if (notes.length) { $("#dlNew").hidden = false; $("#dlNew ul").replaceChildren(...notes.map(x => Object.assign(document.createElement("li"), { textContent: x }))); }
  $("#dlHash").textContent = d.sha256.toUpperCase();
  $("#dlHashBox").hidden = false;
})();

/* lot size, for gold: one lot moves 100 dollars for every dollar of price */
const calc = $("#calc");
if (calc) {
  const run = () => {
    const [bal, pct, stop] = $$("input", calc).map(i => parseFloat(i.value) || 0);
    const risk = bal * pct / 100, lot = stop > 0 ? Math.floor(risk / (stop * 100) * 100 + 1e-9) / 100 : 0;
    $("#cRisk").textContent = "$" + (lot * stop * 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    $("#cLot").textContent = lot.toFixed(2);
    $(".calc-no", calc).textContent = lot < .01 && risk > 0 && stop > 0 ? calc.dataset.no : "";
  };
  calc.addEventListener("input", run);
  run();
}

/* the practice chart: made-up prices, drag the trade line to set a target or a stop */
const cv = $("#demo");
if (cv) {
  const g = cv.getContext("2d"), buy = $("#dBuy"), sell = $("#dSell"), shut = $("#dClose"), out = $("#dSay");
  const LOT = .1, PER = 100 * LOT, UP = "#22ab94", DOWN = "#f23645", still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let seed = 11, W = 0, H = 0, lo = 0, hi = 1, pos = null, drag = null, hover = null, tick = 0, note = "";
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const bars = [];
  let p = 2640;
  for (let i = 0; i < 140; i++) { const o = p; let h = o, l = o; for (let k = 0; k < 8; k++) { p += (rnd() - .47) * 1.5 + Math.sin(i / 13) * .1; h = Math.max(h, p); l = Math.min(l, p); } bars.push([o, h, l, p]); }
  const last = () => bars[bars.length - 1][3];
  const Y = v => 18 + (hi - v) / (hi - lo) * (H - 36), V = y => hi - (y - 18) / (H - 36) * (hi - lo);
  const money = v => (v < 0 ? "-$" : "+$") + Math.abs(v).toFixed(2);
  const gain = v => (v - pos.at) * pos.side * PER;
  function scale() {
    const n = Math.min(bars.length, Math.floor((W - 70) / 9)), seen = bars.slice(-n);
    let a = Math.min(...seen.map(b => b[2])), b = Math.max(...seen.map(b => b[1]));
    for (const v of pos ? [pos.at, pos.tp, pos.sl] : []) if (v) { a = Math.min(a, v); b = Math.max(b, v); }
    const pad = (b - a) * .2; a -= pad; b += pad;
    if (drag) return;   // the picture must not move under the hand
    lo = tick ? lo + (a - lo) * .2 : a; hi = tick ? hi + (b - hi) * .2 : b;
  }
  function tag(y, color, text, solid) {
    g.strokeStyle = color; g.lineWidth = solid ? 2 : 1.5; g.setLineDash(solid ? [] : [6, 4]);
    g.beginPath(); g.moveTo(0, y); g.lineTo(W - 62, y); g.stroke(); g.setLineDash([]);
    g.font = "600 13px 'Segoe UI', Tahoma, sans-serif"; const w = g.measureText(text).width + 34;
    g.fillStyle = color; g.beginPath(); g.roundRect(14, y - 14, w, 28, 6); g.fill();
    g.fillStyle = "#fff"; g.textBaseline = "middle"; g.fillText(text, 38, y + 1);
    for (const dy of [-4, 0, 4]) g.fillRect(22, y + dy - .75, 9, 1.5);
  }
  function draw() {
    scale(); g.clearRect(0, 0, W, H); g.direction = "ltr"; g.textAlign = "left";
    const n = Math.min(bars.length, Math.floor((W - 70) / 9)), x0 = W - 78 - n * 9;
    g.font = "12px 'Segoe UI', Tahoma, sans-serif"; g.textBaseline = "middle"; g.fillStyle = "#8d96aa";
    const step = [1, 2, 5, 10, 20, 50].find(s => (hi - lo) / s < 9) || 100;
    for (let v = Math.ceil(lo / step) * step; v < hi; v += step) g.fillText(v.toFixed(2), W - 56, Y(v));
    if (pos) for (const [v, c] of [[pos.tp, "34,171,148"], [pos.sl, "242,54,69"]]) if (v) { g.fillStyle = `rgba(${c},.13)`; g.fillRect(0, Math.min(Y(v), Y(pos.at)), W - 62, Math.abs(Y(v) - Y(pos.at))); }
    bars.slice(-n).forEach(([o, h, l, c], i) => {
      const x = x0 + i * 9; g.fillStyle = c >= o ? UP : DOWN;
      g.fillRect(x + 3, Y(h), 1, Math.max(1, Y(l) - Y(h))); g.fillRect(x, Math.min(Y(o), Y(c)), 7, Math.max(1, Math.abs(Y(o) - Y(c))));
    });
    const y = Y(last()); g.fillStyle = "#363c4e"; g.beginPath(); g.roundRect(W - 62, y - 11, 62, 22, 4); g.fill(); g.fillStyle = "#fff"; g.font = "600 12px 'Segoe UI', Tahoma, sans-serif"; g.fillText(last().toFixed(2), W - 56, y + 1);
    if (!pos) return;
    const pts = v => Math.round(Math.abs(v - pos.at) * 100);
    if (pos.tp) tag(Y(pos.tp), "#16806e", `TP  ${pos.tp.toFixed(2)}   ${pts(pos.tp)} pts   ${money(gain(pos.tp))}`);
    if (pos.sl) tag(Y(pos.sl), "#c22b38", `SL  ${pos.sl.toFixed(2)}   ${pts(pos.sl)} pts   ${money(gain(pos.sl))}`);
    tag(Y(pos.at), "#2962ff", `${pos.side > 0 ? "BUY" : "SELL"} ${LOT.toFixed(2)}   ${money(gain(last()))}`, true);
    if (drag?.kind === "at" && drag.v != null) { const good = (drag.v - pos.at) * pos.side > 0; tag(Y(drag.v), good ? "#16806e" : "#c22b38", `${good ? "TP" : "SL"}  ${drag.v.toFixed(2)}   ${pts(drag.v)} pts   ${money(gain(drag.v))}`); }
  }
  const text = s => { if (s !== note) out.textContent = note = s; };
  function guide() {
    if (!pos) return text(out.dataset.start);
    const all = pos.tp && pos.sl;
    text(all ? tr(`Ready: you risk ${money(gain(pos.sl)).slice(1)} to make ${money(gain(pos.tp)).slice(1)}. Drag either line to change it.`, `جاهز: بتخاطر بـ ${money(gain(pos.sl)).slice(1)} علشان تكسب ${money(gain(pos.tp)).slice(1)}. اسحب أي خط علشان تغيّره.`)
      : pos.tp ? tr("Target set. Now drag the trade line the other way to set a stop.", "الهدف اتحدد. دلوقتي اسحب خط الصفقة في الاتجاه التاني علشان تحدد الوقف.")
      : pos.sl ? tr("Stop set. Now drag the trade line the other way to set a target.", "الوقف اتحدد. دلوقتي اسحب خط الصفقة في الاتجاه التاني علشان تحدد الهدف.")
      : tr("Trade open. Hold the blue line and drag it up or down.", "الصفقة اتفتحت. امسك الخط الأزرق واسحبه لفوق أو لتحت."));
  }
  function open(side) { pos = { side, at: last(), tp: 0, sl: 0 }; buttons(); guide(); draw(); }
  function close(why) { const m = money(gain(why || last())); const w = why && why === pos.tp ? tr("Target reached", "وصل للهدف") : why ? tr("Stopped", "ضرب الوقف") : tr("Trade closed", "الصفقة اتقفلت"); pos = drag = null; buttons(); text(`${w}: ${AR ? "\u2066" + m + "\u2069" : m}. ${tr("Press Buy or Sell to try again.", "دوس شراء أو بيع علشان تجرّب تاني.")}`); draw(); }
  function buttons() { buy.disabled = sell.disabled = !!pos; shut.disabled = !pos; }
  buy.onclick = () => open(1); sell.onclick = () => open(-1); shut.onclick = () => close();
  const near = y => pos && [["tp", pos.tp], ["sl", pos.sl], ["at", pos.at]].filter(([, v]) => v && Math.abs(Y(v) - y) < 18).sort((a, b) => Math.abs(Y(a[1]) - y) - Math.abs(Y(b[1]) - y))[0]?.[0];
  const at = e => e.clientY - cv.getBoundingClientRect().top;
  cv.addEventListener("touchstart", e => { if (near(e.touches[0].clientY - cv.getBoundingClientRect().top)) e.preventDefault(); }, { passive: false });
  cv.addEventListener("pointerdown", e => { const k = near(at(e)); if (k) { drag = { kind: k, v: null }; cv.setPointerCapture(e.pointerId); } });
  cv.addEventListener("pointermove", e => {
    const y = Math.max(20, Math.min(H - 20, at(e)));
    if (!drag) { hover = near(y); cv.style.cursor = hover ? "ns-resize" : "default"; return; }
    const v = Math.round(V(y) * 100) / 100, far = Math.abs(Y(v) - Y(pos.at)) > 8;
    if (drag.kind === "at") drag.v = far ? v : null;
    else if (far && (v - pos.at) * pos.side * (drag.kind === "tp" ? 1 : -1) > 0) pos[drag.kind] = v;
    draw();
  });
  const drop = () => { if (!drag) return; const v = drag.kind === "at" && drag.v; drag = null; if (v) pos[(v - pos.at) * pos.side > 0 ? "tp" : "sl"] = v; if (pos) guide(); draw(); };
  cv.addEventListener("pointerup", drop); cv.addEventListener("pointercancel", drop);
  cv.addEventListener("keydown", e => {   // the same with the keyboard: arrows move the target, Shift + arrows the stop
    if (!pos || !["ArrowUp", "ArrowDown"].includes(e.key)) return;
    e.preventDefault();
    const k = e.shiftKey ? "sl" : "tp", dir = pos.side * (k === "tp" ? 1 : -1), v = (pos[k] || pos.at + dir * 2) + (e.key === "ArrowUp" ? .5 : -.5);
    if ((v - pos.at) * dir > .2) pos[k] = v;
    guide(); draw();
  });
  function size() { const r = cv.getBoundingClientRect(), k = devicePixelRatio || 1; W = r.width; H = r.height; cv.width = W * k; cv.height = H * k; g.setTransform(k, 0, 0, k, 0, 0); tick = 0; draw(); }
  new ResizeObserver(size).observe(cv);
  let seen = true;
  new IntersectionObserver(x => { seen = x[0].isIntersecting; }).observe(cv);
  if (!still) setInterval(() => {
    if (!seen || document.hidden) return;
    tick++;
    const b = bars[bars.length - 1], v = b[3] + (rnd() - .49) * .55;
    b[3] = v; b[1] = Math.max(b[1], v); b[2] = Math.min(b[2], v);
    if (tick % 40 === 0) { bars.push([v, v, v, v]); bars.shift(); }
    if (pos && !drag) { if (pos.tp && (v - pos.tp) * pos.side >= 0) return close(pos.tp); if (pos.sl && (v - pos.sl) * pos.side <= 0) return close(pos.sl); }
    draw();
  }, 250);
  buttons(); guide();
}

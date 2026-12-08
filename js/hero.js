// ===== Settings =====
const FOLDER = "./img";
const FILES = typeof FRAME_FILES !== "undefined" ? FRAME_FILES : [];   // from frames.js
const TOTAL = FILES.length;

// Arrows on watch parts. x, y = spot on the image (0 to 1). Click the canvas
// and the console prints x/y of that spot. at/range = where in the scroll it shows.
const CALLOUTS = [
  { at: 0.22, range: 0.07, x: 0.50, y: 0.28, side: "left",  title: "Sapphire crystal", text: "Scratch-resistant glass that keeps the dial clear." },
  { at: 0.29, range: 0.07, x: 0.50, y: 0.58, side: "left",  title: "Automatic movement", text: "Powered by the motion of your wrist." },
  { at: 0.47, range: 0.07, x: 0.50, y: 0.32, side: "right", title: "Olive-green dial", text: "Hand-finished with a sunray texture." },
  { at: 0.54, range: 0.07, x: 0.50, y: 0.66, side: "right", title: "Two-tone case", text: "Steel and gold, built to last." },
];

// ===== Elements =====
const section = document.getElementById("scroll-section");
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const loader = document.getElementById("loader");
const loaderText = document.getElementById("loader-text");
const texts = [...document.querySelectorAll(".text")];
const svg = document.getElementById("lines");
const calloutBox = document.getElementById("callouts");

const blobs = new Array(TOTAL).fill(null);   // small encoded files only (no big decoded images)
const cache = new Map();                     // index -> screen-size ImageBitmap (nearby frames only)
const pending = new Set();
let queue = [], inflight = 0, first = 0;
let loaded = 0, ready = false, token = 0;
let current = 0, lastDrawn = -1, lastWindow = -99;
let nw = 1, nh = 1, bw = 1, bh = 1;
let fit = { x: 0, y: 0, w: 1, h: 1 };
let lenis = null, lastTime = performance.now();

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const url = (i) => `${FOLDER}/${encodeURIComponent(FILES[i])}`;

function message(t) {
  document.querySelector(".spinner").style.display = "none";
  loaderText.textContent = t;
}

// ===== Download every frame as a file (6 at a time). Nothing is decoded yet. =====
async function preload() {
  if (!TOTAL) return message("No frames found. Run the frames.js command first.");
  let next = 0;
  async function worker() {
    while (next < TOTAL) {
      const i = next++;
      try {
        const r = await fetch(url(i));
        if (!r.ok) throw new Error(r.status);
        blobs[i] = await r.blob();
      } catch (e) { blobs[i] = null; }
      loaded++;
      loaderText.textContent = Math.round((loaded / TOTAL) * 100) + "%";
    }
  }
  await Promise.all(Array.from({ length: 6 }, worker));
  first = blobs.findIndex((b) => b);
  if (first < 0) return message("Frames could not load. Open the page with Live Server.");
  start();
}

// ===== Decode only the frames near the viewer, at screen size =====
function ensureWindow(center) {
  if (!window.createImageBitmap) return;
  queue = [];
  for (let d = 0; d <= 14; d++) {
    queue.push(center + d);
    if (d > 0 && d <= 8) queue.push(center - d);
  }
  for (const [k, b] of cache) {
    if (k < center - 12 || k > center + 20) { b.close(); cache.delete(k); }
  }
  pump();
}

function pump() {
  while (inflight < 3 && queue.length) {
    const k = queue.shift();
    if (k < 0 || k >= TOTAL || !blobs[k] || cache.has(k) || pending.has(k)) continue;
    const t = token;
    pending.add(k); inflight++;
    createImageBitmap(blobs[k], { resizeWidth: bw, resizeHeight: bh, resizeQuality: "medium" })
      .then((b) => { if (t === token) cache.set(k, b); else b.close(); })
      .catch(() => {})
      .finally(() => {
        pending.delete(k); inflight--;
        if (t !== token) lastWindow = -99;
        pump();
      });
  }
}

function clearCache() {
  token++;
  queue = [];
  cache.forEach((b) => b.close());
  cache.clear();
}

// ===== Canvas =====
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = canvas.clientWidth, h = canvas.clientHeight;
  canvas.width = w * dpr; canvas.height = h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
 const sc = w < 700 ? Math.min(w / nw, h / nh) : Math.max(w / nw, h / nh) * 0.99;
fit = { w: nw * sc, h: nh * sc, x: (w - nw * sc) / 2, y: (h - nh * sc) / 2 };
  const s = Math.min(1, (nw * sc * dpr) / nw, 1920 / nw);
  bw = Math.max(1, Math.round(nw * s)); bh = Math.max(1, Math.round(nh * s));
  clearCache();
  lastDrawn = -1; lastWindow = -99;
  layoutCallouts();
}

function getFrame(i) {
  return i >= 0 && i < TOTAL ? cache.get(i) || null : null;
}

function nearest(i) {                       // never leaves a blank canvas
  for (let d = 0; d < TOTAL; d++) {
    const f = getFrame(i - d) || getFrame(i + d);
    if (f) return f;
  }
  return null;
}

function draw(pos) {
  const i = clamp(Math.floor(pos), 0, TOTAL - 1);
  const t = pos - i;
  const a = nearest(i);
  if (!a) return false;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  ctx.clearRect(0, 0, w, h);
  const mobileCanvas = w < 700;
  if (mobileCanvas) {
    const scale = Math.max(w / a.width, h / a.height);
    const bgWidth = a.width * scale, bgHeight = a.height * scale;
    ctx.save();
    ctx.filter = "blur(24px) brightness(0.75)";
    ctx.drawImage(a, (w - bgWidth) / 2, (h - bgHeight) / 2, bgWidth, bgHeight);
    ctx.restore();
  }
  ctx.globalAlpha = mobileCanvas ? 0.9 : 1;
  ctx.drawImage(a, fit.x, fit.y, fit.w, fit.h);
  if (t > 0.05) {                           // blend with next frame = smoother
    const b = getFrame(i + 1);
    if (b && b !== a) {
      ctx.globalAlpha = t * (mobileCanvas ? 0.9 : 1);
      ctx.drawImage(b, fit.x, fit.y, fit.w, fit.h);
    }
  }
  ctx.globalAlpha = 1;
  return true;
}

// ===== Arrows + labels =====
const NS = "http://www.w3.org/2000/svg";
CALLOUTS.forEach((c) => {
  c.el = document.createElement("div");
  c.el.className = `callout ${c.side}`;
  c.el.innerHTML = `<h3>${c.title}</h3><p>${c.text}</p>`;
  calloutBox.appendChild(c.el);
  c.path = document.createElementNS(NS, "path");
  c.path.setAttribute("marker-end", "url(#arrow)");
  c.path.setAttribute("pathLength", "1");
  c.path.style.strokeDasharray = "1";
  c.dot = document.createElementNS(NS, "circle");
  c.dot.setAttribute("r", "3");
  svg.append(c.path, c.dot);
});

function layoutCallouts() {
  const vw = canvas.clientWidth, vh = canvas.clientHeight;
  const edge = vw * (vw < 700 ? 0.04 : 0.05);
  CALLOUTS.forEach((c) => {
    const px = fit.x + c.x * fit.w, py = fit.y + c.y * fit.h;
    const w = c.el.offsetWidth, h = c.el.offsetHeight;
    const ey = clamp(py, 40 + h / 2, vh - h / 2 - 30);
    const left = c.side === "left";
    const ex = left ? edge + w + 12 : vw - edge - w - 12;
    const bend = px + (left ? -36 : 36);
    c.el.style.top = ey - h / 2 + "px";
    c.el.style[left ? "left" : "right"] = edge + "px";
    c.path.setAttribute("d", `M${ex} ${ey} H${bend} L${px} ${py}`);
    c.dot.setAttribute("cx", px); c.dot.setAttribute("cy", py);
  });
}

function updateCallouts(p) {
  CALLOUTS.forEach((c) => {
    const o = clamp((1 - Math.abs(p - c.at) / c.range) * 2.2, 0, 1);
    c.el.style.opacity = o;
    c.el.style.transform = `translateY(${(1 - o) * 12}px)`;
    c.path.style.strokeDashoffset = 1 - o;
    c.path.style.opacity = o > 0 ? 1 : 0;
    c.dot.style.opacity = o;
  });
}

// ===== Scroll =====
function getProgress() {
  const rect = section.getBoundingClientRect();
  const total = section.offsetHeight - window.innerHeight;
  return clamp(-rect.top / total, 0, 1);
}

function updateTexts(p) {
  texts.forEach((el) => {
    const c = parseFloat(el.dataset.center), r = parseFloat(el.dataset.range);
    let o = 1 - Math.abs(p - c) / r;
    if (el.dataset.hold && p > c) o = 1;
    o = clamp(o, 0, 1);
    el.style.opacity = o;
    el.style.transform = `translateY(calc(-50% + ${(1 - o) * 24}px))`;
  });
}

function loop(time) {
  const dt = Math.min(0.05, (time - lastTime) / 1000 || 0.016);
  lastTime = time;
  if (lenis) lenis.raf(time);

  const p = getProgress();
  const target = p * (TOTAL - 1);
  current += (target - current) * (1 - Math.exp(-dt * 8));
  if (Math.abs(target - current) < 0.0005) current = target;

  const idx = Math.round(current);
  if (idx !== lastWindow) { ensureWindow(idx); lastWindow = idx; }

  if (Math.abs(current - lastDrawn) > 0.001 || lastDrawn < 0) {
    if (draw(current)) lastDrawn = current;
  }
  updateTexts(p);
  updateCallouts(p);
  requestAnimationFrame(loop);
}

async function start() {
  try {                                       // size + background colour from the first frame
    const b0 = await createImageBitmap(blobs[first]);
    nw = b0.width; nh = b0.height;
    const c = document.createElement("canvas");
    c.width = c.height = 1;
    const x = c.getContext("2d");
    x.drawImage(b0, 0, 0, 4, 4, 0, 0, 1, 1);
    const [r, g, bl] = x.getImageData(0, 0, 1, 1).data;
    document.documentElement.style.setProperty("--watch-bg", `rgb(${r}, ${g}, ${bl})`);
    b0.close();
  } catch (e) { return message("Your browser could not read the frames."); }

  resize();
  ensureWindow(first);
  const t0 = Date.now();                      // wait for the first frame to be ready
  while (!cache.has(first) && Date.now() - t0 < 8000) await new Promise((r) => setTimeout(r, 30));

  ready = true;
  loader.classList.add("done");
  document.body.style.overflow = "";
  if (window.Lenis) lenis = new Lenis({ lerp: 0.07, wheelMultiplier: 0.9, smoothWheel: true });
  requestAnimationFrame(loop);
}

// ===== Init =====
document.body.style.overflow = "hidden";
window.addEventListener("resize", () => ready && resize());
canvas.addEventListener("click", (e) => {   // helper to place arrows
  const r = canvas.getBoundingClientRect();
  console.log(`x: ${((e.clientX - r.left - fit.x) / fit.w).toFixed(2)}, y: ${((e.clientY - r.top - fit.y) / fit.h).toFixed(2)}`);
});
preload();
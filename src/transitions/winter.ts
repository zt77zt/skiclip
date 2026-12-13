/**
 * Winter-Übergänge: Schneegestöber, Pulverschnee-Wolke, Skibrille, Eiskristall, Carving-Spur.
 * Canvas 2D. Partikel und Rauschfelder werden einmal pro Videogröße berechnet, weiche Masken klein
 * gerechnet und hochskaliert. Zufallswerte mit festem Startwert: jeder Durchlauf sieht gleich aus.
 */
import { clamp01, easeInOutCubic, smooth } from './easing';
import type { TransitionDef } from './types';

const easeOut = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);
const easeIn = (x: number) => {
  const c = clamp01(x);
  return c * c * c;
};
/** 0 → 1 → 0 über p, weich */
const bell = (p: number) => Math.pow(Math.sin(Math.PI * clamp01(p)), 2);

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Wiederverwendete Zeichenflächen */
const layers = new Map<string, CanvasRenderingContext2D>();
function layer(key: string, w: number, h: number, readback = false): CanvasRenderingContext2D {
  const k = `${key}:${w}x${h}`;
  let g = layers.get(k);
  if (!g) {
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
    g = c.getContext('2d', readback ? { willReadFrequently: true } : undefined)!;
    layers.set(k, g);
  }
  return g;
}

function cached<T>(map: Map<string, T>, key: string, make: () => T): T {
  let v = map.get(key);
  if (v === undefined) {
    v = make();
    map.set(key, v);
  }
  return v;
}

/** Bild in voller Größe, um (cx, cy) skaliert */
function drawScaled(ctx: CanvasRenderingContext2D, img: CanvasImageSource, w: number, h: number, s: number, cx = w / 2, cy = h / 2) {
  ctx.drawImage(img, cx - cx * s, cy - cy * s, w * s, h * s);
}

/** Zum Schluss sauber auf B überblenden (ab Fortschritt from). */
function finish(ctx: CanvasRenderingContext2D, b: CanvasImageSource, p: number, from: number, w: number, h: number) {
  const fin = smooth((p - from) / (1 - from));
  if (fin <= 0) return;
  ctx.globalAlpha = fin;
  ctx.drawImage(b, 0, 0, w, h);
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- Wertrauschen

const perm = (() => {
  const r = rng(4242);
  const t = new Float32Array(256 * 256);
  for (let i = 0; i < t.length; i++) t[i] = r();
  return t;
})();

function noise(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const x0 = xi & 255;
  const x1 = (xi + 1) & 255;
  const y0 = (yi & 255) << 8;
  const y1 = ((yi + 1) & 255) << 8;
  const a = perm[y0 | x0];
  const b = perm[y0 | x1];
  const c = perm[y1 | x0];
  const d = perm[y1 | x1];
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x: number, y: number, oct = 4): number {
  let s = 0;
  let amp = 0.5;
  let f = 1;
  let n = 0;
  for (let i = 0; i < oct; i++) {
    s += amp * noise(x * f, y * f);
    n += amp;
    amp *= 0.5;
    f *= 2.03;
  }
  return s / n;
}

// ---------------------------------------------------------------- Schneegestöber

interface Flake {
  x: number;
  y: number;
  /** Tiefe 0.3 (fern, klein, langsam) bis 1 (nah, groß, schnell) */
  z: number;
  /** Ab dieser Dichte sichtbar */
  t0: number;
  wob: number;
}
const FLAKES: Flake[] = (() => {
  const r = rng(31);
  return Array.from({ length: 1100 }, () => ({ x: r(), y: r(), z: 0.3 + 0.7 * Math.pow(r(), 1.6), t0: r(), wob: r() * Math.PI * 2 }));
})();

/**
 * Schneegestöber: Ein Windstoß treibt immer dichteren Schnee schräg durchs Bild, bis alles weiß ist.
 * Im Weiß wechselt das Bild, dann zieht das Gestöber weiter und B wird klar.
 */
export const snowstorm: TransitionDef = {
  id: 'snowstorm',
  name: 'Schneegestöber',
  category: 'winter',
  duration: 1.7,
  fn(ctx, a, b, p, w, h) {
    const mix = smooth((p - 0.38) / 0.24);
    const dense = bell(p);
    // Bild schwankt leicht im Wind
    const sway = Math.sin(p * Math.PI * 3) * 0.012 * dense;
    if (mix < 1) drawScaled(ctx, a, w, h, 1 + 0.06 * smooth(p / 0.5) + sway);
    if (mix > 0) {
      ctx.globalAlpha = mix;
      drawScaled(ctx, b, w, h, 1.06 - 0.06 * smooth((p - 0.5) / 0.5) + sway);
      ctx.globalAlpha = 1;
    }
    // Weißes Treiben: von links heller als rechts (Windrichtung)
    const white = 0.92 * Math.pow(dense, 1.4);
    const gx = w * (-0.6 + 2.2 * p);
    const grad = ctx.createLinearGradient(gx - w, 0, gx + w, h * 0.3);
    grad.addColorStop(0, `rgba(236, 243, 252, ${white * 0.75})`);
    grad.addColorStop(0.5, `rgba(248, 251, 255, ${white})`);
    grad.addColorStop(1, `rgba(236, 243, 252, ${white * 0.75})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    // Flocken: je dichter, desto mehr; nahe Flocken als Striche (Bewegungsunschärfe)
    const unit = w / 1080;
    const vx = 1.9;
    const vy = 0.55;
    const near: number[] = [];
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.beginPath();
    for (const f of FLAKES) {
      if (f.t0 > dense * 1.15) continue;
      const t = p * (0.6 + f.z);
      const x = (((f.x + t * vx) % 1.2) + 1.2) % 1.2 - 0.1;
      const y = (((f.y + t * vy + Math.sin(f.wob + p * 8) * 0.01) % 1.1) + 1.1) % 1.1 - 0.05;
      if (f.z > 0.8) {
        near.push(x * w, y * h, f.z);
        continue;
      }
      const r = (1.5 + f.z * 5) * unit;
      ctx.moveTo(x * w + r, y * h);
      ctx.arc(x * w, y * h, r, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineCap = 'round';
    ctx.lineWidth = 9 * unit;
    ctx.beginPath();
    const len = (40 + 90 * dense) * unit;
    for (let i = 0; i < near.length; i += 3) {
      const k = len * near[i + 2];
      ctx.moveTo(near[i], near[i + 1]);
      ctx.lineTo(near[i] - k * 0.96, near[i + 1] - k * 0.28);
    }
    ctx.stroke();
    ctx.lineCap = 'butt';
  },
};

// ---------------------------------------------------------------- Pulverschnee-Wolke

/** Weicher Wolkenballen als Vorlage, einmal gezeichnet */
let puffSprite: HTMLCanvasElement | null = null;
function puff(): HTMLCanvasElement {
  if (puffSprite) return puffSprite;
  const s = 128;
  const c = Object.assign(document.createElement('canvas'), { width: s, height: s });
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(s * 0.45, s * 0.42, 0, s / 2, s / 2, s / 2);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.45, 'rgba(250, 252, 255, 0.95)');
  grad.addColorStop(0.75, 'rgba(226, 236, 248, 0.6)');
  grad.addColorStop(1, 'rgba(210, 224, 242, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, s, s);
  puffSprite = c;
  return c;
}

interface Puff {
  /** Richtung (Einheitsvektor) und Flugweite in Bildhöhen */
  dx: number;
  dy: number;
  dist: number;
  /** Größe in Bildbreiten */
  r: number;
  t0: number;
  rise: number;
}
const PUFFS: Puff[] = (() => {
  const r = rng(58);
  const out: Puff[] = [];
  for (let i = 0; i < 90; i++) {
    const ang = (-100 + r() * 85) * (Math.PI / 180);
    const dist = 0.05 + Math.pow(r(), 0.7) * 1.35;
    out.push({ dx: Math.cos(ang), dy: Math.sin(ang), dist, r: 0.22 + r() * 0.35, t0: dist * 0.18 + r() * 0.06, rise: 0.15 + r() * 0.25 });
  }
  return out;
})();
interface Grain {
  dx: number;
  dy: number;
  sp: number;
  t0: number;
  s: number;
}
const GRAINS: Grain[] = (() => {
  const r = rng(77);
  return Array.from({ length: 260 }, () => {
    const ang = (-105 + r() * 95) * (Math.PI / 180);
    return { dx: Math.cos(ang), dy: Math.sin(ang), sp: 0.6 + r() * 1.2, t0: r() * 0.3, s: 2 + r() * 6 };
  });
})();

/**
 * Pulverschnee-Wolke: Von unten links stiebt eine Wolke aus Pulverschnee hoch wie hinter einem Schwung,
 * bedeckt das Bild und verweht nach oben, darunter liegt B.
 */
export const powder: TransitionDef = {
  id: 'powder',
  name: 'Pulverschnee-Wolke',
  category: 'winter',
  duration: 1.8,
  fn(ctx, a, b, p, w, h) {
    if (p < 0.5) drawScaled(ctx, a, w, h, 1 + 0.04 * smooth(p / 0.5));
    else drawScaled(ctx, b, w, h, 1.08 - 0.08 * easeOut((p - 0.5) / 0.5));
    const ox = w * 0.12;
    const oy = h * 1.04;
    // Wolke klein rechnen (Viertelgröße), das macht sie von selbst weich
    const sw = Math.max(1, Math.round(w / 4));
    const sh = Math.max(1, Math.round(h / 4));
    const g = layer('powder', sw, sh);
    g.clearRect(0, 0, sw, sh);
    const sprite = puff();
    const fade = 1 - smooth((p - 0.48) / 0.32);
    const cover = smooth((p - 0.3) / 0.16) * fade;
    if (cover > 0) {
      g.fillStyle = `rgba(246, 249, 254, ${cover})`;
      g.fillRect(0, 0, sw, sh);
    }
    for (const q of PUFFS) {
      const k = (p - q.t0) / 0.38;
      if (k <= 0) continue;
      const e = easeOut(k);
      const drift = Math.max(0, p - 0.5);
      const x = ox + q.dx * q.dist * h * e + drift * w * 0.2;
      const y = oy + q.dy * q.dist * h * e - drift * q.rise * h * 2;
      const rad = q.r * w * (0.25 + 0.75 * e + drift * 1.2);
      const alpha = Math.min(1, k * 3) * fade;
      if (alpha <= 0) continue;
      g.globalAlpha = alpha;
      g.drawImage(sprite, (x - rad) / 4, (y - rad) / 4, (rad * 2) / 4, (rad * 2) / 4);
    }
    g.globalAlpha = 1;
    ctx.drawImage(g.canvas, 0, 0, w, h);
    // Schneekörner fliegen der Wolke voraus
    ctx.fillStyle = '#fff';
    for (const s of GRAINS) {
      const k = (p - s.t0) / 0.5;
      if (k <= 0 || k >= 1) continue;
      const e = easeOut(k);
      ctx.globalAlpha = 1 - k * k;
      const x = ox + s.dx * s.sp * h * e;
      const y = oy + s.dy * s.sp * h * e + k * k * h * 0.12;
      const r = s.s * (w / 1080);
      ctx.fillRect(x - r / 2, y - r / 2, r, r);
    }
    ctx.globalAlpha = 1;
  },
};

// ---------------------------------------------------------------- Skibrille

/** Umriss eines Brillenglases mit Nasenausschnitt, Mitte (cx, cy), halbe Breite s */
function gogglePath(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number) {
  const P = (x: number, y: number): [number, number] => [cx + x * s, cy + y * s];
  ctx.beginPath();
  ctx.moveTo(...P(-0.92, -0.38));
  ctx.quadraticCurveTo(...P(0, -0.62), ...P(0.92, -0.38));
  ctx.bezierCurveTo(...P(1.05, -0.3), ...P(1.07, 0.28), ...P(0.86, 0.4));
  ctx.quadraticCurveTo(...P(0.52, 0.52), ...P(0.27, 0.44));
  ctx.bezierCurveTo(...P(0.17, 0.2), ...P(0.07, 0.14), ...P(0, 0.14));
  ctx.bezierCurveTo(...P(-0.07, 0.14), ...P(-0.17, 0.2), ...P(-0.27, 0.44));
  ctx.quadraticCurveTo(...P(-0.52, 0.52), ...P(-0.86, 0.4));
  ctx.bezierCurveTo(...P(-1.07, 0.28), ...P(-1.05, -0.3), ...P(-0.92, -0.38));
  ctx.closePath();
}

const easeOutBack = (x: number) => {
  const c = clamp01(x) - 1;
  return 1 + 2.4 * c * c * c + 1.4 * c * c;
};

/**
 * Skibrille: Eine Skibrille springt ins Bild, im verspiegelten Glas ist schon B zu sehen.
 * Dann kommt die Brille auf die Kamera zu, bis man nur noch durchs Glas schaut und die Tönung verschwindet.
 */
export const goggles: TransitionDef = {
  id: 'goggles',
  name: 'Skibrille',
  category: 'winter',
  duration: 1.7,
  fn(ctx, a, b, p, w, h) {
    const s1 = w * 0.43;
    const grow = smooth((p - 0.3) / 0.58);
    const sEnd = w * 5;
    const s = p < 0.32 ? s1 * easeOutBack(p / 0.3) : s1 * Math.pow(sEnd / s1, grow);
    const cy = h * 0.5 + Math.max(0, s - s1) * 0.25;
    const cx = w / 2;
    ctx.drawImage(a, 0, 0, w, h);
    ctx.fillStyle = `rgba(8, 14, 26, ${0.35 * smooth(p / 0.25)})`;
    ctx.fillRect(0, 0, w, h);
    if (s > 2) {
      // Band hinter der Brille
      const bh = s * 0.26;
      const by = cy - s * 0.08 - bh / 2;
      const band = ctx.createLinearGradient(0, by, 0, by + bh);
      band.addColorStop(0, '#16202f');
      band.addColorStop(0.2, '#2b3e5c');
      band.addColorStop(0.5, '#3b5680');
      band.addColorStop(0.8, '#2b3e5c');
      band.addColorStop(1, '#16202f');
      ctx.fillStyle = band;
      ctx.fillRect(0, by, w, bh);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.fillRect(0, by + bh * 0.46, w, Math.max(1, bh * 0.08));
      // Glas: B mit Spiegeltönung
      ctx.save();
      gogglePath(ctx, cx, cy, s);
      ctx.save();
      ctx.clip();
      drawScaled(ctx, b, w, h, 1.15 - 0.15 * grow);
      const tint = 0.6 * (1 - smooth((p - 0.35) / 0.5));
      if (tint > 0) {
        const tg = ctx.createLinearGradient(0, cy - s * 0.6, 0, cy + s * 0.5);
        tg.addColorStop(0, '#ff9a2e');
        tg.addColorStop(0.45, '#e8458f');
        tg.addColorStop(1, '#3a6cff');
        ctx.globalCompositeOperation = 'overlay';
        ctx.globalAlpha = tint;
        ctx.fillStyle = tg;
        ctx.fillRect(0, 0, w, h);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = tint * 0.35;
        ctx.fillRect(0, 0, w, h);
        ctx.globalAlpha = 1;
      }
      // Lichtreflex wandert übers Glas
      const gl = smooth((p - 0.08) / 0.55);
      if (gl > 0 && gl < 1) {
        const gx = cx + (gl * 2.6 - 1.3) * s;
        const rg = ctx.createLinearGradient(gx - s * 0.35, cy - s * 0.5, gx + s * 0.1, cy + s * 0.5);
        rg.addColorStop(0, 'rgba(255, 255, 255, 0)');
        rg.addColorStop(0.5, `rgba(255, 255, 255, ${0.45 * (1 - grow)})`);
        rg.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = rg;
        ctx.fillRect(0, 0, w, h);
      }
      ctx.restore();
      // Rahmen
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#141b26';
      ctx.lineWidth = s * 0.085;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = s * 0.014;
      ctx.stroke();
      ctx.restore();
    }
    finish(ctx, b, p, 0.86, w, h);
  },
};

// ---------------------------------------------------------------- Eiskristall

interface FrostFields {
  mw: number;
  mh: number;
  /** Zufrieren: klein am Rand, groß in der Mitte */
  freeze: Float32Array;
  /** Auftauen: klein in der Mitte, groß am Rand */
  thaw: Float32Array;
}
const frostFields = new Map<string, FrostFields>();
function frostField(w: number, h: number): FrostFields {
  const mw = Math.max(1, Math.round(w / 6));
  const mh = Math.max(1, Math.round(h / 6));
  return cached(frostFields, `${mw}x${mh}`, () => {
    const freeze = new Float32Array(mw * mh);
    const thaw = new Float32Array(mw * mh);
    const R = Math.hypot(mw / 2, mh / 2);
    const edgeMax = Math.min(mw, mh) / 2;
    for (let y = 0; y < mh; y++) {
      for (let x = 0; x < mw; x++) {
        const i = y * mw + x;
        const edge = Math.min(x, y, mw - 1 - x, mh - 1 - y) / edgeMax;
        const n1 = fbm(x * 0.06, y * 0.06, 4);
        const n2 = fbm(x * 0.05 + 40, y * 0.05 + 13, 4);
        freeze[i] = Math.min(1, edge) * 0.72 + n1 * 0.38;
        thaw[i] = (Math.hypot(x - mw / 2, y - mh / 2) / R) * 0.72 + n2 * 0.38;
      }
    }
    return { mw, mh, freeze, thaw };
  });
}

/** Eisblumen: verzweigte Kristalle, einmal in halber Größe gezeichnet */
function fern(w: number, h: number): HTMLCanvasElement {
  const sw = Math.max(1, Math.round(w / 2));
  const sh = Math.max(1, Math.round(h / 2));
  const k = `fern:${sw}x${sh}`;
  const hit = layers.get(k);
  if (hit) return hit.canvas;
  const g = layer('fern', sw, sh);
  const r = rng(808);
  const u = sw / 540;
  g.lineCap = 'round';
  const branch = (x: number, y: number, ang: number, len: number, depth: number) => {
    const x2 = x + Math.cos(ang) * len;
    const y2 = y + Math.sin(ang) * len;
    g.lineWidth = Math.max(0.6, depth * 0.7) * u;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x2, y2);
    g.stroke();
    if (depth <= 0) return;
    const n = 3 + Math.floor(r() * 3);
    for (let i = 1; i <= n; i++) {
      const t = i / (n + 1);
      const bx = x + (x2 - x) * t;
      const by = y + (y2 - y) * t;
      const l = len * (0.45 - t * 0.25) * (0.7 + r() * 0.5);
      branch(bx, by, ang + Math.PI / 3, l, depth - 1);
      branch(bx, by, ang - Math.PI / 3, l, depth - 1);
    }
  };
  g.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  for (let i = 0; i < 70; i++) {
    const x = r() * sw;
    const y = r() * sh;
    const arms = r() < 0.4 ? 6 : 1 + Math.floor(r() * 3);
    const base = r() * Math.PI * 2;
    const len = (20 + r() * 70) * u;
    for (let k2 = 0; k2 < arms; k2++) branch(x, y, base + (k2 * Math.PI * 2) / arms + (arms < 6 ? r() : 0), len, 2);
  }
  return g.canvas;
}

/** Sechsarmiger Eiskristall um (0, 0), Radius r */
function crystalPath(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath();
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3 - Math.PI / 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const pt = (along: number, side: number): [number, number] => [ca * along - sa * side, sa * along + ca * side];
    ctx.moveTo(0, 0);
    ctx.lineTo(...pt(r, 0));
    for (const [t, l] of [
      [0.35, 0.28],
      [0.58, 0.24],
      [0.8, 0.14],
    ] as const) {
      ctx.moveTo(...pt(r * t, 0));
      ctx.lineTo(...pt(r * (t + l * 0.7), r * l));
      ctx.moveTo(...pt(r * t, 0));
      ctx.lineTo(...pt(r * (t + l * 0.7), -r * l));
    }
  }
}

/**
 * Eiskristall: Vom Rand her friert A mit Eisblumen zu, in der Mitte wächst ein großer Kristall.
 * Hinter dem Eis wechselt das Bild, dann taut es von der Mitte aus auf und B wird klar.
 */
export const frost: TransitionDef = {
  id: 'frost',
  name: 'Eiskristall',
  category: 'winter',
  duration: 2.0,
  fn(ctx, a, b, p, w, h) {
    const { mw, mh, freeze, thaw } = frostField(w, h);
    const kIn = -0.08 + 1.3 * easeInOutCubic(p / 0.44);
    const kOut = -0.08 + 1.3 * easeInOutCubic((p - 0.56) / 0.44);
    const swap = smooth((p - 0.42) / 0.16);
    // Scharfes Bild unter dem Eis
    ctx.drawImage(p < 0.5 ? a : b, 0, 0, w, h);
    // Maske: wo liegt Eis?
    const mg = layer('frost-mask', mw, mh, true);
    const id = mg.createImageData(mw, mh);
    const d = id.data;
    for (let i = 0; i < mw * mh; i++) {
      const on = clamp01((kIn - freeze[i]) / 0.07);
      const off = clamp01((kOut - thaw[i]) / 0.07);
      d[i * 4 + 3] = Math.round(255 * on * (1 - off));
    }
    mg.putImageData(id, 0, 0);
    // Gefrorenes Bild: klein, weich, heller und kühler
    const sw = Math.max(1, Math.round(w / 4));
    const sh = Math.max(1, Math.round(h / 4));
    const fg = layer('frost-small', sw, sh);
    fg.filter = 'blur(5px) brightness(1.25) saturate(0.45)';
    fg.globalAlpha = 1;
    fg.drawImage(swap < 1 ? a : b, -8, -8, sw + 16, sh + 16);
    if (swap > 0 && swap < 1) {
      fg.globalAlpha = swap;
      fg.drawImage(b, -8, -8, sw + 16, sh + 16);
      fg.globalAlpha = 1;
    }
    fg.filter = 'none';
    fg.fillStyle = 'rgba(214, 232, 252, 0.42)';
    fg.fillRect(0, 0, sw, sh);
    const L = layer('frost-full', w, h);
    L.globalCompositeOperation = 'source-over';
    L.clearRect(0, 0, w, h);
    L.drawImage(fg.canvas, 0, 0, w, h);
    L.drawImage(fern(w, h), 0, 0, w, h);
    L.globalCompositeOperation = 'destination-in';
    L.drawImage(mg.canvas, 0, 0, w, h);
    L.globalCompositeOperation = 'source-over';
    ctx.drawImage(L.canvas, 0, 0);
    // Großer Kristall in der Mitte
    const grow = easeOut((p - 0.18) / 0.32);
    const burst = smooth((p - 0.5) / 0.28);
    if (grow > 0 && burst < 1) {
      const r = w * 0.34 * grow * (1 + 0.7 * burst);
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.rotate((p - 0.5) * 0.9);
      ctx.globalAlpha = 1 - burst;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      crystalPath(ctx, r);
      ctx.strokeStyle = 'rgba(150, 200, 255, 0.35)';
      ctx.lineWidth = w * 0.028;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.lineWidth = w * 0.011;
      ctx.stroke();
      ctx.restore();
      ctx.globalAlpha = 1;
    }
  },
};

// ---------------------------------------------------------------- Carving-Spur

interface CarvePath {
  xs: Float32Array;
  ys: Float32Array;
  /** Bogenlänge bis Punkt i, 0..1 */
  at: Float32Array;
  /** Außenseite der Kurve: +1 oder -1 */
  side: Int8Array;
}
const carvePaths = new Map<string, CarvePath>();
function carvePath(w: number, h: number): CarvePath {
  return cached(carvePaths, `${w}x${h}`, () => {
    const n = 160;
    const xs = new Float32Array(n);
    const ys = new Float32Array(n);
    const at = new Float32Array(n);
    const side = new Int8Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      ys[i] = h * (-0.08 + 1.16 * t);
      xs[i] = w * (0.5 + 0.27 * Math.sin(t * Math.PI * 2.5 + 0.5));
      side[i] = Math.sin(t * Math.PI * 2.5 + 0.5) > 0 ? 1 : -1;
    }
    let total = 0;
    for (let i = 1; i < n; i++) {
      total += Math.hypot(xs[i] - xs[i - 1], ys[i] - ys[i - 1]);
      at[i] = total;
    }
    for (let i = 1; i < n; i++) at[i] /= total;
    return { xs, ys, at, side };
  });
}

interface Spray {
  u: number;
  out: number;
  back: number;
  r: number;
}
const SPRAY: Spray[] = (() => {
  const r = rng(913);
  return Array.from({ length: 520 }, () => ({ u: r(), out: 0.3 + r() * 1.4, back: r() * 0.5, r: 3 + r() * 9 }));
})();

/**
 * Carving-Spur: Eine geschnittene Kurvenspur zieht in Schwüngen von oben nach unten durchs Bild,
 * in der Spur erscheint B, an der Kante stiebt Schnee. Dann wird die Spur breiter, bis B das Bild füllt.
 */
export const carve: TransitionDef = {
  id: 'carve',
  name: 'Carving-Spur',
  category: 'winter',
  duration: 1.6,
  fn(ctx, a, b, p, w, h) {
    const path = carvePath(w, h);
    const n = path.xs.length;
    const head = easeInOutCubic(p / 0.62);
    const unit = w / 1080;
    const width = 64 * unit + 2.7 * w * easeIn((p - 0.28) / 0.62);
    ctx.drawImage(a, 0, 0, w, h);
    // Punkte bis zum Kopf
    let last = 0;
    while (last < n - 1 && path.at[last + 1] <= head) last++;
    const tracePath = (g: CanvasRenderingContext2D) => {
      g.beginPath();
      g.moveTo(path.xs[0], path.ys[0]);
      for (let i = 1; i <= last; i++) g.lineTo(path.xs[i], path.ys[i]);
      if (last < n - 1) {
        const f = (head - path.at[last]) / (path.at[last + 1] - path.at[last] || 1);
        g.lineTo(path.xs[last] + (path.xs[last + 1] - path.xs[last]) * f, path.ys[last] + (path.ys[last + 1] - path.ys[last]) * f);
      }
    };
    if (head > 0) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      tracePath(ctx);
      ctx.strokeStyle = 'rgba(10, 30, 60, 0.22)';
      ctx.lineWidth = width + 30 * unit;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(250, 252, 255, 0.95)';
      ctx.lineWidth = width + 14 * unit;
      ctx.stroke();
      ctx.restore();
      const L = layer('carve', w, h);
      L.globalCompositeOperation = 'source-over';
      L.clearRect(0, 0, w, h);
      L.lineCap = 'round';
      L.lineJoin = 'round';
      tracePath(L);
      L.strokeStyle = '#000';
      L.lineWidth = width;
      L.stroke();
      L.globalCompositeOperation = 'source-in';
      drawScaled(L, b, w, h, 1.05 - 0.05 * smooth(p));
      L.globalCompositeOperation = 'source-over';
      ctx.drawImage(L.canvas, 0, 0);
    }
    // Schneespray an der Außenkante hinter dem Kopf
    const fadeAll = 1 - smooth((p - 0.55) / 0.3);
    if (fadeAll > 0) {
      ctx.fillStyle = '#fff';
      for (const s of SPRAY) {
        const age = (head - s.u) / 0.14;
        if (age <= 0 || age >= 1) continue;
        let i = Math.min(n - 2, Math.floor(s.u * (n - 1)));
        while (i > 0 && path.at[i] > s.u) i--;
        while (i < n - 2 && path.at[i + 1] < s.u) i++;
        const tx = path.xs[i + 1] - path.xs[i];
        const ty = path.ys[i + 1] - path.ys[i];
        const tl = Math.hypot(tx, ty) || 1;
        const nx = (ty / tl) * path.side[i];
        const ny = (-tx / tl) * path.side[i];
        const e = easeOut(age);
        const dist = width / 2 + e * s.out * 160 * unit;
        const x = path.xs[i] + nx * dist - (tx / tl) * s.back * 60 * unit * e;
        const y = path.ys[i] + ny * dist - (ty / tl) * s.back * 60 * unit * e - e * 30 * unit;
        const r = s.r * unit * (1 - 0.5 * age);
        ctx.globalAlpha = (1 - age) * fadeAll;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    finish(ctx, b, p, 0.9, w, h);
  },
};

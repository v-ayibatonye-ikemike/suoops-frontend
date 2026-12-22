import type { Period, Slide, Stat } from "./content";

// Adapted from the admin share studio (support-suoops/app/admin/metrics/share/render.ts):
// same layouts, but branded for the business with a small SuoOps credit.

export type SizeKey = "square" | "story" | "wide";
export const SIZES: Record<SizeKey, { width: number; height: number; label: string }> = {
  square: { width: 1080, height: 1080, label: "Square 1080×1080 · feed" },
  story: { width: 1080, height: 1920, label: "Story 1080×1920 · WhatsApp Status, Stories" },
  wide: { width: 1200, height: 675, label: "Wide 1200×675 · X, LinkedIn" },
};
export type Fonts = { heading: string; body: string };
/** The business's own name, logo, colour and store link, shown alongside SuoOps' credit. */
export type Brand = { name: string; url: string; logo?: CanvasImageSource | null; color?: string | null };
type Theme = { bg: string; bg2?: string; fg: string; muted: string; accent: string; card: string; ring: string };

// SuoOps brand: evergreen #0b3318, jade #14b56a, teal #0f766e, citrus #bff74a, mint #e8f5ec.
export const THEMES: Record<Period, Theme> = {
  week: { bg: "#e8f5ec", fg: "#0b3318", muted: "#3d6b55", accent: "#14b56a", card: "#ffffff", ring: "rgba(20,181,106,0.16)" },
  month: { bg: "#0b3318", fg: "#f7f0e4", muted: "#b5d3bf", accent: "#bff74a", card: "rgba(255,255,255,0.07)", ring: "rgba(191,247,74,0.12)" },
  half: { bg: "#0f766e", bg2: "#0b3318", fg: "#ffffff", muted: "#cdeee3", accent: "#bff74a", card: "rgba(255,255,255,0.09)", ring: "rgba(191,247,74,0.14)" },
  year: { bg: "#0f1e17", bg2: "#0b3318", fg: "#ffffff", muted: "#a9c7b5", accent: "#bff74a", card: "rgba(255,255,255,0.06)", ring: "rgba(191,247,74,0.16)" },
};
const CREAM = "#f7f0e4";
const EVERGREEN = "#0b3318";

type Ctx = CanvasRenderingContext2D;

function rgb(hex: string) {
  const n = parseInt(hex.replace("#", "").slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function luminance(hex: string) {
  const [r, g, b] = rgb(hex).map(v => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

function mix(hex: string, toward: number, amount: number) {
  return `#${rgb(hex).map(v => Math.round(v + (toward - v) * amount).toString(16).padStart(2, "0")).join("")}`;
}

/** The brand colour, lightened or darkened just enough to read on the background. */
export function readableOn(color: string, bg: string) {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return null;
  const toward = luminance(bg) < 0.4 ? 255 : 0;
  for (let step = 0; step <= 10; step++) {
    const candidate = mix(color, toward, step / 10);
    if (contrast(candidate, bg) >= 3.5) return candidate;
  }
  return null;
}
type Box = { x: number; y: number; w: number; h: number };

function font(ctx: Ctx, weight: number, size: number, family: string) {
  ctx.font = `${weight} ${Math.round(size)}px ${family}`;
}

function spacing(ctx: Ctx, px: number) {
  if ("letterSpacing" in ctx) (ctx as Ctx & { letterSpacing: string }).letterSpacing = `${px}px`;
}

function fit(ctx: Ctx, text: string, maxWidth: number, size: number, weight: number, family: string, min = 12) {
  let s = size;
  font(ctx, weight, s, family);
  while (s > min && ctx.measureText(text).width > maxWidth) {
    s -= 2;
    font(ctx, weight, s, family);
  }
  return s;
}

function wrap(ctx: Ctx, text: string, maxWidth: number, maxLines: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width <= maxWidth || !line) line = next;
    else { lines.push(line); line = word; }
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = `${kept[maxLines - 1].replace(/[.,;:]?$/, "")}…`;
    return kept;
  }
  return lines;
}

/** Wraps at the largest size (down to min) that fits in maxLines. */
function fitWrap(ctx: Ctx, text: string, maxWidth: number, size: number, maxLines: number, weight: number, family: string, min: number) {
  let s = size;
  for (;;) {
    font(ctx, weight, s, family);
    const lines = wrap(ctx, text, maxWidth, 99);
    if (lines.length <= maxLines || s <= min) return { size: s, lines: wrap(ctx, text, maxWidth, maxLines) };
    s -= 2;
  }
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** The SuoOps app mark: a cream ₦ invoice with a check, on an evergreen tile. */
function drawMark(ctx: Ctx, x: number, y: number, s: number, fonts: Fonts, outline?: string) {
  ctx.save();
  roundRect(ctx, x, y, s, s, s * 0.22);
  ctx.fillStyle = EVERGREEN;
  ctx.fill();
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = s * 0.03;
    ctx.stroke();
  }
  const dx = x + s * 0.24, dy = y + s * 0.18, dw = s * 0.49, dh = s * 0.53, fold = s * 0.13;
  ctx.beginPath();
  ctx.moveTo(dx + s * 0.04, dy);
  ctx.lineTo(dx + dw - fold, dy);
  ctx.lineTo(dx + dw, dy + fold);
  ctx.lineTo(dx + dw, dy + dh);
  ctx.lineTo(dx, dy + dh);
  ctx.lineTo(dx, dy + s * 0.04);
  ctx.closePath();
  ctx.fillStyle = CREAM;
  ctx.fill();
  ctx.fillStyle = EVERGREEN;
  roundRect(ctx, dx + dw * 0.12, dy + dh * 0.15, dw * 0.38, s * 0.035, s * 0.017);
  ctx.fill();
  font(ctx, 700, s * 0.27, fonts.heading);
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillText("₦", dx + dw * 0.4, dy + dh * 0.8);
  const cx = x + s * 0.66, cy = y + s * 0.66, r = s * 0.13;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = s * 0.035;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.45, cy + r * 0.02);
  ctx.lineTo(cx - r * 0.1, cy + r * 0.37);
  ctx.lineTo(cx + r * 0.5, cy - r * 0.3);
  ctx.stroke();
  ctx.restore();
}

function background(ctx: Ctx, w: number, h: number, theme: Theme) {
  if (theme.bg2) {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, theme.bg);
    g.addColorStop(1, theme.bg2);
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = theme.bg;
  }
  ctx.fillRect(0, 0, w, h);
  const m = Math.min(w, h);
  ctx.strokeStyle = theme.ring;
  ctx.lineWidth = m * 0.07;
  ctx.beginPath();
  ctx.arc(w * 0.98, h * 0.06, m * 0.38, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = theme.ring;
  ctx.beginPath();
  ctx.arc(w * 0.02, h * 0.99, m * 0.22, 0, Math.PI * 2);
  ctx.fill();
}

function header(ctx: Ctx, box: Box, m: number, theme: Theme, fonts: Fonts, brand: Brand) {
  const s = m * 0.085;
  if (brand.logo) {
    // Logos sit on a white tile so any logo colour stays visible.
    roundRect(ctx, box.x, box.y, s, s, s * 0.22);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    const source = brand.logo as HTMLImageElement;
    const iw = source.naturalWidth || source.width || 1, ih = source.naturalHeight || source.height || 1;
    const scale = Math.min((s * 0.8) / iw, (s * 0.8) / ih);
    ctx.save();
    roundRect(ctx, box.x, box.y, s, s, s * 0.22);
    ctx.clip();
    ctx.drawImage(brand.logo, box.x + (s - iw * scale) / 2, box.y + (s - ih * scale) / 2, iw * scale, ih * scale);
    ctx.restore();
  } else {
    const initials = brand.name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]?.toUpperCase() ?? "").join("") || "•";
    roundRect(ctx, box.x, box.y, s, s, s * 0.22);
    ctx.fillStyle = theme.accent;
    ctx.fill();
    ctx.fillStyle = luminance(theme.accent) > 0.35 ? EVERGREEN : "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    font(ctx, 700, s * (initials.length > 1 ? 0.4 : 0.5), fonts.heading);
    ctx.fillText(initials, box.x + s / 2, box.y + s / 2 + s * 0.02);
  }
  // SuoOps credit on the right: the app mark with "Made with SuoOps".
  const credit = s * 0.62;
  font(ctx, 600, m * 0.024, fonts.body);
  const label = "Made with SuoOps";
  const labelW = ctx.measureText(label).width;
  const right = box.x + box.w;
  drawMark(ctx, right - credit, box.y + (s - credit) / 2, credit, fonts,
    theme.bg === "#e8f5ec" ? undefined : "rgba(247,240,228,0.35)");
  ctx.fillStyle = theme.fg;
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.fillText(label, right - credit - m * 0.014, box.y + s / 2);
  ctx.textAlign = "left";
  const nameMax = box.w - s * 1.25 - credit - labelW - m * 0.05;
  fit(ctx, brand.name, nameMax, s * 0.46, 700, fonts.heading, m * 0.022);
  ctx.fillText(brand.name, box.x + s * 1.22, box.y + s / 2);
  return box.y + s;
}

function kickerLine(ctx: Ctx, text: string, x: number, y: number, maxWidth: number, m: number, theme: Theme, fonts: Fonts) {
  const size = fit(ctx, text.toUpperCase(), maxWidth, m * 0.026, 600, fonts.body);
  spacing(ctx, size * 0.12);
  ctx.fillStyle = theme.accent;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(text.toUpperCase(), x, y);
  spacing(ctx, 0);
  return y + size;
}

function textBlock(ctx: Ctx, lines: string[], x: number, y: number, size: number, color: string, leading = 1.12) {
  ctx.fillStyle = color;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  lines.forEach((line, i) => ctx.fillText(line, x, y + i * size * leading));
  return y + lines.length * size * leading;
}

function footer(ctx: Ctx, box: Box, m: number, theme: Theme, fonts: Fonts, note: string, url: string, page?: [number, number]) {
  const base = box.y + box.h;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  fit(ctx, url, box.w * 0.62, m * 0.036, 700, fonts.heading, m * 0.022);
  ctx.fillStyle = theme.accent;
  ctx.fillText(url, box.x, base);
  const urlWidth = ctx.measureText(url).width;
  ctx.textAlign = "right";
  if (page && page[1] > 1) {
    const dot = m * 0.009, gap = m * 0.028;
    for (let i = 0; i < page[1]; i++) {
      ctx.beginPath();
      ctx.arc(box.x + box.w - (page[1] - 1 - i) * gap - dot, base - m * 0.012, i === page[0] ? dot * 1.5 : dot, 0, Math.PI * 2);
      ctx.fillStyle = i === page[0] ? theme.accent : theme.muted;
      ctx.fill();
    }
  } else if (note) {
    fit(ctx, note, box.w - urlWidth - m * 0.05, m * 0.019, 500, fonts.body, 10);
    ctx.fillStyle = theme.muted;
    ctx.fillText(note, box.x + box.w, base);
  }
  return base - m * 0.036;
}

function cardCaption(ctx: Ctx, stat: Stat, w: number, inner: number, capSize: number, m: number, fonts: Fonts) {
  font(ctx, 500, capSize, fonts.body);
  return wrap(ctx, w < m * 0.45 ? stat.short : stat.caption, inner, 2);
}

function statGrid(ctx: Ctx, stats: Stat[], area: Box, cols: number, m: number, theme: Theme, fonts: Fonts, valueMax: number) {
  const gap = m * 0.022;
  const rows = Math.ceil(stats.length / cols);
  const h = (area.h - gap * (rows - 1)) / rows;
  const pad = Math.min(m * 0.032, h * 0.16);
  const capSize = Math.min(m * 0.026, h * 0.17);
  const boxes = stats.map((_, i) => {
    const row = Math.floor(i / cols), col = i % cols;
    const inRow = Math.min(cols, stats.length - row * cols);
    const w = (area.w - gap * (inRow - 1)) / inRow;
    return { x: area.x + col * (w + gap), y: area.y + row * (h + gap), w, h };
  });
  const captions = stats.map((stat, i) => cardCaption(ctx, stat, boxes[i].w, boxes[i].w - pad * 2, capSize, m, fonts));
  const tallest = Math.max(...captions.map(lines => lines.length));
  // One number size for every card, so no card looks less important.
  const byHeight = h - pad * 2 - tallest * capSize * 1.25 - capSize * 0.4;
  const size = Math.min(...stats.map((stat, i) => fit(ctx, stat.value, boxes[i].w - pad * 2, Math.min(valueMax, byHeight), 700, fonts.heading)));
  stats.forEach((stat, i) => {
    const box = boxes[i];
    roundRect(ctx, box.x, box.y, box.w, box.h, m * 0.028);
    ctx.fillStyle = theme.card;
    ctx.fill();
    let y = box.y + (box.h - (size + capSize * 0.4 + tallest * capSize * 1.25)) / 2;
    font(ctx, 700, size, fonts.heading);
    ctx.fillStyle = theme.fg;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(stat.value, box.x + pad, y);
    y += size + capSize * 0.4;
    font(ctx, 500, capSize, fonts.body);
    textBlock(ctx, captions[i], box.x + pad, y, capSize, theme.muted, 1.25);
  });
}

function hero(ctx: Ctx, stat: Stat, area: Box, m: number, theme: Theme, fonts: Fonts, maxSize: number) {
  const capSize = m * 0.036;
  font(ctx, 500, capSize, fonts.body);
  const captionLines = wrap(ctx, stat.caption, area.w, 2);
  const capH = captionLines.length * capSize * 1.2;
  const size = fit(ctx, stat.value, area.w, Math.min(maxSize, (area.h - capH - m * 0.035) / 0.95), 700, fonts.heading, 40);
  const total = size * 0.95 + m * 0.035 + capH;
  let y = area.y + Math.max(0, (area.h - total) / 2);
  ctx.fillStyle = theme.fg;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(stat.value, area.x - size * 0.03, y);
  y += size * 0.95;
  ctx.fillStyle = theme.accent;
  roundRect(ctx, area.x, y + m * 0.008, m * 0.09, m * 0.012, m * 0.006);
  ctx.fill();
  y += m * 0.035;
  font(ctx, 500, capSize, fonts.body);
  textBlock(ctx, captionLines, area.x, y, capSize, theme.muted, 1.2);
}

/** Draws one slide onto a canvas of the given size. */
export function drawSlide(
  ctx: Ctx, slide: Slide, size: SizeKey, period: Period, fonts: Fonts,
  meta: { note: string; brand: Brand; page?: [number, number]; watermark?: string },
) {
  const { width: W, height: H } = SIZES[size];
  const base = THEMES[period];
  const accent = meta.brand.color ? readableOn(meta.brand.color, base.bg) : null;
  const theme = accent ? { ...base, accent } : base;
  // Type scale: Stories and wide banners have room (or need) for slightly larger text.
  const m = size === "story" ? W * 1.1 : size === "wide" ? H * 1.12 : Math.min(W, H);
  const wide = size === "wide";
  const P = wide ? W * 0.055 : W * 0.08;
  // Stories keep text clear of the app's top and bottom controls.
  const top = size === "story" ? H * 0.12 : P;
  const bottom = size === "story" ? H * 0.11 : P;
  const frame = { x: P, y: top, w: W - P * 2, h: H - top - bottom };
  ctx.clearRect(0, 0, W, H);
  background(ctx, W, H, theme);
  if (meta.watermark) {
    ctx.save();
    const markSize = fit(ctx, meta.watermark, W * 0.9, H * 0.42, 700, fonts.heading);
    ctx.fillStyle = theme.accent;
    ctx.globalAlpha = 0.07;
    ctx.textAlign = "right";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(meta.watermark, W + markSize * 0.04, H - bottom * 0.15);
    ctx.restore();
  }
  let y = header(ctx, frame, m, theme, fonts, meta.brand) + m * (wide ? 0.04 : 0.05);
  const footY = footer(ctx, frame, m, theme, fonts, meta.note, meta.brand.url, meta.page) - m * (wide ? 0.04 : 0.035);
  const headlineMax = slide.kind === "cover" ? m * (size === "story" ? 0.13 : 0.11) : m * (slide.kind === "thanks" ? 0.08 : 0.062);
  const leftW = wide && slide.kind !== "thanks" ? frame.w * 0.5 : frame.w;

  if (slide.kind === "thanks" && size === "story") y += (footY - y) * 0.2;
  y = kickerLine(ctx, slide.kicker, frame.x, y, leftW, m, theme, fonts) + m * 0.025;
  const head = fitWrap(ctx, slide.headline, leftW, headlineMax, slide.kind === "thanks" ? 4 : 2, 700, fonts.heading, m * 0.045);
  y = textBlock(ctx, head.lines, frame.x, y, head.size, theme.fg, 1.08) + m * 0.045;

  if (slide.kind === "single") {
    if (wide) {
      hero(ctx, slide.hero, { x: frame.x, y, w: leftW, h: footY - y }, m, theme, fonts, m * 0.24);
      const right = { x: frame.x + frame.w * 0.56, y: frame.y + m * 0.11, w: frame.w * 0.44, h: footY - frame.y - m * 0.11 };
      if (slide.stats.length) statGrid(ctx, slide.stats, right, 1, m, theme, fonts, m * 0.085);
      return;
    }
    const story = size === "story";
    const closingSize = m * 0.032;
    font(ctx, 600, closingSize, fonts.body);
    const closingLines = wrap(ctx, slide.closing, frame.w, 2);
    const closingTop = footY - closingLines.length * closingSize * 1.25;
    textBlock(ctx, closingLines, frame.x, closingTop, closingSize, theme.fg, 1.25);
    const n = slide.stats.length;
    const gridH = n ? (story ? n * m * 0.145 : m * 0.16) : 0;
    const gridTop = closingTop - m * 0.03 - gridH;
    if (n) statGrid(ctx, slide.stats, { x: frame.x, y: gridTop, w: frame.w, h: gridH }, story ? 1 : n, m, theme, fonts, m * (story ? 0.09 : 0.07));
    hero(ctx, slide.hero, { x: frame.x, y, w: frame.w, h: gridTop - y - m * 0.015 }, m, theme, fonts, m * (story ? 0.3 : 0.22));
    return;
  }
  if (slide.kind === "cover") {
    const area = wide
      ? { x: frame.x + frame.w * 0.56, y: frame.y + m * 0.11, w: frame.w * 0.44, h: footY - frame.y - m * 0.11 }
      : { x: frame.x, y, w: frame.w, h: footY - y };
    hero(ctx, slide.hero, area, m, theme, fonts, m * (size === "story" ? 0.3 : 0.24));
    font(ctx, 600, m * 0.028, fonts.body);
    ctx.fillStyle = theme.accent;
    ctx.textAlign = "right";
    ctx.textBaseline = "alphabetic";
    ctx.fillText("Swipe →", frame.x + frame.w, footY);
    return;
  }
  if (slide.kind === "group") {
    const cols = wide ? Math.min(slide.stats.length, 2) : size === "square" && slide.stats.length === 4 ? 2 : 1;
    const area = wide
      ? { x: frame.x + frame.w * 0.4, y: frame.y + m * 0.11, w: frame.w * 0.6, h: footY - frame.y - m * 0.11 }
      : { x: frame.x, y, w: frame.w, h: footY - y };
    statGrid(ctx, slide.stats, area, cols, m, theme, fonts, m * (size === "story" ? 0.14 : 0.11));
    return;
  }
  const closingSize = m * 0.04;
  const closing = fitWrap(ctx, slide.closing, frame.w, closingSize, 3, 600, fonts.body, m * 0.028);
  y = textBlock(ctx, closing.lines, frame.x, y, closing.size, theme.accent, 1.2) + m * 0.05;
  font(ctx, 500, m * 0.03, fonts.body);
  const cta = wrap(ctx, `Order or book with us at ${meta.brand.url}`, frame.w, 3);
  textBlock(ctx, cta, frame.x, Math.min(y, footY - cta.length * m * 0.03 * 1.3), m * 0.03, theme.muted, 1.3);
}

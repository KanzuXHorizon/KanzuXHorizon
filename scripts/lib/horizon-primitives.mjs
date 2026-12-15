import { FONT_SANS, FONT_SERIF } from "./design-tokens.mjs";

export function escapeXml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export function escapeMarkdown(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("\\", "\\\\")
    .replaceAll("*", "\\*")
    .replaceAll("_", "\\_")
    .replaceAll("`", "\\`")
    .replaceAll("[", "\\[")
    .replaceAll("]", "\\]")
    .replace(/\s+/g, " ")
    .trim();
}

export function formatNumber(value, maximumFractionDigits = 0) {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat("en-US", { maximumFractionDigits }).format(safe);
}

export function truncate(value, length = 28) {
  const text = String(value);
  return text.length > length ? `${text.slice(0, length - 1)}…` : text;
}

export function createRandom(seed = 1) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function heatLevel(count) {
  if (!Number.isFinite(count) || count <= 0) return 0;
  if (count <= 3) return 1;
  if (count <= 9) return 2;
  if (count <= 19) return 3;
  return 4;
}

// Deterministic decorative star field. Avoids text and eclipse regions.
export function starField({
  palette,
  seed = 20261215,
  count = 36,
  width,
  height,
  regions = [],
  circles = [],
  maxOpacity = 0.55,
  twinkleRatio = 0.45,
}) {
  const random = createRandom(seed);
  const stars = [];
  let attempts = 0;
  while (stars.length < count && attempts < count * 8) {
    attempts += 1;
    const x = random() * width;
    const y = random() * height;
    const blocked =
      regions.some(
        (region) =>
          x > region.x0 &&
          x < region.x1 &&
          y > region.y0 &&
          y < region.y1,
      ) ||
      circles.some(
        (circle) =>
          Math.hypot(x - circle.cx, y - circle.cy) < circle.r,
      );
    if (blocked) continue;

    const radius = 0.45 + random() * 0.95;
    const opacity = 0.18 + random() * (maxOpacity - 0.18);
    const twinkle = random() < twinkleRatio;
    const delay = (-random() * 24).toFixed(2);
    const duration = (14 + random() * 14).toFixed(1);
    stars.push(
      `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${radius.toFixed(2)}" fill="${palette.star}" fill-opacity="${opacity.toFixed(2)}"${
        twinkle
          ? ` class="star" style="animation-delay:${delay}s;animation-duration:${duration}s"`
          : ""
      }/>`,
    );
  }
  return stars.join("");
}

export function defineAssets(palette, extraCss = "") {
  return `text{font-family:${FONT_SANS}} .serif{font-family:${FONT_SERIF}} .mono{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,'Liberation Mono',monospace} .breathe{animation:breathe 18s ease-in-out infinite} .star{animation:twinkle 20s ease-in-out infinite} .orbit{transform-box:view-box;animation:orbit 48s linear infinite} .counter-orbit{transform-box:view-box;animation:orbit-reverse 70s linear infinite} .shimmer{animation:shimmer 24s ease-in-out infinite} .node{animation:twinkle 24s ease-in-out infinite} .peak{animation:peak 12s ease-in-out infinite} .seal-star{animation:starPulse 9s ease-in-out infinite} .seal-rotate{transform-box:view-box;animation:orbit 90s linear infinite} .seal-counter{transform-box:view-box;animation:orbit-reverse 130s linear infinite} .seal-orbit{transform-box:view-box;animation:orbit 26s linear infinite} .seal-orbit-reverse{transform-box:view-box;animation:orbit-reverse 36s linear infinite} .flow{stroke-dasharray:30 177.3;animation:dashflow 8s linear infinite} .shooting{animation:shoot 26s linear infinite} .corona-in{animation:corona-in 2.8s cubic-bezier(.22,.8,.25,1) both} @keyframes breathe{0%,100%{opacity:.55}50%{opacity:1}} @keyframes twinkle{0%,100%{opacity:.28}50%{opacity:1}} @keyframes orbit{to{transform:rotate(360deg)}} @keyframes orbit-reverse{to{transform:rotate(-360deg)}} @keyframes shimmer{0%,100%{opacity:.35}50%{opacity:.7}} @keyframes peak{0%,100%{opacity:.72}50%{opacity:1}} @keyframes starPulse{0%,100%{opacity:.6}50%{opacity:1}} @keyframes dashflow{to{stroke-dashoffset:-207.3}} @keyframes shoot{0%,80%{transform:translate(0,0);opacity:0}82%{opacity:.7}92%{opacity:.35}96%,100%{transform:translate(340px,120px);opacity:0}} @keyframes corona-in{from{opacity:.35;transform:scale(.965)}to{opacity:1;transform:scale(1)}} @media (prefers-reduced-motion:reduce){.breathe,.star,.orbit,.counter-orbit,.shimmer,.node,.peak,.seal-star,.seal-rotate,.seal-counter,.seal-orbit,.seal-orbit-reverse,.flow,.shooting,.corona-in{animation:none!important;opacity:1}} ${extraCss}`;
}

// Original Shinryu astral dragon seal: an ouroboros dragon coiled around a
// solar eclipse and an eight-pointed star. Built only from vector strokes.
export function dragonSealMarkup({ palette, cx, cy, scale = 1 }) {
  const bodyArc = "M11.6 -30.9A33 33 0 1 1 -12.4 -30.6";
  const spikes = [];
  for (let angle = -55; angle <= 250; angle += 22.5) {
    const normalized = ((angle % 360) + 360) % 360;
    if (normalized > 286 && normalized < 322) continue;
    const a = (angle * Math.PI) / 180;
    const half = (4.4 * Math.PI) / 180;
    const baseInner = 35.6;
    const baseOuter = 36.8;
    const tip = 41.2;
    const p = (radius, offset) =>
      `${(Math.cos(a + offset) * radius).toFixed(2)} ${(Math.sin(a + offset) * radius).toFixed(2)}`;
    spikes.push(
      `<path d="M${p(baseInner, -half)}L${p(tip, 0)}L${p(baseOuter, half)}Z" fill="${palette.champagne}" fill-opacity=".55"/>`,
    );
  }
  const ticks = [];
  for (let index = 0; index < 24; index += 1) {
    const a = (index / 24) * Math.PI * 2;
    const inner = index % 6 === 0 ? 55 : 58;
    ticks.push(
      `<path d="M${(Math.cos(a) * inner).toFixed(2)} ${(Math.sin(a) * inner).toFixed(2)}L${(Math.cos(a) * 60).toFixed(2)} ${(Math.sin(a) * 60).toFixed(2)}" stroke="${palette.champagne}" stroke-opacity="${index % 6 === 0 ? 0.55 : 0.28}" stroke-width="${index % 6 === 0 ? 1 : 0.7}"/>`,
    );
  }
  return `<g transform="translate(${cx} ${cy}) scale(${scale})">
  <circle cx="0" cy="0" r="56" fill="none" stroke="${palette.champagne}" stroke-opacity=".3" stroke-width=".9"/>
  <circle cx="0" cy="0" r="48" fill="none" stroke="${palette.muted}" stroke-opacity=".22" stroke-width=".7"/>
  <g class="seal-orbit" style="transform-origin:0px 0px"><circle cx="0" cy="-66" r="2.4" fill="${palette.champagne}"/></g>
  <g class="seal-orbit-reverse" style="transform-origin:0px 0px"><circle cx="0" cy="46" r="1.7" fill="${palette.ivory}" fill-opacity=".8"/></g>
  <g class="seal-rotate" style="transform-origin:0px 0px">${ticks.join("")}</g>
  <g class="seal-counter" style="transform-origin:0px 0px" opacity=".55">
    <circle cx="0" cy="0" r="52" fill="none" stroke="${palette.champagne}" stroke-width="1.2" stroke-dasharray="1 7" stroke-linecap="round"/>
  </g>
  ${spikes.join("")}
  <path d="${bodyArc}" fill="none" stroke="${palette.ivory}" stroke-width="6.4" stroke-linecap="round"/>
  <path d="${bodyArc}" fill="none" stroke="${palette.champagne}" stroke-width="1.1" stroke-opacity=".55" stroke-dasharray="2 5"/>
  <path d="${bodyArc}" fill="none" stroke="${palette.champagne}" stroke-width="2.4" stroke-linecap="round" class="flow"/>
  <path d="M11.6 -30.9C15 -31.2 18.4 -33.2 20.2 -36.6C18.8 -37.6 17 -37.2 15.6 -35.4C13.8 -33.4 12.4 -32.2 10.2 -31.6Z" fill="${palette.ivory}"/>
  <g>
    <path d="M-20 -35C-17 -43 -8 -47 2 -45L13 -41L7 -38C3 -35 -2 -33 -8 -32C-14 -31 -18 -32 -20 -35Z" fill="${palette.ivory}"/>
    <path d="M-4 -32C2 -30 8 -32 12.5 -36.5C8 -35 3.5 -34 -1 -35Z" fill="${palette.ivory}" fill-opacity=".82"/>
    <path d="M-16 -43C-19 -50 -24 -55 -31 -59M-22 -52C-24 -58 -28 -61 -34 -62M-18 -47C-22 -50 -26 -52 -30 -52" fill="none" stroke="${palette.ivory}" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M-9 -45C-10 -52 -14 -57 -17 -63M-13 -53C-15 -59 -14 -63 -12 -67" fill="none" stroke="${palette.champagne}" stroke-width="1.3" stroke-linecap="round"/>
    <path d="M10 -39C20 -48 29 -45 33 -36C35 -31 32 -28 29 -31" fill="none" stroke="${palette.champagne}" stroke-width="1.2" stroke-linecap="round" class="breathe"/>
    <path d="M8 -35C18 -31 26 -27 32 -29" fill="none" stroke="${palette.champagne}" stroke-width="1.1" stroke-linecap="round" stroke-opacity=".8"/>
    <path d="M-18 -36C-25 -38 -30 -35 -34 -30C-28 -32 -23 -31 -19 -33Z" fill="${palette.champagne}" fill-opacity=".78"/>
    <path d="M-18 -32C-26 -30 -31 -24 -33 -18C-28 -23 -22 -25 -18 -26Z" fill="${palette.champagne}" fill-opacity=".68"/>
    <path d="M-16 -29C-23 -26 -27 -20 -28 -14C-24 -19 -20 -22 -16 -23Z" fill="${palette.champagne}" fill-opacity=".58"/>
    <path d="M-9 -42L-7.6 -39.4L-5 -38.4L-7.6 -37.4L-9 -34.8L-10.4 -37.4L-13 -38.4L-10.4 -39.4Z" fill="${palette.champagne}"/>
    <circle cx="-2.5" cy="-40" r="1.7" fill="${palette.champagne}" class="breathe"/>
    <path d="M-5.4 -40.6Q-2.6 -43.2 0.4 -40.4" fill="none" stroke="${palette.disc}" stroke-width=".7" stroke-linecap="round"/>
    <circle cx="9.2" cy="-41.2" r=".7" fill="${palette.champagne}"/>
  </g>
  <g>
    <circle cx="0" cy="0" r="23" fill="url(#corona)" class="breathe"/>
    <path d="M0 -24L2.8 -2.8L17 0L2.8 2.8L0 24L-2.8 2.8L-17 0L-2.8 -2.8Z" fill="${palette.ivory}" fill-opacity=".9" class="seal-star"/>
    <path d="M0 -14L1.7 -1.7L10 0L1.7 1.7L0 14L-1.7 1.7L-10 0L-1.7 -1.7Z" fill="${palette.champagne}" fill-opacity=".8" transform="rotate(45)" class="seal-star"/>
    <circle cx="0" cy="0" r="8.4" fill="${palette.disc}" stroke="${palette.champagne}" stroke-width="1" stroke-opacity=".9"/>
    <circle cx="0" cy="0" r="1.5" fill="${palette.champagne}"/>
  </g>
  <g fill="${palette.champagne}" opacity=".7">
    <circle cx="-45" cy="-37" r="1.2"/>
    <circle cx="46" cy="-34" r="1"/>
    <circle cx="-47" cy="36" r=".9"/>
    <circle cx="45" cy="38" r="1.1"/>
  </g>
</g>`;
}

export function svgOpen({
  width,
  height,
  title,
  description,
}) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="title desc">
<title id="title">${escapeXml(title)}</title>
<desc id="desc">${escapeXml(description)}</desc>`;
}

export function backgroundDefs(palette, id = "background") {
  return `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${palette.background}"/><stop offset=".62" stop-color="${palette.backgroundSoft}"/><stop offset="1" stop-color="${palette.background}"/></linearGradient>
<radialGradient id="corona" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${palette.glow}" stop-opacity=".34"/><stop offset=".55" stop-color="${palette.glow}" stop-opacity=".12"/><stop offset="1" stop-color="${palette.glow}" stop-opacity="0"/></radialGradient>`;
}

export function eclipseMarkup({
  palette,
  cx,
  cy,
  radius,
  orbitA = radius * 2.3,
  orbitB = radius * 2.75,
  idPrefix = "eclipse",
}) {
  const r = radius;
  return `<g>
  <circle cx="${cx}" cy="${cy}" r="${(r * 1.95).toFixed(1)}" fill="url(#corona)" class="breathe corona-in"/>
  <g opacity=".6">
    <ellipse cx="${cx}" cy="${cy}" rx="${orbitA.toFixed(1)}" ry="${(orbitA * 0.31).toFixed(1)}" fill="none" stroke="${palette.muted}" stroke-opacity=".28" stroke-width=".9" transform="rotate(-17 ${cx} ${cy})"/>
    <ellipse cx="${cx}" cy="${cy}" rx="${orbitB.toFixed(1)}" ry="${(orbitB * 0.34).toFixed(1)}" fill="none" stroke="${palette.champagne}" stroke-opacity=".22" stroke-width=".9" transform="rotate(19 ${cx} ${cy})"/>
  </g>
  <g class="orbit" style="transform-origin:${cx}px ${cy}px">
    <circle cx="${(cx + orbitA).toFixed(1)}" cy="${cy}" r="${(r * 0.05).toFixed(1)}" fill="${palette.champagne}"/>
  </g>
  <g class="counter-orbit" style="transform-origin:${cx}px ${cy}px">
    <circle cx="${(cx - orbitB).toFixed(1)}" cy="${cy}" r="${(r * 0.035).toFixed(1)}" fill="${palette.ivory}" fill-opacity=".75"/>
  </g>
  <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${palette.champagne}" stroke-width="${(r * 0.032).toFixed(2)}" opacity=".9"/>
  <circle cx="${cx}" cy="${cy}" r="${(r * 1.13).toFixed(1)}" fill="none" stroke="${palette.champagne}" stroke-opacity=".32" stroke-width=".8"/>
  <circle cx="${cx}" cy="${cy}" r="${(r * 1.27).toFixed(1)}" fill="none" stroke="${palette.muted}" stroke-opacity=".18" stroke-width=".7"/>
  <circle cx="${cx}" cy="${cy}" r="${r * 0.985}" fill="${palette.disc}"/>
  <path d="M ${(cx - r * 0.72).toFixed(1)} ${(cy - r * 0.3).toFixed(1)} A ${(r * 0.94).toFixed(1)} ${(r * 0.94).toFixed(1)} 0 0 1 ${(cx + r * 0.55).toFixed(1)} ${(cy - r * 0.72).toFixed(1)}" fill="none" stroke="${palette.ivory}" stroke-opacity=".16" stroke-width="1" stroke-linecap="round"/>
  <g fill="${palette.champagne}" opacity=".8">
    <path d="M ${cx} ${(cy - r - 16).toFixed(1)} l 1.5 4.5 4.5 1.5 -4.5 1.5 -1.5 4.5 -1.5 -4.5 -4.5 -1.5 4.5 -1.5z"/>
    <circle cx="${(cx + r + 22).toFixed(1)}" cy="${(cy - r * 0.45).toFixed(1)}" r="1.2"/>
    <circle cx="${(cx - r - 28).toFixed(1)}" cy="${(cy + r * 0.3).toFixed(1)}" r="1"/>
  </g>
</g>`;
}

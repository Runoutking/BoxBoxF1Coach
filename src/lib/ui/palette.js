// ─── PALETTE ────────────────────────────────────────────────────────────────
// Every colour the UI names, once per mode. tokens.js turns each key into
// `var(--key, <dark value>)`, and skins.js writes the light values (plus the
// team's own colours) onto <html>. Pure data, no DOM, so tests/theme.test.mjs
// can check the contrast of every team in both modes.
//
// Data colours (driven cyan, reference purple, gains green …) are the same for
// every TEAM but not for every MODE: the dark-mode values are bright pastels that
// all but vanish on white, so light mode carries a darker shade of the same hue.

export const DARK = {
  // Surfaces
  bg: "#0b0e14", glow: "#131a2b", surface: "#11151d", inset: "#0d1119", modal: "#0e121b", elevated: "#16243f",
  // Borders. `ctl` outlines a control (3:1 on every surface), `track` is an empty bar.
  line: "#2a3242", "border-input": "#2f384b", "border-strong": "#3a445b", "border-modal": "#333b4d",
  ctl: "#858C9B", track: "rgba(255,255,255,.25)",
  // Text, strongest to weakest. `faintest` is for disabled / absent values only.
  text: "#ffffff", "text-hi": "#e8ecf5", "text-body": "#d6dbe8", "text-body2": "#cfd6e6", "text-mid": "#b9c1cf",
  "text-muted": "#aab2c2", "text-dim": "#9aa3b5", "text-faint": "#8f98ab", "text-faintest": "#6b7488",
  // Data colours
  purple: "#b45bff", cyan: "#34c8ff", teal: "#2dd4bf", yellow: "#FFC400", ersYellow: "#FFD43B",
  red: "#ff4d5e", liveRed: "#e2483a", green: "#2ED573", orange: "#FF8A3D", pink: "#ff6ad5",
  ref: "#ffffff",        // the reference lap / throttle trace: "white" on dark
  "on-data": "#06120a",  // text on a solid data-colour fill
  // Tinted panels: a readable text shade, a background and a border per meaning
  "purple-hi": "#c39bff", "purple-bg": "#1a1230", "purple-line": "#3d2e6b",
  "red-hi": "#ff7d89", "red-bg": "#2a1113", "red-line": "#5e2a3a",
  "yellow-bg": "#2a1f08", "yellow-line": "#6b5410",
  "orange-bg": "#3a2400", "orange-line": "#6b4310",
  "green-bg": "#0f2418", "green-line": "#1f5a3a",
  info: "#7ea6e6", "info-bg": "rgba(68,145,210,.18)", "info-line": "rgba(68,145,210,.5)",
  // Overlays
  pop: "#0f1420", glass: "rgba(8,11,18,.85)", veil: "rgba(255,255,255,.06)", "veil-on": "rgba(255,255,255,.14)",
  cursor: "rgba(255,255,255,.4)", scroll: "#3a4559",
  // Track map. The road itself is asphalt in BOTH modes, so the lines and zone
  // colours drawn on it never have to change.
  "map-in": "#131a26", "map-out": "#0a0d14", "map-edge": "#3a445c", "map-dot": "#5b6b8c",
};

export const LIGHT = {
  bg: "#ECEEF1", glow: "#E2E6EC", surface: "#FFFFFF", inset: "#F4F5F7", modal: "#FFFFFF", elevated: "#E4ECF8",
  line: "#D3D7DE", "border-input": "#BCC2CD", "border-strong": "#AAB1BE", "border-modal": "#C6CBD4",
  ctl: "#737A88", track: "#C6CBD4",
  text: "#13161B", "text-hi": "#13161B", "text-body": "#252A33", "text-body2": "#2B313B", "text-mid": "#3A414D",
  "text-muted": "#454B57", "text-dim": "#4F5664", "text-faint": "#596070", "text-faintest": "#7C8493",
  purple: "#7A22C9", cyan: "#00658F", teal: "#0B6B61", yellow: "#815200", ersYellow: "#755700",
  red: "#B81C30", liveRed: "#B3301F", green: "#0B7038", orange: "#9C4300", pink: "#A8197E",
  ref: "#13161B", "on-data": "#FFFFFF",
  "purple-hi": "#6A1DB0", "purple-bg": "#F4EDFC", "purple-line": "#CDB5EA",
  "red-hi": "#B81C30", "red-bg": "#FDECEE", "red-line": "#E9AEB6",
  "yellow-bg": "#FFF6DD", "yellow-line": "#DDBF6E",
  "orange-bg": "#FFF1E4", "orange-line": "#E5B78E",
  "green-bg": "#E6F6EC", "green-line": "#9BD3B0",
  info: "#24549B", "info-bg": "#E3EFFA", "info-line": "#9CC2E4",
  pop: "#FFFFFF", glass: "rgba(255,255,255,.9)", veil: "rgba(19,22,27,.05)", "veil-on": "rgba(19,22,27,.12)",
  cursor: "rgba(19,22,27,.45)", scroll: "#A3ABB9",
  "map-in": "#F7F8FA", "map-out": "#E3E7ED", "map-edge": "#8D97AB", "map-dot": "#5b6b8c",
};

// What a dark scene inside a light app must take back: the palette plus the team's
// accents (skins.js writes them, tokens.js's DARK_SCENE reads them).
export const SCENE_KEYS = [...Object.keys(DARK), "cta", "on-cta", "rim", "mark", "edge", "ink", "accent", "on-accent"];

// ── Colour arithmetic ──
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

// Solid mix of `a` over `b`, `t` = share of a.
export function mix(a, b, t) {
  const [x, y] = [rgb(a), rgb(b)];
  return "#" + x.map((v, i) => Math.round(v * t + y[i] * (1 - t)).toString(16).padStart(2, "0")).join("");
}

export const rgba = (hex, a) => `rgba(${rgb(hex).join(",")},${a})`;

const lum = (hex) => {
  const [r, g, b] = rgb(hex).map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

// WCAG contrast ratio of two #rrggbb colours.
export function contrast(a, b) {
  const [hi, lo] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (hi + 0.05) / (lo + 0.05);
}

// Black or white text for a solid fill the app doesn't choose (a driver's livery).
export function onColor(hex) {
  if (!/^#[0-9a-f]{6}$/i.test(hex || "")) return "#ffffff";
  return contrast("#ffffff", hex) >= 4.5 ? "#ffffff" : "#10131a";
}

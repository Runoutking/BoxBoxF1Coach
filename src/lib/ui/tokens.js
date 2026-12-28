// ─── COCKPIT DESIGN TOKENS ─────────────────────────────────────────────────
// Single source of truth for the redesigned GUI's palette, fonts and a handful
// of shared style helpers. The handoff (F1 Coach Cockpit.dc.html) hardcodes hex
// throughout; centralising them here keeps the screen components DRY instead of
// re-typing colours in five files. index.html mirrors the structural subset as
// CSS variables for any leftover var()-based markup.
//
// ── Teams and modes ─────────────────────────────────────────────────────────
// Every token resolves to `var(--token, <dark default>)` rather than a literal.
// applyTheme (./skins.js) writes the active team + light/dark values onto <html>,
// so every screen that reads C recolours live, with no per-component edits. The
// values themselves live in ./palette.js.
//
// Because they are var() strings they can NOT take a hex alpha suffix
// (`${C.red}44` is broken CSS) — use `alpha(C.red, 27)` — and they mean nothing
// to a canvas or three.js, which must be given a literal.
//
// Which team colour to use:
//   cta / onCta / rim   a filled button: the EXACT team colour, its text, its edge
//   mark / edge         a slider or switch fill, and an outline that must be seen
//   ink                 accent-coloured TEXT (a shade that is readable as text)
//   accent (= blue)     decorative bars and borders

import { DARK, SCENE_KEYS, onColor } from "./palette.js";

export { onColor };

const t = (key) => `var(--${key}, ${DARK[key]})`;

export const C = {
  // Surfaces
  bg:          t("bg"),
  bgRadial:    `radial-gradient(140% 100% at 80% -10%, ${t("glow")} 0%, ${t("bg")} 55%)`,
  surface:     t("surface"),   // primary card
  inset:       t("inset"),     // nested tile / well / input
  modal:       t("modal"),     // overlay cards
  elevated:    t("elevated"),  // active / selected (accent-tinted)

  // Borders
  line:        t("line"),      // hairline card border
  borderInput: t("border-input"),
  borderStrong:t("border-strong"),
  borderModal: t("border-modal"),
  ctl:         t("ctl"),       // outline of a control
  track:       t("track"),     // empty part of a bar or slider

  // Team colours
  cta:         "var(--cta, #3671C6)",
  onCta:       "var(--on-cta, #ffffff)",
  rim:         "var(--rim, #3671C6)",
  mark:        "var(--mark, #5C95E6)",
  edge:        "var(--edge, #5C95E6)",
  ink:         "var(--ink, #8DB8F5)",
  blue:        "var(--accent, #3671C6)",   // legacy name for `accent`
  accent:      "var(--accent, #3671C6)",
  onAccent:    "var(--on-accent, #ffffff)",
  accentGlow:  "var(--accent-glow, rgba(54,113,198,.33))",
  accent0d:    "var(--accent-0d, rgba(54,113,198,.05))",
  accent1f:    "var(--accent-1f, rgba(54,113,198,.12))",
  accent33:    "var(--accent-33, rgba(54,113,198,.20))",
  accent44:    "var(--accent-44, rgba(54,113,198,.27))",
  accent55:    "var(--accent-55, rgba(54,113,198,.33))",

  // Data colours — the same for every team, one shade per mode
  purple:      t("purple"),    // reference lap, gear, ideal lap, Coach
  cyan:        t("cyan"),      // driven lap
  teal:        t("teal"),      // speed metric
  yellow:      t("yellow"),    // best lap times, gains, warnings
  ersYellow:   t("ersYellow"), // ERS battery / used
  red:         t("red"),       // brake / alert / ERS mode
  liveRed:     t("liveRed"),   // live session dot
  green:       t("green"),     // status dots, gains
  orange:      t("orange"),    // throttle channel (coach log)
  pink:        t("pink"),      // front-grip channel
  ref:         t("ref"),       // reference lap / throttle: white on dark, black on light
  onData:      t("on-data"),   // text on a solid data-colour fill

  // Tinted panels, per meaning
  purpleHi: t("purple-hi"), purpleBg: t("purple-bg"), purpleLine: t("purple-line"),
  redHi:    t("red-hi"),    redBg:    t("red-bg"),    redLine:    t("red-line"),
  yellowBg: t("yellow-bg"), yellowLine: t("yellow-line"),
  orangeBg: t("orange-bg"), orangeLine: t("orange-line"),
  greenBg:  t("green-bg"),  greenLine:  t("green-line"),
  info:     t("info"),      infoBg:   t("info-bg"),   infoLine:   t("info-line"),

  // Overlays
  pop: t("pop"), glass: t("glass"), veil: t("veil"), veilOn: t("veil-on"), cursor: t("cursor"),

  // Text
  text:        t("text"),
  textHi:      t("text-hi"),
  textBody:    t("text-body"),
  textBody2:   t("text-body2"),
  textMid:     t("text-mid"),
  textMuted:   t("text-muted"),
  textDim:     t("text-dim"),
  textFaint:   t("text-faint"),
  textFaintest:t("text-faintest"),
};

// `color` at `pct` percent opacity. Takes a var() token, which a hex suffix can't.
export const alpha = (color, pct) => `color-mix(in srgb, ${color} ${pct}%, transparent)`;

// A fixed data colour (a tyre compound) used as TEXT. The compounds are the sport's
// own colours, the same in both modes, and yellow or white text can't be read on
// white: light mode pulls them toward the text colour, dark leaves them alone.
export const dataInk = (color) => `color-mix(in srgb, ${color} var(--data-ink, 100%), var(--text, #ffffff))`;

// Spread onto a subtree that is a dark SCENE whatever the mode (the T-Cam and 3D
// views, drawn on a canvas in literal colours), so the controls laid over it use
// the dark palette with it.
export const DARK_SCENE = {
  ...Object.fromEntries(SCENE_KEYS.map((k) => [`--${k}`, DARK[k] ? `var(--scene-${k}, ${DARK[k]})` : `var(--scene-${k})`])),
  color: DARK.text, colorScheme: "dark",
};

// Driver livery swatches offered at sign-up (handoff signupColors).
export const LIVERY_COLORS = ["#3671C6", "#b45bff", "#2ED573", "#FFC400", "#ff4d5e", "#2dd4bf"];

export const FONT = {
  ui:   "'Archivo', system-ui, sans-serif",
  mono: "'JetBrains Mono', monospace",
  cond: "'Saira Condensed', sans-serif",
};

// ─── Shared style helpers ───────────────────────────────────────────────────
// Small objects spread into inline styles. Keep these minimal — screens compose
// them with their own layout props.

export const card = {
  background: C.surface,
  border: `1px solid ${C.line}`,
  borderRadius: 12,
  padding: "16px 18px",
};

export const inset = {
  background: C.inset,
  border: `1px solid ${C.line}`,
  borderRadius: 9,
};

// Uppercase letter-spaced eyebrow label used above most sections.
export const eyebrow = {
  fontSize: 10,
  letterSpacing: 2,
  color: C.textMuted,
  textTransform: "uppercase",
  fontWeight: 600,
};

// Monospace numeric readout base (size/weight/colour set by caller).
export const mono = { fontFamily: FONT.mono, fontWeight: 800 };

// 5×42 rounded accent bar that leads every screen's top-bar title.
export const accentBar = (color = C.blue, h = 42) => ({
  width: 5, height: h, borderRadius: 3, background: color, flex: "none",
});

// Status dot (optionally glowing / blinking).
export const dot = (color, { glow = true, blink = false } = {}) => ({
  width: 7, height: 7, borderRadius: "50%", background: color,
  boxShadow: glow ? `0 0 8px ${color}` : "none",
  animation: blink ? "blink 1.6s infinite" : "none",
});

// Format a signed delta in seconds, e.g. +0.198 / −0.005 (true minus sign).
export const fmtDelta = (v) =>
  (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(3);

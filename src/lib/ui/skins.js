// ─── TEAM SKINS ─────────────────────────────────────────────────────────────
// Per-team CSS custom-property maps, the light/dark switch and the Settings
// picker metadata. applyTheme swaps the active map onto the document root; every
// screen reads these through the var()-backed tokens in ./tokens.js, so the whole
// app recolours live with no per-component work.
//
// THEMES are the DARK surfaces and decoration of each team. TEAM_COLORS are the
// accents, per mode. Light mode shares one neutral set of surfaces (LIGHT in
// ./palette.js) across every team: the team shows in the buttons, not the paper.
//
// Data colours (sector purple/green/yellow, driven cyan, deltas, trace channels)
// are never set per team — they carry meaning.

import { DARK, LIGHT, SCENE_KEYS, mix, rgba } from "./palette.js";

// cta/on = the exact team call-to-action pair, identical in both modes.
// dark/light = [mark, edge, ink]: slider + switch fill, visible outline, accent
// text. Edge and ink move to a lighter or darker shade where the exact colour
// would be hard to see (tests/theme.test.mjs holds the contrast).
// rim = true outlines the button in dark mode, for colours close to the surface.
export const TEAM_COLORS = {
  default:     { cta: "#3671C6", on: "#FFFFFF", dark: ["#5C95E6", "#5C95E6", "#8DB8F5"], light: ["#3671C6", "#24549B", "#24549B"] },
  anthra:      { cta: "#FF8700", on: "#120A02", dark: ["#FF8700", "#FF8700", "#FFA13D"], light: ["#FF8700", "#8F4300", "#8F4300"] },
  ferrari:     { cta: "#A6051A", on: "#FFFFFF", dark: ["#E5354A", "#E5354A", "#FF8290"], light: ["#A6051A", "#A6051A", "#A6051A"], rim: true },
  mercedes:    { cta: "#00A19C", on: "#021413", dark: ["#00A19C", "#00A19C", "#35CFC9"], light: ["#00A19C", "#00605D", "#00605D"] },
  redbull:     { cta: "#223971", on: "#FFC906", dark: ["#FFC906", "#FFC906", "#FFC906"], light: ["#223971", "#223971", "#223971"], rim: true },
  wrl:         { cta: "#4FA82E", on: "#08160A", dark: ["#4FA82E", "#4FA82E", "#83D166"], light: ["#4FA82E", "#2A6315", "#2A6315"] },
  shitkickers: { cta: "#72388C", on: "#F2CB60", dark: ["#F2CB60", "#F2CB60", "#F2CB60"], light: ["#72388C", "#72388C", "#72388C"], rim: true },
};

export const THEMES = {
  default: {},

  // McLaren — warm anthracite base (graphite & papaya).
  anthra: {
    "--bg": "#16130f", "--glow": "#2a2115", "--surface": "#201b15", "--inset": "#181410", "--modal": "#1b1610", "--line": "#3d3327",
    "--hero-border": "#4a3720", "--elevated": "#33240f", "--border-modal": "#3a3024",
    "--accent": "#FF8700", "--on-accent": "#120a02", "--accent-glow": "#FF870066", "--accent-1": "#FF8700", "--accent-2": "#47C7FC",
    "--accent-1f": "rgba(255,135,0,.14)", "--accent-33": "rgba(255,135,0,.22)", "--accent-0d": "rgba(255,135,0,.06)",
    "--accent-44": "rgba(255,135,0,.30)", "--accent-55": "rgba(255,135,0,.42)", "--pb-border": "#5a3810",
    "--num-italic": "italic", "--r-lg": "8px", "--r-md": "8px", "--r-sm": "6px",
    "--stat-1": "#FF8000", "--stat-2": "#47C7FC", "--stat-3": "#FFFFFF",
    "--cat-1": "#47C7FC", "--cat-2": "#FFFFFF",
    "--tex-hero": "repeating-linear-gradient(45deg, rgba(255,190,120,.03) 0 3px, transparent 3px 6px), repeating-linear-gradient(-45deg, rgba(255,190,120,.025) 0 3px, transparent 3px 6px)",
  },

  // Scuderia Ferrari 2022 livery — A6051A red / FFEB00 yellow / FFFFFF white / 111111 black.
  ferrari: {
    "--bg": "#0b0909", "--glow": "#280709", "--surface": "#171313", "--inset": "#100c0c", "--modal": "#130f0f", "--line": "#372727",
    "--hero-border": "#4a1015", "--elevated": "#240a0d", "--border-modal": "#281c1c",
    "--accent": "#A6051A", "--on-accent": "#ffffff", "--accent-glow": "#A6051A66", "--accent-1": "#A6051A", "--accent-2": "#FFEB00",
    "--accent-1f": "rgba(166,5,26,.14)", "--accent-33": "rgba(166,5,26,.22)", "--accent-0d": "rgba(166,5,26,.06)",
    "--accent-44": "rgba(166,5,26,.32)", "--accent-55": "rgba(166,5,26,.45)", "--pb-border": "#4a0f14",
    "--num-italic": "italic", "--r-lg": "8px", "--r-md": "8px", "--r-sm": "6px",
    "--stat-1": "#E5354A", "--stat-2": "#FFEB00", "--stat-3": "#FFFFFF",
    "--badge-bg": "#FFEB00", "--badge-fg": "#111111", "--team-swatch": "#FFEB00", "--cat-1": "#E5354A", "--cat-2": "#FFEB00",
    "--tex-hero": "repeating-linear-gradient(45deg, rgba(255,235,0,.03) 0 3px, transparent 3px 6px), repeating-linear-gradient(-45deg, rgba(166,5,26,.05) 0 3px, transparent 3px 6px)",
  },

  // Mercedes-AMG Petronas 2022 livery — 00A19C teal / 80142B red / C6C6C6 silver / 111111 black.
  mercedes: {
    "--bg": "#0a0c0d", "--glow": "#08221f", "--surface": "#121617", "--inset": "#0c1011", "--modal": "#0f1314", "--line": "#2d3838",
    "--hero-border": "#0f4a44", "--elevated": "#0a2624", "--border-modal": "#222a2a",
    "--accent": "#00A19C", "--on-accent": "#042220", "--accent-glow": "#00A19C66", "--accent-1": "#00A19C", "--accent-2": "#C6C6C6",
    "--accent-1f": "rgba(0,161,156,.14)", "--accent-33": "rgba(0,161,156,.22)", "--accent-0d": "rgba(0,161,156,.06)",
    "--accent-44": "rgba(0,161,156,.32)", "--accent-55": "rgba(0,161,156,.45)", "--pb-border": "#0f4038",
    "--num-italic": "normal", "--r-lg": "8px", "--r-md": "8px", "--r-sm": "6px",
    "--stat-1": "#00A19C", "--stat-2": "#C6C6C6", "--stat-3": "#DB4B68",
    "--badge-bg": "#C6C6C6", "--badge-fg": "#111111", "--team-swatch": "#00A19C", "--cat-1": "#DB4B68", "--cat-2": "#C6C6C6",
    "--tex-hero": "repeating-linear-gradient(45deg, rgba(198,198,198,.03) 0 3px, transparent 3px 6px), repeating-linear-gradient(-45deg, rgba(0,161,156,.05) 0 3px, transparent 3px 6px)",
  },

  // Oracle Red Bull Racing 2022 (RB18) — 121F45 navy / 223971 blue / CC1E4A red / FFC906 yellow.
  redbull: {
    "--bg": "#0b1330", "--glow": "#1b2c60", "--surface": "#141f47", "--inset": "#0e1838", "--modal": "#111a3f", "--line": "#33437c",
    "--hero-border": "#33468a", "--elevated": "#1c2c60", "--border-modal": "#26346a",
    "--accent": "#CC1E4A", "--on-accent": "#ffffff", "--accent-glow": "#CC1E4A66", "--accent-1": "#CC1E4A", "--accent-2": "#FFC906",
    "--accent-1f": "rgba(204,30,74,.14)", "--accent-33": "rgba(204,30,74,.22)", "--accent-0d": "rgba(204,30,74,.06)",
    "--accent-44": "rgba(204,30,74,.32)", "--accent-55": "rgba(204,30,74,.45)", "--pb-border": "#47203a",
    "--num-italic": "italic", "--r-lg": "8px", "--r-md": "8px", "--r-sm": "6px",
    "--stat-1": "#F04C75", "--stat-2": "#FFC906", "--stat-3": "#6E8AE0",
    "--badge-bg": "#FFC906", "--badge-fg": "#111111", "--team-swatch": "#FFC906",
    "--cat-1": "#F04C75", "--cat-2": "#FFC906",
    "--tex-hero": "repeating-linear-gradient(45deg, rgba(255,201,6,.028) 0 3px, transparent 3px 6px), repeating-linear-gradient(-45deg, rgba(204,30,74,.05) 0 3px, transparent 3px 6px)",
  },

  // Wallaby Racing League (WRL) logo — 4FA82E racing-green / FFFFFF white / 0a0e08 near-black green.
  wrl: {
    "--bg": "#0a0e08", "--glow": "#12240c", "--surface": "#121711", "--inset": "#0c110a", "--modal": "#0f140d", "--line": "#2d3a2d",
    "--hero-border": "#1f4a1a", "--elevated": "#123210", "--border-modal": "#222a22",
    "--accent": "#4FA82E", "--on-accent": "#08160a", "--accent-glow": "#4FA82E66", "--accent-1": "#4FA82E", "--accent-2": "#FFFFFF",
    "--accent-1f": "rgba(79,168,46,.14)", "--accent-33": "rgba(79,168,46,.22)", "--accent-0d": "rgba(79,168,46,.06)",
    "--accent-44": "rgba(79,168,46,.32)", "--accent-55": "rgba(79,168,46,.45)", "--pb-border": "#1f4a1a",
    "--num-italic": "italic", "--r-lg": "8px", "--r-md": "8px", "--r-sm": "6px",
    "--stat-1": "#4FA82E", "--stat-2": "#FFFFFF", "--stat-3": "#8BD46A",
    "--badge-bg": "#4FA82E", "--badge-fg": "#08160a", "--team-swatch": "#4FA82E", "--cat-1": "#4FA82E", "--cat-2": "#FFFFFF",
    "--tex-hero": "repeating-linear-gradient(45deg, rgba(255,255,255,.03) 0 3px, transparent 3px 6px), repeating-linear-gradient(-45deg, rgba(79,168,46,.05) 0 3px, transparent 3px 6px)",
  },

  // Shit Kickers team poster — 72388C purple / F2CB60 gold / E49E59 sand / black linework.
  shitkickers: {
    "--bg": "#150a1c", "--glow": "#2e1140", "--surface": "#1d1226", "--inset": "#150d1e", "--modal": "#191022", "--line": "#443160",
    "--hero-border": "#5a2b7a", "--elevated": "#2a1240", "--border-modal": "#2e2140",
    "--accent": "#F2CB60", "--on-accent": "#1a0b26", "--accent-glow": "#F2CB6066", "--accent-1": "#F2CB60", "--accent-2": "#9B54C4",
    "--accent-1f": "rgba(242,203,96,.14)", "--accent-33": "rgba(242,203,96,.22)", "--accent-0d": "rgba(242,203,96,.06)",
    "--accent-44": "rgba(242,203,96,.32)", "--accent-55": "rgba(242,203,96,.45)", "--pb-border": "#6b501a",
    "--num-italic": "italic", "--r-lg": "8px", "--r-md": "8px", "--r-sm": "6px",
    "--stat-1": "#F2CB60", "--stat-2": "#9B54C4", "--stat-3": "#E49E59",
    "--badge-bg": "#F2CB60", "--badge-fg": "#1a0b26", "--team-swatch": "#9B54C4", "--cat-1": "#9B54C4", "--cat-2": "#F2CB60",
    "--tex-hero": "repeating-linear-gradient(45deg, rgba(242,203,96,.03) 0 3px, transparent 3px 6px), repeating-linear-gradient(-45deg, rgba(155,84,196,.06) 0 3px, transparent 3px 6px)",
  },
};

// Ordered list for the Settings picker; each tile is painted in the team's CTA.
export const SKINS = [
  { id: "default",  name: "Cockpit",        descriptor: "The default blue" },
  { id: "anthra",   name: "McLaren",        descriptor: "Papaya and graphite" },
  { id: "ferrari",  name: "Ferrari",        descriptor: "Rosso and carbon" },
  { id: "mercedes", name: "Mercedes",       descriptor: "Petronas teal and silver" },
  { id: "redbull",  name: "Red Bull",       descriptor: "Navy and yellow" },
  { id: "wrl",      name: "Wallaby Racing", descriptor: "Green, black and white" },
  { id: "shitkickers", name: "Shit Kickers", descriptor: "Purple, gold and sand" },
].map((s) => ({ ...s, cta: TEAM_COLORS[s.id].cta, on: TEAM_COLORS[s.id].on }));

export const SKIN_IDS = SKINS.map((s) => s.id);
export const DEFAULT_SKIN = "default";
export const isSkin = (id) => SKIN_IDS.includes(id);

// "auto" follows the operating system.
export const MODES = ["dark", "light", "auto"];
export const DEFAULT_MODE = "dark";
export const isMode = (m) => MODES.includes(m);

const LIGHT_QUERY = "(prefers-color-scheme: light)";
export const systemMode = () =>
  (typeof matchMedia === "function" && matchMedia(LIGHT_QUERY).matches ? "light" : "dark");
export const resolveMode = (mode) => (mode === "auto" ? systemMode() : mode === "light" ? "light" : "dark");

// Calls `fn` whenever the operating system switches. Returns the unsubscribe.
export function onSystemMode(fn) {
  if (typeof matchMedia !== "function") return () => {};
  const q = matchMedia(LIGHT_QUERY);
  q.addEventListener("change", fn);
  return () => q.removeEventListener("change", fn);
}

// A team's shape tokens (radii, italic numerals) hold in both modes; everything
// else in THEMES is a dark-mode colour.
const isShape = (k) => k.startsWith("--r-") || k === "--num-italic";

function modeVars(skinId, mode) {
  const id = isSkin(skinId) ? skinId : DEFAULT_SKIN;
  const team = TEAM_COLORS[id];
  const light = mode === "light";
  const [mark, edge, ink] = light ? team.light : team.dark;
  const base = Object.fromEntries(Object.entries(light ? LIGHT : DARK).map(([k, v]) => [`--${k}`, v]));
  const accents = {
    "--cta": team.cta, "--on-cta": team.on, "--rim": light || team.rim ? edge : team.cta,
    "--mark": mark, "--edge": edge, "--ink": ink,
  };
  if (!light) return { ...base, ...THEMES[id], ...accents };
  const shape = Object.fromEntries(Object.entries(THEMES[id]).filter(([k]) => isShape(k)));
  return {
    ...base, ...shape, ...accents, "--data-ink": "40%",
    "--glow": mix(team.cta, LIGHT.bg, 0.08), "--elevated": mix(team.cta, LIGHT.surface, 0.12),
    "--hero-border": mix(team.cta, LIGHT.line, 0.35), "--pb-border": LIGHT["purple-line"],
    "--accent": edge, "--on-accent": "#FFFFFF", "--accent-glow": rgba(team.cta, 0.25),
    "--accent-0d": rgba(team.cta, 0.05), "--accent-1f": rgba(team.cta, 0.12), "--accent-33": rgba(team.cta, 0.2),
    "--accent-44": rgba(team.cta, 0.27), "--accent-55": rgba(edge, 0.5),
    "--badge-bg": team.cta, "--badge-fg": team.on, "--team-swatch": team.cta,
    "--stat-1": edge, "--stat-2": LIGHT.cyan, "--stat-3": LIGHT.green,
    "--cat-1": LIGHT.cyan, "--cat-2": LIGHT.purple, "--cat-3": LIGHT.green,
  };
}

// The complete custom-property map for one team in one mode ("dark" | "light").
// The team's dark values ride along as `--scene-*` in both modes: tokens.js's
// DARK_SCENE points a subtree back at them.
export function themeVars(skinId, mode) {
  const dark = modeVars(skinId, "dark");
  return {
    ...(mode === "light" ? modeVars(skinId, "light") : dark),
    ...Object.fromEntries(SCENE_KEYS.map((k) => [`--scene-${k}`, dark[`--${k}`]]).filter(([, v]) => v)),
  };
}

// Every custom property any theme can set — cleared before applying a new one, so
// a sparse team (default has no --stat-*) never inherits a richer one's leftovers.
const ALL_TOKENS = [...new Set(SKIN_IDS.flatMap((id) =>
  ["dark", "light"].flatMap((m) => Object.keys(themeVars(id, m)))))];

// Put a team and mode onto `root` (<html> by default).
export function applyTheme(skinId, mode, root = document.documentElement) {
  if (!root) return;
  const resolved = resolveMode(mode);
  // Fade the recolour: index.html defines the colour transition under
  // `html.reskin` only, so live data-driven colour changes (deltas, gauges,
  // telemetry readouts) stay instant — the class is on solely for the swap.
  root.classList.add("reskin");
  for (const k of ALL_TOKENS) root.style.removeProperty(k);
  for (const [k, v] of Object.entries(themeVars(skinId, resolved))) root.style.setProperty(k, v);
  root.style.colorScheme = resolved;   // native selects, scrollbars, number spinners
  root.dataset.mode = resolved;
  clearTimeout(applyTheme._fade);
  applyTheme._fade = setTimeout(() => root.classList.remove("reskin"), 240);
}

// The saved choice, for main.jsx to apply BEFORE the first render — an effect
// runs after it, which showed a light-mode driver one dark frame at every launch.
export const SKIN_KEY = "f1coach.skin";
export const MODE_KEY = "f1coach.mode";
export function savedTheme() {
  try {
    const skin = localStorage.getItem(SKIN_KEY), mode = localStorage.getItem(MODE_KEY);
    return { skin: isSkin(skin) ? skin : DEFAULT_SKIN, mode: isMode(mode) ? mode : DEFAULT_MODE };
  } catch { return { skin: DEFAULT_SKIN, mode: DEFAULT_MODE }; }
}

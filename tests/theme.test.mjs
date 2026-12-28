// Every team, in both modes, has to be readable: this is the check that lets a
// team colour or a palette shade be changed without looking at 14 screens.

import "./setup.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { DARK, LIGHT, contrast, mix, onColor } from "../src/lib/ui/palette.js";
import { SKIN_IDS, TEAM_COLORS, isMode, resolveMode, themeVars } from "../src/lib/ui/skins.js";
import { C, DARK_SCENE, LIVERY_COLORS } from "../src/lib/ui/tokens.js";

const HEX = /^#[0-9a-f]{6}$/i;
const SURFACES = ["bg", "surface", "inset", "modal"];
const TEXT = ["text", "text-hi", "text-body", "text-body2", "text-mid", "text-muted", "text-dim", "text-faint", "ink",
  "purple-hi", "red-hi", "info", "cyan", "teal", "yellow", "ersYellow", "red", "green", "orange", "pink", "ref"];

const each = (fn) => {
  for (const id of SKIN_IDS) for (const mode of ["dark", "light"]) fn(themeVars(id, mode), `${id} ${mode}`);
};
const atLeast = (min, a, b, what) => {
  const r = contrast(a, b);
  assert.ok(r >= min, `${what}: ${a} on ${b} is ${r.toFixed(2)}:1, needs ${min}`);
};

test("text is readable on every surface, for every team in both modes", () => {
  each((v, name) => {
    for (const s of SURFACES) for (const t of TEXT) atLeast(4.5, v[`--${t}`], v[`--${s}`], `${name} ${t} on ${s}`);
  });
});

test("button text is readable, and buttons and controls can be told from the page", () => {
  each((v, name) => {
    atLeast(4.5, v["--on-cta"], v["--cta"], `${name} button text`);
    for (const s of ["bg", "surface", "inset"]) {
      for (const k of ["edge", "ctl"]) atLeast(3, v[`--${k}`], v[`--${s}`], `${name} ${k} on ${s}`);
    }
  });
});

test("tinted panels keep their own text readable", () => {
  each((v, name) => {
    const pairs = [["purple-hi", "purple-bg"], ["red-hi", "red-bg"], ["yellow", "yellow-bg"], ["orange", "orange-bg"], ["green", "green-bg"], ["text", "elevated"]];
    for (const [t, b] of pairs) atLeast(4.5, v[`--${t}`], v[`--${b}`], `${name} ${t} on ${b}`);
    for (const d of ["cyan", "green", "yellow", "red"]) atLeast(4.5, v["--on-data"], v[`--${d}`], `${name} text on a ${d} fill`);
  });
});

test("both palettes name the same tokens", () => {
  assert.deepEqual(Object.keys(LIGHT).sort(), Object.keys(DARK).sort());
});

test("every token a screen reads is set by every theme", () => {
  const read = [...new Set(Object.values(C).join(" ").match(/--[\w-]+/g))];
  each((v, name) => {
    // The default team's dark accents fall back to the values in tokens.js.
    const missing = read.filter((k) => !(k in v) && !(name === "default dark" && /^--(on-)?accent/.test(k)));
    assert.deepEqual(missing, [], name);
  });
});

test("a dark scene inside a light app gets the team's dark values back", () => {
  for (const id of SKIN_IDS) {
    const light = themeVars(id, "light"), dark = themeVars(id, "dark");
    assert.equal(light["--scene-bg"], dark["--bg"]);
    assert.equal(light["--scene-ink"], dark["--ink"]);
  }
  assert.match(DARK_SCENE["--text"], /--scene-text/);
});

test("team buttons are the exact team colour in both modes", () => {
  for (const id of SKIN_IDS) for (const m of ["dark", "light"]) assert.equal(themeVars(id, m)["--cta"], TEAM_COLORS[id].cta);
});

test("an unknown team or mode falls back instead of leaving the app unstyled", () => {
  assert.equal(themeVars("nope", "dark")["--cta"], TEAM_COLORS.default.cta);
  assert.equal(resolveMode("nope"), "dark");
  assert.ok(isMode("auto") && !isMode("nope"));
});

test("driver tiles pick a readable text colour for any livery", () => {
  for (const c of LIVERY_COLORS) atLeast(4.5, onColor(c), c, "livery");
  assert.match(onColor(undefined), HEX);
  assert.equal(mix("#000000", "#ffffff", 0.5), "#808080");
});

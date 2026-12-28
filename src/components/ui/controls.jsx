// ─── SHARED CONTROLS ────────────────────────────────────────────────────────
// The button, field, switch, segmented choice and slider the Settings and FFB
// screens are built from. One definition each, because the point of them is that
// they read the same everywhere: a filled team-coloured button is the main
// action, a tick (not colour alone) means "on", and nothing is under 14px.

import { C, FONT, onColor } from "../../lib/ui/tokens.js";

export const num = { fontFamily: FONT.cond, fontVariantNumeric: "tabular-nums" };

export const panel = {
  background: C.surface, border: `1px solid ${C.line}`, borderRadius: 10, boxSizing: "border-box",
};
export const heading = { margin: 0, fontSize: 18, fontWeight: 700, lineHeight: 1.3, color: C.text };
export const help = { margin: 0, fontSize: 15, lineHeight: 1.5, color: C.textMuted };
export const rowLabel = { fontSize: 17, fontWeight: 600, lineHeight: 1.35, color: C.text };

const btn = {
  fontFamily: FONT.ui, minHeight: 44, padding: "0 18px", borderRadius: 8, fontSize: 15, fontWeight: 700,
  cursor: "pointer", whiteSpace: "nowrap", display: "inline-flex", alignItems: "center",
  justifyContent: "center", gap: 8, boxSizing: "border-box",
};
const BTN = {
  cta:   { ...btn, background: C.cta, color: C.onCta, border: `1px solid ${C.rim}` },
  ghost: { ...btn, background: "transparent", color: C.text, border: `1px solid ${C.ctl}` },
  quiet: { ...btn, background: "transparent", color: C.ink, border: "1px solid transparent", padding: "0 10px" },
};

// kind: "cta" (the main action), "ghost" (outlined), "quiet" (text only).
export function Btn({ kind = "ghost", danger = false, disabled = false, style, ...rest }) {
  return (
    <button type="button" disabled={disabled} {...rest} style={{
      ...BTN[kind],
      ...(danger && { color: C.redHi, ...(kind === "ghost" && { borderColor: C.redHi }) }),
      ...(disabled && { opacity: 0.45, cursor: "default" }),
      ...style,
    }} />
  );
}

export const field = {
  fontFamily: FONT.ui, minHeight: 44, width: "100%", minWidth: 0, boxSizing: "border-box", padding: "0 14px",
  borderRadius: 8, border: `1px solid ${C.ctl}`, background: C.inset, color: C.text, fontSize: 15,
};

export const Check = ({ size = 14, weight = 3.5 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={weight}
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: "none" }}>
    <path d="M20 6 9 17l-5-5" />
  </svg>
);

export function Switch({ on, onChange, label }) {
  return (
    <button type="button" role="switch" aria-checked={!!on} aria-label={label} onClick={() => onChange(!on)}
      style={{ width: 52, height: 44, padding: 0, border: "none", background: "transparent", cursor: "pointer",
        flex: "none", display: "flex", alignItems: "center", borderRadius: 8 }}>
      <span style={{ width: 52, height: 30, borderRadius: 15, boxSizing: "border-box", display: "flex", alignItems: "center",
        background: on ? C.mark : C.inset, border: `2px solid ${on ? C.edge : C.ctl}`,
        justifyContent: on ? "flex-end" : "flex-start", padding: on ? 2 : 3 }}>
        {on ? (
          <span style={{ width: 22, height: 22, borderRadius: "50%", background: C.surface, color: C.text,
            display: "flex", alignItems: "center", justifyContent: "center" }}><Check /></span>
        ) : (
          <span style={{ width: 18, height: 18, borderRadius: "50%", background: C.ctl }} />
        )}
      </span>
    </button>
  );
}

// options: [value, label][]
export function Segmented({ value, options, onChange, label, pad = 16 }) {
  return (
    <div role="group" aria-label={label} style={{ display: "inline-flex", flexWrap: "wrap", gap: 4, padding: 3,
      border: `1px solid ${C.ctl}`, borderRadius: 10, background: C.inset }}>
      {options.map(([v, text]) => {
        const on = v === value;
        return (
          <button key={String(v)} type="button" aria-pressed={on} onClick={() => onChange(v)} style={{
            fontFamily: FONT.ui, minHeight: 38, padding: `0 ${pad}px`, borderRadius: 7, fontSize: 15,
            fontWeight: on ? 700 : 600, cursor: "pointer", whiteSpace: "nowrap",
            background: on ? C.cta : "transparent", color: on ? C.onCta : C.text,
            border: `1px solid ${on ? C.rim : "transparent"}`,
          }}>{text}</button>
        );
      })}
    </div>
  );
}

// The drawn track sits under a transparent native range input, which keeps the
// keyboard, the drag and the screen-reader value. `.f1-range` (index.html) styles
// its thumb.
export function Slider({ value, min, max, step, onChange, label, valueText }) {
  const f = Math.min(1, Math.max(0, (value - min) / (max - min || 1)));
  const bar = { position: "absolute", left: 0, top: 18, height: 8, borderRadius: 4 };
  return (
    <div style={{ position: "relative", height: 44, width: "100%" }}>
      <div aria-hidden="true" style={{ ...bar, right: 0, background: C.track }} />
      <div aria-hidden="true" style={{ ...bar, background: C.mark, width: `calc(12px + (100% - 24px) * ${f.toFixed(4)})` }} />
      <input type="range" className="f1-range" aria-label={label} aria-valuetext={valueText}
        min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        style={{ position: "absolute", inset: 0, width: "100%", height: 44, margin: 0, cursor: "pointer" }} />
    </div>
  );
}

// A driver's tile: their photo, or number/initials on their car colour.
export function DriverTile({ driver, avatar, size = 32, text }) {
  return (
    <span aria-hidden="true" style={{ width: size, height: size, borderRadius: Math.round(size * 0.22), flex: "none",
      overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center",
      fontSize: Math.round(size * 0.44), fontWeight: 800, background: driver.color, color: onColor(driver.color) }}>
      {avatar
        ? <img src={avatar} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        : text ?? driver.name.slice(0, 2).toUpperCase()}
    </span>
  );
}

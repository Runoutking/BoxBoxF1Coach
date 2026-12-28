// ─── SETTINGS LAYOUT ────────────────────────────────────────────────────────
// The section card and the row inside it, shared by SettingsScreen and
// LeaderboardSettings.

import { C } from "../../lib/ui/tokens.js";
import { help, panel, rowLabel } from "./controls.jsx";

export function Section({ id, title, note, children }) {
  return (
    <section id={`settings-${id}`} aria-label={title} style={{ ...panel, padding: "20px clamp(14px, 2.4vw, 24px) 10px", scrollMarginTop: 12 }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", justifyContent: "space-between", gap: "6px 16px", paddingBottom: 4 }}>
        <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800, lineHeight: 1.3, color: C.text }}>{title}</h2>
        {note && <span style={help}>{note}</span>}
      </div>
      {children}
    </section>
  );
}

// `below` takes the full width under the row: messages, lists, longer controls.
export function Row({ label, text, first = false, below, children }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px 28px", padding: "16px 0",
      borderTop: first ? "none" : `1px solid ${C.line}` }}>
      <div style={{ flex: "1 1 260px", minWidth: 0 }}>
        <div style={rowLabel}>{label}</div>
        {text && <p style={help}>{text}</p>}
      </div>
      {children}
      {below && <div style={{ flex: "1 1 100%", minWidth: 0 }}>{below}</div>}
    </div>
  );
}

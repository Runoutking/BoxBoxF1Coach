// ─── SHELL ──────────────────────────────────────────────────────────────────
// The persistent app chrome: a brand mark, the main nav, the Telemetry / AI / FFB
// lights and the driver menu. Each screen draws its own top bar below this; the
// body is a single scroll area holding `children`.
//
// Screen ids map the handoff's D/A/B/C/S onto the app's internal tab values:
//   Dashboard→"dashboard"  Live→"live"  Analytics→"compare"  Coach→"coach"  ⚙→"setup"
//
// THREE LAYOUTS, not one that stretches. On desktop/tablet the nav is a row
// across the top. On a PHONE that row cannot fit — six buttons
// plus three status pills plus a gear, all `whiteSpace: nowrap` — so the nav
// moves to a fixed bottom tab bar and the header collapses to ~52px. That is a
// structural change, which is why it keys off `useViewport()` rather than a
// media query (inline style objects can't carry one).
//
// The third is LANDSCAPE, and it exists because a rotated phone is 873×393 CSS
// px — wide enough to clear the 639px phone breakpoint, so it used to get the
// desktop chrome. Two things were wrong with that. The header's contents measure
// 903px, so the driver chip ran 17px off the right edge and was clipped; and the
// 93px brand block ate 24% of the screen's height, which in landscape is the
// scarce axis. So the nav turns ninety degrees with the phone: a side RAIL costs
// no vertical space at all, carries the same five labels, and gives the content
// the full height. Nothing else about the screens changes.

import { useEffect, useRef, useState } from "react";
import { C, FONT } from "../lib/ui/tokens.js";
import { isAndroid, openExternal, KOFI_URL } from "../lib/env.js";
import { useViewport } from "../hooks/useViewport.jsx";
import { Btn, Check, DriverTile } from "./ui/controls.jsx";

// FFB is desktop-only — the Rust engine behind it is cfg'd out of the Android
// build, so the tab would open on a panel that can only ever say "WAITING…".
// Dropping it also leaves exactly five tabs, which is what a tab bar wants.
const NAV = [
  ["dashboard", "Dashboard"],
  ["live",      "Live"],
  ["compare",   "Analytics"],
  ["coach",     "Coach"],
  ["board",     "Leaderboard"],
  ...(isAndroid ? [] : [["ffb", "FFB"]]),
];

const navBtn = (active, pad) => ({
  display: "inline-flex", alignItems: "center", gap: 8, minHeight: 44, padding: `0 ${pad}px`,
  borderRadius: 8, border: `1px solid ${active ? C.rim : "transparent"}`,
  background: active ? C.cta : "transparent", color: active ? C.onCta : C.text,
  fontSize: 15, fontWeight: active ? 700 : 600, cursor: "pointer", fontFamily: FONT.ui, whiteSpace: "nowrap",
});

// Bottom-bar tab. Full width share, generous vertical hit area (the whole cell is
// the target, so it clears 44px without a min-height fight), and an accent bar on
// top rather than a border box — a box at this size reads as clutter.
//
// 9px labels, not 10. The size is set by the build with the MOST tabs, not by
// the one that ships this layout: the desktop build carries an FFB tab, so a
// 375px bar can be six cells of ~62px, and "Leaderboard" inks at 63px at 10px —
// it would ellipsise to "Leaderboar…". Android drops FFB and so has five cells
// of ~75px, where 10px would fit, but a label that changes size with the build
// is worse than one that is a point small in both. An abbreviated nav label is
// read wrong once and mistrusted after.
const tabBtn = (active) => ({
  flex: 1,
  minWidth: 0,
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  gap: 3,
  padding: "9px 2px 7px",
  border: "none",
  borderTop: `2px solid ${active ? C.edge : "transparent"}`,
  background: active ? C.accent1f : "transparent",
  color: active ? C.text : C.textMuted,
  fontSize: 9,
  fontWeight: 700,
  letterSpacing: 0.2,
  fontFamily: FONT.ui,
  cursor: "pointer",
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
});

// Rail tab. The bottom bar's cell turned on its side: the accent moves from the
// top edge to the LEFT edge, so the lit edge is the one nearest the screen it
// opens. 78px is set by the longest label — "Leaderboard" at 10px needs 62px of
// the 66px inside the padding — and keeping the labels identical across all
// three navs is worth those few pixels.
const railBtn = (active) => ({
  flex: "none",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  minHeight: 44,
  padding: "8px 6px",
  border: "none",
  borderLeft: `2px solid ${active ? C.edge : "transparent"}`,
  background: active ? C.accent1f : "transparent",
  color: active ? C.text : C.textMuted,
  fontSize: 10,
  fontWeight: 700,
  letterSpacing: 0.2,
  fontFamily: FONT.ui,
  cursor: "pointer",
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
});

// What each light says. `tone`: ok = working, warn = connected but not doing its
// job, bad = should be there and isn't, off = not set up. The shape changes with
// the tone too (a cross, a hollow ring), so it never rests on colour alone.
function lights({ wsConnected, demoMode, ai, ffb }) {
  const out = [
    demoMode ? { label: "Demo", tone: "warn", tip: "Replaying a recorded race. The game is not being read." }
    : wsConnected ? { label: "Telemetry", tone: "ok", tip: "Receiving from the game" }
    : { label: "Telemetry", tone: "bad", tip: "No telemetry from the game" },
  ];
  if (ai) out.push(
    ai === "nokey" ? { label: "AI off", tone: "off", tip: "No OpenRouter key. Add one in Settings." }
    : ai === "online" ? { label: "AI", tone: "ok", tip: "AI coach reachable" }
    : ai === "checking" ? { label: "AI", tone: "off", tip: "Checking the AI coach" }
    : { label: "AI", tone: "bad", tip: "AI coach can't be reached" });
  if (ffb) out.push(
    ffb.connected && ffb.enabled ? { label: "FFB", tone: "ok", tip: "Wheel connected, force on" }
    : ffb.connected ? { label: "FFB off", tone: "warn", tip: "Wheel connected, force off" }
    : ffb.open ? { label: "FFB", tone: "bad", tip: "Wheel lost, reconnecting" }
    : { label: "FFB", tone: "bad", tip: "No wheel connected" });
  return out;
}

const TONE = { ok: C.green, warn: C.yellow, bad: C.red, off: C.ctl };

function Light({ tone, size = 11 }) {
  const c = TONE[tone];
  if (tone === "bad") {
    return (
      <svg width={size} height={size} viewBox="0 0 12 12" stroke={c} strokeWidth="3" strokeLinecap="round" aria-hidden="true" style={{ flex: "none" }}>
        <path d="M2 2l8 8M10 2l-8 8" />
      </svg>
    );
  }
  return <span aria-hidden="true" style={{ width: size, height: size, borderRadius: "50%", boxSizing: "border-box", flex: "none",
    background: tone === "off" ? "transparent" : c, border: `2px solid ${c}` }} />;
}

// The signed-in driver, top right: a menu to switch between drivers in a click.
// The phone and rail layouts open the full Switch Driver sheet instead.
function DriverMenu({ drivers, avatars, activeDriver, onPick, onManage, showName }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  useEffect(() => {
    if (!open) return;
    const away = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === "Escape") { setOpen(false); box.current?.querySelector("button")?.focus(); } };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  const active = drivers.find((d) => d.name === activeDriver) || drivers[0];
  if (!active) return null;
  const clip = { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };
  return (
    <div ref={box} style={{ position: "relative", flex: "none" }}>
      <Btn aria-label={`Switch driver, now ${active.name}`} title={active.name} aria-expanded={open} onClick={() => setOpen((o) => !o)}
        style={{ padding: showName ? "0 12px 0 6px" : "0 5px", gap: 9 }}>
        <DriverTile driver={active} avatar={avatars[active.name]} />
        {showName && <span style={{ ...clip, maxWidth: 130 }}>{active.name}</span>}
      </Btn>
      {open && (
        <div style={{ position: "absolute", right: 0, top: 52, zIndex: 60, width: 260, boxSizing: "border-box", padding: 8,
          borderRadius: 10, background: C.modal, border: `1px solid ${C.ctl}`, boxShadow: "0 12px 32px rgba(0,0,0,.35)",
          display: "flex", flexDirection: "column", gap: 4 }}>
          <div style={{ maxHeight: 340, overflowY: "auto", display: "flex", flexDirection: "column", gap: 4, padding: 2 }}>
            {drivers.map((d) => {
              const on = d.name === active.name;
              return (
                <Btn key={d.name} kind="quiet" aria-pressed={on} onClick={() => { onPick(d.name); setOpen(false); }}
                  style={{ justifyContent: "flex-start", padding: "0 8px", color: C.text, flex: "none", ...(on && { borderColor: C.edge }) }}>
                  <DriverTile driver={d} avatar={avatars[d.name]} />
                  <span style={{ ...clip, flex: 1, textAlign: "left" }}>{d.name}</span>
                  {on && <Check size={16} weight={3} />}
                </Btn>
              );
            })}
          </div>
          <Btn kind="quiet" onClick={() => { onManage(); setOpen(false); }} style={{ justifyContent: "flex-start" }}>Manage drivers</Btn>
        </div>
      )}
    </div>
  );
}

const GearIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="3"></circle>
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
  </svg>
);

export default function Shell({
  tab, onTab, onSettings,
  wsConnected, demoMode = false, ai = null, ffb = null,
  drivers = [], avatars = {}, activeDriver, onDriverChip, onPickDriver, onManageDrivers,
  children,
}) {
  const { w, phone, rail } = useViewport();
  const settingsActive = tab === "setup";
  const status = lights({ wsConnected, demoMode, ai, ffb });
  const me = drivers.find((d) => d.name === activeDriver) || drivers[0] || { name: "?", color: "#3671C6" };

  // The telemetry dot and the driver chip, shared by the phone header and the
  // landscape rail. Defined once and placed twice rather than forked, the way
  // Driving Lines' overlay clusters are.
  const udpDot = (size) => (
    <span role="img" title={status[0].tip} aria-label={status[0].tip} style={{ display: "flex", flex: "none" }}>
      <Light tone={status[0].tone} size={size} />
    </span>
  );
  // Donate — an action in the chrome's action cluster, NOT a nav entry. It has no
  // screen to be "on", so as a tab it was borrowing the one visual language that
  // means "you are here" while never being able to say it, and taking a cell on
  // the bar from five things that are screens. It now sits with the other two
  // chrome actions (driver chip, gear) in both compact layouts: after the gear in
  // the phone header, and after it in the rail's footer.
  //
  // Icon-only, because both of those places hold icons at 44px and a word among
  // them reads as a stray. Anchor rather than button so a plain browser opens its
  // own tab while the Tauri build hands the URL to the OS (openExternal) instead
  // of navigating the app window away from the app.
  //
  // The explicit minHeight is load-bearing: the coarse-pointer floor in
  // index.html applies to `button`/`select`/`input`, and an `<a>` is in none of
  // those lists, so this is the only thing giving it a fingertip.
  //
  // Desktop keeps the Dashboard's donate card, which has a row to spare for the
  // full sentence.
  const donateBtn = (
    <a href={KOFI_URL} target="_blank" rel="noreferrer" onClick={openExternal(KOFI_URL)}
      title="Donate — support continued development"
      aria-label="Donate — support continued development"
      style={{
        display: "flex", alignItems: "center", justifyContent: "center",
        width: 44, minHeight: 44, flex: "none", borderRadius: 8,
        border: "1px solid transparent", background: "transparent",
        color: C.purpleHi, fontSize: 16, lineHeight: 1,
        textDecoration: "none", fontFamily: FONT.ui,
      }}>
      ☕
    </a>
  );

  const driverChip = (
    <button type="button" onClick={onDriverChip} title={`Switch driver, now ${me.name}`} aria-label={`Switch driver, now ${me.name}`} style={{
      width: 44, padding: 0, border: "none", background: "transparent", flex: "none", cursor: "pointer",
      display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT.ui, borderRadius: 8,
    }}><DriverTile driver={me} avatar={avatars[me.name]} /></button>
  );

  const gearBtn = (size) => ({
    display: "flex", alignItems: "center", justifyContent: "center",
    padding: size, borderRadius: 8,
    border: `1px solid ${settingsActive ? C.edge : "transparent"}`,
    background: settingsActive ? C.elevated : "transparent",
    color: settingsActive ? C.text : C.textMuted, cursor: "pointer", fontFamily: FONT.ui,
  });

  // ── Phone: 52px header + fixed bottom tab bar ──────────────────────────────
  if (phone) {
    return (
      <div style={{
        // dvh, not vh: mobile browsers count the collapsing URL bar in vh, so a
        // 100vh shell is taller than the visible viewport and the tab bar sits
        // just off the bottom of the screen until you scroll.
        height: "100dvh", overflow: "hidden", background: C.bg, color: C.text,
        fontFamily: FONT.ui, display: "flex", flexDirection: "column",
      }}>
        <div style={{
          display: "flex", alignItems: "center", gap: 10, padding: "8px 12px",
          flex: "none", borderBottom: `1px solid ${C.line}`,
          // Below the status bar / notch. The Android activity draws edge-to-edge.
          paddingTop: "calc(8px + env(safe-area-inset-top))",
        }}>
          <div style={{
            width: 30, height: 30, borderRadius: 8, background: C.cta, flex: "none",
            display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden",
          }}>
            <img src="/brand-logo.png" alt="F1 Coach"
              style={{ width: "100%", height: "100%", objectFit: "contain", padding: 2, boxSizing: "border-box" }} />
          </div>
          <div style={{ fontSize: 13, fontWeight: 900, letterSpacing: 1, flex: 1, minWidth: 0 }}>F1 Coach</div>

          {/* Just the dot on a phone — the "UDP" caption is redundant beside a
              Settings screen that spells the state out in words. */}
          {udpDot(11)}

          {/* Both 44 wide, as they already are 44 tall via the coarse-pointer
              floor. They were 30 and 33, which is a tall thin sliver rather than
              a target, and the header has the width to spare — the title beside
              them flexes. */}
          {driverChip}

          <button onClick={onSettings} title="Settings" aria-label="Settings"
            style={{ ...gearBtn("7px 8px"), width: 44 }}>
            <GearIcon />
          </button>

          {donateBtn}
        </div>

        <div style={{ flex: 1, minHeight: 0, overflowY: "auto", display: "flex", flexDirection: "column" }}>
          {children}
        </div>

        <nav style={{
          flex: "none", display: "flex", alignItems: "stretch",
          background: C.modal, borderTop: `1px solid ${C.borderModal}`,
          // Gesture-nav pill sits over the bottom edge otherwise.
          paddingBottom: "env(safe-area-inset-bottom)",
        }}>
          {NAV.map(([id, label]) => (
            <button key={id} onClick={() => onTab(id)} aria-current={tab === id ? "page" : undefined} style={tabBtn(tab === id)}>{label}</button>
          ))}
        </nav>
      </div>
    );
  }

  // ── Landscape: nav down the left edge, content gets the full height ────────
  if (rail) {
    return (
      <div style={{
        height: "100dvh", overflow: "hidden", background: C.bg, color: C.text,
        fontFamily: FONT.ui, display: "flex", flexDirection: "row",
      }}>
        <nav style={{
          flex: "none",
          // 78px of COLUMN, plus whatever the cutout takes — not 78px total.
          // Everything here is border-box, so `paddingLeft: env(...)` comes out
          // of the width rather than being added to it, and a landscape cutout
          // is not a rounding error: measured 48px on a Xiaomi 2311DRK48G, which
          // left 30px of rail and clipped every label to "D…", "L…", "A…". It
          // cannot be caught anywhere but on a device — a browser and the
          // emulator both report every inset as 0 — so the arithmetic has to be
          // right by construction rather than by having been looked at.
          width: "calc(78px + env(safe-area-inset-left))",
          display: "flex", flexDirection: "column",
          alignItems: "stretch", gap: 6,
          background: C.modal, borderRight: `1px solid ${C.borderModal}`,
          // Rotating a phone moves the notch to one of the SIDES and the gesture
          // pill to the bottom of a now-short screen, but the activity draws
          // edge-to-edge either way, so the status bar can still own the top.
          // The rail touches all three of those edges and pays for all three;
          // whichever insets are 0 on a given device cost nothing.
          padding: "8px 0",
          paddingTop: "calc(8px + env(safe-area-inset-top))",
          paddingLeft: "env(safe-area-inset-left)",
          paddingBottom: "calc(8px + env(safe-area-inset-bottom))",
        }}>
          {/* No brand mark here, unlike the phone header. The rail runs at or
              near exact capacity — a 393px landscape phone leaves ~251px of
              column for the tabs — and a 28px logo is the only purely decorative
              thing competing for it. A nav that scrolls is a functional cost paid
              on every tap; missing branding on a screen you are already inside is
              not. (Donate used to sit in this column and was what pushed it over;
              it is now in the footer below, with the other chrome actions.) */}
          {/* The tab column SCROLLS rather than squashing, because the desktop
              build's sixth entry (FFB) still overruns those ~251px, and a clipped
              entry is a screen you cannot reach.
              `scrollbarWidth: none` because a CLASSIC scrollbar takes its width
              out of a 78px rail — 11px of it — which is enough to ellipsise
              "Leaderboard" at 10px. Android's WebView overlays its scrollbars and
              would never have shown that, so it would have shipped as a
              desktop-browser-only defect. The column is dragged, not clicked, on
              every device that can reach this layout. */}
          <div style={{ flex: 1, minHeight: 0, overflowY: "auto", scrollbarWidth: "none",
            display: "flex", flexDirection: "column", gap: 2 }}>
            {NAV.map(([id, label]) => (
              <button key={id} onClick={() => onTab(id)} aria-current={tab === id ? "page" : undefined} style={railBtn(tab === id)}>{label}</button>
            ))}
          </div>

          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, flex: "none" }}>
            {udpDot(11)}
            {driverChip}
            <button onClick={onSettings} title="Settings" aria-label="Settings"
              style={{ ...gearBtn("7px 8px"), width: 44, justifyContent: "center" }}>
              <GearIcon />
            </button>
            {donateBtn}
          </div>
        </nav>

        <div style={{
          flex: 1, minWidth: 0, minHeight: 0, overflowY: "auto",
          display: "flex", flexDirection: "column",
          // The other half of the notch: whichever way round the phone is
          // turned, one of these two insets is the cutout and the other is 0.
          paddingRight: "env(safe-area-inset-right)",
          paddingTop: "env(safe-area-inset-top)",
        }}>
          {children}
        </div>
      </div>
    );
  }

  // ── Desktop / tablet: one row across the top ───────────────────────────────
  // The native window goes down to 1024 px and everything here must stay on that
  // one row, so it sheds in two steps: first the words that repeat what the
  // picture beside them says, then the padding.
  const roomy = w >= 1400, tight = w < 1180;
  return (
    <div style={{
      // Fixed viewport height (not min-height): the shell must never grow past
      // the window, so panels with their own scroll area (Live's Session Laps)
      // scroll internally instead of pushing the whole page taller.
      height: "100dvh", overflow: "hidden", background: C.bg, color: C.text,
      fontFamily: FONT.ui, display: "flex", flexDirection: "column",
    }}>
      <header style={{
        display: "flex", alignItems: "center", gap: tight ? 10 : 20, padding: tight ? "10px 14px" : `10px ${roomy ? 32 : 20}px`,
        flex: "none", position: "relative", zIndex: 20, background: C.surface, borderBottom: `1px solid ${C.line}`,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, flex: "none" }}>
          <span style={{ width: 44, height: 44, borderRadius: 10, background: C.cta, display: "flex", flex: "none" }}>
            <img src="/brand-logo.png" alt="F1 Coach"
              style={{ width: 44, height: 44, objectFit: "contain", padding: 3, boxSizing: "border-box" }} />
          </span>
          {roomy && <span style={{ fontSize: 18, fontWeight: 800, whiteSpace: "nowrap" }}>F1 Coach</span>}
        </div>

        {/* Scrolls rather than wraps if a browser is sized below the native
            window's floor: a clipped entry is a screen you cannot reach. */}
        <nav aria-label="Main" style={{ display: "flex", gap: tight ? 0 : 4, flex: "1 1 auto", minWidth: 0,
          overflowX: "auto", scrollbarWidth: "none", padding: 4 }}>
          <div style={{ display: "flex", gap: "inherit", margin: "0 auto" }}>
            {NAV.map(([id, label]) => (
              <button key={id} type="button" onClick={() => onTab(id)} aria-current={tab === id ? "page" : undefined}
                style={navBtn(tab === id, tight ? 10 : 14)}>{label}</button>
            ))}
            <button type="button" onClick={onSettings} title="Settings" aria-label="Settings"
              aria-current={settingsActive ? "page" : undefined} style={navBtn(settingsActive, tight ? 10 : 14)}>
              <GearIcon />{!tight && "Settings"}
            </button>
          </div>
        </nav>

        <div role="status" aria-label="Connections" style={{ display: "flex", alignItems: "center", gap: tight ? 11 : 16, flex: "none" }}>
          {status.map((l) => (
            <span key={l.label} title={l.tip} aria-label={`${l.label}: ${l.tip}`} style={{ display: "inline-flex", alignItems: "center", gap: 7,
              fontSize: tight ? 14 : 15, fontWeight: 600, whiteSpace: "nowrap" }}>
              <Light tone={l.tone} />{l.label}
            </span>
          ))}
        </div>

        <DriverMenu drivers={drivers} avatars={avatars} activeDriver={activeDriver}
          onPick={onPickDriver} onManage={onManageDrivers} showName={w >= 1240} />
      </header>

      {/* ── Body ── */}
      <div style={{ flex: 1, minHeight: 0, overflowY: "auto", display: "flex", flexDirection: "column" }}>
        {children}
      </div>
    </div>
  );
}

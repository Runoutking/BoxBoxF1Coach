// ─── SETTINGS SCREEN ────────────────────────────────────────────────────────
// One column of sections (Connection, Appearance, Units, Coach and voice,
// Drivers, Leaderboards, Backup) with a list of them down the side. Every setting
// is a Row: what it is, one line on what it does, and its control.

import { useEffect, useRef, useState } from "react";
import { C, FONT, LIVERY_COLORS } from "../../lib/ui/tokens.js";
import { SKINS } from "../../lib/ui/skins.js";
import { KOKORO_VOICES, DEFAULT_KOKORO_VOICE } from "../../lib/tts/voices.js";
import { listOpenRouterModels } from "../../lib/coach/provider.js";
import { DEFAULT_OPENROUTER_MODEL } from "../../lib/coach/config.js";
import { fileToAvatarDataUrl } from "../../lib/avatarImage.js";
import { parseProfileFile } from "../../lib/profileBackup.js";
import { APP_VERSION } from "../../lib/updateCheck.js";
// The telemetry core is built into the native app (see src-tauri) and is always
// running; there's nothing to launch. In plain browser dev there is no native
// core at all, so the hint copy adapts to context (inTauri).
import { inTauri, isAndroid } from "../../lib/env.js";
import { readPickedText } from "../../lib/lapExport.js";
import { useViewport } from "../../hooks/useViewport.jsx";
import { ConfirmDialog } from "../ModalShell.jsx";
import { Btn, Check, DriverTile, Segmented, Slider, Switch, field, help, num, rowLabel } from "../ui/controls.jsx";
import { Row, Section } from "../ui/settingsLayout.jsx";
import LeaderboardSettings from "../LeaderboardSettings.jsx";
import { invoke } from "@tauri-apps/api/core";

const SECTIONS = [
  ["connection", "Connection"], ["appearance", "Appearance"], ["units", "Units"], ["coach", isAndroid ? "Coach voice" : "Coach and voice"],
  ["drivers", "Drivers"], ["boards", "Leaderboards"], ["backup", "Backup"],
];
const LIVERY_NAMES = ["Blue", "Purple", "Green", "Yellow", "Red", "Teal"];

const Labelled = ({ id, text, children }) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0 }}>
    <label htmlFor={id} style={{ fontSize: 15, fontWeight: 600, color: C.text }}>{text}</label>
    {children}
  </div>
);

export default function SettingsScreen({
  openRouterKey, setOpenRouterKey, openRouterModel, setOpenRouterModel,
  wsConnected, coreStatus = null,
  udpPort, setUdpPort,
  fakeMode, setFakeMode,
  units, setUnits,
  tempUnits, setTempUnits,
  activeSkin, setActiveSkin, mode, setMode,
  voicePrefs, setVoicePrefs, kokoro, nativeTts = { ready: false, error: null, voices: [] }, onTestVoice,
  drivers = [], activeDriver, onSignDriver, avatars = {}, onDeleteDriver, onEditDriver,
  onExportProfile, onImportProfile,
  onOpenCalibrator,
  leaderboardEnabled, setLeaderboardEnabled, driverProfile,
  section = null, onSectionShown,
}) {
  const { compact } = useViewport();
  const goTo = (id) => document.getElementById(`settings-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  // Arriving from "Manage drivers": open at that section, once.
  useEffect(() => {
    if (!section) return;
    document.getElementById(`settings-${section}`)?.scrollIntoView({ block: "start" });
    onSectionShown?.();
  }, [section]); // eslint-disable-line react-hooks/exhaustive-deps
  const [removing, setRemoving] = useState(null); // the driver name awaiting a yes/no

  const engine = voicePrefs.engine || "browser";
  const [orModels, setOrModels] = useState([]);
  const [orStatus, setOrStatus] = useState("idle");
  const [availVoices, setAvailVoices] = useState([]);

  // Draft text for the UDP port field so the user can clear/retype freely; only a
  // valid 1–65535 value is committed up to the app (which pushes it to the Rust core).
  const [portDraft, setPortDraft] = useState(String(udpPort));
  useEffect(() => { setPortDraft(String(udpPort)); }, [udpPort]);
  const commitPort = () => {
    const n = parseInt(portDraft, 10);
    if (n >= 1 && n <= 65535) setUdpPort(n);
    else setPortDraft(String(udpPort)); // revert an out-of-range / empty entry
  };
  const portValid = (() => { const n = parseInt(portDraft, 10); return n >= 1 && n <= 65535; })();

  // Click-to-copy for the readouts a user gets asked to relay (LAN address, build
  // version). `copied` holds the value that just flashed its confirmation.
  const [copied, setCopied] = useState("");
  const copy = async (text) => {
    try { await navigator.clipboard.writeText(text); setCopied(text); setTimeout(() => setCopied(""), 1500); }
    catch { /* clipboard blocked — the value is still shown to read off manually */ }
  };

  // This device's LAN addresses — what a console player enters in the game's
  // telemetry target-IP field when running the app on a second device. Fetched
  // from the native core (browser JS can't read the real interface IP); empty in
  // plain-browser dev.
  const [localIps, setLocalIps] = useState([]);
  useEffect(() => {
    if (!inTauri) return;
    invoke("get_local_ips").then(setLocalIps).catch(() => setLocalIps([]));
  }, []);

  // Sign-up / edit form. `editingName` holds the original name of the driver being
  // edited (null when the form is signing a brand-new driver); `avatarTouched`
  // tracks whether the photo was changed so an untouched edit leaves it as-is.
  const [sName, setSName] = useState("");
  const [sNumber, setSNumber] = useState("");
  const [sTeam, setSTeam] = useState("");
  const [sColor, setSColor] = useState(LIVERY_COLORS[0]);
  const [sAvatar, setSAvatar] = useState(null);   // downscaled data URL, or null
  const [avatarErr, setAvatarErr] = useState("");
  const [editingName, setEditingName] = useState(null);
  const [avatarTouched, setAvatarTouched] = useState(false);
  const [formErr, setFormErr] = useState("");
  const fileRef = useRef(null);

  const pickAvatar = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-picking the same file
    if (!file) return;
    setAvatarErr("");
    try { setSAvatar(await fileToAvatarDataUrl(file)); setAvatarTouched(true); }
    catch (err) { setAvatarErr(err.message || "Couldn't use that image."); }
  };

  const resetForm = () => {
    setSName(""); setSNumber(""); setSTeam(""); setSColor(LIVERY_COLORS[0]);
    setSAvatar(null); setAvatarErr(""); setEditingName(null); setAvatarTouched(false); setFormErr("");
  };

  // Load a roster driver into the form to edit it (its current photo included).
  const startEdit = (d) => {
    setSName(d.name); setSNumber(d.number || ""); setSTeam(d.team || "");
    setSColor(d.color || LIVERY_COLORS[0]); setSAvatar(avatars[d.name] || null);
    setAvatarErr(""); setFormErr(""); setAvatarTouched(false); setEditingName(d.name);
  };

  // ─── Profile backup / import ────────────────────────────────────────────────
  // Export the active driver's whole profile to a file; import one back. On a name
  // collision the user chooses copy-vs-overwrite (pendingImport holds the parsed
  // payload until they decide). backupMsg reports the outcome; backupBusy disables
  // the buttons while a read/write is in flight.
  const profileFileRef = useRef(null);
  const [backupMsg, setBackupMsg] = useState(null);       // { kind:"ok"|"err", text }
  const [backupBusy, setBackupBusy] = useState(false);
  const [pendingImport, setPendingImport] = useState(null); // { payload, name }

  const lapWord = (n) => `${n} lap${n === 1 ? "" : "s"}`;
  const extrasText = (c) =>
    (c?.trackMaps ? `, ${c.trackMaps} track map${c.trackMaps === 1 ? "" : "s"}` : "")
    + (c?.refTraces ? `, ${c.refTraces} downloaded reference${c.refTraces === 1 ? "" : "s"}` : "");

  const exportActiveProfile = async () => {
    if (!onExportProfile) return;
    setBackupBusy(true); setBackupMsg(null); setPendingImport(null);
    try {
      const c = await onExportProfile();
      if (!c) return; // dialog cancelled — nothing written, no message
      setBackupMsg({ kind: "ok", text: `Exported ${activeDriver}: ${lapWord(c?.laps || 0)}${extrasText(c)}.` });
    } catch (e) { setBackupMsg({ kind: "err", text: e.message || "Export failed." }); }
    finally { setBackupBusy(false); }
  };

  // A non-colliding "<name> (imported)" variant for the copy option.
  const uniqueCopyName = (base) => {
    const names = new Set(drivers.map(d => d.name));
    if (!names.has(`${base} (imported)`)) return `${base} (imported)`;
    let i = 2;
    while (names.has(`${base} (imported ${i})`)) i++;
    return `${base} (imported ${i})`;
  };

  const pickProfileFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-picking the same file
    if (!file) return;
    setBackupMsg(null); setPendingImport(null);
    try {
      const payload = parseProfileFile(await readPickedText(file));
      const incoming = payload.driver.name;
      if (drivers.some(d => d.name === incoming)) setPendingImport({ payload, name: incoming });
      else await runImport(payload, { name: incoming, overwrite: false });
    } catch (err) { setBackupMsg({ kind: "err", text: err.message || "Couldn't read that file." }); }
  };

  const runImport = async (payload, opts) => {
    if (!onImportProfile) return;
    setBackupBusy(true); setBackupMsg(null); setPendingImport(null);
    try {
      const entry = await onImportProfile(payload, opts);
      const c = entry?.counts || {};
      setBackupMsg({ kind: "ok", text: `Imported ${opts.name}: ${lapWord(c.laps || 0)}${extrasText(c)}${opts.overwrite ? " (overwrote existing)" : ""}.` });
    } catch (err) { setBackupMsg({ kind: "err", text: err.message || "Import failed." }); }
    finally { setBackupBusy(false); }
  };

  useEffect(() => {
    // List every English system voice. We used to hide "Microsoft …" voices (to
    // favour Chrome's Google voices in dev), but the packaged app runs in WebView2
    // where the ONLY system voices are Microsoft ones — that filter emptied the list.
    // Guarded: the Android System WebView does not reliably implement the Web
    // Speech API, and this runs in a mount effect — unguarded, a missing
    // `speechSynthesis` throws and takes the whole Settings screen down with it.
    const synth = typeof window !== "undefined" ? window.speechSynthesis : null;
    if (!synth) { setAvailVoices([]); return; }
    const load = () => setAvailVoices(synth.getVoices().filter(v => v.lang.startsWith("en")));
    load();
    synth.addEventListener("voiceschanged", load);
    return () => synth.removeEventListener("voiceschanged", load);
  }, []);

  const loadOrModels = async () => {
    setOrStatus("loading");
    try {
      const list = await listOpenRouterModels({ key: openRouterKey, signal: AbortSignal.timeout(8000) });
      setOrModels(list); setOrStatus(list.length ? "ok" : "error");
    } catch { setOrStatus("error"); }
  };

  const submit = async () => {
    if (!sName.trim()) return;
    const base = { name: sName, number: sNumber, team: sTeam, color: sColor };
    if (editingName) {
      // Untouched photo → send undefined so a rename keeps it; otherwise the
      // current form photo (a data URL or null for "removed").
      const ok = await onEditDriver(editingName, { ...base, avatar: avatarTouched ? sAvatar : undefined });
      if (!ok) { setFormErr("That name is already on the roster."); return; }
    } else {
      onSignDriver({ ...base, avatar: sAvatar });
    }
    resetForm();
  };

  // Demo mode drives `wsConnected` true (the core stamps packet times as it
  // replays), so the status readouts must call it out explicitly — otherwise
  // they'd claim "Telemetry live, receiving on UDP port 20777" while nothing is
  // arriving on that port at all.
  const coreColor = fakeMode ? C.yellow : wsConnected ? C.green : C.red;
  const coreLabel = fakeMode ? "Demo running" : wsConnected ? "Telemetry live" : "No telemetry";
  // Why nothing is arriving, when the core knows. Both used to be invisible:
  // a port another tool already holds only reached the log, and packets in the
  // wrong UDP format were dropped before being counted, so either way this
  // panel said "waiting" forever.
  const coreProblem = fakeMode || wsConnected ? null
    : coreStatus?.bindError ? `${coreStatus.bindError}. Is another telemetry app using it?`
    : coreStatus?.wrongFormat ? `The game is sending UDP format ${coreStatus.wrongFormat}. Set UDP Format to 2026 in its telemetry settings.`
    : null;

  const canUseVoiceModel = !isAndroid && engine === "kokoro";
  const savedFor = activeDriver ? `Saved for ${activeDriver}` : null;
  const wide = { flex: "0 1 340px", minWidth: "min(240px, 100%)" };
  const rate = voicePrefs.rate ?? 1.1;

  // The running build's version: the only place the app states which version is
  // actually installed (the update banner names the *latest* release, and only
  // when one is newer), so it's what "which version are you on?" is answered from.
  const version = (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0 6px", padding: compact ? 0 : "16px 14px 0" }}>
      <span style={help}>F1 Coach v{APP_VERSION}</span>
      <Btn kind="quiet" onClick={() => copy(APP_VERSION)}>{copied === APP_VERSION ? "Copied" : "Copy version"}</Btn>
    </div>
  );

  const sectionNav = (
    <nav aria-label="Settings sections" style={compact
      ? { flex: "1 1 100%", display: "flex", gap: 4, overflowX: "auto", scrollbarWidth: "none" }
      : { flex: "1 1 200px", display: "flex", flexDirection: "column", gap: 2, position: "sticky", top: 24 }}>
      {SECTIONS.map(([id, text]) => (
        <Btn key={id} kind="quiet" onClick={() => goTo(id)}
          style={{ justifyContent: "flex-start", padding: "0 14px", fontSize: 16, fontWeight: 600, color: C.text, flex: "none" }}>{text}</Btn>
      ))}
      {!compact && version}
    </nav>
  );

  return (
    <main style={{ padding: "24px var(--screen-px) 40px", width: "100%", maxWidth: 1680, margin: "0 auto", boxSizing: "border-box",
      display: "flex", flexDirection: "column", gap: compact ? 14 : 20, fontFamily: FONT.ui, fontSize: 15, lineHeight: 1.5, color: C.text }}>
      <h1 style={{ margin: 0, fontSize: 30, fontWeight: 800, lineHeight: 1.2 }}>Settings</h1>

      <div style={{ display: "flex", flexWrap: "wrap", gap: compact ? 14 : 24, alignItems: "flex-start" }}>
        {sectionNav}

        <div style={{ flex: "999 1 min(620px, 100%)", minWidth: 0, display: "flex", flexDirection: "column", gap: 16 }}>

          {/* ── Connection ── */}
          <Section id="connection" title="Connection">
            <div role="status" style={{ display: "flex", alignItems: "center", gap: 14, padding: "14px 16px", margin: "12px 0 4px",
              borderRadius: 8, background: C.inset, border: `1px solid ${C.line}` }}>
              <span aria-hidden="true" style={{ width: 14, height: 14, borderRadius: "50%", background: coreColor, flex: "none" }} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 17, fontWeight: 700 }}>{coreLabel}</div>
                <p style={{ ...help, ...(coreProblem && { color: C.orange }) }}>{
                  fakeMode ? "Replaying a recorded race. The game is not being read."
                  : wsConnected ? `Receiving on UDP port ${udpPort}.`
                  : coreProblem ? coreProblem
                  : inTauri ? "Waiting for the game’s UDP stream."
                  : "Telemetry needs the native app (npm run tauri:dev)."}</p>
              </div>
            </div>
            <Row first label="UDP port" text="Leave at 20777 unless another tool rebroadcasts the game’s stream on a different port.">
              <div style={{ flex: "0 0 140px" }}>
                <input type="number" min="1" max="65535" inputMode="numeric" aria-label="UDP port" aria-invalid={!portValid}
                  value={portDraft} placeholder="20777" className="f1-field"
                  onChange={e => setPortDraft(e.target.value)} onBlur={commitPort}
                  onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur(); }}
                  style={{ ...field, ...num, fontSize: 20, fontWeight: 600, ...(!portValid && { color: C.red, borderColor: C.red }) }} />
              </div>
            </Row>
            {/* Demo mode — the native core replays a real recorded race (see
                src-tauri/src/telemetry/demo.rs), so the whole pipeline can be driven
                with no game running. Hidden in plain-browser dev, where there is no
                core to toggle. */}
            {inTauri && (
              <Row label="Demo mode" text="Replays a recorded race from lap 1 with no game open. Demo laps are tagged and never count towards your bests or stats.">
                <Switch on={fakeMode} onChange={setFakeMode} label="Demo mode" />
              </Row>
            )}
            {/* Console / second-device setup — the game sends telemetry to THIS
                device's LAN IP, so surface the address(es) to enter in-game. */}
            {inTauri && (
              <Row label={isAndroid ? "This device’s address" : "This PC’s address"}
                text="On PS5 or Xbox, or with the game on another PC, enter this as the IP address in the game’s telemetry settings. Both must be on the same network.">
                {localIps.length ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>
                    {localIps.map(({ name, ip }) => (
                      <div key={ip} style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 14, minWidth: 0 }}>
                        <div style={{ textAlign: "right", minWidth: 0 }}>
                          <div style={{ ...num, fontSize: 26, fontWeight: 700, lineHeight: 1.1 }}>{ip}</div>
                          {localIps.length > 1 && <div style={{ fontSize: 14, color: C.textMuted, overflowWrap: "anywhere" }}>{name}</div>}
                        </div>
                        <Btn onClick={() => copy(ip)} aria-label={`Copy ${ip}`} style={{ minWidth: 92 }}>{copied === ip ? "Copied" : "Copy"}</Btn>
                      </div>
                    ))}
                  </div>
                ) : <span style={help}>No network address found. Connect this device to your network.</span>}
              </Row>
            )}
            <Row label="In the game" text={`Settings, then Telemetry: UDP on, port ${udpPort}, format 2026, rate 60 Hz.`} />
          </Section>

          {/* ── Appearance ── */}
          <Section id="appearance" title="Appearance" note={savedFor}>
            <Row first label="Mode" text="Applies to every screen.">
              <Segmented label="Mode" value={mode} onChange={setMode}
                options={[["dark", "Dark"], ["light", "Light"], ["auto", isAndroid ? "Match phone" : "Match Windows"]]} />
            </Row>
            <Row label="Team colours" text="Your team sets the buttons, switches and sliders. Timing colours stay the same for every team."
              below={
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(200px, 100%), 1fr))", gap: 12, marginTop: 4 }}>
                  {SKINS.map((t) => {
                    const on = activeSkin === t.id;
                    return (
                      <button key={t.id} type="button" aria-pressed={on} onClick={() => setActiveSkin(t.id)} style={{
                        fontFamily: FONT.ui, padding: 0, borderRadius: 10, overflow: "hidden", cursor: "pointer", textAlign: "left",
                        background: C.inset, color: C.text, border: `1px solid ${C.ctl}`, display: "flex", flexDirection: "column",
                        boxShadow: on ? `0 0 0 2px ${C.surface}, 0 0 0 5px ${C.edge}` : "none" }}>
                        <span style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%", boxSizing: "border-box",
                          height: 56, padding: "0 14px", background: t.cta, color: t.on, fontSize: 17, fontWeight: 800 }}>
                          {t.name}{on && <Check size={22} weight={3} />}
                        </span>
                        <span style={{ padding: "10px 14px 12px", fontSize: 15, color: C.textMuted }}>{t.descriptor}</span>
                      </button>
                    );
                  })}
                </div>
              } />
          </Section>

          {/* ── Units ── */}
          <Section id="units" title="Units" note={savedFor}>
            <Row first label="Speed">
              <Segmented label="Speed" value={units} onChange={setUnits} options={[["km/h", "km/h"], ["mph", "mph"]]} />
            </Row>
            <Row label="Tyre temperature">
              <Segmented label="Tyre temperature" value={tempUnits} onChange={setTempUnits} options={[["°C", "°C"], ["°F", "°F"]]} />
            </Row>
          </Section>

          {/* ── Coach and voice ── */}
          <Section id="coach" title={SECTIONS[3][1]} note={activeDriver ? `Voice saved for ${activeDriver}` : null}>
            {/* OpenRouter — desktop only. The between-lap LLM analyst is left out of
                the Android build; the deterministic rule-engine coach (in-corner
                brake/lift/ERS calls) still runs, so the Coach tab keeps working. */}
            {!isAndroid && (
              <>
                <Row first label="OpenRouter API key" text="Powers the debrief between laps. Kept on this PC as plain text and sent only to OpenRouter. Use a key made for this app, and revoke it if you share the PC.">
                  <div style={wide}>
                    <input type="password" aria-label="OpenRouter API key" value={openRouterKey} onChange={e => setOpenRouterKey(e.target.value)}
                      placeholder="sk-or-…" autoComplete="off" className="f1-field" style={field} />
                  </div>
                </Row>
                <Row label="Model" text={
                  <span role="status" style={{ color: orStatus === "ok" ? C.green : orStatus === "error" ? C.red : undefined }}>{
                    orStatus === "ok" ? `${orModels.length} models loaded. Type to search them.`
                    : orStatus === "error" ? "Couldn’t load the list. Check the key and your connection."
                    : orStatus === "loading" ? "Loading the list…"
                    : "Load the list to pick from every model OpenRouter offers."}</span>}>
                  <div style={{ ...wide, display: "flex", gap: 10 }}>
                    <input aria-label="Model" value={openRouterModel} onChange={e => setOpenRouterModel(e.target.value)} list="or-models"
                      placeholder={DEFAULT_OPENROUTER_MODEL} className="f1-field" style={field} />
                    <datalist id="or-models">{orModels.map(m => <option key={m.id} value={m.id}>{m.name || m.id}</option>)}</datalist>
                    <Btn onClick={loadOrModels} disabled={orStatus === "loading"}>Load list</Btn>
                  </div>
                </Row>
              </>
            )}

            {/* Android has exactly ONE engine — the platform's — so there is no
                choice to offer, only a state to report. The two conditions worth
                distinguishing are "still starting" (normal, a second or two) and
                "no voice data", which the driver fixes in Android's own settings
                and which would otherwise present as silence with no explanation. */}
            {isAndroid ? (
              <Row first label="Device voice"
                text={nativeTts.error ? "Install a voice in Android Settings, Accessibility, Text-to-speech output, then restart F1 Coach." : "Speaks through Android’s own voice, offline."}>
                <span role="status" style={{ fontSize: 15, fontWeight: 600, color: nativeTts.error ? C.yellow : nativeTts.ready ? C.green : C.textMuted }}>
                  {nativeTts.error ? nativeTts.error : nativeTts.ready ? `${nativeTts.voices.length || "No"} voices` : "Starting…"}
                </span>
              </Row>
            ) : (
              <Row label="Voice engine" text="Kokoro sounds more natural and works offline. System starts instantly."
                below={canUseVoiceModel ? (
                  kokoro.status === "ready"
                    ? <p style={{ ...help, color: C.green, fontWeight: 600 }}>Voice model loaded. It runs offline.</p>
                    : (
                      <div style={{ display: "flex", flexDirection: "column", gap: 10, alignItems: "flex-start" }}>
                        {/* The weights ship with the app (public/kokoro/) — this LOADS
                            them; nothing is downloaded, and it works offline. */}
                        {kokoro.status === "error" && <p style={{ ...help, color: C.red }}>Couldn’t load the voice model.</p>}
                        <Btn onClick={kokoro.load} disabled={kokoro.status === "loading"}>
                          {kokoro.status === "loading" ? `Loading voice model… ${Math.round(kokoro.progress)}%`
                            : kokoro.status === "error" ? "Try again" : "Load voice model"}
                        </Btn>
                        {kokoro.status === "loading" && (
                          <div style={{ height: 8, width: "100%", background: C.track, borderRadius: 4, overflow: "hidden" }}>
                            <div style={{ height: "100%", width: `${kokoro.progress}%`, background: C.mark, transition: "width .2s" }} />
                          </div>
                        )}
                      </div>
                    )
                ) : null}>
                <Segmented label="Voice engine" value={engine === "kokoro" ? "kokoro" : "browser"}
                  onChange={(id) => setVoicePrefs(p => ({ ...p, engine: id }))} options={[["kokoro", "Kokoro"], ["browser", "System"]]} />
              </Row>
            )}

            <Row label="Voice">
              <div style={{ ...wide, display: "flex", gap: 10 }}>
                {/* The device's own voices. Names are engine-internal ids
                    ("en-gb-x-gba-local"), so the locale leads — that is the part
                    a driver is actually choosing between. Voices needing a network
                    round trip are filtered out plugin-side: this app is built to
                    work with no connection at a race weekend. */}
                {isAndroid ? (
                  <select aria-label="Voice" value={voicePrefs.nativeVoice || ""} onChange={e => setVoicePrefs(p => ({ ...p, nativeVoice: e.target.value }))} style={field}>
                    <option value="">Default (device)</option>
                    {nativeTts.voices.map(v => <option key={v.name} value={v.name}>{v.locale} · {v.name}</option>)}
                  </select>
                ) : engine === "kokoro" ? (
                  <select aria-label="Voice" value={voicePrefs.kokoroVoice || DEFAULT_KOKORO_VOICE} onChange={e => setVoicePrefs(p => ({ ...p, kokoroVoice: e.target.value }))} style={field}>
                    {["British", "American"].map(g => (
                      <optgroup key={g} label={g}>{KOKORO_VOICES.filter(v => v.accent === g).map(v => <option key={v.id} value={v.id}>{v.label}</option>)}</optgroup>
                    ))}
                  </select>
                ) : (
                  <select aria-label="Voice" value={voicePrefs.voiceName || ""} onChange={e => setVoicePrefs(p => ({ ...p, voiceName: e.target.value }))} style={field}>
                    <option value="">Default (British)</option>
                    {availVoices.map(v => <option key={v.name} value={v.name}>{v.name}</option>)}
                  </select>
                )}
                <Btn kind="cta" onClick={() => onTestVoice("Brake now for Turn 3. Box this lap, box.")}>Test voice</Btn>
              </div>
            </Row>
            <Row label="Speaking speed">
              <div style={{ ...wide, display: "flex", alignItems: "center", gap: 18 }}>
                <Slider label="Speaking speed" value={rate} valueText={`${rate.toFixed(2)} times`} min={0.7} max={1.5} step={0.05}
                  onChange={(v) => setVoicePrefs(p => ({ ...p, rate: v }))} />
                <span style={{ ...num, fontSize: 25, fontWeight: 700, flex: "none", width: 62, textAlign: "right" }}>{rate.toFixed(2)}×</span>
              </div>
            </Row>

            {/* Desktop only. The Calibrator moves and resizes its channel panels off
                raw mouse events on thin edge hit-areas; there is no touch equivalent,
                so Android doesn't mount it (see App.jsx) and must not offer it. */}
            {!isAndroid && (
              <Row label="Trace configurator" text="Trace a reference lap from an onboard image for the coach to measure you against.">
                <Btn onClick={onOpenCalibrator}>Open configurator</Btn>
              </Row>
            )}
          </Section>

          {/* ── Drivers ── */}
          <Section id="drivers" title="Drivers" note={`${drivers.length} ${drivers.length === 1 ? "driver" : "drivers"}`}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "20px 32px", padding: "14px 0 16px" }}>
              <div style={{ flex: "1 1 min(300px, 100%)", minWidth: 0, display: "flex", flexDirection: "column", gap: 10 }}>
                {drivers.map(d => {
                  const beingEdited = editingName === d.name;
                  return (
                    <div key={d.name} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px 14px", padding: "10px 10px 10px 14px", borderRadius: 8,
                      background: C.inset, border: `1px solid ${beingEdited ? C.edge : C.line}` }}>
                      <DriverTile driver={d} avatar={avatars[d.name]} size={44} text={d.number || undefined} />
                      <div style={{ flex: "1 1 110px", minWidth: 0 }}>
                        <div style={{ fontSize: 16, fontWeight: 700, overflowWrap: "anywhere" }}>{d.name}</div>
                        <p style={{ ...help, overflowWrap: "anywhere" }}>{d.team || "No team"}</p>
                        {d.name === activeDriver && <p style={{ ...help, fontWeight: 600, color: C.ink }}>Driving now</p>}
                      </div>
                      <div style={{ display: "flex", flex: "none" }}>
                        {onEditDriver && <Btn kind="quiet" onClick={() => startEdit(d)} aria-label={`Edit ${d.name}`}>Edit</Btn>}
                        {onDeleteDriver && drivers.length > 1 && (
                          <Btn kind="quiet" danger onClick={() => setRemoving(d.name)} aria-label={`Remove ${d.name}`}>Remove</Btn>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              <form onSubmit={(e) => { e.preventDefault(); submit(); }} style={{ flex: "1 1 min(320px, 100%)", minWidth: 0, display: "flex", flexDirection: "column", gap: 14 }}>
                <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>{editingName ? `Edit ${editingName}` : "Add a driver"}</h3>
                <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 90px", gap: 12 }}>
                  <Labelled id="driver-name" text="Name">
                    <input id="driver-name" value={sName} onChange={e => setSName(e.target.value)} autoComplete="off" style={field} />
                  </Labelled>
                  <Labelled id="driver-number" text="Number">
                    <input id="driver-number" inputMode="numeric" value={sNumber} onChange={e => setSNumber(e.target.value)} autoComplete="off" style={field} />
                  </Labelled>
                </div>
                <Labelled id="driver-team" text="Team">
                  <input id="driver-team" value={sTeam} onChange={e => setSTeam(e.target.value)} autoComplete="off" style={field} />
                </Labelled>
                <div>
                  <div id="driver-colour" style={{ fontSize: 15, fontWeight: 600, marginBottom: 6 }}>Car colour</div>
                  <div role="group" aria-labelledby="driver-colour" style={{ display: "flex", flexWrap: "wrap", gap: 8, padding: 2 }}>
                    {LIVERY_COLORS.map((c, n) => (
                      <button key={c} type="button" aria-label={LIVERY_NAMES[n]} aria-pressed={sColor === c} onClick={() => setSColor(c)}
                        style={{ width: 44, height: 44, padding: 0, borderRadius: 8, cursor: "pointer", background: c,
                          border: `3px solid ${C.surface}`, boxShadow: `0 0 0 2px ${sColor === c ? C.text : "transparent"}` }} />
                    ))}
                  </div>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
                  <input ref={fileRef} type="file" accept="image/*" onChange={pickAvatar} style={{ display: "none" }} />
                  {sAvatar && <img src={sAvatar} alt="Driver photo" style={{ width: 52, height: 52, borderRadius: 10, objectFit: "cover" }} />}
                  <Btn onClick={() => fileRef.current?.click()}>{sAvatar ? "Change photo" : "Upload photo"}</Btn>
                  {sAvatar && <Btn kind="quiet" onClick={() => { setSAvatar(null); setAvatarErr(""); setAvatarTouched(true); }}>Remove photo</Btn>}
                </div>
                {(avatarErr || formErr) && <p role="alert" style={{ ...help, color: C.red }}>{avatarErr || formErr}</p>}
                <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                  <Btn type="submit" kind="cta" disabled={!sName.trim()}>{editingName ? "Save changes" : "Add driver"}</Btn>
                  {editingName && <Btn onClick={resetForm}>Cancel</Btn>}
                </div>
              </form>
            </div>
          </Section>

          {/* ── Leaderboards ── the master switch, what your board identity
              actually is, and the only place a published lap can be taken back. */}
          <Section id="boards" title="Leaderboards">
            <LeaderboardSettings enabled={leaderboardEnabled} setEnabled={setLeaderboardEnabled} driver={driverProfile} />
          </Section>

          {/* ── Backup ── the active driver's whole profile, out to a file and back. */}
          <Section id="backup" title="Backup">
            <Row first label={activeDriver ? `${activeDriver}’s profile` : "Driver profile"}
              text="Every lap, track map, photo and preference in one file, to keep safe or move to another PC. Your API key is never included."
              below={(pendingImport || backupMsg) && (
                <>
                  {pendingImport && (
                    <div role="alert" style={{ display: "flex", flexDirection: "column", gap: 10, background: C.inset, border: `1px solid ${C.ctl}`, borderRadius: 8, padding: "14px 16px" }}>
                      <div style={rowLabel}>“{pendingImport.name}” is already on the roster</div>
                      <p style={help}>Bring it in as a separate copy, or overwrite that profile’s current laps, track maps, photo and preferences?</p>
                      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                        <Btn kind="cta" onClick={() => runImport(pendingImport.payload, { name: uniqueCopyName(pendingImport.name), overwrite: false })}>Import as copy</Btn>
                        <Btn danger onClick={() => runImport(pendingImport.payload, { name: pendingImport.name, overwrite: true })}>Overwrite {pendingImport.name}</Btn>
                        <Btn kind="quiet" onClick={() => setPendingImport(null)}>Cancel</Btn>
                      </div>
                    </div>
                  )}
                  {backupMsg && <p role="status" style={{ ...help, fontWeight: 600, color: backupMsg.kind === "ok" ? C.green : C.red }}>{backupMsg.text}</p>}
                </>
              )}>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                <input ref={profileFileRef} type="file" accept="application/json,.json" onChange={pickProfileFile} style={{ display: "none" }} />
                <Btn kind="cta" onClick={exportActiveProfile} disabled={backupBusy || !activeDriver}>Export profile</Btn>
                <Btn onClick={() => profileFileRef.current?.click()} disabled={backupBusy}>Import profile</Btn>
              </div>
            </Row>
          </Section>

          {compact && <div>{version}</div>}
        </div>
      </div>

      {removing && (
        <ConfirmDialog title={`Remove ${removing}?`} confirmLabel="Remove driver" danger
          onCancel={() => setRemoving(null)}
          onConfirm={() => { if (editingName === removing) resetForm(); onDeleteDriver(removing); setRemoving(null); }}>
          Their laps, track maps, photo and downloaded references are deleted too. Export the profile first if you might want them back.
        </ConfirmDialog>
      )}
    </main>
  );
}

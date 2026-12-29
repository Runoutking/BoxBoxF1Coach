// ─── FORCE FEEDBACK SCREEN ──────────────────────────────────────────────────
//   • Header: title and the tuning profile (pick, save, delete).
//   • LEFT  = the live side: the wheel, its torque and output history, tyre grip.
//   • RIGHT = the tuning, in six tabs, then the telemetry read-outs.
// An optional effect's on/off switch sits on the same row as its strength, so
// adding or removing one never loses its tuning (they are separate settings).
// All data comes from the useFfbEngine hook (Tauri commands + events).

import { useEffect, useRef, useState } from "react";
import { C, FONT } from "../../lib/ui/tokens.js";
import { sessionTypeName, clamp } from "../../lib/format.js";
import { inTauri } from "../../lib/env.js";
import { useFfbGauges } from "../../hooks/useFfbEngine.js";
import { useViewport } from "../../hooks/useViewport.jsx";
import { Btn, Segmented, Slider, Switch, field, heading, help, num, panel, rowLabel } from "../ui/controls.jsx";

const DRIVER_STATUS = { 0: "Garage", 1: "Flying lap", 2: "In lap", 3: "Out lap", 4: "On track" };

// The game's surface codes (Car Telemetry m_surfaceType), as the kerb and
// off-track effects read them — shown so a driver can see what the game reports.
const SURFACE = ["Tarmac", "Kerb", "Concrete", "Rock", "Gravel", "Mud", "Sand", "Grass", "Water", "Cobbles", "Metal", "Ridged"];
const surfaceName = (c) => (c == null ? "--" : SURFACE[c] || `#${c}`);
const surfaceText = (fl, fr) => (fl === fr ? surfaceName(fl) : `${surfaceName(fl)} / ${surfaceName(fr)}`);
const isKerbOrOff = (c) => c != null && c !== 0 && c !== 8;

// The tyre types the learner keeps apart (telemetry::state::TYRE_*).
const TYRE_NAME = ["--", "Slicks", "Inters", "Wets"];
// The learner's load bands, lightest first (slide_angle::BAND_LOADS_N), in kN.
const BAND_KN = ["1.5", "3", "4.5", "6"];

const isAligning = (s) => s.tyreModel === "aligning";
const isClassic = (s) => !isAligning(s);

// The tyre-rumble switches default ON (an old setting without the key reads as
// on); every other effect defaults OFF.
const DEFAULT_ON = ["lockupOn", "rearLockupOn", "wheelspinOn", "scrubOn"];
const isOn = (settings, k) => (DEFAULT_ON.includes(k) ? settings[k] !== false : !!settings[k]);

// The tuning rows. `help` is the one line everyone reads; `more` is the full
// explanation behind it.
//   kind "pct"    stores a 0..1 (or 0..2) fraction, shown ×100 as a percentage
//   kind "raw"    a value in its own unit
//   kind "choice" a segmented pick · kind "bool" a switch with nothing to tune
//   sw            the effect's own on/off setting, on the same row
//   of            shown only while that switch is on, indented under it
//   when          shown only while when(settings) holds: the Classic-only cues
//                 hide under the aligning model, which replaces them
const pct = (k, label, help, more, x) => ({ k, kind: "pct", lo: 0, hi: 1, label, help, more, ...x });
const raw = (k, label, help, more, x) => ({ k, kind: "raw", label, help, more, ...x });

const TABS = [
  { title: "Strength", rows: [
    pct("overallStrength", "Overall strength", "Scales every force evenly.", "Master GAIN — multiplies all force evenly (scales). Different from Max Output, which only caps the top."),
    pct("maxOutput", "Max output", "Safety limit. The wheel can never push harder than this.", "Hard CEILING applied last — the wheel can NEVER exceed this (great for a kids profile). Only flattens peaks; doesn't scale everything down. Caps the base's damper too."),
    raw("maxForceN", "Full-scale force", "Tyre force that fills the wheel. Lower is stronger but clips sooner.", "In-game front-tyre force that fills the wheel to 100% (with Aligning torque: the force times the trail it has left). HIGHER = lighter (more headroom); LOWER = stronger (clips sooner). Scales the force, doesn't cap it.", { lo: 4000, hi: 20000, step: 100, unit: "N" }),
    { kind: "peak" },
    pct("gripCompensation", "Grip compensation", "Gives back the weight the wheel loses in the wet.", "Gives back steering weight lost when grip drops (rain, inters, a damp line), using the grip the app measures from the game's own tyre data. 100% gives back the grip part of the loss: measured, about two thirds of how much lighter the wet is. The rest comes from slower corners and stays, so the wheel still goes a little lighter in low grip. It only ever adds weight, follows a change of conditions over ~15 s, and switches at once when you change tyres. 0 = off. Works with either tyre model.", {
      live: (s, g) => (g.compGrip > 0 ? `Now: ${TYRE_NAME[g.tyre] || "--"}, grip ${g.compGrip.toFixed(2)}, ×${(g.gripGain || 1).toFixed(2)}` : null) }),
  ]},
  { title: "Grip feel", rows: [
    { k: "tyreModel", kind: "choice", label: "Tyre model", options: [["classic", "Classic"], ["aligning", "Aligning torque"]],
      help: "Aligning torque goes light before the front lets go.", more: "Classic = the original feel: force follows the front tyres' lateral force, lightened by a cue near the limit. Aligning torque = each front tyre's force times a trail that shrinks as it slips, so the wheel goes light progressively, BEFORE the front lets go. A/B them on the same corner, and run Auto-Set again after switching." },
    { k: "trailCollapseMode", kind: "choice", when: isAligning, label: "Collapse angle", options: [["fixed", "Fixed"], ["auto", "Auto"], ["perTyre", "Per tyre"]],
      help: "Where the trail runs out. Auto learns it while you drive.", more: "Fixed = the Trail collapse angle below, always. Auto = learned while you drive from the game's own front-tyre data (slip angle, cornering force, load), so it follows the conditions — measured in the game, about 7° in the dry and 11° in the wet, where the tyre has less grip but lets go later and more gradually. Per Tyre = Auto, but each front tyre gets the angle for the load it carries right now: the loaded outside tyre lets go later than the light inside one (measured in the dry: about 5° at light load up to 8.5° at heavy load), so the wheel stays weighted longer through a fast corner. Until it has seen enough corners driven near the limit, and whenever it isn't sure, Auto uses the angle below, and Per Tyre uses Auto's angle for any load it hasn't learned yet." },
    raw("trailCollapseDeg", "Trail collapse angle", "With Auto, used until the learned angle is trusted.", "Aligning torque: the slip angle at which a tyre's own trail is gone — about its full-slide angle. LOWER = the wheel lightens earlier and faster; HIGHER = it stays heavy deeper into the corner. Measured in the game: about 7° dry, 11° wet. With Collapse Angle on Auto, this is the angle used until the learned one is trusted.", { lo: 4, hi: 20, step: 0.5, digits: 1, unit: "°", when: isAligning }),
    { kind: "slideAngle", when: isAligning },
    pct("fullSlideWeight", "Weight at full slide", "How much weight is left once the fronts are sliding.", "Aligning torque: how much steering weight is left once the fronts are fully sliding. LOWER = the wheel lightens more as the fronts slip; HIGHER = less. Measured on real laps, this lightening starts from the first degree of slip, well before the tyre's grip peaks, and above about 60% there is no drop past the peak at all — the force just holds. Lower it and the drop arrives early, where most of the grip is still unused. For a clear edge AT the limit, keep this where the wheel feels right and turn on Limit Cue.", { lo: 0.2, hi: 0.9, when: isAligning }),
    pct("gripLossStrength", "Grip loss feel", "How far the wheel lightens as the front slips.", "How strongly front slip lightens the wheel near the limit (>100% = exaggerated). Grip Loss Feel and Understeer Cue are multiplied together into one lightening, so 0 on either turns it off and 200% on one is the same as 200% on the other. At the defaults it takes only about 7% off when the fronts slide — for a clearer edge, use Limit Cue.", { hi: 2, when: isClassic }),
    pct("understeerStrength", "Understeer cue", "Extra lightening past 8° of front slip.", "Wheel lightening as the front slides, concentrated past a fixed 8° front slip (>100% = exaggerated). Multiplied with Grip Loss Feel: the two set one lightening between them. Limit Cue does the same job at the angle the tyres really peak at, learned while you drive.", { hi: 2, when: isClassic }),
    pct("limitCueDepth", "Limit cue", "Eases the wheel off right at the front tyres’ peak grip.", "Lightens the wheel AT the front tyres' grip limit, so you can feel where it is. The app learns each front tyre's grip curve from the game's own data while you drive, for the load it carries, so the limit moves with the conditions — measured in the game, the front tyres peak at about 5° of slip in the dry and 7.5–8° on inters. Past that angle the extra lock only scrubs speed. Works with either tyre model. Until the curve is learned, it uses Trail Collapse Angle as the guess." + " " + "How much steering force goes once the fronts are past their peak grip. 25% is clear without feeling like a failure. The drop is smooth: it builds over the last few percent of grip and is complete a little past the peak, then holds while you stay there.", { hi: 0.6, sw: "limitCueOn", live: (s, g) => limitReadout(g) }),
    pct("limitCueOnset", "Limit cue onset", "Lower warns you earlier.", "Where the drop starts, as a share of the slip angle at peak grip. 90% = it begins just before the peak, as a warning, and is complete by 130%. LOWER = an earlier warning; HIGHER = only once you are already past the peak.", { lo: 0.6, hi: 1.2, of: "limitCueOn" }),
    pct("oversteerStrength", "Oversteer cue", "Counter-kick when the rear breaks away."),
    pct("slideKick", "Slide-onset kick", "Experimental. A nudge as the rear starts to go.", "EXPERIMENTAL. A countersteer nudge as the rear STARTS to slide, from how fast the car is turning sideways — earlier than the Oversteer Cue, which builds with how far sideways it already is. Silent once you're catching it. 0 = off."),
    pct("peakEmphasis", "Peak load-up", "Experimental. Adds weight just before the limit.", "EXPERIMENTAL. Extra weight just before the grip limit so breakaway is a build-then-release. Can add clipping — watch Clipping. 0 = off.", { when: isClassic }),
  ]},
  { title: "Rumble", rows: [
    { k: "rumbleRenderer", kind: "choice", label: "Renderer", options: [["device", "Device"], ["software", "Software"]],
      help: "Software works on any base. Device uses the base’s own vibration.", more: "Device sine = the base's own vibration effect (the original): one pitch at a time, fixed when a rumble starts. Software = vibration mixed into the main force: front and rear tyre lockup, wheelspin and front tyre scrub each keep their own pitch, and the pitch rises with severity. Software needs a high Update Rate (360 Hz is best) and a low reconstruction filter on the base." },
    pct("lockupStrength", "Front tyre lockup", "Judder when a front wheel locks under braking.", "Front-wheel lockup vibration under braking. Reads whichever front wheel is locking harder, so a one-wheel lock is felt in full.", { sw: "lockupOn" }),
    raw("lockupHz", "Front lockup pitch", "Faster feels sharper.", "Vibration frequency of Front Tyre Lockup (severity adds up to +30% on top). Tune until a lockup feels like a sharp judder, clearly faster than Wheelspin Pitch.", { lo: 10, hi: 60, step: 1, unit: "Hz", of: "lockupOn" }),
    pct("rearLockupStrength", "Rear tyre lockup", "Judder when a rear wheel locks on a downshift or lift.", "Judder when a REAR wheel locks — usually a downshift or a lift with too much engine braking, so it works with the brake untouched. 0 = off.", { sw: "rearLockupOn" }),
    raw("rearLockupHz", "Rear lockup pitch", "Set it apart from the front to tell them apart.", "Vibration frequency of Rear Tyre Lockup (severity adds up to +30% on top). Set it apart from Front Lockup Pitch to tell a rear lock from a front one by feel. Before this setting existed it was always 0.8× the front pitch, which is where it starts. With the Device sine renderer one pitch plays at a time, so it is heard when the rear lock is the strongest cue.", { lo: 5, hi: 60, step: 1, unit: "Hz", of: "rearLockupOn" }),
    pct("wheelspinStrength", "Wheelspin", "Rumble when a rear wheel spins on power.", "Rear-wheel spin vibration on power. Reads whichever rear wheel is spinning harder — usually the inside one on exit.", { sw: "wheelspinOn" }),
    raw("wheelspinHz", "Wheelspin pitch", "Keep it well below the lockup pitches.", "Vibration frequency of the wheelspin rumble (severity adds up to +30% on top). Keep it well below the lockup pitches so the effects feel distinct — a slow axle tramp vs a fast brake judder.", { lo: 5, hi: 40, step: 1, unit: "Hz", of: "wheelspinOn" }),
    pct("scrubStrength", "Front tyre scrub", "Buzz when the front tyres slide past their grip.", "Vibration when the front tyres slide past grip — marks the understeer limit on a separate channel from the wheel going light. When it starts is set by Scrub trigger.", { sw: "scrubOn" }),
    { k: "scrubTrigger", kind: "choice", of: "scrubOn", label: "Scrub trigger", options: [["fixed", "Fixed 5.2°"], ["limit", "Tyre limit"]],
      help: "Tyre limit follows the learned grip peak, dry or wet.", more: "Fixed = the original: once the two front tyres' average slip passes 5.2°, at cornering load. That is about the peak in the dry, but on inters the tyres peak at 8–10°, so it buzzes through ordinary wet corners. Tyre limit = once the front tyres pass the angle where their own learned grip curve peaks (the same point as Limit Cue), weighted towards the loaded tyre, dry or wet." },
    raw("scrubHz", "Scrub pitch", "Sits between wheelspin and lockup.", "Vibration frequency of Front Tyre Scrub (severity adds up to +30% on top). A mid buzz — sits between the slow wheelspin tramp and the fast lockup judder.", { lo: 20, hi: 70, step: 1, unit: "Hz", of: "scrubOn" }),
  ]},
  { title: "Road and events", rows: [
    pct("kerbStrength", "Kerbs", "Rumble on kerbs, pitched by your speed.", "Vibration while a wheel is on a kerb or rumble strip — strongest with a front wheel on it. The pitch follows your speed over the ridges, so a fast kerb buzzes and a slow one thumps.", { sw: "kerbOn" }),
    pct("surfaceStrength", "Off-track", "Grass, gravel and sand each feel different.", "The feel of what is under the wheels off the track: gravel and sand coarse, grass soft and low, concrete faint. Tells you a wheel has dropped off before you see it.", { sw: "surfaceOn" }),
    pct("shiftStrength", "Gear shifts", "A short pulse on every gear change.", "A short pulse on every gear change, a little firmer on a downshift.", { sw: "shiftOn" }),
    pct("absStrength", "ABS pulse", "Pulses while ABS works. Needs ABS on in the game.", "A 15 Hz pulse while ABS is working: ABS assist on, on the brakes, and a front tyre past the slip ABS holds it at — the feel of a real ABS pedal, in your hands. Needs ABS on in the game's assists. The slip it starts at is a first guess: export a trace after a lap with ABS on to check it.", { sw: "absOn" }),
    pct("tyreDamageStrength", "Tyre damage", "A thump each turn of a damaged front tyre.", "A thump once per revolution of a damaged front tyre, so its rate follows that wheel's speed. Grows with the damage the game reports — from 5%, full at 50%. It pushes the wheel both ways equally, so it never pulls to one side.", { sw: "tyreDamageOn" }),
    pct("brakeTickStrength", "Brake marker", "A tap at each brake point of your reference lap.", "A short tap in the wheel as you pass each brake point of your reference lap — the same points the radio calls, at the point itself rather than ahead of it. Silent with no reference loaded, or one the coach won't use (another circuit, dry vs wet, another compound), and in the pit lane.", { sw: "brakeTickOn" }),
  ]},
  { title: "Column", rows: [
    pct("brakingStrength", "Braking weight", "The wheel gets heavier to turn while you brake.", "Adds damping under braking: the wheel gets heavier to TURN while you’re on the brakes. Felt as you steer (trail-braking). If it oscillates, turn on Invert braking weight."),
    { k: "brakeDamperOn", kind: "bool", label: "Render braking on the base", help: "Uses the base’s own damper, so there is no lag.",
      more: "Braking weight firms up the base’s damper under braking instead of pushing on the wheel itself: no lag, and nothing to invert." },
    { k: "brakingInvert", kind: "bool", when: (s) => !s.brakeDamperOn, label: "Invert braking weight", help: "Turn on if the wheel pulls away from centre under braking." },
    pct("lowSpeedStrength", "Low-speed weight", "Weight at a crawl instead of a limp wheel.", "Steering weight when the car is barely moving, where the tyres scrub hardest — instead of a limp wheel. Rendered by the base's own friction effect, so it has no lag; fades out by 60 km/h.", { sw: "lowSpeedOn" }),
    pct("speedDampingStrength", "Speed damping", "Steadier on the straights, easing off as the fronts slide.", "Damping that firms up with speed (steadier on the straights) and eases off as the front tyres slide. Apart from this and Braking on Base the app adds no damper: for plain damping everywhere, use your wheel base's own Damper setting.", { sw: "speedDampingOn" }),
  ]},
  { title: "Output and safety", rows: [
    { k: "ttStartRelease", kind: "choice", label: "Time trial start", options: [["runUp", "During run-up"], ["line", "At the start line"]],
      help: "Safety. When force returns after a time trial restart.", more: "SAFETY (Time Trial). After a restart the game puts the car down at speed on a run-up to the start line, and the force is held OFF for a second so the first forces can't catch your hands. During run-up = force returns after that second, so you have it all the way to the line. At the start line = force stays off for the whole run-up and is back as the car crosses the line. Either way it is the same on every restart. Unpausing mid-lap only ever takes the one second." },
    raw("ttStartHoldSec", "AI start hold", "Safety. No force for this long after a one-shot qualifying start.", "SAFETY (One-Shot Qualifying). Force is held OFF for this long after the lap start so unexpected forces can't catch your hands. 0 = off. Doesn't affect race starts. Time Trial has its own setting: Time trial start, above.", { lo: 0, hi: 10, step: 0.5, digits: 1, unit: "s" }),
    raw("runUpReleaseM", "Flying-lap release", "Safety. Force returns this far before the line in qualifying.", "SAFETY (GP-weekend Qualifying flying lap). Force is held OFF during the AI run-up and restored when the car is this many metres before the start/finish line. Raise it if feedback returns too late; lower it if force comes back while the AI is still driving.", { lo: 100, hi: 2000, step: 50, unit: "m" }),
    raw("softStartSec", "Soft start", "Eases force in after connecting or unpausing.", null, { lo: 0, hi: 2, step: 0.05, digits: 2, unit: "s" }),
    pct("softClip", "Soft clip", "Rounds off peaks instead of flattening them.", "Rounds off the top of the force range instead of flattening it at 100%, so peaks keep their shape on a strong wheel run near the limit. 0 = off (a hard limit). Try it if Clipping shows often.", { hi: 0.5 }),
    pct("smoothing", "Smoothing", "Higher is smoother but adds delay.", "Latency-vs-smoothness trade: higher = smoother but laggier (up to ~40ms at max). Keep low for the crispest feel; raise to calm DD oscillation. If your base has its own smoothing (Simucube: Reconstruction filter), keep that low (0–1) — its lag adds to this one.", { hi: 0.5 }),
    { k: "smootherShape", kind: "choice", label: "Smoother", options: [["twoPole", "Two-pole"], ["bessel", "Bessel"]],
      help: "Bessel hides a little more grain at the same delay.", more: "The shape of the Smoothing filter — both delay the force by the same amount at the same Smoothing. Two-pole = the original; it never overshoots. Bessel = buries the game's 60 Hz grain a little better (measured on real laps: 2–5% smoother at the default Smoothing, or ~0.6 ms less delay for the same smoothness) for a 0.4% overshoot. A small difference — A/B it on the same corner." },
    pct("minForce", "Min force", "Lifts small forces past a deadzone. Keep 0 on direct drive.", "Lifts small forces past a wheel deadzone. Raise for belt/gear wheels; 0 for direct drive.", { hi: 0.3 }),
    raw("ffbUpdateHz", "Update rate", "200 to 360 Hz suits direct drive.", "How often the wheel is updated — independent of the game's ~60 Hz telemetry, which is what the smoothing runs against. 200–360 Hz suits direct-drive bases; lower it if a belt/gear wheel drops force at high rates.", { lo: 30, hi: 360, step: 1, unit: "Hz" }),
    { k: "invertForce", kind: "bool", label: "Invert force direction", help: "Turn on if the wheel fights your steering." },
  ]},
];

// ── Live read-outs ──────────────────────────────────────────────────────────

// Bipolar wheel-torque bar: team colour, red at clip, with the clip zones marked.
function TorqueBar({ value }) {
  const v = clamp(value || 0, -1, 1);
  const half = Math.abs(v) * 50;
  const zone = { position: "absolute", top: 0, bottom: 0, width: "4%", background: C.red, opacity: 0.55 };
  return (
    <div>
      <div role="img" aria-label={`Torque ${Math.round(Math.abs(v) * 100)} percent ${v >= 0 ? "right" : "left"}`}
        style={{ position: "relative", height: 28, borderRadius: 6, background: C.track, overflow: "hidden" }}>
        <div style={{ ...zone, left: 0 }} />
        <div style={{ ...zone, right: 0 }} />
        <div style={{ position: "absolute", top: 0, bottom: 0, background: Math.abs(v) > 0.98 ? C.red : C.mark,
          transition: "all .05s linear", left: v >= 0 ? "50%" : `${50 - half}%`, width: `${half}%` }} />
        <div style={{ position: "absolute", left: "calc(50% - 1px)", top: 0, bottom: 0, width: 3, background: C.text }} />
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, color: C.textMuted, marginTop: 6 }}>
        <span>Full left</span><span>Centre</span><span>Full right</span>
      </div>
    </div>
  );
}

// Rolling output-history oscilloscope (client-side ring buffer).
const SCOPE_N = 200;
// "effects" is the road & kerb and event effects' level (an envelope, 0..1).
const SCOPE_CHANNELS = [["torque", "Torque"], ["friction", "Friction"], ["rumble", "Rumble"], ["effects", "Effects"]];
function Scope({ gauges, channel }) {
  const buf = useRef(null);
  buf.current ??= Object.fromEntries(SCOPE_CHANNELS.map(([ch]) => [ch, new Array(SCOPE_N).fill(0)]));
  useEffect(() => {
    if (!gauges) return;
    for (const [ch] of SCOPE_CHANNELS) {
      const b = buf.current[ch];
      b.push(gauges[ch] || 0);
      if (b.length > SCOPE_N) b.shift();
    }
  }, [gauges]);
  const bipolar = channel === "torque";
  const W = 100, H = 40;
  const pts = buf.current[channel].map((v, i) => {
    const norm = bipolar ? (clamp(v, -1, 1) + 1) / 2 : clamp(v, 0, 1);
    return `${((i / (SCOPE_N - 1)) * W).toFixed(2)},${(H - norm * H).toFixed(2)}`;
  }).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Recent output"
      style={{ width: "100%", height: 96, background: C.inset, borderRadius: 6, display: "block" }}>
      {bipolar && <line x1="0" y1={H / 2} x2={W} y2={H / 2} stroke={C.ctl} strokeWidth="1" vectorEffect="non-scaling-stroke" />}
      <polyline points={pts} fill="none" stroke={C.edge} strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

// The front-limit colour bands, shared with the lap's front-grip colouring:
// under 85% unused grip, to 100% at the limit, then past it.
const limitColor = (v) => (v > 1.1 ? C.red : v > 1.0 ? C.yellow : v >= 0.85 ? C.green : C.cyan);

// The front-limit dial: 0-150%, with 100% (peak grip) ticked.
const DIAL = { cx: 80, cy: 80, r: 62, max: 1.5 };
const dialAt = (frac, r = DIAL.r) => {
  const a = ((135 + 270 * frac) * Math.PI) / 180;
  return [(DIAL.cx + r * Math.cos(a)).toFixed(1), (DIAL.cy + r * Math.sin(a)).toFixed(1)];
};
const dialArc = (frac) => `M ${dialAt(0).join(" ")} A ${DIAL.r} ${DIAL.r} 0 ${270 * frac > 180 ? 1 : 0} 1 ${dialAt(frac).join(" ")}`;
function LimitDial({ value }) {
  const v = clamp(value || 0, 0, DIAL.max);
  const [x1, y1] = dialAt(1 / DIAL.max, 50), [x2, y2] = dialAt(1 / DIAL.max, 76);
  return (
    <svg width="160" height="146" viewBox="0 0 160 146" role="img" aria-label={`Front limit ${Math.round(v * 100)} percent. The mark is peak grip.`} style={{ flex: "none" }}>
      <title>How close the front tyres are to their peak grip: 100% = at it. Each tyre’s slip angle against the angle its learned grip curve peaks at, weighted towards the loaded tyre. What Limit cue and the tyre-limit scrub act on.</title>
      <path d={dialArc(1)} stroke={C.track} strokeWidth="12" fill="none" strokeLinecap="round" />
      {v > 0.005 && <path d={dialArc(v / DIAL.max)} stroke={limitColor(v)} strokeWidth="12" fill="none" strokeLinecap="round" />}
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={C.text} strokeWidth="3" />
      <text x="80" y="90" textAnchor="middle" fill={C.text} style={{ ...num, fontSize: 38, fontWeight: 700 }}>{Math.round(v * 100)}%</text>
      <text x="80" y="138" textAnchor="middle" fill={C.text} style={{ fontFamily: FONT.ui, fontSize: 15, fontWeight: 600 }}>Front limit</text>
    </svg>
  );
}

// A named bar with its value. `bipolar` fills from the middle (steering).
function Meter({ label, value, color, bipolar = false, text }) {
  const v = clamp(value || 0, bipolar ? -1 : 0, 1);
  const w = Math.abs(v) * (bipolar ? 50 : 100);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
        <span style={{ fontSize: 15, color: C.text }}>{label}</span>
        <span style={{ ...num, fontSize: 20, fontWeight: 700, lineHeight: 1, color: C.text }}>{text ?? `${Math.round(v * 100)}%`}</span>
      </div>
      <div style={{ position: "relative", height: 8, borderRadius: 4, background: C.track, overflow: "hidden" }}>
        <div style={{ position: "absolute", top: 0, bottom: 0, width: `${w}%`, background: color,
          left: bipolar ? (v >= 0 ? "50%" : `${50 - w}%`) : 0 }} />
      </div>
    </div>
  );
}

function Stat({ label, value, warn = false }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
      <span style={{ fontSize: 14, color: C.textMuted }}>{label}</span>
      <span style={{ ...num, fontSize: 21, fontWeight: 600, lineHeight: 1.2, color: warn ? C.yellow : C.text }}>{value}</span>
    </div>
  );
}

// Runs only while held. Every way a press can end lets go, including the button
// losing focus or the screen closing: a test force must never be left running.
function HoldButton({ onHold, onRelease, children, title }) {
  const held = useRef(false);
  const release = useRef(onRelease);
  release.current = onRelease;
  const start = () => { if (!held.current) { held.current = true; onHold(); } };
  const stop = () => { if (held.current) { held.current = false; release.current(); } };
  useEffect(() => stop, []); // eslint-disable-line react-hooks/exhaustive-deps
  const isPress = (e) => e.key === " " || e.key === "Enter";
  return (
    <Btn title={title} style={{ flex: "1 1 150px", padding: "0 6px" }}
      onPointerDown={(e) => { if (e.button === 0) start(); }} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onBlur={stop}
      onKeyDown={(e) => { if (isPress(e)) { e.preventDefault(); start(); } }}
      onKeyUp={(e) => { if (isPress(e)) stop(); }}>{children}</Btn>
  );
}

// Export trace, with its outcome on screen. The export used to swallow every
// result, so a driver pressing it mid-session could not tell whether anything
// had happened, or where the file went.
function useTraceExport(exportTrace) {
  const [state, setState] = useState(null); // null · { busy } · exportTrace's result
  const run = async () => {
    setState({ busy: true });
    // The Save dialog is the one step that waits on the driver; if it's been a
    // few seconds, say where it might be rather than look stuck.
    const slow = setTimeout(() => setState((s) => (s?.busy ? { busy: true, slow: true } : s)), 4000);
    const r = await exportTrace();
    clearTimeout(slow);
    setState(r.reason === "cancelled" ? null : r);
  };
  let msg = "A trace holds the last 45 seconds of driving with the wheel open and about 4.5 minutes of tyre data. Pausing doesn’t use any of it up.";
  let color = C.textMuted;
  if (state?.busy) {
    msg = state.slow ? "Waiting for the Save dialog. If you can’t see it, it may be behind the game." : "Saving…";
  } else if (state?.ok) {
    msg = `Saved to ${state.path} (${state.tyre} tyre frames, ${state.samples} output samples, ${(state.bytes / 1e6).toFixed(1)} MB)`;
    color = C.green;
  } else if (state?.reason === "empty") {
    msg = "Nothing recorded yet: drive a few corners first.";
    color = C.yellow;
  } else if (state?.reason === "unavailable") {
    msg = "Exporting a trace needs the native app.";
    color = C.yellow;
  } else if (state?.reason === "error") {
    msg = `Couldn’t save the trace: ${state.error}`;
    color = C.red;
  }
  return { run, busy: !!state?.busy, msg, color };
}

// ── The tuning rows ─────────────────────────────────────────────────────────

// The Limit cue row's live line: where each front tyre peaks right now.
function limitReadout(g) {
  const [fl, fr] = Array.isArray(g?.limitDeg) ? g.limitDeg : [0, 0];
  if (!(fl > 0) && !(fr > 0)) return null;
  const sure = (g.slideConf || 0) >= 0.5;
  return `Peak grip at ${fl.toFixed(1)}° left, ${fr.toFixed(1)}° right${sure ? "" : " (a guess, still learning)"}`;
}

// A line under a row when the open wheel or the current settings stop that row
// doing what it says. A refused damper used to be silent: the slider moved and
// nothing changed, on a Simucube, for as long as the engine existed.
function rowNote(row, settings, status) {
  const noDamper = status.deviceOpen && status.damper === false;
  if ((row.k === "speedDampingStrength" && settings.speedDampingOn) || (row.k === "brakeDamperOn" && settings.brakeDamperOn)) {
    return noDamper ? "This base refused the damper effect, so this does nothing on it." : null;
  }
  if (row.k === "lowSpeedStrength" && settings.lowSpeedOn && status.deviceOpen && status.friction === false) {
    return status.damper === false
      ? "This base has neither a friction nor a damper effect, so there is nothing to render the weight with."
      : "This base has no friction effect, so the weight goes through its damper instead, felt only while the wheel moves.";
  }
  if (row.k === "rumbleRenderer") {
    if (settings.rumbleRenderer !== "software" && status.deviceOpen && status.sine === false) {
      return "This base has no sine effect. Switch to Software to feel the rumble cues.";
    }
    const hz = settings.ffbUpdateHz || 200;
    if (settings.rumbleRenderer === "software" && hz < 200) {
      return `At ${hz} Hz the software rumble’s pitch is capped at ${Math.round(0.4 * hz)} Hz. Raise Update rate (360 Hz is best) for a crisp vibration.`;
    }
  }
  return null;
}

// Label, one line of help, the full explanation on request, then the control.
function Row({ label, text, more, live, note, indent = false, first = false, children }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px 18px",
      padding: `13px 0 13px ${indent ? 24 : 0}px`, borderTop: first ? "none" : `1px solid ${C.line}` }}>
      <div style={{ flex: "1 1 180px", minWidth: 0 }}>
        <div style={rowLabel}>{label}</div>
        <p style={help}>
          {text}
          {more && (
            <button type="button" aria-expanded={open} aria-label={`${open ? "Less" : "More"} about ${label}`} onClick={() => setOpen(!open)}
              style={{ background: "none", border: "none", padding: "0 6px", minHeight: 24, font: "inherit", fontWeight: 600, color: C.ink, cursor: "pointer" }}>
              {open ? "Less" : "More"}
            </button>
          )}
        </p>
        {live && <p style={{ ...help, marginTop: 2, fontWeight: 600, color: C.ink }}>{live}</p>}
        {note && <p style={{ ...help, marginTop: 2, fontWeight: 600, color: C.yellow }}>{note}</p>}
      </div>
      {children}
      {open && <p style={{ ...help, flex: "1 1 100%", maxWidth: "80ch", color: C.textBody, padding: "6px 0 4px" }}>{more}</p>}
    </div>
  );
}

function ParamRow({ row, first, settings, setSetting, gauges, status, sliderW, switchCol }) {
  const on = !row.sw || isOn(settings, row.sw);
  const shell = { label: row.label, text: row.help, more: row.more, first, indent: !!row.of,
    live: on && row.live ? row.live(settings, gauges) : null, note: rowNote(row, settings, status) };
  if (row.kind === "choice") {
    return <Row {...shell}><div style={{ flex: "none", maxWidth: "100%" }}>
      <Segmented value={settings[row.k]} options={row.options} label={row.label} onChange={(v) => setSetting(row.k, v)} />
    </div></Row>;
  }
  if (row.kind === "bool") {
    return <Row {...shell}><Switch on={!!settings[row.k]} label={row.label} onChange={(v) => setSetting(row.k, v)} /></Row>;
  }
  const isPct = row.kind === "pct", k = isPct ? 100 : 1;
  const val = (settings[row.k] ?? 0) * k;
  const text = isPct ? `${Math.round(val)}%`
    : `${row.digits ? val.toFixed(row.digits) : Math.round(val).toLocaleString("en-US")}${row.unit === "°" ? "°" : ` ${row.unit}`}`;
  return (
    <Row {...shell}>
      <div style={{ flex: `0 1 ${sliderW}px`, minWidth: 160 }}>
        {on && <Slider label={row.label} value={val} valueText={text} min={row.lo * k} max={row.hi * k} step={isPct ? 1 : row.step}
          onChange={(v) => setSetting(row.k, isPct ? v / 100 : v)} />}
      </div>
      <div style={{ ...num, flex: "0 0 84px", textAlign: "right", fontSize: 25, fontWeight: 700, lineHeight: 1, whiteSpace: "nowrap", color: on ? C.text : C.textMuted }}>
        {on ? text : "Off"}
      </div>
      {row.sw ? <Switch on={on} label={row.label} onChange={(v) => setSetting(row.sw, v)} />
        : switchCol ? <div style={{ flex: "0 0 52px" }} /> : null}
    </Row>
  );
}

// What the Auto collapse angle has learned from the front tyres, overall and by
// load. Shown in Fixed mode too, so a driver can see what Auto or Per tyre would
// use before switching to it.
function SlideAngleRow({ settings, gauges, onRelearn }) {
  const learned = gauges.slideLearnedDeg || 0;
  const mode = settings.trailCollapseMode;
  const auto = mode === "auto" || mode === "perTyre";
  const [fl, fr] = Array.isArray(gauges.collapseDeg) ? gauges.collapseDeg : [0, 0];
  const bands = (gauges.slideBandDeg || []).map((d, i) => ((gauges.slideBandConf || [])[i] > 0.5 && d > 0 ? d : 0));
  const deg = (d) => (d > 0 ? `${d.toFixed(1)}°` : "--");
  const inUse = mode === "perTyre" ? `${deg(fl)} left, ${deg(fr)} right` : deg(fl);
  return (
    <Row label="Learned angle"
      text={learned > 0
        ? `${learned.toFixed(1)}°, ${Math.round((gauges.slideConf || 0) * 100)}% sure, grip ${(gauges.tyreGrip || 0).toFixed(2)}${gauges.tyre ? `, on ${TYRE_NAME[gauges.tyre].toLowerCase()}` : ""}.`
        : "Still learning. Drive some corners near the limit."}
      more={"What Auto has worked out from the game’s front-tyre data: the slip angle at which the tyres fully slide, how sure it is, and the peak grip (cornering force ÷ load) the same fit gives. "
        + "Slicks, inters and full wets are learned separately, so a tyre change switches to that tyre’s own memory at once. "
        + "By load is the same thing learned separately at four tyre loads, light to heavy, which is what Per tyre uses: -- is a load it isn’t sure about yet, where it uses the single angle instead. "
        + "It only learns from corners taken on tarmac at speed, off the brakes, and only trusts itself once you’ve used a good part of the tyre. "
        + "Relearn forgets it: use it after changing car or circuit. Demo mode’s tyre forces are made up from g-forces, so nothing it learns there means anything."}
      live={<>
        In use: {inUse}{auto ? "" : " (Fixed)"}
        {bands.some((d) => d > 0) && <><br />By load: {bands.map((d, i) => `${BAND_KN[i]} kN ${deg(d)}`).join(", ")}</>}
      </>}>
      <Btn onClick={onRelearn}>Relearn</Btn>
    </Row>
  );
}

// Live estimate of the delay between the game's physics and the wheel command.
// Terms: the game's frame interval (half a physics frame — what ANY wheel driven
// from 60 Hz frames is behind on average; holding each frame costs the same, so
// it is labelled as the game's, not as a cost of the reconstruction, which reads
// its curve at that same half frame — `RENDER_DELAY_FRAC` in predictor.rs), the
// smoothing group delay (tau = smoothing × 80 ms), and half an output tick. The
// measured frame rate is preferred where the gauges carry it.
function LatencyLine({ settings, gauges }) {
  const frameHz = (gauges?.motionHz || 0) > 10 ? gauges.motionHz : 60;
  const frames = 0.5 * (1000 / frameHz);
  const smoothing = (settings.smoothing || 0) * 80;
  const tick = 1000 / (2 * (settings.ffbUpdateHz || 200));
  return (
    <p style={help} title="Estimated delay between the game's physics and the wheel. Frames: the game sends a new force only ~60 times a second, so any wheel driven from it is half a frame behind on average. Smoothing and update rate are the parts you control. Excludes the game's own pipeline and the base's USB and firmware delay.">
      Estimated delay {(frames + smoothing + tick).toFixed(1)} ms: game frames {frames.toFixed(1)}, smoothing {smoothing.toFixed(1)}, update rate {tick.toFixed(1)}
    </p>
  );
}

// ── Cards ───────────────────────────────────────────────────────────────────

// What the wheel is doing right now, in words.
function wheelState({ status, enabled, runState }) {
  if (!status.deviceOpen) return ["No wheel connected", C.red];
  // Open but not producing force: the engine is re-arming it (something else
  // took the wheel). Saying "connected" here is what used to send the driver
  // hunting for a deselect/reselect.
  if (status.healthy === false) return ["Reconnecting", C.yellow];
  if (!enabled) return ["Connected, force off", C.yellow];
  return {
    1: ["Connected, force on", C.green],
    2: ["Paused, force released", C.yellow],
    3: ["AI driving, force released", C.yellow],
    4: ["AI start, force held", C.yellow],
  }[runState] || ["Connected, waiting for the game", C.textMuted];
}

function WheelCard({ ffb, runState }) {
  const { status, devices, refreshDevices, openDevice, closeDevice, enabled, setEnabled, setSetting } = ffb;
  const [pick, setPick] = useState(false);
  const showList = pick || !status.deviceOpen;
  const [text, tone] = wheelState({ status, enabled, runState });
  return (
    <section aria-label="Wheel" style={{ ...panel, padding: "18px 20px", display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2 style={{ ...heading, overflowWrap: "anywhere" }}>{(status.deviceOpen && status.deviceName) || "Wheel"}</h2>
          <p style={{ margin: "2px 0 0", fontSize: 15, fontWeight: 600, color: tone }}>{text}</p>
        </div>
        <Switch on={enabled} onChange={setEnabled} label="Force feedback" />
      </div>
      {status.error ? <p style={{ ...help, color: C.red }}>{status.error}</p> : null}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
        <HoldButton title="Sends a constant force so you can confirm the wheel responds, independent of telemetry."
          onHold={() => setSetting("testForce", 0.25)} onRelease={() => setSetting("testForce", 0)}>Hold to test force</HoldButton>
        <HoldButton title="Vibrates the wheel at the front lockup pitch through the selected renderer, to confirm rumble works on your base."
          onHold={() => setSetting("testRumble", 0.5)} onRelease={() => setSetting("testRumble", 0)}>Hold to test rumble</HoldButton>
      </div>
      {status.deviceOpen && (
        <Btn kind="quiet" aria-expanded={pick} onClick={() => setPick(!pick)} style={{ alignSelf: "flex-start", marginLeft: -10 }}>
          {pick ? "Hide wheel list" : "Change wheel"}
        </Btn>
      )}
      {showList && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {devices.length === 0 && <p style={help}>No force feedback wheel found. Power it on, install its drivers, then rescan.</p>}
          {devices.map((d) => {
            const active = status.activeIndex === d.index && status.deviceOpen;
            const lost = active && status.healthy === false;
            return (
              <Btn key={d.index} aria-pressed={active} title={active ? "Disconnect" : undefined}
                onClick={() => (active ? closeDevice() : openDevice(d.index))}
                style={{ justifyContent: "space-between", padding: "6px 14px", whiteSpace: "normal", textAlign: "left", ...(active && { border: `2px solid ${C.edge}` }) }}>
                <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{d.name}</span>
                <span style={{ flex: "none", fontWeight: 600, color: lost ? C.yellow : active ? C.green : C.textMuted }}>
                  {lost ? "Reconnecting" : active ? "Connected" : "Connect"}
                </span>
              </Btn>
            );
          })}
          <Btn kind="quiet" onClick={refreshDevices} style={{ alignSelf: "flex-start", marginLeft: -10 }}>Rescan for wheels</Btn>
        </div>
      )}
      {status.deviceOpen && /simucube|granite/i.test(status.deviceName || "") ? (
        <details>
          <summary style={{ fontSize: 15, fontWeight: 600, color: C.ink, cursor: "pointer" }}>Simucube 2 setup</summary>
          <p style={{ ...help, marginTop: 8 }}>
            Run the base’s Reconstruction Filter low (0–1) with this app’s 200–360 Hz output. If grain remains, mute Game Effects,
            Sine Wave and Damper to isolate the app’s rumble and damper, and use the Notch Filter for a single offending frequency.
          </p>
        </details>
      ) : null}
    </section>
  );
}

// Pick, save and delete the named tunings. Saving with no profile chosen asks
// for a name, as Save as… does.
function ProfileBar({ ffb }) {
  const { profiles, activeProfile, dirty, saveProfileAs, saveActive, loadProfile, deleteProfile } = ffb;
  const [name, setName] = useState(null); // null = not naming
  const commit = () => { if (name?.trim()) { saveProfileAs(name); setName(null); } };
  if (name !== null) {
    return (
      <form onSubmit={(e) => { e.preventDefault(); commit(); }} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
        <label htmlFor="ffb-profile-name" style={{ fontSize: 15, fontWeight: 600, color: C.text }}>New profile</label>
        <input id="ffb-profile-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} className="f1-field" placeholder="Name"
          onKeyDown={(e) => { if (e.key === "Escape") setName(null); }} style={{ ...field, width: 210 }} />
        <Btn kind="cta" onClick={commit} disabled={!name.trim()}>Save</Btn>
        <Btn onClick={() => setName(null)}>Cancel</Btn>
      </form>
    );
  }
  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
      {dirty && <span style={{ fontSize: 15, fontWeight: 600, color: C.yellow }}>Unsaved changes</span>}
      <label htmlFor="ffb-profile" style={{ fontSize: 15, fontWeight: 600, color: C.text }}>Profile</label>
      <select id="ffb-profile" value={activeProfile} onChange={(e) => loadProfile(e.target.value)} style={{ ...field, width: 210 }}>
        <option value="" disabled={!!activeProfile}>No profile</option>
        {Object.keys(profiles).map((nm) => <option key={nm} value={nm}>{nm}</option>)}
      </select>
      <Btn kind="cta" onClick={() => (activeProfile ? saveActive() : setName(""))}>Save</Btn>
      <Btn onClick={() => setName("")}>Save as…</Btn>
      <Btn kind="quiet" disabled={!activeProfile} onClick={() => deleteProfile(activeProfile)}>Delete</Btn>
    </div>
  );
}

function TuningCard({ ffb, gauges, sliderW }) {
  const { settings, setSetting, resetSettings, status, resetPeak, relearnSlideAngle } = ffb;
  const [tab, setTab] = useState(0);
  const bar = useRef(null);
  const step = (e) => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    const next = (tab + d + TABS.length) % TABS.length;
    setTab(next);
    bar.current?.querySelectorAll('[role="tab"]')[next]?.focus();
  };
  const rows = TABS[tab].rows.filter((r) => (!r.when || r.when(settings)) && (!r.of || isOn(settings, r.of)));
  const switchCol = TABS[tab].rows.some((r) => r.sw);
  const peak = gauges.peakForce || 0;
  return (
    <section aria-label="Tuning" style={panel}>
      <div ref={bar} role="tablist" aria-label="Tuning groups" onKeyDown={step}
        style={{ display: "flex", flexWrap: "wrap", gap: 6, padding: "14px 16px", borderBottom: `1px solid ${C.line}` }}>
        {TABS.map((t, i) => {
          const sel = i === tab;
          const count = t.rows.filter((r) => r.sw && isOn(settings, r.sw)).length;
          return (
            <Btn key={t.title} id={`ffb-tab-${i}`} role="tab" aria-selected={sel} aria-controls="ffb-tabpanel" tabIndex={sel ? 0 : -1} kind={sel ? "cta" : "quiet"}
              onClick={() => setTab(i)} style={{ padding: "0 16px", ...(!sel && { color: C.text, fontWeight: 600 }) }}>
              {t.title}
              {!sel && count > 0 && <span style={{ fontWeight: 600, color: C.textMuted }}>{count} on</span>}
            </Btn>
          );
        })}
      </div>
      <div role="tabpanel" id="ffb-tabpanel" aria-labelledby={`ffb-tab-${tab}`} style={{ padding: "4px 22px 10px" }}>
        {rows.map((row, i) => {
          if (row.kind === "slideAngle") return <SlideAngleRow key="slide" settings={settings} gauges={gauges} onRelearn={relearnSlideAngle} />;
          if (row.kind === "peak") {
            return (
              <Row key="peak" label="Match to your driving" text="Drive two or three clean laps, then set full-scale force from the peak."
                more="Sets Full-scale force to the peak cornering force seen this session, so the hardest corner just reaches 100%."
                live={`Peak this session: ${peak > 1 ? `${Math.round(peak).toLocaleString("en-US")} N` : "none yet"}`}>
                <div style={{ display: "flex", gap: 10, flex: "none" }}>
                  <Btn disabled={peak < 2000} onClick={() => setSetting("maxForceN", clamp(peak, 4000, 20000))}>Auto-set</Btn>
                  <Btn kind="quiet" onClick={resetPeak}>Reset</Btn>
                </div>
              </Row>
            );
          }
          return <ParamRow key={row.k} row={row} first={i === 0} settings={settings} setSetting={setSetting} gauges={gauges} status={status}
            sliderW={sliderW} switchCol={switchCol} />;
        })}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "12px 22px", borderTop: `1px solid ${C.line}` }}>
        <LatencyLine settings={settings} gauges={gauges} />
        <Btn kind="quiet" onClick={resetSettings}>Reset all to defaults</Btn>
      </div>
    </section>
  );
}

const signed = (v, d) => `${v < 0 ? "−" : "+"}${Math.abs(v || 0).toFixed(d)}`;

function TelemetryCard({ g, exportTrace }) {
  const trace = useTraceExport(exportTrace);
  const steer = Math.round(Math.abs(clamp(g.steer || 0, -1, 1)) * 100);
  return (
    <section aria-label="Telemetry" style={{ ...panel, padding: "18px 22px", display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <h2 style={heading}>Telemetry</h2>
        <Btn onClick={trace.run} disabled={trace.busy}>Export trace</Btn>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: "16px 18px" }}>
        <Stat label="Speed" value={`${Math.round(g.speed || 0)} km/h`} />
        <Stat label="Lateral" value={`${Math.abs(g.lateralG || 0).toFixed(1)} G`} />
        <Stat label="Longitudinal" value={`${(g.longitudinalG || 0).toFixed(1).replace("-", "−")} G`} />
        <Stat label="Front force" value={`${Math.round(g.frontForce || 0).toLocaleString("en-US")} N`} />
        <Stat label="Vertical load" value={`${Math.round(g.vertLoad || 0).toLocaleString("en-US")} N`} />
        <Stat label="Sideslip" value={`${(g.sideslipDeg || 0).toFixed(1).replace("-", "−")}°`} />
        <Stat label="Friction" value={(g.friction || 0).toFixed(2)} />
        <Stat label="Rumble" value={(g.rumble || 0) > 0.005 ? `${g.rumble.toFixed(2)} at ${Math.round(g.rumbleHz || 0)} Hz` : (g.rumble || 0).toFixed(2)} />
        <Stat label="Slip front / rear" value={`${signed(g.frontSlipRatio, 2)} / ${signed(g.rearSlipRatio, 2)}`} />
        <Stat label="Front surface" value={surfaceText(g.surfaceFl, g.surfaceFr)} warn={isKerbOrOff(g.surfaceFl) || isKerbOrOff(g.surfaceFr)} />
        <Stat label="ABS" value={g.abs == null ? "--" : g.abs ? "On" : "Off"} />
        <Stat label="Front tyre damage" value={g.tyreDamage ? `${g.tyreDamage[0]}% / ${g.tyreDamage[1]}%` : "--"}
          warn={!!g.tyreDamage && Math.max(...g.tyreDamage) >= 5} />
        <Stat label="Session" value={sessionTypeName(g.sessionType || 0)} />
        <Stat label="Driving" value={g.aiControl ? "AI" : "You"} warn={!!g.aiControl} />
        <Stat label="On track" value={`${DRIVER_STATUS[g.driverStatus] || "--"}${g.pitStatus ? " (pit)" : ""}`} />
        <Stat label="Packets" value={(g.udpPackets || 0).toLocaleString("en-US")} />
        <Stat label="Physics" value={`${Math.round(g.motionHz || 0)} Hz`} warn={(g.motionHz || 0) > 0 && g.motionHz < 50} />
        <Stat label="Knot clock" value={g.gameClock == null ? "--" : g.gameClock ? "Game" : "Arrival"} warn={g.gameClock === false} />
        <Stat label="Tick late" value={(g.tickLateUs || 0) > 0 ? `${Math.round(g.tickLateUs)} µs` : "--"} warn={(g.tickMaxLateUs || 0) > 1500} />
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "16px 28px", borderTop: `1px solid ${C.line}`, paddingTop: 16 }}>
        <div style={{ flex: "1 1 150px" }}><Meter label="Throttle" value={g.throttle} color={C.green} /></div>
        <div style={{ flex: "1 1 150px" }}><Meter label="Brake" value={g.brake} color={C.red} /></div>
        <div style={{ flex: "1 1 150px" }}><Meter label="Steering" value={g.steer} color={C.cyan} bipolar
          text={steer ? `${steer}% ${g.steer >= 0 ? "right" : "left"}` : "Centre"} /></div>
      </div>
      <p role="status" style={{ ...help, color: trace.color, overflowWrap: "anywhere" }}>{trace.msg}</p>
    </section>
  );
}

export default function FfbScreen({ ffb }) {
  const { settings, exportTrace } = ffb;
  // Subscribed here (not in useFfbEngine) so the ~30 Hz gauge stream only
  // re-renders this screen while it's mounted — never the whole app.
  const gauges = useFfbGauges();
  const { w } = useViewport();
  const narrow = w < 1240; // down to the native window's 1024 floor, still two columns
  const [scopeCh, setScopeCh] = useState("torque");

  const g = gauges || {};
  const torque = g.torque || 0;
  const torquePct = Math.round(Math.abs(torque) * 100);
  const clipPct = (g.clip || 0) * 100;
  const clipColor = clipPct < 2 ? C.green : clipPct < 15 ? C.yellow : C.red;
  const peakAngles = limitReadout(g);

  return (
    <main style={{ padding: narrow ? "20px 20px 32px" : "24px 32px 40px", display: "flex", flexDirection: "column", gap: 20,
      width: "100%", maxWidth: 1680, margin: "0 auto", boxSizing: "border-box", fontFamily: FONT.ui, fontSize: 15, lineHeight: 1.5, color: C.text }}>

      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "16px 24px" }}>
        <h1 style={{ margin: 0, fontSize: 30, fontWeight: 800, lineHeight: 1.2, flex: "1 1 240px" }}>Force feedback</h1>
        <ProfileBar ffb={ffb} />
      </div>

      {!inTauri && (
        <div style={{ ...panel, padding: "14px 20px", background: C.yellowBg, borderColor: C.yellowLine, color: C.text }}>
          Force feedback needs the native app. Run <code style={{ fontFamily: FONT.mono }}>npm run tauri:dev</code>: a browser can’t drive a wheel.
        </div>
      )}

      <div style={{ display: "flex", flexWrap: "wrap", gap: narrow ? 16 : 20, alignItems: "flex-start" }}>
        {/* LEFT: the wheel, live */}
        <div style={{ flex: `1 1 ${narrow ? 320 : 370}px`, minWidth: 0, display: "flex", flexDirection: "column", gap: 16 }}>
          <WheelCard ffb={ffb} runState={g.runState ?? 0} />

          <section aria-label="Wheel torque" style={{ ...panel, padding: "18px 20px", display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 12 }}>
              <div>
                <h2 style={heading}>Wheel torque</h2>
                <div style={{ ...num, fontSize: 60, fontWeight: 700, lineHeight: 1, marginTop: 6, color: Math.abs(torque) > 0.98 ? C.red : C.text, whiteSpace: "nowrap" }}>
                  {torquePct}%
                  <span style={{ fontFamily: FONT.ui, fontSize: 18, fontWeight: 600, marginLeft: 10 }}>{torquePct ? (torque >= 0 ? "right" : "left") : ""}</span>
                </div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div style={{ fontSize: 15, color: C.textMuted }}>Clipping</div>
                <div style={{ ...num, fontSize: 26, fontWeight: 700, lineHeight: 1.2, color: clipColor }}>{clipPct < 2 ? "None" : `${Math.round(clipPct)}%`}</div>
              </div>
            </div>
            <TorqueBar value={torque} />
            <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, borderTop: `1px solid ${C.line}`, paddingTop: 14 }}>Output history</h3>
            <div style={{ alignSelf: "flex-start" }}>
              <Segmented value={scopeCh} options={SCOPE_CHANNELS} onChange={setScopeCh} label="Output channel" pad={narrow ? 8 : 11} />
            </div>
            <Scope gauges={gauges} channel={scopeCh} />
          </section>

          <section aria-label="Tyre grip" style={{ ...panel, padding: "18px 20px", display: "flex", flexDirection: "column", gap: 12 }}>
            <h2 style={heading}>Tyre grip</h2>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 20, alignItems: "center", justifyContent: "center" }}>
              <LimitDial value={g.frontLimit} />
              <div style={{ flex: "1 1 150px", display: "flex", flexDirection: "column", gap: 14 }}>
                {/* Classic's understeer index — the Aligning model doesn't use it. */}
                {isClassic(settings) && <Meter label="Understeer" value={g.understeer} color={C.red} />}
                <Meter label="Oversteer" value={g.oversteer} color={C.yellow} />
                <Meter label="Front slip" value={g.frontSlip} color={C.cyan} />
                <Meter label="Rear slip" value={g.rearSlip} color={C.green} />
                {/* How much steering weight the front tyres' trail still gives:
                    100% gripping, falling to Weight at full slide as they let go. */}
                {isAligning(settings) && <Meter label="Trail" value={g.trail} color={C.mark} />}
              </div>
            </div>
            <p style={help}>The mark on the dial is peak grip.{peakAngles ? ` ${peakAngles}.` : ""}</p>
          </section>
        </div>

        {/* RIGHT: tuning, then the numbers */}
        <div style={{ flex: `999 1 ${narrow ? 560 : 620}px`, minWidth: 0, display: "flex", flexDirection: "column", gap: 16 }}>
          <TuningCard ffb={ffb} gauges={g} sliderW={narrow ? 170 : 260} />
          <TelemetryCard g={g} exportTrace={exportTrace} />
        </div>
      </div>

      <p style={help}>
        <strong style={{ color: C.text }}>In the game:</strong> telemetry on, UDP format 2026, 60 Hz, Your Telemetry unrestricted,
        and in-game force feedback strength at 0%. The UDP port is set in Settings, under Connection.
      </p>
    </main>
  );
}

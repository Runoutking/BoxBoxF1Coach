// ─── LEADERBOARD SETTINGS ───────────────────────────────────────────────────
// The master switch, what your identity actually is, and a way to take a
// published lap back down.
//
// The honest-limits block is the point of this panel. An anonymous account is
// the right default — nobody should have to make an account to put a lap on a
// board — but it has consequences a driver will otherwise only discover by
// losing something: the account lives in this install's browser storage, so
// clearing it or moving to a new PC means the entries stay up but stop being
// yours to change. Saying so here is cheaper than a support conversation later.

import { useCallback, useEffect, useState } from "react";
import { C } from "../lib/ui/tokens.js";
import { formatLapTime } from "../lib/format.js";
import { boardLabel } from "../lib/leaderboard/boardKey.js";
import { myEntries, deleteEntry, available } from "../lib/leaderboard/api.js";
import { currentUserId, isSignedIn, signOut } from "../lib/leaderboard/identity.js";
import { secOf } from "../lib/leaderboard/entries.js";
import { configured } from "../lib/leaderboard/config.js";
import { Btn, Switch, help, num } from "./ui/controls.jsx";
import { Row } from "./ui/settingsLayout.jsx";

export default function LeaderboardSettings({ enabled, setEnabled, driver }) {
  const [entries, setEntries] = useState(null);
  const [busy, setBusy] = useState(false);
  const uid = currentUserId();

  const refresh = useCallback(async () => {
    if (!enabled || !isSignedIn()) { setEntries(null); return; }
    setEntries(await myEntries({ enabled }));
  }, [enabled]);

  useEffect(() => { refresh(); }, [refresh]);

  const remove = async (entry) => {
    const ok = window.confirm(
      `Take this lap off the leaderboard?\n\n${boardLabel(entry.boardId)}\n` +
      `${formatLapTime(secOf(entry.lapTimeMs), 3)}\n\n` +
      `It stops being visible to other drivers straight away. You can publish another lap to this board afterwards.`);
    if (!ok) return;
    setBusy(true);
    const res = await deleteEntry(entry.boardId);
    setBusy(false);
    if (res.ok) refresh();
    else window.alert(res.reason);
  };

  const forget = () => {
    const ok = window.confirm(
      "Forget this driver identity?\n\n" +
      "Laps you have already published STAY on the boards — but they stop being yours, " +
      "so you will not be able to replace or remove them. A new identity is created next " +
      "time you publish.\n\nThis cannot be undone.");
    if (ok) { signOut(); setEntries(null); }
  };

  const listNote = !available({ enabled }) ? "Offline. Connect to see or remove your published laps."
    : !isSignedIn() || entries?.length === 0 ? "You haven’t published any laps yet."
    : entries === null ? "Loading…"
    : "Removing one takes it off the board straight away.";

  return (
    <>
      <Row first label="Online leaderboards"
        text="Compare your laps with other drivers’ and download theirs as references. When off, the app makes no leaderboard requests. Nothing is published unless you press Publish on a lap."
        below={!configured && <p style={{ ...help, color: C.orange }}>This build has no leaderboard server configured, so the boards will stay empty.</p>}>
        <Switch on={enabled} onChange={setEnabled} label="Online leaderboards" />
      </Row>

      {enabled && configured && (
        <>
          <Row label="Published as" text="Follows your driver name. Laps already published keep the name they went up with.">
            <span style={{ fontSize: 17, fontWeight: 700, overflowWrap: "anywhere" }}>
              {driver?.name || "--"}
              {driver?.team && <span style={{ fontWeight: 400, color: C.textMuted }}>, {driver.team}</span>}
            </span>
          </Row>

          <Row label="Your published laps" text={listNote} />
          {available({ enabled }) && (entries || []).map((e) => (
            <Row key={e.boardId} label={boardLabel(e.boardId)}>
              <span style={{ ...num, fontSize: 26, fontWeight: 700 }}>{formatLapTime(secOf(e.lapTimeMs), 3)}</span>
              <Btn kind="quiet" danger disabled={busy} onClick={() => remove(e)} aria-label={`Remove the ${boardLabel(e.boardId)} lap`}>Remove</Btn>
            </Row>
          ))}

          <Row label="Driver identity" text={uid
            ? <>Anonymous, starting {uid.slice(0, 8)}, and stored only in this install. If you clear the app’s data or move to another
              device, your laps stay up but you can no longer change them, and it can’t be recovered.</>
            : "Not created yet. One is made the first time you publish a lap: no sign-up, no email."}>
            {uid && <Btn danger onClick={forget}>Forget identity</Btn>}
          </Row>
        </>
      )}
    </>
  );
}

// v452 online係：オンライン対戦の複数端末の模擬（§9）と、アプリの実際の書き込みが Rules で通るかの確認（§10）。
// アプリの js/onlineBattle.js・js/lyricsQuizBattleFirebase.js などを、端末ごとに別々に読み込んで（?device=名前）、
// ローカルの Realtime Database エミュレーターだけに繋いで動かす。画面（DOM）は使わず、画面が呼ぶ関数を順に呼ぶ。
// 本番には一切繋がない（lib.mjs が 127.0.0.1 以外への通信と名前解決を拒否し、回数を記録する）。
//
// 使い方：node --import ./loader.mjs battle-flow.mjs [Rulesの名前=ファイル;...]
import { setMaxListeners } from "node:events";
import { readFileSync, writeFileSync } from "node:fs";
import { putRules, adminGet, adminSet, blockedExternal, sleep, waitFor } from "./lib.mjs";

const REPO = new URL("../../../", import.meta.url);
const REPO_JS = new URL("js/", REPO).href;
const readText = (p) => readFileSync(/^[A-Za-z]:|^\//.test(p) ? p : new URL(p, REPO), "utf8");
const RULESETS = (process.argv[2] ?? "v22=firebase/database.rules.proposed.json").split(";").filter(Boolean).map((s) => s.split("="));

// ---- node で動かすための最小限の偽物 ----
const store = new Map();
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k), clear: () => store.clear(), key: (i) => [...store.keys()][i] ?? null, get length() { return store.size; } };
// 画面の部品は作るだけで表示しない（onlineBattlePresence.js が「確認中」の帯を出すため）
const fakeElement = () => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, setAttribute() {}, append() {}, appendChild() {}, remove() {}, addEventListener() {}, textContent: "" });
globalThis.document ??= Object.assign(new EventTarget(), { visibilityState: "visible", hidden: false, createElement: fakeElement, getElementById: () => null, querySelector: () => null, body: Object.assign(fakeElement(), { dataset: {} }) });
globalThis.window ??= globalThis;
setMaxListeners(200, globalThis.document);
globalThis.__EMU_DEVICES__ = {};

const results = [];
function check(group, desc, pass, detail = "") {
  results.push({ group, desc, pass: Boolean(pass), detail });
  console.log(`${pass ? "✅" : "❌"} [${group}] ${desc}${pass ? "" : ` — ${detail}`}`);
}

let devSeq = 0;
async function device(ns, uid) {
  devSeq += 1;
  const name = `d${devSeq}`;
  globalThis.__EMU_DEVICES__[name] = { ns, dbPort: 9924, uid };
  const ob = await import(`${REPO_JS}onlineBattle.js?device=${name}`);
  const lq = await import(`${REPO_JS}lyricsQuizBattleFirebase.js?device=${name}`);
  const ib = await import(`${REPO_JS}instantBattleFirebase.js?device=${name}`);
  const client = await import(`${new URL("./stubs/firebaseClient.js", import.meta.url).href}?device=${name}`);
  const db = await import("firebase/database");
  return { name, uid, ob, lq, ib, client, db, offline: () => db.goOffline(client.database), online: () => db.goOnline(client.database) };
}

const resultOf = (correct, elapsed) => ({ completed: true, common: { elapsedMs: elapsed, correctCount: correct, missCount: 5 - correct }, detail: { reachedQuestionNumber: 5 } });

async function audioBattle(label, ns, n) {
  const G = `${label} 音源対戦 ${n}人`;
  const devs = [];
  for (let i = 0; i < n; i += 1) devs.push(await device(ns, `u${n}p${i}`));
  const [host, ...guests] = devs;
  const created = await host.ob.createRoom({ playerName: "ホスト", maxPlayers: n, gameMode: "timeAttack" });
  check(G, "ルームを作れる", created.ok, JSON.stringify(created));
  if (!created.ok) return;
  const roomId = created.roomId;
  // 同時に参加（本当に同時に送る）
  const joins = await Promise.all(guests.map((g, i) => g.ob.joinRoom({ roomId, playerName: `ゲスト${i + 1}` })));
  check(G, `${n - 1}人が同時に参加できる`, joins.every((j) => j.ok), JSON.stringify(joins.filter((j) => !j.ok)));
  const extra = await device(ns, `u${n}extra`);
  const full = await extra.ob.joinRoom({ roomId, playerName: "定員オーバー" });
  check(G, "定員を超える参加は断られる（アプリの確認）", !full.ok && full.reason === "full", JSON.stringify(full));
  let room = await adminGet(ns, `rooms/${roomId}`);
  check(G, "playerCount と players の数が一致", room.playerCount === Object.keys(room.players).length && room.playerCount === n, `${room.playerCount}/${Object.keys(room.players).length}`);
  const readies = await Promise.all(guests.map((g) => g.ob.setReady({ roomId, ready: true })));
  check(G, "全員が準備完了にできる", readies.every((r) => r.ok !== false));
  const start = await host.ob.startBattle({ roomId, settings: room.settings });
  check(G, "対戦を始められる", start.ok, JSON.stringify(start));
  if (!start.ok) return;
  const fc = await host.ob.finishCountdown({ roomId });
  check(G, "カウントダウンを終えられる", fc.ok, JSON.stringify(fc));
  const matchId = start.matchId;
  const inits = await Promise.all(devs.map((d) => d.ob.initializeMyMatchProgress({ roomId, matchId })));
  check(G, "全員が進み具合を作れる", inits.every((r) => r.ok), JSON.stringify(inits));
  // 進み具合：順序の入れ替え（3 を先に、2 を後に届ける）→ 減らす書き込みは拒否され、3 のまま
  const g0 = guests[0] ?? host;
  await g0.ob.submitAnswerProgress({ roomId, matchId, answeredCount: 3 });
  const late = await g0.ob.submitAnswerProgress({ roomId, matchId, answeredCount: 2 });
  const prog = await adminGet(ns, `rooms/${roomId}/matches/${matchId}/progress/${g0.uid}`);
  check(G, "順序が入れ替わって古い進み具合が後から届いても、減らない", prog.answeredCount === 3, `${JSON.stringify(late)} → ${prog.answeredCount}`);
  // 全員が結果を送る（同じ結果を2回＝二重送信も試す）
  const fin = await Promise.all(devs.map((d, i) => d.ob.finishMyMatch({ roomId, matchId, result: resultOf(5 - (i % 3), 20000 + i * 1000), answeredCount: 5 })));
  check(G, "全員が結果を送れる", fin.every((r) => r.ok), JSON.stringify(fin.filter((r) => !r.ok)));
  const dup = await g0.ob.finishMyMatch({ roomId, matchId, result: resultOf(5, 1), answeredCount: 5 });
  const stored = await adminGet(ns, `rooms/${roomId}/matches/${matchId}/results/${g0.uid}`);
  check(G, "違う結果の二重送信で、最初の結果が上書きされない", stored.common.elapsedMs !== 1, `${JSON.stringify(dup)} elapsed=${stored.common.elapsedMs}`);
  const finalize = await host.ob.finalizeMatchIfReady({ roomId, matchId });
  room = await adminGet(ns, `rooms/${roomId}`);
  check(G, "全員の結果がそろうと結果画面（status=result）へ", room.status === "result", `${JSON.stringify(finalize)} ${room.status}`);
  // 全員の端末が読む結果が同じ（同じデータを読む）
  const reads = await Promise.all(devs.map(async (d) => JSON.stringify((await d.db.get(d.db.ref(d.client.database, `rooms/${roomId}/matches/${matchId}/results`))).val())));
  check(G, "全員の端末で結果が一致", new Set(reads).size === 1);
  // 終わった試合への回答・結果は拒否
  let lateRes;
  try { await g0.db.set(g0.db.ref(g0.client.database, `rooms/${roomId}/matches/${matchId}/progress/${g0.uid}/answeredCount`), 5); lateRes = "allowed"; } catch { lateRes = "denied"; }
  check(G, "終わった試合へ進み具合を書けない", lateRes === "denied", lateRes);
  // 結果の表示中にゲストが閉じる（切断）→ ロビーに戻す・再戦
  if (guests[1]) guests[1].offline();
  await host.ob.returnRoomToLobby({ roomId });
  await Promise.all(guests.filter((g, i) => i !== 1).map((g) => g.ob.markResultReturned({ roomId })));
  room = await adminGet(ns, `rooms/${roomId}`);
  check(G, "結果表示中に1人が閉じても、ホストはロビーへ戻せる", room.status === "waiting", room.status);
  if (guests[1]) { guests[1].online(); await guests[1].ob.joinRoom({ roomId, playerName: "ゲスト2" }); }
  await Promise.all(guests.map((g) => g.ob.setReady({ roomId, ready: true })));
  room = await adminGet(ns, `rooms/${roomId}`);
  const start2 = await host.ob.startBattle({ roomId, settings: room.settings });
  check(G, "再戦を始められる（新しい試合 ID）", start2.ok && start2.matchId !== matchId, JSON.stringify(start2));
  if (start2.ok) {
    const m2 = await adminGet(ns, `rooms/${roomId}/matches/${start2.matchId}`);
    check(G, "再戦の試合に前の結果が残っていない", !m2.results && !m2.progress);
    // 前の試合へ結果を送り直しても拒否
    let r;
    try { await g0.db.set(g0.db.ref(g0.client.database, `rooms/${roomId}/matches/${matchId}/results/${g0.uid}x`), resultOf(5, 1)); r = "allowed"; } catch { r = "denied"; }
    check(G, "前の試合へ結果を書けない（古い画面のデータ）", r === "denied", r);
    await host.ob.finishCountdown({ roomId });
    // ホストが途中で閉じる → 接続が切れたと分かったら、参加者がホストを引き継ぐ
    if (guests.length) {
      host.offline();
      const flagged = await waitFor(async () => (await adminGet(ns, `rooms/${roomId}/players/${host.uid}/connected`)) === false, { timeoutMs: 8000 });
      check(G, "ホストが閉じると connected=false（onDisconnect）", flagged);
      const claim = await guests[0].ob.claimHostIfDisconnected({ roomId });
      const newHost = await adminGet(ns, `rooms/${roomId}/host`);
      check(G, "参加者がホストを引き継げる", newHost === guests[0].uid, `${JSON.stringify(claim)} host=${newHost}`);
      // 残りの人だけで対戦を終えられる（離脱したホストは leftDuringMatch がなくても finalize の force で終わる）
      await Promise.all(guests.map((g) => g.ob.initializeMyMatchProgress({ roomId, matchId: start2.matchId })));
      await Promise.all(guests.map((g, i) => g.ob.finishMyMatch({ roomId, matchId: start2.matchId, result: resultOf(3, 30000 + i), answeredCount: 5 })));
      const f2 = await guests[0].ob.finalizeMatchIfReady({ roomId, matchId: start2.matchId, force: true });
      room = await adminGet(ns, `rooms/${roomId}`);
      check(G, "ホストが離脱しても、新しいホストで対戦を終えられる", room.status === "result", `${JSON.stringify(f2)} ${room.status}`);
      host.online();
    }
  }
  for (const d of [...devs, extra]) d.offline();
}

// 歌詞クイズ対戦の早押し：ホストが問題を出し、参加者が同時に正解する。勝者は1人だけ・全員の読みが一致。
async function lyricsSteal(label, ns, n, oneStep) {
  const G = `${label} 早押し ${n}人${oneStep ? "（アプリの今の送り方）" : ""}`;
  const devs = [];
  for (let i = 0; i < n; i += 1) devs.push(await device(ns, `l${oneStep ? "b" : "a"}${n}p${i}`));
  const [host] = devs;
  const roomId = `L${oneStep ? "b" : "a"}${n}${Date.now().toString(36)}`;
  const matchId = "lm1";
  const t = Date.now();
  // ルームの準備（ロビーの流れは audioBattle で確かめたので、ここでは試合の途中から始める）
  await adminSet(ns, `rooms/${roomId}`, {
    host: host.uid, version: 1, status: "playing", createdAt: t, maxPlayers: 10, maxSpectators: 10, playerCount: n, gameMode: "lyricsQuiz", activeMatchId: matchId, seed: 1,
    settings: { questionCountValue: "5", battleRuleId: "steal", battleRuleVersion: 2, answerPoolSizeValue: 4 },
    players: Object.fromEntries(devs.map((d) => [d.uid, { name: d.uid, connected: true }])),
    matches: { [matchId]: { participants: Object.fromEntries(devs.map((d) => [d.uid, { displayName: d.uid, isHost: d === host }])) } },
  });
  const sq = await host.lq.startLyricsQuizQuestion({ roomId, matchId, questionIndex: 0, scoreSnapshot: { questionsScoredCount: 0, updatedAt: t, scoresByUid: {} } });
  check(G, "ホストが問題を出せる", sq.ok, JSON.stringify(sq));
  // 全員がほぼ同時に正解を送る（アプリの関数。Rules の案のブランチでは「1回で送る→拒否なら2段階」）
  const subs = await Promise.all(devs.map((d) => d.lq.submitLyricsQuizAnswerWithStealClaim({ roomId, matchId, questionIndex: 0, selectedSongId: "song-001", hintLevel: 1, attemptWinnerClaim: true })));
  const winner = await adminGet(ns, `rooms/${roomId}/matches/${matchId}/questionClaims/0/winner`);
  const answers = await adminGet(ns, `rooms/${roomId}/matches/${matchId}/answers/0`);
  check(G, "勝者は1人だけ書かれる", winner && typeof winner.uid === "string", JSON.stringify(subs));
  check(G, "全員の回答が保存される（負けた人の回答も失われない）", Object.keys(answers ?? {}).length === n, `${Object.keys(answers ?? {}).length}件`);
  check(G, "アプリの判定：勝ちは1人・ほかは負け（lost-race）", subs.filter((r) => r.outcome === "won").length === 1 && subs.filter((r) => r.outcome === "lost-race").length === n - 1, JSON.stringify(subs));
  const reads = await Promise.all(devs.map(async (d) => JSON.stringify((await d.db.get(d.db.ref(d.client.database, `rooms/${roomId}/matches/${matchId}/questionClaims/0/winner/uid`))).val())));
  check(G, "全員の端末で勝者が一致", new Set(reads).size === 1);
  const res = await host.lq.resolveLyricsQuizQuestion({ roomId, matchId });
  let late;
  try { await devs[n - 1].db.set(devs[n - 1].db.ref(devs[n - 1].client.database, `rooms/${roomId}/matches/${matchId}/answers/0/${devs[n - 1].uid}x`), { selectedSongId: "s", hintLevel: 1, answeredAt: 1, submittedAt: 1 }); late = "allowed"; } catch { late = "denied"; }
  check(G, "締め切った問題に答えられない", res.ok && late === "denied", `${JSON.stringify(res)} ${late}`);
  for (const d of devs) d.offline();
}

// 一瞬バトル：部外者・観戦者の「音が鳴らなかった」報告
async function instantAudioFailure(label, ns) {
  const G = `${label} 一瞬バトルの音の失敗の報告`;
  const host = await device(ns, "ih"), guest = await device(ns, "ig"), outsider = await device(ns, "ix");
  const roomId = `I${Date.now().toString(36)}`;
  await adminSet(ns, `rooms/${roomId}`, { host: "ih", version: 1, status: "playing", createdAt: Date.now(), maxPlayers: 4, maxSpectators: 10, playerCount: 2, gameMode: "instantBattle", activeMatchId: "im", seed: 1, settings: {}, players: { ih: { name: "h", connected: true }, ig: { name: "g", connected: true } }, matches: { im: { participants: { ih: { displayName: "h", isHost: true }, ig: { displayName: "g", isHost: false } } } } });
  await host.ib.startInstantBattleQuestion({ roomId, matchId: "im", questionIndex: 0 });
  const og = await guest.ib.reportInstantBattleAudioFailure({ roomId, matchId: "im", questionIndex: 0 });
  const ox = await outsider.ib.reportInstantBattleAudioFailure({ roomId, matchId: "im", questionIndex: 0 });
  check(G, "参加者は報告できる（仕様）", og.ok !== false, JSON.stringify(og));
  const fails = await adminGet(ns, `rooms/${roomId}/matches/im/audioFailures/0`);
  check(G, "部外者の報告は Rules で拒否される（拒否されなければ、ホストがその問題を無効にする材料になる）", !(fails && fails.ix), JSON.stringify(ox));
  for (const d of [host, guest, outsider]) d.offline();
}

for (const [label, file] of RULESETS) {
  const ns = `demo-v452-flow-${label}-${Date.now().toString(36)}`;
  await putRules(ns, readText(file));
  if (process.env.FLOW_ONLY !== "lyrics") for (const n of [2, 3, 5, 10]) await audioBattle(label, ns, n);
  for (const n of [2, 5, 10]) await lyricsSteal(label, ns, n, false);
  await instantAudioFailure(label, ns);
}
const pass = results.filter((r) => r.pass).length;
console.log(`\n=== 模擬対戦：${results.length} 件中 ${pass} 件成功・外部への通信の試み ${blockedExternal.length} 件 ===`);
if (process.argv[3]) writeFileSync(process.argv[3], JSON.stringify({ results, blockedExternal: blockedExternal.length }, null, 1));
process.exit(0);

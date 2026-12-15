// v453 online2係（2026-12-16）の直しのテスト。エミュレーター（本番 Rules v2.2）の模擬で見つけた2つの不具合：
// ① 端末の時計のずれ：ルームへの招待・一緒に遊ぶ招待が、時計が2分以上ずれた端末から送れない（Rules が createdAt を
//    サーバー時刻±2分で確かめる）。早押しの「3分間操作していません」が、参加者の時計のずれの分だけ早く／遅く出る。
//    → 招待はサーバー時刻の推定（js/serverClock.js・js/presencePayloads.js の createServerClock）で書き、期限もそれで判定する。
//      操作の記録（questionActivity）はサーバーの時刻（serverTimestamp）で書く。
// ② 画面ロック中にキックされた・ルームが消えた後に画面を戻すと、connected だけの「幽霊の参加者」が作られる。
//    → 自分の記録がまだあるときだけ connected を書く。キックを検知したら見張りと切断時の予約を止める（js/onlineBattle.js）。
// どちらもアプリ側だけの直しで、Rules は変えていない。
import { assertEqual } from "./test-utils.js";
import { createServerClock, computeServerNowMs } from "../js/presencePayloads.js";

// 偽物の購読：push(値) でオフセットが届いたことにする
function fakeSubscription() {
  let listener = null;
  let subscribeCount = 0;
  return {
    subscribe: (onOffset) => {
      subscribeCount += 1;
      listener = onOffset;
    },
    push: (value) => listener && listener(value),
    get subscribeCount() {
      return subscribeCount;
    },
  };
}

export async function runV453OnlineClockPresenceTests() {
  const local = 1_000_000;
  const sub = fakeSubscription();
  const clock = createServerClock({ subscribe: sub.subscribe, now: () => local, setTimer: () => {} });
  assertEqual(sub.subscribeCount, 0, "サーバー時計：作っただけでは購読を始めない（使うときに始める）");
  assertEqual(clock.getNowMs(), local, "サーバー時計：オフセットが届く前は端末の時計のまま");
  clock.getNowMs();
  assertEqual(sub.subscribeCount, 1, "サーバー時計：購読は1回だけ");
  sub.push(-180_000);
  assertEqual([clock.getNowMs(), clock.hasOffset()], [local - 180_000, true], "サーバー時計：端末の時計が3分進んでいても、サーバー時刻に直す");
  sub.push(600_000);
  assertEqual(clock.getNowMs(), local + 600_000, "サーバー時計：オフセットが変わったら新しい値を使う（端末の時計が10分遅れている）");
  sub.push("壊れた値");
  assertEqual(clock.getNowMs(), local, "サーバー時計：数でない値はずれ0として扱う");

  // readNowMs：オフセットが届くまで待つ／届かなければ待ち時間で諦めて端末の時計
  const sub2 = fakeSubscription();
  const clock2 = createServerClock({ subscribe: sub2.subscribe, now: () => local, setTimer: () => {} });
  const pending = clock2.readNowMs();
  sub2.push(-120_500);
  assertEqual(await pending, local - 120_500, "サーバー時計（書く前）：オフセットが届くのを待ってからサーバー時刻を返す");
  let fire = null;
  const clock3 = createServerClock({ subscribe: () => {}, now: () => local, setTimer: (fn) => (fire = fn) });
  const timedOut = clock3.readNowMs({ maxWaitMs: 1500 });
  fire();
  assertEqual(await timedOut, local, "サーバー時計（書く前）：オフセットが届かなければ、待ち時間のあと端末の時計で続ける（送れなくはしない）");
  const clock4 = createServerClock({
    subscribe: () => {
      throw new Error("購読できない");
    },
    now: () => local,
    setTimer: (fn) => fn(),
  });
  assertEqual(await clock4.readNowMs(), local, "サーバー時計：購読で例外が出ても端末の時計で続ける");
  assertEqual(computeServerNowMs(local, undefined), local, "computeServerNowMs：オフセット無しは端末の時計（今までどおり）");

  // 招待の createdAt が Rules（サーバー時刻±2分）を通るか：ずれた端末でも、サーバー時計で書けば通る
  const serverNow = 5_000_000;
  const withinRules = (createdAt) => createdAt <= serverNow + 120_000 && createdAt >= serverNow - 120_000;
  const results = [-600_000, -180_000, 180_000, 600_000].map((skew) => {
    const s = fakeSubscription();
    const c = createServerClock({ subscribe: s.subscribe, now: () => serverNow + skew, setTimer: () => {} });
    c.getNowMs();
    s.push(-skew);
    return [withinRules(serverNow + skew), withinRules(c.getNowMs())];
  });
  assertEqual(results, [[false, true], [false, true], [false, true], [false, true]], "招待の時刻：端末の時計が±3分・±10分ずれると前は Rules で拒否、今はサーバー時刻で書くので通る");
}

// 画面・通信のファイルで、上の直しが正しい場所で使われているか（ソースの文字で確かめる）
async function fetchSource(path) {
  const response = await fetch(path);
  return response.text();
}

export async function runV453OnlineClockPresenceWiringTests(readSource = fetchSource) {
  const roomInvites = await readSource("js/roomInvites.js");
  const playInvites = await readSource("js/playInvites.js");
  const lyricsFirebase = await readSource("js/lyricsQuizBattleFirebase.js");
  const roomInviteUi = await readSource("js/roomInviteUi.js");
  const playInviteUi = await readSource("js/playInviteUi.js");
  const onlineBattle = await readSource("js/onlineBattle.js");
  const onlineBattleScreen = await readSource("js/onlineBattleScreen.js");
  const serverClock = await readSource("js/serverClock.js");
  const sw = await readSource("sw.js");

  assertEqual([roomInvites.includes("nowMs: await readServerNowMs()"), roomInvites.includes("nowMs: Date.now()")], [true, false], "ルームへの招待：サーバー時刻の推定で createdAt・expiresAt を書く");
  assertEqual([playInvites.includes("const nowMs = await readServerNowMs();"), /const nowMs = Date\.now\(\);/.test(playInvites)], [true, false], "一緒に遊ぶ招待：サーバー時刻の推定で createdAt・expiresAt を書く");
  assertEqual(
    [/questionActivity\/\$\{questionIndex\}\/\$\{uid\}`\), serverTimestamp\(\)\)/.test(lyricsFirebase), /questionActivity\/\$\{questionIndex\}\/\$\{uid\}`\), Date\.now\(\)\)/.test(lyricsFirebase)],
    [true, false],
    "早押しの操作の記録：サーバーの時刻（serverTimestamp）で書く（3分の放置の判定が参加者の時計に左右されない）"
  );
  assertEqual(/activeInvites = listActiveInvites\(latestRawInvites, now\)/.test(roomInviteUi) && /const now = getServerNowMs\(\);\n  activeInvites/.test(roomInviteUi), true, "届いたルームへの招待：期限はサーバー時刻の推定で判定する");
  assertEqual(/const now = getServerNowMs\(\);\n  const activeAwaitingDecision/.test(playInviteUi), true, "届いた一緒に遊ぶ招待：期限はサーバー時刻の推定で判定する");
  assertEqual(serverClock.includes('ref(database, ".info/serverTimeOffset")'), true, "js/serverClock.js：Firebase の .info/serverTimeOffset（読み取りの課金なし）を使う");
  assertEqual(sw.includes('"./js/serverClock.js"'), true, "sw.js：新しいファイル js/serverClock.js を保存の一覧に入れている");

  // 幽霊の参加者：connected を直接 set する箇所は、確認つきの関数の中の1か所だけ
  const directConnectedSets = onlineBattle.match(/set\(entityConnectedRef, /g) ?? [];
  assertEqual(directConnectedSets.length, 1, "接続状態：connected を書くのは確認つきの関数（writeOwnConnectedIfStillMember）の中だけ");
  const guard = onlineBattle.slice(onlineBattle.indexOf("async function writeOwnConnectedIfStillMember"), onlineBattle.indexOf("export function forgetRemovedRoomPresence"));
  assertEqual(
    [guard.includes("await get(entityConnectedRef)"), guard.includes("if (!snapshot.exists()) {"), guard.indexOf("snapshot.exists()") < guard.indexOf("set(entityConnectedRef, value)")],
    [true, true, true],
    "接続状態：書く前にサーバーで自分の記録を確かめ、無ければ書かない"
  );
  assertEqual(
    [onlineBattle.includes("writeOwnConnectedIfStillMember({ roomId, uid, kind, value: true, armOnDisconnect: true })"), /value: document\.visibilityState === "visible",/.test(onlineBattle)],
    [true, true],
    "接続状態：再接続（.info/connected）と画面の表示の切り替えの両方で、確認つきの関数を使う"
  );
  const kickBlock = onlineBattleScreen.slice(onlineBattleScreen.indexOf("if (!players[myUid] && !isLeavingIntentionally) {"), onlineBattleScreen.indexOf("elements.entryKickedNotice.hidden = false;"));
  assertEqual(kickBlock.includes("forgetRemovedRoomPresence();"), true, "キックの検知：接続状態の見張りと切断時の予約を止める");
}

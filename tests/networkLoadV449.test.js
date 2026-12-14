// 【2026-12-14 v449 friends】本人の指示 6「フレンドの読み込み」のテスト。
// 通信できないと「読み込み中…」のまま変わらない所を直した（js/networkLoadState.js と各画面）。
//   ・決めた時間（12秒）で「通信できませんでした」と［もう一度試す］。オフラインなら最初からすぐ。
//   ・もう一度試すで正しくやり直す（古い待ちの答えを使わない・二重に増えない）。
//   ・失敗しても、前の一覧・端末の保存データを消さない。失敗を「0人」と混同しない。
// Firebase には一切繋がない（読み込みの関数を差し替える。tests.html では匿名ログインもしない）。
import {
  NETWORK_LOAD_DEADLINE_MS,
  NETWORK_LOAD_STATUS,
  NETWORK_RETRY_LABEL,
  isBrowserOffline,
  loadWithDeadline,
  describeNetworkLoadFailure,
  buildNetworkRetryNotice,
  scheduleSlowNotice,
  createListLoadController,
} from "../js/networkLoadState.js";
import { assertEqual } from "./test-utils.js";

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const never = () => new Promise(() => {});

async function source(path) {
  return (await fetch(path, { cache: "no-store" })).text();
}

function snapshotLocalStorage() {
  const out = {};
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    out[key] = localStorage.getItem(key);
  }
  return JSON.stringify(Object.keys(out).sort().map((key) => [key, out[key]]));
}

async function runHelperTests() {
  console.log("--- v449 friends：通信を待つ共通の部品（js/networkLoadState.js） ---");
  assertEqual(NETWORK_LOAD_DEADLINE_MS >= 10000 && NETWORK_LOAD_DEADLINE_MS <= 15000, true, "H1: 待つ上限は10〜15秒（本人の目安）");
  assertEqual(isBrowserOffline({ onLine: false }), true, "H2: navigator.onLine が false ならオフライン");
  assertEqual(isBrowserOffline({ onLine: true }), false, "H2: true ならオンライン");
  assertEqual(isBrowserOffline(undefined), false, "H2: 分からないときは試してみる（オフライン扱いにしない）");

  const fast = await loadWithDeadline(() => Promise.resolve({ ok: true, profiles: [] }), { timeoutMs: 200, isOffline: () => false });
  assertEqual(fast.status, NETWORK_LOAD_STATUS.OK, "H3: 間に合えば OK（0件も OK＝失敗ではない）");
  const slowOk = await loadWithDeadline(() => wait(30).then(() => ({ ok: true, profiles: [1] })), { timeoutMs: 300, isOffline: () => false });
  assertEqual(slowOk.status === NETWORK_LOAD_STATUS.OK && slowOk.value.profiles.length === 1, true, "H4: 遅くても上限までに届けば OK");
  const failed = await loadWithDeadline(() => Promise.resolve({ ok: false, profiles: [] }), { timeoutMs: 200, isOffline: () => false });
  assertEqual(failed.status, NETWORK_LOAD_STATUS.FAILED, "H5: ok:false は失敗（0件と区別）");
  const thrown = await loadWithDeadline(() => Promise.reject(new Error("net")), { timeoutMs: 200, isOffline: () => false });
  assertEqual(thrown.status, NETWORK_LOAD_STATUS.FAILED, "H6: 例外も失敗として返す（画面を止めない）");
  const syncThrow = await loadWithDeadline(() => {
    throw new Error("sync");
  }, { timeoutMs: 200, isOffline: () => false });
  assertEqual(syncThrow.status, NETWORK_LOAD_STATUS.FAILED, "H6: 呼んだ瞬間の例外も失敗");

  const startedAt = Date.now();
  const timedOut = await loadWithDeadline(never, { timeoutMs: 40, isOffline: () => false });
  assertEqual(timedOut.status, NETWORK_LOAD_STATUS.TIMEOUT, "H7: 終わらない読み込みは決めた時間で TIMEOUT");
  assertEqual(Date.now() - startedAt < 1000, true, "H7: 待ち続けない");

  let called = 0;
  const offline = await loadWithDeadline(() => {
    called += 1;
    return Promise.resolve({ ok: true });
  }, { timeoutMs: 1000, isOffline: () => true });
  assertEqual(offline.status === NETWORK_LOAD_STATUS.OFFLINE && called === 0, true, "H8: オフラインなら読み込みを始めずにすぐ OFFLINE");

  let late = null;
  let lateCalls = 0;
  const lateOutcome = await loadWithDeadline(() => wait(60).then(() => ({ ok: true, profiles: ["x"] })), {
    timeoutMs: 20,
    isOffline: () => false,
    onLateResult: (result) => {
      late = result;
      lateCalls += 1;
    },
  });
  assertEqual(lateOutcome.status, NETWORK_LOAD_STATUS.TIMEOUT, "H9: 上限を過ぎたら一度 TIMEOUT を返す");
  await wait(80);
  assertEqual(late?.status === NETWORK_LOAD_STATUS.OK && lateCalls === 1, true, "H9: 遅れて届いた答えは onLateResult で1回だけ渡す（電波が戻ったとき）");
  let notLate = 0;
  await loadWithDeadline(() => Promise.resolve({ ok: true }), { timeoutMs: 100, isOffline: () => false, onLateResult: () => (notLate += 1) });
  await wait(20);
  assertEqual(notLate, 0, "H9: 間に合った答えは onLateResult を呼ばない（二重に描かない）");

  const offlineText = describeNetworkLoadFailure(NETWORK_LOAD_STATUS.OFFLINE, { subject: "フレンドの一覧" });
  const timeoutText = describeNetworkLoadFailure(NETWORK_LOAD_STATUS.TIMEOUT, { subject: "フレンドの一覧" });
  assertEqual(offlineText.includes("インターネットにつながっていない") && !timeoutText.includes("インターネットにつながっていない"), true, "H11: オフラインと時間切れで案内を分ける");
  assertEqual(timeoutText.includes("通信できなかった") && timeoutText.includes("［もう一度試す］"), true, "H11: 時間切れは「通信できなかった」と次にすること");
  assertEqual(/0人|いません/.test(timeoutText) || /0人|いません/.test(offlineText), false, "H11: 失敗の案内に「0人」「いません」と書かない");
  assertEqual(describeNetworkLoadFailure(NETWORK_LOAD_STATUS.FAILED, { subject: "フレンドの一覧", keptPrevious: true }).includes("前に読み込んだフレンドの一覧を表示しています"), true, "H11: 前の一覧を残したときはそう書く");

  let retried = 0;
  const notice = buildNetworkRetryNotice(document, { status: NETWORK_LOAD_STATUS.TIMEOUT, subject: "ランキング", onRetry: () => (retried += 1) });
  const button = notice.querySelector("button");
  assertEqual(button?.textContent === NETWORK_RETRY_LABEL && button.type === "button", true, "H12: 案内に［もう一度試す］ボタンがある");
  button.click();
  assertEqual(retried, 1, "H12: 押すと読み込み直しを呼ぶ");
  assertEqual(notice.getAttribute("role"), "status", "H12: 読み上げで状態の変化が伝わる（role=status）");

  let slow = 0;
  const cancelA = scheduleSlowNotice(() => (slow += 1), 20);
  await wait(50);
  cancelA();
  const cancelB = scheduleSlowNotice(() => (slow += 10), 40);
  cancelB();
  await wait(70);
  assertEqual(slow, 1, "H13: 書き込みの待ちは打ち切らず、時間を過ぎたら「時間がかかっています」だけ出す（終わったら出さない）");
}

// フレンドの画面（js/fanProfilesScreen.js）と同じつなぎ方で、進め方の部品 createListLoadController を動かす。
// 画面のファイルは tests.html から読み込めない（ほかの画面の部品が index.html の要素を前提にしている）ので、
// 画面と同じ「前の一覧を残す・失敗は案内・0人は別の文」の描き方を小さな偽の画面で再現し、部品の答えを確かめる。
// 画面が実際にこのつなぎ方をしていることは runWiringTests の W1 で確かめる。
function makeFakeFriendsScreen() {
  const screen = { profiles: [], view: "idle", notice: null, loaderCalls: 0, hooks: {} };
  const controller = createListLoadController({
    load: () => {
      screen.loaderCalls += 1;
      return screen.hooks.loader();
    },
    hasPrevious: () => screen.profiles.length > 0,
    onLoading: ({ hasPrevious }) => {
      screen.notice = null;
      if (!hasPrevious) screen.view = "loading";
    },
    onSuccess: ({ profiles }) => {
      screen.notice = null;
      screen.profiles = profiles;
      screen.view = profiles.length === 0 ? "empty" : "cards";
    },
    onFailure: ({ status, hasPrevious }) => {
      screen.notice = describeNetworkLoadFailure(status, { subject: "フレンドの一覧", keptPrevious: hasPrevious });
      if (!hasPrevious) screen.view = "notice";
    },
    options: () => ({ timeoutMs: screen.hooks.timeoutMs, isOffline: screen.hooks.isOffline ?? (() => false) }),
  });
  return { screen, controller };
}

async function runFriendsScreenTests() {
  console.log("--- v449 friends：フレンドの一覧の進め方（遅い・失敗・オフライン・もう一度試す・消さない） ---");
  const { screen, controller } = makeFakeFriendsScreen();
  const before = snapshotLocalStorage();
  const two = [{ uid: "a", displayName: "あいう" }, { uid: "b", displayName: "かきく" }];

  // F1 遅いが届く
  screen.hooks = { timeoutMs: 300, loader: () => wait(30).then(() => ({ ok: true, profiles: two })) };
  const pending = controller.reload();
  assertEqual(screen.view === "loading" && controller.getStatus() === "loading", true, "F1: 読み込みの間は「読み込み中…」");
  await pending;
  assertEqual(controller.getStatus() === NETWORK_LOAD_STATUS.OK && screen.view === "cards" && screen.profiles.length === 2, true, "F1: 遅くても届けば一覧を出す");

  // F2 失敗しても前の一覧を消さない
  screen.hooks = { timeoutMs: 300, loader: () => Promise.resolve({ ok: false, profiles: [] }) };
  const loadingWhileKept = controller.reload();
  assertEqual(screen.view, "cards", "F2: 前の一覧があるときは「読み込み中…」に置き換えずに読み直す");
  await loadingWhileKept;
  assertEqual(controller.getStatus(), NETWORK_LOAD_STATUS.FAILED, "F2: 失敗の状態になる");
  assertEqual(screen.view === "cards" && screen.profiles.length === 2, true, "F2: 失敗しても前に読み込んだ2人は消さない");
  assertEqual(screen.notice?.includes("前に読み込んだフレンドの一覧を表示しています"), true, "F2: 前の一覧の上に案内");

  // F3 時間切れ → もう一度試すで成功
  screen.hooks = { timeoutMs: 40, loader: never };
  await controller.reload();
  assertEqual(controller.getStatus() === NETWORK_LOAD_STATUS.TIMEOUT && screen.profiles.length === 2, true, "F3: 時間切れでも前の一覧は残る");
  screen.hooks = { timeoutMs: 300, loader: () => Promise.resolve({ ok: true, profiles: [{ uid: "c", displayName: "さしす" }] }) };
  await controller.reload();
  assertEqual(controller.getStatus() === NETWORK_LOAD_STATUS.OK && screen.profiles[0].displayName === "さしす" && screen.notice === null, true, "F3: ［もう一度試す］で読み直して新しい一覧を出し、案内を消す");

  // F4 0人（読み込めた）と失敗を区別
  screen.hooks = { timeoutMs: 300, loader: () => Promise.resolve({ ok: true, profiles: [] }) };
  await controller.reload();
  assertEqual(screen.view === "empty" && screen.notice === null && controller.getStatus() === NETWORK_LOAD_STATUS.OK, true, "F4: 読み込めて0人なら「0人」の表示（失敗の案内は出さない）");

  // F5 前の一覧が無いときの失敗：一覧の場所に案内（読み込み中のままにしない・0人と書かない）
  screen.hooks = { timeoutMs: 40, loader: never };
  await controller.reload();
  assertEqual(screen.view === "notice" && !/0人|いません/.test(screen.notice ?? ""), true, "F5: 最初の読み込みが時間切れなら一覧の場所に案内");

  // F6 オフライン：待たずにすぐ（読み込みを始めない）
  const callsBefore = screen.loaderCalls;
  screen.hooks = { timeoutMs: 5000, isOffline: () => true, loader: never };
  const offlineStarted = Date.now();
  await controller.reload();
  assertEqual(controller.getStatus() === NETWORK_LOAD_STATUS.OFFLINE && screen.loaderCalls === callsBefore && Date.now() - offlineStarted < 1000, true, "F6: オフラインなら最初からすぐ分かる（通信を始めない）");
  assertEqual(screen.notice?.includes("インターネットにつながっていない"), true, "F6: オフラインの案内");

  // F7 古い待ちの答えを使わない：A（遅い）→ もう一度試す B を2回 → A が後から届いても B のまま
  let resolveA;
  screen.hooks = { timeoutMs: 1000, loader: () => new Promise((resolve) => (resolveA = resolve)) };
  const requestA = controller.reload();
  screen.hooks = { timeoutMs: 1000, loader: () => Promise.resolve({ ok: true, profiles: [{ uid: "b", displayName: "かきく" }] }) };
  const requestB1 = controller.reload();
  const requestB2 = controller.reload();
  await Promise.all([requestB1, requestB2]);
  resolveA({ ok: true, profiles: [{ uid: "z", displayName: "古い答え" }, ...two] });
  await requestA;
  await wait(20);
  assertEqual(screen.profiles.length === 1 && screen.profiles[0].displayName === "かきく", true, "F7: 古い待ちの答えで上書きしない・続けて押しても増えない");

  // F8 時間切れの後で届いた最新の答えは使う（電波が戻ったとき）。古い読み込みの遅れた答えは使わない
  screen.hooks = { timeoutMs: 20, loader: () => wait(60).then(() => ({ ok: true, profiles: [{ uid: "d", displayName: "たちつ" }] })) };
  await controller.reload();
  assertEqual(controller.getStatus(), NETWORK_LOAD_STATUS.TIMEOUT, "F8: いったん時間切れの案内");
  await wait(80);
  assertEqual(controller.getStatus() === NETWORK_LOAD_STATUS.OK && screen.profiles[0].displayName === "たちつ" && screen.notice === null, true, "F8: 後から届いた答えで一覧に切り替わる");
  screen.hooks = { timeoutMs: 20, loader: () => wait(60).then(() => ({ ok: true, profiles: [{ uid: "x", displayName: "遅れた古い答え" }] })) };
  await controller.reload();
  screen.hooks = { timeoutMs: 300, loader: () => Promise.resolve({ ok: true, profiles: [{ uid: "e", displayName: "なにぬ" }] }) };
  await controller.reload();
  await wait(80);
  assertEqual(screen.profiles[0].displayName, "なにぬ", "F8: 時間切れの後で、もう一度試すをした後に古い答えが届いても使わない");

  assertEqual(snapshotLocalStorage(), before, "F9: 読み込みの成功・失敗で、端末の保存データ（localStorage）を1つも変えない");
}

async function runWiringTests() {
  console.log("--- v449 friends：ほかの画面の配線（ソースの確認） ---");
  const fan = await source("js/fanProfilesScreen.js");
  const loaderBlock = fan.slice(fan.indexOf("const profileListLoader = createListLoadController({"), fan.indexOf("function renderProfileList() {"));
  assertEqual(loaderBlock.includes("hasPrevious: () => latestProfiles.length > 0") && loaderBlock.includes("if (!hasPrevious) renderLoadingState();") && loaderBlock.includes("onFailure: ({ status }) => renderProfileListFailure(status)"), true, "W1: フレンド：画面は共通の進め方（前の一覧を残す・失敗は案内）で読み込む");
  const failure = fan.slice(fan.indexOf("function renderProfileListFailure("), fan.indexOf("// 【2026-11-XX新設・本人指示：フレンドのオンライン状態】プロフィール一覧"));
  assertEqual(/latestProfiles = \[\]/.test(failure) || failure.includes("renderEmptyState("), false, "W1: 失敗のときに前の一覧（latestProfiles）を空にしない・「0人」の表示を出さない");
  assertEqual(fan.includes("onRetry: retryFanProfilesLoad"), true, "W1: 失敗の案内の［もう一度試す］は一覧を読み直す");
  assertEqual(fan.includes("  if (unsubscribePresence) return;\n  unsubscribePresence = subscribeToAllPresence("), true, "W2: もう一度試すでもオンライン状態の購読は1つだけ");
  assertEqual(fan.includes('window.addEventListener("online", handleBrowserOnline);'), true, "W3: 電波が戻ったら、失敗していた一覧を読み直す");

  const ranking = await source("js/timeAttackLeaderboardScreen.js");
  assertEqual(/loadWithDeadline\(/.test(ranking) && ranking.includes("showLeaderboardLoadFailure(outcome.status)") && ranking.includes("NETWORK_RETRY_LABEL"), true, "W4: ランキング：時間を決めて待ち、案内と［もう一度試す］");
  assertEqual(ranking.includes("resolveWithin(fetchBadgeStatesForEntries(result.entries), NETWORK_WAIT_TIMEOUT_MS, new Map())"), true, "W4: ランキング：勲章の読み込みが止まっても一覧は出す");

  const invite = await source("js/roomInviteUi.js");
  assertEqual(/loadWithDeadline\(/.test(invite) && invite.includes("fetchAllPresenceOnceResult()") && invite.includes("if (requestSeq !== invitePickerRequestSeq || elements.pickerModal.hidden) return;"), true, "W5: 友達を招待：時間を決めて待ち、オンライン状態の失敗を「だれもいない」と取り違えない");
  const playInvite = await source("js/playInviteUi.js");
  assertEqual(playInvite.includes("const presenceResult = await fetchAllPresenceOnceResult();") && playInvite.includes("if (isBrowserOffline())"), true, "W6: 一緒に遊ぶ：通信できないときに、押しても何も起きないままにしない");

  const participant = await source("js/onlineParticipantIcon.js");
  assertEqual(/loadWithDeadline\(\(\) => fetchPublicProfileByUid\(player\.uid\)\)/.test(participant) && participant.includes("outcome.status !== NETWORK_LOAD_STATUS.OK"), true, "W7: 参加者のプロフィール：時間を決めて待ち、失敗を「未公開」と取り違えない");

  const adminBackup = await source("js/adminBackupScreen.js");
  assertEqual(/loadWithDeadline\(/.test(adminBackup) && adminBackup.includes("adminBackupRequestSeq"), true, "W8: バックアップ管理：読み込み中のまま止まらない");

  const backup = await source("js/backupSync.js");
  assertEqual((backup.match(/await firebaseClient\.authReady;/g) ?? []).length, 0, "W9: 引き継ぎコード・復旧の依頼は、ログインを待ち続けない");
  for (const fn of ["createTransferCode", "claimTransferCode", "createRecoveryRequest", "checkRecoveryRequestStatus"]) {
    const body = backup.slice(backup.indexOf(`export async function ${fn}(`)).slice(0, 1200);
    assertEqual(body.includes("isBrowserOffline()"), true, `W9: ${fn} はオフラインならすぐ伝える（何も書かない）`);
  }
  const main = await source("js/main.js");
  assertEqual((main.match(/scheduleSlowNotice\(/g) ?? []).length >= 3, true, "W10: 引き継ぎ・復旧の書き込みは打ち切らず「時間がかかっています」を出す");
  const online = await source("js/onlineBattleScreen.js");
  assertEqual((online.match(/if \(isBrowserOffline\(\)\) \{/g) ?? []).length >= 3 && (online.match(/scheduleSlowNotice\(/g) ?? []).length >= 3, true, "W11: オンライン対戦の作る・参加・前回のルームへ：オフラインならすぐ、遅いときは知らせる");

  const adminConfig = await source("js/adminConfig.js");
  assertEqual(adminConfig.includes("resolveWithin(get(ref(database, path)), NETWORK_WAIT_TIMEOUT_MS, null)"), true, "W12: 管理者の確認が終わらなくてもフレンドの画面の続き（オンライン状態など）を止めない");

  const presence = await source("js/presenceSync.js");
  const presenceResult = presence.slice(presence.indexOf("export async function fetchAllPresenceOnceResult("));
  assertEqual(/remove\(|set\(|update\(/.test(presenceResult.slice(0, 800)), false, "W13: オンライン状態の読み込みは読むだけ（何も書かない・消さない）");

  const sw = await source("sw.js");
  assertEqual(sw.includes('"./js/networkLoadState.js"'), true, "W14: 新しいファイルを Service Worker の一覧に入れる（オフラインでも読み込める）");
}

export async function runNetworkLoadV449Tests() {
  await runHelperTests();
  await runFriendsScreenTests();
  await runWiringTests();
}

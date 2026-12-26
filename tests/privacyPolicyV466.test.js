// プライバシーポリシーの v466 の直しのテスト（2026-12-26 v466 pp13・本人の依頼【4】）。
// 確かめること：
//   ・同意の印の小さな部品（js/youtubeConsentState.js）：印を読む・書く・初めて同意したときだけ知らせる・受け手の失敗で記録を止めない。
//     同意の画面の部品（js/youtubeConsent.js）は、同じ関数をそのまま書き出す（v465 の呼び出しのまま使える）
//   ・同意の前は、YouTube API サービスから取った情報（題・公開日・本数・再生回数）を出さない：
//     起動（main.js）は同意の前に出演図鑑のデータを読まない／質問AI は再生回数のファイルを読まず、同意の理由で答える・出演の質問も同じ／
//     メンバーのページの YouTube のボタンは本数を出さずに案内する／アプリのお知らせの自動の欄から MV の項目を外す
//   ・同意したあと（再訪を含む）は、今までどおり出す
//   ・ページ：同意の範囲の書き方・「決まった言葉だけでは消さない」・手順に合言葉を使わない・端末が手元にないとき
//   ・SW の一覧・起動で読む部品に新しい書き方を入れない
// 本物の localStorage の同意の印は、確かめる間だけ変えて、終わったら元に戻す（withConsent）。
import { assertEqual } from "./test-utils.js";
import {
  YOUTUBE_CONSENT_KEY,
  YOUTUBE_CONSENT_VALUE,
  hasYoutubeConsent,
  saveYoutubeConsent,
  onYoutubeConsentGranted,
  resetYoutubeConsentMemoryForTest,
} from "../js/youtubeConsentState.js";
import * as consentSheet from "../js/youtubeConsent.js";
import { statsUnavailableReason, prepareVideoStatsForQuestion, STATS_NO_CONSENT_REASON } from "../js/qaV460.js";
import { resetOfficialVideoStats, getOfficialVideoStatsState } from "../js/officialVideos.js";
import { answerQuestion } from "../js/qaEngine.js";
import { YOUTUBE_DATA_STATE, setYoutubeAppearanceSnapshotForTest } from "../js/youtubeAppearanceData.js";
import { initMembersScreen, openMemberDetail, MEMBER_YOUTUBE_BEFORE_CONSENT_NOTE } from "../js/membersScreen.js";
import { SONGS } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { MEMBER_PROFILES } from "../js/data/memberProfiles.js";
import { MEMBER_ACTIVITIES } from "../js/data/memberActivities.js";
import { filterAutoItemsForConsent, buildAutoUpdatesSection, initAppUpdatesPanel, AUTO_UPDATES_YOUTUBE_HIDDEN_NOTE } from "../js/appUpdatesPanel.js";

async function fetchText(path) {
  const response = await fetch(path, { cache: "no-store" });
  return { ok: response.ok, text: await response.text() };
}

function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return { getItem: (key) => (map.has(key) ? map.get(key) : null), setItem: (key, value) => map.set(key, String(value)), removeItem: (key) => map.delete(key), map };
}

// 本物の localStorage の同意の印を、fn の間だけ agreed（true/false）にする。終わったら元の値に戻し、メモリーの同意も初めに戻す
async function withConsent(agreed, fn) {
  let previous = null;
  try {
    previous = globalThis.localStorage?.getItem(YOUTUBE_CONSENT_KEY) ?? null;
  } catch {
    previous = null;
  }
  resetYoutubeConsentMemoryForTest();
  try {
    if (agreed) globalThis.localStorage?.setItem(YOUTUBE_CONSENT_KEY, YOUTUBE_CONSENT_VALUE);
    else globalThis.localStorage?.removeItem(YOUTUBE_CONSENT_KEY);
    return await fn();
  } finally {
    if (previous === null) globalThis.localStorage?.removeItem(YOUTUBE_CONSENT_KEY);
    else globalThis.localStorage?.setItem(YOUTUBE_CONSENT_KEY, previous);
    resetYoutubeConsentMemoryForTest();
  }
}

const answerText = (answer) => [answer.text, ...(answer.details ?? [])].join("\n");

// ---- 1. 同意の印の部品 ----
function testConsentState() {
  resetYoutubeConsentMemoryForTest();
  const storage = fakeStorage();
  const calls = [];
  const off = onYoutubeConsentGranted(() => calls.push("granted"));
  const offBroken = onYoutubeConsentGranted(() => {
    throw new Error("受け手の失敗");
  });
  try {
    assertEqual(hasYoutubeConsent(storage), false, "v466 同意の印：はじめは同意していない");
    assertEqual(saveYoutubeConsent(storage), true, "v466 同意の印：記録できた（受け手が失敗しても記録は止まらない）");
    assertEqual([storage.map.get(YOUTUBE_CONSENT_KEY), storage.map.size, calls], ["agreed-v1", 1, ["granted"]], "v466 同意の印：値は agreed-v1 だけ・初めて同意したときに1回知らせる");
    saveYoutubeConsent(storage);
    assertEqual(calls.length, 1, "v466 同意の印：同意済みでもう一度記録しても、知らせ直さない");
    resetYoutubeConsentMemoryForTest();
    assertEqual([hasYoutubeConsent(fakeStorage()), hasYoutubeConsent(fakeStorage({ [YOUTUBE_CONSENT_KEY]: "agreed-v0" })), hasYoutubeConsent(fakeStorage({ [YOUTUBE_CONSENT_KEY]: "agreed-v1" }))], [false, false, true], "v466 同意の印：今の版（agreed-v1）だけを同意とみなす（v465 と同じ印。同意済みの人に聞き直さない）");
    off();
    saveYoutubeConsent(fakeStorage());
    assertEqual(calls.length, 1, "v466 同意の印：登録を外した受け手は呼ばない");
  } finally {
    off();
    offBroken();
    resetYoutubeConsentMemoryForTest();
  }
  // 同意の画面の部品は、同じ関数・同じ値を書き出す（v465 の入口・テストはそのまま）
  assertEqual(
    [consentSheet.hasYoutubeConsent === hasYoutubeConsent, consentSheet.saveYoutubeConsent === saveYoutubeConsent, consentSheet.YOUTUBE_CONSENT_KEY, consentSheet.YOUTUBE_CONSENT_VALUE],
    [true, true, YOUTUBE_CONSENT_KEY, YOUTUBE_CONSENT_VALUE],
    "v466 同意の画面の部品：同意の印の関数は、小さな部品と同じもの"
  );
  // 【v468 c15】同意の画面を短くしたので、「同意すると、ほかの画面にも YouTube の情報が出る」ことは privacy.html の「使う前の同意」で知らせる
  //   （同意の画面の本文・リンクから開ける）。確かめは tests/youtubeConsentV468.test.js（ページの文）と、ここ（画面にリンクがある）で行う
  assertEqual(consentSheet.YOUTUBE_CONSENT_TEXTS.lead.includes("プライバシーポリシーをご確認ください"), true, "v466 同意の画面：ほかの画面にも YouTube の情報が出ることを書いたプライバシーポリシーを確かめるよう案内する");
}

// ---- 2. 起動・SW・互換（ソースの確かめ） ----
async function testSources() {
  const [main, state, sw, tests] = await Promise.all(["js/main.js", "js/youtubeConsentState.js", "sw.js", "tests.html"].map(async (path) => (await fetchText(path)).text));
  // 【v467 pp14】取り消し（onYoutubeConsentRevoked）も同じ小さな部品から読む
  assertEqual(/import \{ hasYoutubeConsent, onYoutubeConsentGranted(, onYoutubeConsentRevoked)? \} from "\.\/youtubeConsentState\.js";/.test(main), true, "v466 起動：main.js は同意の印の小さな部品だけを読む（同意の画面は読まない）");
  assertEqual(/from\s+"\.\/youtubeConsent\.js"/.test(main), false, "v466 起動：同意の画面の部品は、今までどおり起動で読まない");
  assertEqual(
    // 【v467 pp14】取り消したあとの同意でも読むよう、同意の知らせの受け手はいつも登録する（知らせは同意したときにだけ届く）
    [main.includes("if (hasYoutubeConsent()) loadYoutubeAppearanceDataAfterConsent();"), /\nonYoutubeConsentGranted\(loadYoutubeAppearanceDataAfterConsent\);/.test(main), (main.match(/loadYoutubeAppearanceData\(/g) ?? []).length],
    [true, true, 1],
    "v466 起動：出演図鑑のデータ（YouTube API の題・公開日）は、同意したあとでだけ読む（同意の前に読む道が無い）"
  );
  assertEqual([/\?\?=|\|\|=|&&=|\.at\(|structuredClone|document\./.test(state), state.includes("import ")], [false, false], "v466 起動：同意の印の部品は小さく、新しい書き方・DOM・ほかの部品を使わない");
  const shellStart = sw.indexOf("const APP_SHELL_FILES = [");
  assertEqual(sw.slice(shellStart, sw.indexOf("];", shellStart)).includes('"./js/youtubeConsentState.js"'), true, "v466 SW：同意の印の部品も APP_SHELL_FILES にある（オフラインでも起動できる）");
  assertEqual(tests.includes("runPrivacyPolicyV466Tests"), true, "v466 テスト：tests.html に登録した");
}

// ---- 3. 質問AI：再生回数・出演（同意の前・同意のあと） ----
async function testQa() {
  // 理由の言い方：まだ読んでいない（idle）で同意の前だけ、同意の理由。ほかの状態は今までどおり
  assertEqual(statsUnavailableReason("idle", { consented: false }), STATS_NO_CONSENT_REASON, "v466 質問AI：同意の前は、取れていない理由を「同意する前」と言う");
  assertEqual(statsUnavailableReason("idle", { consented: true }), "自動の取得の準備ができていません。推定の数は答えません", "v466 質問AI：同意したあとの理由は今までどおり");
  assertEqual(["expired", "offline", "ready"].map((state) => statsUnavailableReason(state, { consented: false }) === STATS_NO_CONSENT_REASON), [false, false, false], "v466 質問AI：読んだあとの状態（期限切れ・オフライン・対象外）の理由は変えない");
  assertEqual(/約|およそ|\d/.test(STATS_NO_CONSENT_REASON.replace("推定の数は答えません", "")), false, "v466 質問AI：同意の理由に数を入れない");

  // 同意の前は、再生回数のファイルを読まない（状態は idle のまま）
  resetOfficialVideoStats();
  await prepareVideoStatsForQuestion("とくべチュのMVって何回再生？", { consented: false, always: true, timeoutMs: 200 });
  assertEqual(getOfficialVideoStatsState().state, "idle", "v466 質問AI：同意の前は、再生回数のファイルを読みに行かない");
  resetOfficialVideoStats();

  await withConsent(false, async () => {
    const views = answerQuestion("とくべチュのMVって何回再生？");
    assertEqual([views.intent, answerText(views).includes("YouTube の機能に同意する前なので"), /\d{1,3}(,\d{3})+回|万回（.*時点/.test(views.text)], ["mvViewCount", true, false], "v466 質問AI（同意の前）：再生回数は答えず、同意の前だからと言う（数を出さない）");
    assertEqual(views.links.some((link) => link.target?.action?.type === "officialVideos"), true, "v466 質問AI（同意の前）：MV・公式動画図鑑への行き先（開くと同意の確認が出る）");
    assertEqual(answerText(views).includes("公式が発表した節目"), true, "v466 質問AI（同意の前）：公式の発表の節目（YouTube API ではない記録）は今までどおり答える");

    setYoutubeAppearanceSnapshotForTest(null); // まだ読んでいない（idle）
    const youtube = answerQuestion("大谷映美里のYouTube出演動画は？");
    assertEqual([youtube.reason, youtube.text.includes("YouTube の機能に同意すると答えられます"), youtube.links.some((link) => link.target?.kind === "youtubeAppearances")], ["noConsent", true, true], "v466 質問AI（同意の前）：出演の質問は「同意すると答えられます」と、出演図鑑への行き先");
  });

  await withConsent(true, async () => {
    setYoutubeAppearanceSnapshotForTest(null);
    const notLoaded = answerQuestion("大谷映美里のYouTube出演動画は？");
    assertEqual(notLoaded.reason, "notLoaded", "v466 質問AI（同意のあと・まだ読めていない）：今までどおり「読み込めていない」");
    setYoutubeAppearanceSnapshotForTest({
      state: YOUTUBE_DATA_STATE.READY,
      data: { fetchedAt: new Date().toISOString() },
      error: null,
      videos: [{ id: "testVideo66", title: "（架空）テストの企画動画", publishedAt: "2026-12-01", kind: "video", status: "manual", memberIds: ["otani-emiri"], footageMemberIds: [] }],
    });
    const ready = answerQuestion("大谷映美里のYouTube出演動画は？");
    assertEqual([ready.status, answerText(ready).includes("（架空）テストの企画動画")], ["answer", true], "v466 質問AI（同意のあと・再訪）：出演の動画を今までどおり答える");
  });
  setYoutubeAppearanceSnapshotForTest(null);
}

// ---- 4. メンバーのページの YouTube 出演のボタン ----
async function testMemberPage() {
  const name = document.createElement("h2");
  const content = document.createElement("div");
  initMembersScreen({ memberDetailName: name, memberDetailContent: content, onSelectMember: () => {}, onOpenYoutubeAppearances: () => {} });
  const button = () => content.querySelector(".member-youtube-link");
  await withConsent(false, async () => {
    setYoutubeAppearanceSnapshotForTest(null);
    openMemberDetail(SONGS, MEMBERS, MEMBER_PROFILES, MEMBER_ACTIVITIES, "otani-emiri");
    assertEqual([Boolean(button()), button()?.textContent.includes(MEMBER_YOUTUBE_BEFORE_CONSENT_NOTE), /（\d+本）/.test(button()?.textContent ?? "")], [true, true, false], "v466 メンバー（同意の前）：ボタンは出す・本数は出さず「同意すると表示」と添える");
  });
  await withConsent(true, async () => {
    setYoutubeAppearanceSnapshotForTest({
      state: YOUTUBE_DATA_STATE.READY,
      data: null,
      error: null,
      videos: [{ id: "testVideo67", title: "（架空）テストの動画", publishedAt: "2026-12-01", kind: "video", status: "manual", memberIds: ["otani-emiri"], footageMemberIds: [] }],
    });
    openMemberDetail(SONGS, MEMBERS, MEMBER_PROFILES, MEMBER_ACTIVITIES, "otani-emiri");
    assertEqual([button()?.textContent.includes("YouTube 出演動画を見る（1本）"), button()?.textContent.includes(MEMBER_YOUTUBE_BEFORE_CONSENT_NOTE)], [true, false], "v466 メンバー（同意のあと）：今までどおり本数を出す");
  });
  setYoutubeAppearanceSnapshotForTest(null);
}

// ---- 5. アプリのお知らせの自動の欄 ----
function testAppUpdates() {
  const items = [
    { key: "release:66", kind: "release", title: "自動の作品（テスト）", date: "2026-12-01", links: [] },
    { key: "mv:testVideo68", kind: "mv", title: "（架空）新しい MV の題", date: "2026-12-20", links: [] },
  ];
  assertEqual(filterAutoItemsForConsent(items, true), { items, youtubeHidden: false }, "v466 お知らせ（同意のあと）：そのまま");
  assertEqual(filterAutoItemsForConsent(items, false), { items: [items[0]], youtubeHidden: true }, "v466 お知らせ（同意の前）：MV の項目だけを外す");
  assertEqual(filterAutoItemsForConsent([items[0]], false).youtubeHidden, false, "v466 お知らせ（同意の前）：外すものが無ければ一言も出さない");
  assertEqual(filterAutoItemsForConsent([items[1]], false).items.length === 0 && buildAutoUpdatesSection([], () => {}, new Date(), { youtubeHidden: true }) === null, true, "v466 お知らせ（同意の前）：MV しか無いときは欄を出さない（今までの「無ければ出さない」と同じ）");
  const section = buildAutoUpdatesSection([items[0]], () => {}, new Date("2026-12-26T00:00:00Z"), { youtubeHidden: true });
  assertEqual([section.querySelector("[data-youtube-consent-hidden]")?.textContent, /\d+件/.test(AUTO_UPDATES_YOUTUBE_HIDDEN_NOTE)], [AUTO_UPDATES_YOUTUBE_HIDDEN_NOTE, false], "v466 お知らせ（同意の前）：外したことを一言で（件数は書かない）");

  [false, true].forEach((agreed) => {
    const dialog = document.createElement("dialog");
    const entry = document.createElement("button");
    initAppUpdatesPanel({ entryButton: entry, dialog, openTarget: () => {}, storage: fakeStorage(), feed: { getSnapshot: () => ({ state: "ready" }), load: () => {}, recent: () => items, freshness: () => [] }, now: () => new Date("2026-12-26T00:00:00Z"), hasConsent: () => agreed });
    document.body.appendChild(dialog);
    try {
      entry.click();
      assertEqual(
        [dialog.textContent.includes("（架空）新しい MV の題"), dialog.textContent.includes("自動の作品（テスト）"), Boolean(dialog.querySelector("[data-youtube-consent-hidden]"))],
        agreed ? [true, true, false] : [false, true, true],
        `v466 お知らせの画面（${agreed ? "同意のあと" : "同意の前"}）：${agreed ? "MV の項目も出す" : "MV の題を出さず、ほかの項目は出す"}`
      );
    } finally {
      dialog.close?.();
      dialog.remove();
    }
  });
}

// ---- 6. ページ ----
async function testPolicyPage() {
  const doc = new DOMParser().parseFromString((await fetchText("privacy.html")).text, "text/html");
  const textOf = (selector) => (doc.querySelector(selector)?.textContent ?? "").replace(/\s+/g, " ");
  const body = doc.body.textContent.replace(/\s+/g, " ");
  assertEqual(textOf("#summary").includes("同意する前は、YouTube から取った情報（再生回数・動画のタイトルなど）を、ほかの画面にも出しません"), true, "v466 ページ：はじめにも、同意の前はほかの画面にも出さないと書く");
  let consentText = "";
  for (let node = doc.getElementById("youtube-consent")?.nextElementSibling; node && node.tagName !== "H3"; node = node.nextElementSibling) consentText += node.textContent;
  consentText = consentText.replace(/\s+/g, " ");
  assertEqual(
    ["同意したあとで", "同意する前は出しません", "ホームの札・メンバーのページ・全体検索・質問AI・聖地巡礼の新しい MV・アプリのお知らせ", "読み込みもしません", "その MV の項目を表示しません"].filter((word) => !consentText.includes(word)),
    [],
    "v466 ページ：同意の範囲（YouTube から取った文字の情報も、同意のあとで出す）・読み込まないもの・読み込むが出さないものを分けて書く"
  );
  assertEqual(/ホームの札・メンバーのページ・検索・質問AI では、公開する仕組みが取った YouTube の情報/.test(body), false, "v466 ページ：「同意を聞かずに文字の情報を出す」という v465 の文は残していない");
  const deleteText = textOf("#delete");
  assertEqual(
    ["本人にしかできない操作", "決まった言葉を書いてもらうだけでは消しません", "個別に案内", "Issue を作ったのと同じ GitHub のアカウント", "確かめられなかったときは消さずに"].filter((word) => !deleteText.includes(word)),
    [],
    "v466 ページ：削除は、言葉が合うだけでは許さず、本人にしかできない操作で確かめる（細かい手順は個別に案内）"
  );
  assertEqual(/合言葉/.test(body), false, "v466 ページ：本文に「合言葉」の方式を書いていない");
  assertEqual([deleteText.includes("引き継ぎコードで今の端末に記録を移してある方は、今の端末で同じ手順を使えます"), deleteText.includes("確かめる方法が今は無いため、消せないことがあります")], [true, true], "v466 ページ：引き継いだ人は今の端末で・端末が手元にない人は確かめられない（できないことを正直に書く）");
  assertEqual([/UID|uid/.test(deleteText), /名前を[^。]*に変えて/.test(deleteText)], [false, false], "v466 ページ：公開の場所に、確かめ方の細かい手順（ID・名前の変え方）を書かない");
}

export async function runPrivacyPolicyV466Tests() {
  testConsentState();
  if (typeof document === "undefined") return; // 画面とページの確かめはブラウザだけ
  await testSources();
  await testQa();
  await testMemberPage();
  testAppUpdates();
  await testPolicyPage();
}

// 【2026-12-14 v449 polish 新設】アプリ全体の仕上げ（名前・折れ方・戻る位置）のテスト。
// 1) 画面の名前をそろえた：ホームのボタンと開く画面の題・アプリ内検索の題・質問AIの使い方の案内が同じ名前
// 2) ホームへ戻った瞬間に「今日の予定」の1行が出たとき、戻る位置に1行の高さを足す（設定系で約70pxずれた件）
// 3) 言葉の途中で折れないようにした所（聖地の使い方の見出し・タイムアタックのルールのカード・ゲームの遊び方のボタン）
import { APP_SEARCH_FEATURES } from "../js/data/appSearchFeatures.js";
import { QA_APP_GUIDE_BY_ID, answerAppGuideEntry } from "../js/qaAppGuide.js";
import { QA_FEATURE_FACTS } from "../js/data/qaFeatureIndex.js";
import { initHomeCalendar, refreshHomeCalendar, takeHomeCalendarLayoutShift } from "../js/calendarHome.js";
import { setCalendarSnapshotForTest } from "../js/calendarData.js";
import { SEICHI_GUIDE_STEPS, showSeichiGuide, closeSeichiGuide } from "../js/seichiGuide.js";
import { assertEqual } from "./test-utils.js";

async function fetchText(path) {
  const response = await fetch(path, { cache: "no-store" });
  return response.ok ? response.text() : null;
}

const featureTitle = (id) => APP_SEARCH_FEATURES.find((feature) => feature.id === id)?.title;

export async function runPolishV449Tests() {
  const html = await fetchText("./index.html");
  const doc = new DOMParser().parseFromString(html ?? "", "text/html");

  // ---- 1) 名前 ----
  // ［称号］（前は［実績］）→ 称号一覧
  const tact = [...doc.querySelectorAll("#start-screen .home-topbar-actions .home-tact-label")].map((element) => element.textContent);
  assertEqual([tact.includes("称号"), tact.includes("実績"), doc.getElementById("title-list-modal-title")?.textContent], [true, false, "称号一覧"], "v449 polish：ホーム右上は［称号］で、開く画面の題は「称号一覧」");
  assertEqual(answerAppGuideEntry("achievements")?.actions?.[0]?.label, "称号一覧を開く", "v449 polish：質問AIの開くボタンも「称号一覧を開く」");
  assertEqual(QA_FEATURE_FACTS.find((fact) => fact.id === "achievements-rule")?.where, "ホームの上の［称号］", "v449 polish：使い方の索引の場所も［称号］");
  // ［カレンダー］（前は［今週の予定］）→「＝LOVEカレンダー」
  const calendarLabel = doc.querySelector("#calendar-home-link .home-info-label")?.textContent;
  assertEqual([calendarLabel, doc.getElementById("calendar-title")?.textContent.includes(calendarLabel)], ["カレンダー", true], "v449 polish：ホームの［カレンダー］と画面の題「＝LOVEカレンダー」");
  assertEqual(QA_APP_GUIDE_BY_ID.get("calendar")?.can.includes("［カレンダー］"), true, "v449 polish：質問AIの案内も［カレンダー］");
  // ［ライブ履歴・セトリ］→ 画面の題も「ライブ履歴・セトリ」
  assertEqual(
    [doc.querySelector("#live-hub-link b")?.textContent, doc.querySelector("#live-hub-screen h2")?.textContent, featureTitle("feature-live-hub")?.startsWith("ライブ履歴・セトリ")],
    ["ライブ履歴・セトリ", "ライブ履歴・セトリ", true],
    "v449 polish：ホームのボタン・画面の題・アプリ内検索の題が「ライブ履歴・セトリ」",
  );
  // ［ライブ初心者ガイド］（前は［はじめてのライブ］）→ 画面の題「ライブ初心者ガイド」
  assertEqual(
    [doc.querySelector('#start-screen [data-home-action="live-guide"] b')?.textContent, doc.querySelector("#live-guide-screen h2")?.textContent, answerAppGuideEntry("live-guide")?.actions?.[0]?.label],
    ["ライブ初心者ガイド", "ライブ初心者ガイド", "ライブ初心者ガイドを開く"],
    "v449 polish：ホームのボタン・画面の題・質問AIの開くボタンが「ライブ初心者ガイド」",
  );
  // データの状態：ホームの行と設定の画面のボタンが同じ名前
  assertEqual(
    [doc.querySelector('[data-home-action="data-status"] b')?.textContent, doc.getElementById("data-status-check-button")?.textContent],
    ["データの状態を確かめる", "データの状態を確かめる"],
    "v449 polish：［データの状態を確かめる］（前は設定の画面だけ「今の状態を確かめる」）",
  );
  // アプリ内検索の題：画面に出ている名前
  assertEqual(
    [featureTitle("feature-songlist"), featureTitle("feature-call-guide"), featureTitle("setting-sound"), featureTitle("setting-data-import")],
    ["楽曲一覧", "コールを覚える（コール表・ライブコール・カラオケ）", "効果音設定", "データを追加・更新（音源・歌詞・コール）"],
    "v449 polish：アプリ内検索の題を画面・ホームの名前に",
  );
  assertEqual(
    [doc.querySelector("#songlist-screen h2")?.textContent, doc.querySelector("#songlist-link .listen-tile-label")?.textContent, (html ?? "").includes("今の状態を確かめる</button>")],
    ["楽曲一覧", "楽曲一覧", false],
    "v449 polish：楽曲・歌詞の画面のタイルも「楽曲一覧」（前は「収録曲一覧」）",
  );
  // 前は見つからなかった入口：カレンダー・最新情報・質問AI（行き先はホームのボタン）
  for (const [id, selector] of [["feature-calendar", "#calendar-home-link"], ["feature-official-news", "#official-news-home-link"], ["feature-qa", "#qa-home-link"]]) {
    const feature = APP_SEARCH_FEATURES.find((item) => item.id === id);
    assertEqual([feature?.action?.selector, Boolean(doc.querySelector(selector))], [selector, true], `v449 polish：アプリ内検索に ${id}（行き先 ${selector} がある）`);
  }
  // 古い名前でも探せる（言い方として残す）
  assertEqual(
    [APP_SEARCH_FEATURES.find((item) => item.id === "feature-songlist")?.aliases.includes("収録曲一覧"), APP_SEARCH_FEATURES.find((item) => item.id === "feature-calendar")?.aliases.includes("今週の予定")],
    [true, true],
    "v449 polish：前の名前（収録曲一覧・今週の予定）でも探せる",
  );

  // ---- 2) 戻る位置：1行が出たぶんを足す ----
  setCalendarSnapshotForTest(null);
  const host = document.createElement("div");
  // ページ（テストの一覧）の下端より下に置く（1行の出し入れでページ全体の高さが変わるように）
  // （左へ外すと高さに数えられないので、見えないだけにする）
  host.style.cssText = `position:absolute;left:0;top:${document.documentElement.scrollHeight + 100}px;width:320px;visibility:hidden`;
  const make = (tag, hidden = false) => {
    const node = document.createElement(tag);
    node.hidden = hidden;
    return node;
  };
  const elements = { entry: make("button"), sub: make("small"), badge: make("span", true), line: make("button", true), tag: make("span"), time: make("span"), title: make("span"), more: make("span") };
  elements.line.style.cssText = "height:48px;margin:0"; // display は付けない（hidden が効くように）
  elements.line.append(elements.tag, elements.time, elements.title, elements.more);
  const spacer = document.createElement("div");
  spacer.style.height = "3000px";
  // 1行はホームと同じく1行を占める（ほかのボタンと同じ行に並ばないように、かたまりの中に入れる）
  const lineRow = document.createElement("div");
  lineRow.append(elements.line);
  host.append(elements.entry, lineRow, spacer);
  document.body.appendChild(host);
  const store = new Map();
  const storage = { getItem: (key) => (store.has(key) ? store.get(key) : null), setItem: (key, value) => store.set(key, String(value)), removeItem: (key) => store.delete(key) };
  let onScreen = true;
  initHomeCalendar(elements, { now: () => new Date("2026-12-07T03:00:00.000Z"), storage, autoRefresh: false, isHomeOnScreen: () => onScreen });
  setCalendarSnapshotForTest({
    state: "ready",
    events: [{ id: "polish-1", sourceId: 1, dates: ["2026-12-19"], title: "テストの予定", siteCategory: "media", category: "tv", memberIds: [], scope: "unknown", otherGroups: [], time: null, detail: null, status: "scheduled", missing: false, history: [], url: "https://equal-love.jp/schedule/detail/1" }],
    months: { "2026-12": "2026-12-06T16:00:00Z" },
    fetchedAt: "2026-12-06T16:00:00.000Z",
    lastAttempt: { ok: true },
    ageDays: 0,
    source: "published",
    error: null,
  });
  const pending = elements.line.hidden;
  refreshHomeCalendar({ trackShift: true });
  const shift = takeHomeCalendarLayoutShift();
  assertEqual(
    [pending, elements.line.hidden, shift !== null && shift.delta >= 48, takeHomeCalendarLayoutShift()],
    [true, false, true, null],
    "v449 polish：ホームへ戻った瞬間に1行が出たら、その高さ（48px 以上）を1回だけ渡す（main.js が戻る位置に足す）",
  );
  refreshHomeCalendar({ trackShift: true });
  assertEqual(takeHomeCalendarLayoutShift(), null, "v449 polish：1行の出し入れが無いときは何も足さない");
  refreshHomeCalendar();
  assertEqual(takeHomeCalendarLayoutShift(), null, "v449 polish：画面の切り替え以外（アプリを開き直した等）では覚えない");
  onScreen = false;
  host.remove();
  setCalendarSnapshotForTest(null);
  const main = (await fetchText("./js/main.js")) ?? "";
  assertEqual(
    [main.includes("const shift = takeHomeCalendarLayoutShift();"), main.includes('if (screenName === "start") refreshHomeCalendar({ trackShift: true });')],
    [true, true],
    "v449 polish：navigateWithScrollMemory がホームへ戻るときに高さの差を足す",
  );
  // ホームの［推しメン］からメンバー紹介へ行くときも、ホームの位置を覚える（前は showScreen で直接移っていた）
  assertEqual(/onSelectOshiSummary: \(\) => \{[\s\S]{0,400}?navigateWithScrollMemory\("members"\);/.test(main), true, "v449 polish：［推しメン］→メンバー紹介も navigateWithScrollMemory");

  // ---- 3) 折れ方 ----
  const overlay = showSeichiGuide({ storage, realImages: false, onFinish: () => {} });
  const titleElement = (overlay ?? document).querySelector(".seichi-guide-title");
  assertEqual(
    [titleElement?.textContent, [...(titleElement?.querySelectorAll(".seichi-guide-title-part") ?? [])].map((part) => part.textContent)],
    [SEICHI_GUIDE_STEPS[0].title, ["① 探す", "② 行く", "③ 再現する", "④ 保存する"]],
    "v449 polish：聖地の使い方の見出しは「③ 再現する」などのかたまりで折る（文字は前と同じ）",
  );
  closeSeichiGuide("close");
  assertEqual(
    [doc.querySelectorAll('.rule-option-card-title').length > 0, [...doc.querySelectorAll(".rule-option-card-title")].filter((element) => /ノーミスチャレンジ|正解数バトル/.test(element.textContent)).every((element) => element.querySelector("wbr"))],
    [true, true],
    "v449 polish：ルールのカードの「ノーミス／チャレンジ」「正解数／バトル」は言葉の切れ目で折る",
  );
  assertEqual(
    [...doc.querySelectorAll("#custom-quiz-type-select-screen h2, #custom-quiz-presets-screen h2, #custom-quiz-screen h2")].map((element) => [element.textContent, Boolean(element.querySelector(".title-keep-words wbr"))]),
    [["オリジナル問題作成モード", true], ["オリジナル問題作成モード", true], ["オリジナル問題作成モード", true]],
    "v449 polish：「オリジナル／問題作成モード」で折る（題の文字は前と同じ）",
  );
}

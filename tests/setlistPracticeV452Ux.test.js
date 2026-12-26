// 「このセトリで予習・復習」の例外の確かめ（v452 ux・本人の指示 §12）。v451 のテスト（setlistPracticeV451.test.js）に足りなかった所を、
// 全公演（＝LOVE の公演 34＋ソロ公演 2）の実データで確かめる。
// ・披露の数（セトリの N曲）と、練習に使う異なる曲の数を混同しない：performedCount = 練習に使う曲 + 同じ曲の2回目 + カバー + 未収録 + ファン資料のみ
// ・セトリ順に聴くときは元の順序を保つ（同じ曲の2回目は、最初に歌った位置の1回にまとめる）。端末の音源の並び順に引きずられない
// ・Overture・カバー・未収録・ファン資料のみの行は、練習の曲に入らない。元のデータ（items）を書き換えない
// ・DAY1／DAY2・同じ日の 1部／2部・昼夜：問題をつくるのセット名がすべての公演で別々（部と日付が残る）
// ・表記揺れ：2回歌った曲の名前は、セトリの資料の表記（=LOVE）ではなく、アプリの曲名（＝LOVE）で出す
// ・別バージョン（アコースティック）：アプリの音源で流す・出題すると書く
// ・メドレー：アプリの曲がメドレーの中にあっても、曲として順に使う（合成のセトリで確かめる）
import { SETLIST_PERFORMANCES, MEMBER_SOLO_SETLISTS } from "../js/data/setlists.js";
import { SONGS, getSongById } from "../js/data/songs.js";
import {
  SETLIST_ITEM_KIND,
  classifySetlistItem,
  planSetlistSongs,
  matchSetlistWithDevice,
  practiceSetName,
  describePracticeCount,
} from "../js/setlistPracticePlan.js";
import { buildSetlistPracticePanel } from "../js/setlistPractice.js";
import { scrubPrivateText, buildInfoReportText } from "../js/infoReport.js";
import { createInfoReportEntry, hiddenBelowVisibleArea, INFO_REPORT_NOTHING_SELECTED, INFO_REPORT_NOTE_HINT } from "../js/infoReportPanel.js";
import { buildMvThumbnailElement } from "../js/youtubeThumbnail.js";
import { assertEqual } from "./test-utils.js";

const songIdSet = new Set(SONGS.map((song) => song.id));
const hasSong = (songId) => songIdSet.has(songId);
const ALL = [...SETLIST_PERFORMANCES, ...MEMBER_SOLO_SETLISTS.map((setlist) => ({ ...setlist, id: setlist.activityId }))];

// セトリの曲の行のうち、アプリの曲を「最初に出た順」に並べたもの（期待値をテストの中で別に作る）
function firstAppearanceOrder(items) {
  const out = [];
  items.forEach((item) => {
    if (classifySetlistItem(item, hasSong) === SETLIST_ITEM_KIND.SONG && !out.includes(item.songId)) out.push(item.songId);
  });
  return out;
}

export async function runSetlistPracticeV452UxTests() {
  console.log("--- v452 ux：このセトリで予習・復習（全公演の例外） ---");

  // ---- 全公演：数の関係・順序・入らない行・元のデータ ----
  const broken = [];
  let rows = 0;
  let distinctTotal = 0;
  let repeatTotal = 0;
  ALL.forEach((performance) => {
    const before = JSON.stringify(performance.items);
    const plan = planSetlistSongs(performance.items, hasSong);
    const performed = performance.items.filter((item) => classifySetlistItem(item, hasSong) !== SETLIST_ITEM_KIND.OVERTURE).length;
    const sum = plan.songIds.length + plan.repeatCount + plan.covers.length + plan.unlisted.length + plan.referenceCount;
    const badIds = plan.songIds.filter((songId) => !hasSong(songId) || songId === "overture");
    const order = JSON.stringify(plan.songIds) === JSON.stringify(firstAppearanceOrder(performance.items));
    const unique = new Set(plan.songIds).size === plan.songIds.length;
    if (plan.performedCount !== performed || sum !== performed || badIds.length || !order || !unique || JSON.stringify(performance.items) !== before) {
      broken.push(`${performance.id}:${plan.performedCount}/${performed}/${sum}/${badIds}/${order}/${unique}`);
    }
    rows += performed;
    distinctTotal += plan.songIds.length;
    repeatTotal += plan.repeatCount;
  });
  assertEqual(broken, [], `全${ALL.length}公演：披露の数＝練習の曲＋2回目＋カバー＋未収録＋ファン資料、順序は最初に歌った順、曲は重ならない、元のデータは変わらない`);
  assertEqual(rows - distinctTotal >= repeatTotal && repeatTotal > 0, true, "全公演で「披露の数」は「異なる曲の数」より多い（2回目を数えている）");

  // ---- 公演ごとの例（実データ） ----
  const byId = (id) => ALL.find((performance) => performance.id === id);
  const first = planSetlistSongs(byId("perf-1st-concert-2019").items, hasSong);
  assertEqual(
    [first.performedCount, first.songIds.length, first.covers.length, first.repeatCount, describePracticeCount(first)],
    [22, 12, 9, 1, "セトリ 22曲のうち、練習に使う曲：12曲（カバー曲 9曲・同じ曲の2回目 1曲は入りません）"],
    "1stコンサート（メドレーのカバー9曲・=LOVE を2回）：一覧の 22曲 と練習の 12曲 の差を文で説明する"
  );
  const second = planSetlistSongs(byId("perf-2nd-anniversary").items, hasSong);
  assertEqual(
    [second.repeatCount, second.repeatedSongIds, second.arrangedSongIds.length >= 2],
    [2, ["bukatsuchu-ni-megaau-natte-omotteta-nda", "bokura-no-seifuku-christmas"], true],
    "2周年（アコースティック ver. で同じ曲をもう一度）：2曲の2回目をまとめ、別の形で歌った曲を知らせる"
  );
  const soloFirst = planSetlistSongs(byId("morohashi-1st-solo-concert-2023").items, hasSong);
  assertEqual(
    [soloFirst.performedCount, soloFirst.songIds.length, soloFirst.covers.length, soloFirst.repeatCount, soloFirst.songIds[0], soloFirst.songIds.includes(null)],
    [18, 13, 4, 1, "my-voice-is-for-you", false],
    "ソロ公演（1曲目と最後に同じ曲・カバー4曲）：18曲＝13曲＋カバー4＋2回目1、1曲目の位置で残す"
  );
  const saitama = planSetlistSongs(byId("perf-arena-tour-2025-saitama-night").items, hasSong);
  assertEqual([saitama.unlisted.map((item) => item.title), saitama.performedCount === saitama.songIds.length + saitama.repeatCount + 1], [["Dance Track"], true], "埼玉 夜公演：Dance Track（未収録）は入らない");
  const withReference = ALL.filter((performance) => planSetlistSongs(performance.items, hasSong).referenceCount > 0).map((performance) => performance.id);
  assertEqual(withReference.length >= 1 && describePracticeCount(planSetlistSongs(byId(withReference[0]).items, hasSong)).includes("ファン資料のみ 1曲"), true, "ファン資料のみの行：数に入れて「入りません」に書く");
  const fest = planSetlistSongs(byId("fest-tif-2024").items, hasSong);
  assertEqual(describePracticeCount(fest), "練習に使う曲：8曲", "フェス（全部アプリの曲・くり返し無し）：「セトリ N曲のうち」を付けない短い文");

  // ---- DAY1／DAY2・同じ日の 1部／2部：セット名が全部別 ----
  const names = ALL.map((performance) => practiceSetName(performance));
  assertEqual(new Set(names).size, ALL.length, `全${ALL.length}公演の問題をつくるのセット名が重ならない（DAY・部・日付で見分けられる）`);
  const natsu = ["perf-yokohama-natsumatsuri-2023-part1", "perf-yokohama-natsumatsuri-2023-part2"].map((id) => practiceSetName(byId(id)));
  assertEqual([natsu[0] !== natsu[1], /1部/.test(natsu[0]), /2部/.test(natsu[1])], [true, true, true], "同じ日（2023-08-05）の 1部・2部は別のセット名");

  // ---- 合成のセトリ：メドレーの中のアプリの曲・3回歌う・Overture が途中にある ----
  const [a, b, c] = SONGS.filter((song) => song.id !== "overture").slice(0, 3).map((song) => song.id);
  const synthetic = [
    { order: 0, title: "Overture", songId: "overture", section: "opening", form: "other" },
    { order: 1, title: "曲A", songId: a, section: "main", form: "normal" },
    { order: 2, title: "曲B", songId: b, section: "main", form: "medley" },
    { order: 3, title: "曲A（メドレー）", songId: a, section: "main", form: "medley" },
    { order: 4, title: "他の人の曲（オリジナル：誰か）", songId: null, section: "main", form: "medley", note: "カバー" },
    { order: 5, title: "曲C", songId: c, section: "encore", form: "normal" },
    { order: 6, title: "曲A", songId: a, section: "double-encore", form: "normal" },
  ];
  const syntheticPlan = planSetlistSongs(synthetic, hasSong);
  assertEqual(
    [syntheticPlan.songIds, syntheticPlan.repeatCount, syntheticPlan.performedCount, syntheticPlan.covers.length],
    [[a, b, c], 2, 6, 1],
    "合成：メドレーの中のアプリの曲も順に使う・3回歌った曲は2回目以降の2行をまとめる・Overture は数えない"
  );

  // ---- 端末のデータと突き合わせても、セトリの順のまま（音源の入れた順・ID の順に並び替えない） ----
  const yokohama = planSetlistSongs(byId("perf-8th-anniversary-tour-yokohama-final-day2").items, hasSong);
  const reversedAudio = [...yokohama.songIds].reverse();
  const matched = matchSetlistWithDevice(yokohama.songIds, { audioIds: new Set(reversedAudio.filter((_, i) => i % 2 === 0)), callIds: [yokohama.songIds[3], yokohama.songIds[1]] });
  assertEqual(
    [matched.audio.every((songId, i, list) => i === 0 || yokohama.songIds.indexOf(list[i - 1]) < yokohama.songIds.indexOf(songId)), matched.calls],
    [true, [yokohama.songIds[1], yokohama.songIds[3]]],
    "音源・コール表のある曲だけにしても、セトリの順（端末の順ではない）"
  );

  // ---- 欄の文（DOM）：表記揺れはアプリの曲名・別の形で歌った曲・ソロ公演 ----
  if (typeof document !== "undefined") {
    const firstPanel = buildSetlistPracticePanel(byId("perf-1st-concert-2019"));
    const firstText = firstPanel.textContent;
    assertEqual(
      [firstText.includes("2回歌った曲（＝LOVE）"), firstText.includes("2回歌った曲（=LOVE）"), firstText.includes("最初に歌った位置で流します")],
      [true, false, true],
      "欄：2回歌った曲はアプリの曲名（＝LOVE）で書き、セトリ順に聴くときの位置も書く"
    );
    const subliminal = getSongById("seishun-subliminal")?.title;
    const yokoPanel = buildSetlistPracticePanel(byId("perf-8th-anniversary-tour-yokohama-final-day2"));
    assertEqual(yokoPanel.textContent.includes(`2回歌った曲（${subliminal}）`), true, "欄：セトリの資料が古い表記（青春\"サブリミナル\"）でも、楽曲一覧と同じ曲名で書く");
    const secondPanel = buildSetlistPracticePanel(byId("perf-2nd-anniversary"));
    assertEqual(secondPanel.textContent.includes("アコースティックなど別の形で歌った曲"), true, "欄：2周年のアコースティック ver. の曲は、アプリの音源で流すと書く");
    const soloPanel = buildSetlistPracticePanel(byId("morohashi-1st-solo-concert-2023"), { isSolo: true });
    assertEqual(
      [soloPanel.querySelector(".setlist-practice-count")?.textContent, soloPanel.querySelectorAll(".setlist-practice-excluded li").length],
      ["セトリ 18曲のうち、練習に使う曲：13曲（カバー曲 4曲・同じ曲の2回目 1曲は入りません）", 4],
      "ソロ公演の欄：披露の数（18曲）と練習の曲（13曲）を分けて書く・カバー4曲の名前を出す"
    );
  }
}

// ---- §19 初めての人の目線の直し（情報の報告・楽曲一覧の画像） ----
export async function runUxV452Tests() {
  console.log("--- v452 ux：情報の報告（個人情報・何も選ばない・キーボード）・楽曲一覧の画像 ---");

  // 補足の個人情報：メール・電話番号を省く。日付・URL の中の数字・曲順・身長は省かない
  const scrub = (text) => scrubPrivateText(text);
  assertEqual(
    [
      scrub("090-1234-5678 にどうぞ").text,
      scrub("hanako.yamada@example.com です").text,
      scrub("電話０９０ー１２３４ー５６７８").text,
      scrub("03-1234-5678").removed,
      scrub("0120-123-456").removed,
    ],
    ["（省きました） にどうぞ", "（省きました） です", "電話（省きました）", true, true],
    "補足：メールアドレス・電話番号（ハイフン・全角・長音の区切りも）は報告の文から省く"
  );
  assertEqual(
    [
      scrub("https://www.youtube.com/watch?v=01234567890").removed,
      scrub("2021-05-12 に発売").removed,
      scrub("発売日は2021年5月12日").removed,
      scrub("0. Overture / 1. ＝LOVE / 2. 曲").removed,
      scrub("身長 158cm・出席番号 12番").removed,
      scrub("012-34").removed,
    ],
    [false, false, false, false, false, false],
    "補足：URL の中の数字・日付・曲順・身長・短い番号は省かない（電話番号と取り違えない）"
  );
  const text = buildInfoReportText({ screenName: "楽曲一覧", subjectLabel: "曲「テスト」", note: "連絡は test@example.jp か 080 1111 2222 へ" });
  assertEqual([text.includes("example.jp"), text.includes("2222"), text.includes("補足：")], [false, false, true], "報告の文：補足のメール・電話番号は入らない（補足の行は残る）");

  // キーボード：見えている範囲の下が何 px 隠れているか（80px 未満は 0＝ふだんの見た目のまま）
  assertEqual(
    [
      hiddenBelowVisibleArea({ layoutHeight: 664, visualHeight: 664, visualTop: 0 }),
      hiddenBelowVisibleArea({ layoutHeight: 664, visualHeight: 620, visualTop: 0 }),
      hiddenBelowVisibleArea({ layoutHeight: 664, visualHeight: 370, visualTop: 0 }),
      hiddenBelowVisibleArea({ layoutHeight: 664, visualHeight: 370, visualTop: 120 }),
      hiddenBelowVisibleArea({ layoutHeight: 0, visualHeight: 370 }),
    ],
    [0, 0, 294, 174, 0],
    "キーボード：隠れた高さ（iPhone 13 で 294px）。ツールバーの出入り（44px）は数えない・分からなければ 0"
  );

  if (typeof document === "undefined") return;
  // シート：何も選ばず補足も無いときはコピーしない。補足の一言を出す
  const area = document.createElement("div");
  area.style.cssText = "position:fixed;left:-3000px;top:0;width:320px;height:568px;";
  document.body.appendChild(area);
  const entry = createInfoReportEntry({
    screenName: "楽曲一覧",
    subjectLabel: "曲「テスト」",
    subjectId: "test-song",
    getFields: () => [{ key: "title", label: "曲名", value: "テスト" }],
    container: area,
  });
  area.appendChild(entry);
  entry.querySelector(".info-report-open").click();
  const panel = area.querySelector(".info-report-panel");
  const copied = [];
  const nav = globalThis.navigator;
  const realClipboard = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(nav), "clipboard");
  let fakeOk = false;
  try {
    Object.defineProperty(nav, "clipboard", { configurable: true, value: { writeText: async (value) => copied.push(value) } });
    fakeOk = true;
  } catch {
    fakeOk = false;
  }
  const status = panel.querySelector(".info-report-status");
  const note = panel.querySelector(".info-report-note");
  const hint = panel.querySelector(".info-report-note-hint");
  assertEqual([hint?.textContent, note.getAttribute("aria-describedby") === hint?.id], [INFO_REPORT_NOTE_HINT, true], "シート：補足の上に「名前・住所・電話番号などは書かない」の一言（読み上げでも入力欄につながる）");
  panel.querySelector(".info-report-copy").click();
  await new Promise((resolve) => setTimeout(resolve, 30));
  assertEqual([status.textContent, status.classList.contains("is-warning"), copied.length], [INFO_REPORT_NOTHING_SELECTED, true, 0], "シート：何も選ばず補足も無いときはコピーしない（選ぶか書くように伝える）");
  note.value = "発売日が違うと思います";
  note.dispatchEvent(new Event("input"));
  assertEqual(status.classList.contains("is-warning"), false, "シート：書き始めたら注意の文は消える");
  panel.querySelector(".info-report-copy").click();
  await new Promise((resolve) => setTimeout(resolve, 30));
  if (fakeOk) {
    assertEqual([copied.length, copied[0]?.includes("補足：発売日が違うと思います"), status.textContent], [1, true, "コピーしました（送信はしていません）"], "シート：補足だけでもコピーできる");
  }
  try {
    if (realClipboard) delete nav.clipboard;
  } catch {
    // 戻せなくても、このテストのページだけのこと
  }
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  area.remove();

  // 楽曲一覧・＝LOVEについて：画像が読めないときは代わりの箱を出さずに隠す（すぐ下に［MVを見る］がある）
  // 【v467 pp14】同意の前は画像を作らない（tests/youtubeConsentV467.test.js）。ここは同意のあとの読めないときの形
  const hide = buildMvThumbnailElement("https://www.youtube.com/watch?v=abc123", { title: "テストの曲", kindLabel: "MV", failMode: "hide", canLoadMedia: () => true });
  hide.querySelector("img").dispatchEvent(new Event("error"));
  assertEqual([hide.hidden, hide.classList.contains("is-fallback")], [true, false], "楽曲一覧：画像が読めないときは隠す（代わりの箱にしない）");
  const keep = buildMvThumbnailElement("https://www.youtube.com/watch?v=abc123", { title: "テストの曲", kindLabel: "MV", canLoadMedia: () => true });
  keep.querySelector("img").dispatchEvent(new Event("error"));
  assertEqual([keep.hidden, keep.classList.contains("is-fallback")], [false, true], "failMode を渡さない画面は、今までどおり代わりの表示（v451 review）");
}

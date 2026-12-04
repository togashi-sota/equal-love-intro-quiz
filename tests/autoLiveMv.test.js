// ライブ履歴と聖地（新しい MV）の自動の第1段（js/autoLiveMv.js）のテスト（2026-12-04新設）
// 見本のデータは自分で作ったもの（本物のカレンダー・YouTube のデータは使わない）
import { isAutoLiveTitle, liveGroupKey, buildAutoLiveGroups, autoLiveStatusText, buildAutoLiveSection, isMvTitle, knownMvVideoIds, findNewMvVideos, buildAutoMvSection, youtubeIdOf } from "../js/autoLiveMv.js";
import { CALENDAR_STATE } from "../js/calendarData.js";
import { YOUTUBE_DATA_STATE } from "../js/youtubeAppearanceData.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
import { SONGS } from "../js/data/songs.js";
import { SEICHI_MV_LEDGER } from "../js/data/seichiMvLedger.js";
import { assertEqual } from "./test-utils.js";

async function fetchText(path) {
  const response = await fetch(path, { cache: "no-store" });
  return response.text();
}

const live = (sourceId, date, title, extra = {}) => ({ id: `els-${sourceId}`, sourceId, dates: [date], title, category: "live", status: "scheduled", url: `https://equal-love.jp/schedule/detail/${sourceId}`, detail: null, ...extra });

export async function runAutoLiveMvTests() {
  // ---- ライブ ----
  assertEqual([
    isAutoLiveTitle("＝LOVE 全国ツアー2027「テストツアー」大阪公演"),
    isAutoLiveTitle("＝LOVE 10周年記念コンサート"),
    isAutoLiveTitle("○○ 卒業コンサート"),
    isAutoLiveTitle("22ndシングル発売記念 お渡し会"),
    isAutoLiveTitle("オンラインサイン会"),
    isAutoLiveTitle("TOKYO IDOL FESTIVAL 2027 出演"),
    isAutoLiveTitle("ライブビューイング"),
  ], [true, true, true, false, false, false, false], "ライブ自動：単独・ツアー・周年・卒業コンサートだけ（お渡し会・サイン会・イベント出演・中継は入れない）");
  // 【2026-12-04 v437】実際の公式 SCHEDULE にあった、メンバー個人のほかの作品への出演（＝LOVE のライブではない）は入れない。＝LOVE のメンバーのソロ公演は入れる
  assertEqual([
    isAutoLiveTitle("「シャインポスト ひまわりシンフォニー feat. ゆらゆらシスターズ Virtual LIVE 2027 “Another Journey”」※齋藤樹愛羅"),
    isAutoLiveTitle("＝LOVE 諸橋沙夏 2nd Solo concert ～ Serenade For You ～埼玉県・さいたま市文化センター"),
    isAutoLiveTitle("＝LOVE 10周年記念コンサート ※＝LOVE"),
  ], [false, true, true], "ライブ自動：題に ＝LOVE が無く「※メンバー名」だけの出演（ほかの作品のライブ）は入れない");
  assertEqual(liveGroupKey("＝LOVE 全国ツアー2027「テストツアー」大阪公演") === liveGroupKey("＝LOVE 全国ツアー2027「テストツアー」名古屋公演（DAY2）"), true, "ライブ自動：同じツアーの会場違いは同じかぎ");

  const today = "2027-03-10";
  const events = [
    live(9001, "2027-03-01", "＝LOVE 全国ツアー2027「テストツアー」大阪公演", { detail: { venue: "大阪城ホール" } }),
    live(9002, "2027-03-20", "＝LOVE 全国ツアー2027「テストツアー」東京公演"),
    live(9003, "2027-03-05", "＝LOVE 全国ツアー2027「テストツアー」名古屋公演"),
    live(9004, "2027-04-01", "＝LOVE 10周年記念コンサート【公演中止】"),
    live(9005, "2027-03-15", "22ndシングル発売記念 お渡し会"),
    live(9006, "2026-10-01", "＝LOVE 古いワンマンライブ"), // 60日より前
    live(9007, "2027-03-02", "＝LOVE 春のワンマンライブ", { category: "meet" }), // カテゴリがライブではない
  ];
  const before = JSON.stringify(events);
  const groups = buildAutoLiveGroups({ events, liveEvents: [], today });
  assertEqual(groups.map((group) => [group.title.includes("テストツアー") ? "tour" : "10th", group.count]), [["10th", 1], ["tour", 3]], "ライブ自動：ツアーは1枚にまとめる（3公演）。お渡し会・古い公演・ライブ以外のカテゴリは入れない");
  const tour = groups.find((group) => group.count === 3);
  assertEqual([tour.dates, tour.venues], [["2027-03-01", "2027-03-05", "2027-03-20"], ["大阪城ホール"]], "ライブ自動：日付をまとめ、会場は公式の詳細に書かれているものだけ");
  assertEqual(JSON.stringify(events), before, "ライブ自動：もとのデータを書き換えない");
  assertEqual(autoLiveStatusText(groups.find((group) => group.count === 1), today), "中止（公式の発表）", "ライブ自動：中止の言葉があれば中止と出す");
  assertEqual(autoLiveStatusText({ dates: ["2027-03-01"], notice: null }, today), "開催日を過ぎました（公式の記録の確認待ち）", "ライブ自動：開催日を過ぎても「開催済み」と言い切らない");
  assertEqual(autoLiveStatusText({ dates: ["2027-03-20"], notice: "postponed" }, today), "延期（公式の発表）", "ライブ自動：延期の言葉があれば延期と出す");
  assertEqual(autoLiveStatusText({ dates: ["2027-03-20"], notice: null }, today), "開催予定（公式で発表）", "ライブ自動：これからの公演は開催予定");

  // ライブ履歴（確かめ済み）にもうある日は外す
  const knownLive = LIVE_EVENTS.find((event) => (event.venues ?? []).some((venue) => venue.date));
  const knownDate = knownLive.venues.find((venue) => venue.date).date;
  assertEqual(buildAutoLiveGroups({ events: [live(9101, knownDate, "＝LOVE ワンマンライブ")], liveEvents: LIVE_EVENTS, today: knownDate }).length, 0, "ライブ自動：ライブ履歴に同じ日の公演があれば外す（重複させない）");

  const section = buildAutoLiveSection({ state: CALENDAR_STATE.READY, events, fetchedAt: "2027-03-09T20:00:00.000Z" }, [], today);
  const text = section?.textContent ?? "";
  assertEqual([text.includes("公式で発表されたライブ（自動取得）"), text.includes("確かめ済みの記録ではありません"), text.includes("開催済み"), section?.querySelectorAll(".auto-feed-card").length], [true, true, false, 2], "ライブ自動：見出し・確かめ済みとの違いを書き、「開催済み」とは書かない");
  assertEqual([CALENDAR_STATE.STALE, CALENDAR_STATE.IDLE, CALENDAR_STATE.INVALID].map((state) => buildAutoLiveSection({ state, events }, [], today)), [null, null, null], "ライブ自動：データが古い・まだ無い・正しくないときは出さない");

  // ---- MV ----
  assertEqual([isMvTitle("＝LOVE「新しい曲」MV"), isMvTitle("＝LOVE / 新しい曲 Music Video"), isMvTitle("「新しい曲」MVメイキング"), isMvTitle("新しい曲 Dance Practice"), isMvTitle("新しい曲 MV Teaser"), isMvTitle("メンバーのVlog")], [true, true, false, false, false, false], "MV 自動：題に MV／Music Video がある公式の動画だけ（メイキング・ダンス・予告は除く）");
  // 公開中のデータ（2026-12-04）に実際にある、MV そのものではない動画の題
  assertEqual([isMvTitle("【知らんけど】MVをイコラブメンバーが完全解説しちゃいます！"), isMvTitle("【MV密着】=LOVE「ヒロインズ」MV撮影の裏側公開！【イコラブ メイキング】"), isMvTitle("【=LOVE】ウィークエンドシトロンのMVをメンバーが徹底解説します！")], [false, false, false], "MV 自動：MV の解説・密着・撮影の裏側は MV ではない");
  const knownIds = knownMvVideoIds(SONGS, SEICHI_MV_LEDGER);
  const knownId = youtubeIdOf(SONGS.find((song) => youtubeIdOf(song.youtubeUrl)).youtubeUrl);
  assertEqual(knownIds.has(knownId) && knownIds.has(youtubeIdOf(SEICHI_MV_LEDGER[0].videoUrl)), true, "MV 自動：songs.js と MV の台帳の動画を集める");
  const videos = [
    { id: "NEWMV000001", title: "＝LOVE「新しい曲」MV", publishedAt: "2027-03-01", kind: "video" },
    { id: knownId, title: "＝LOVE「前からある曲」MV", publishedAt: "2020-01-01", kind: "video" },
    { id: "NEWSHORT001", title: "「新しい曲」MV #shorts", publishedAt: "2027-03-02", kind: "short" },
    { id: "NEWMAKING01", title: "「新しい曲」MVメイキング", publishedAt: "2027-03-03", kind: "video" },
  ];
  const found = findNewMvVideos({ videos, knownIds });
  assertEqual(found.map((video) => video.id), ["NEWMV000001"], "MV 自動：まだアプリに無い MV だけ（登録済み・ショート・メイキングは外す）");
  assertEqual([found[0].locationStatus, Object.keys(found[0]).some((key) => /spot|lat|lng|place|location(?!Status)/i.test(key))], ["調査中", false], "MV 自動：撮影地は作らない（調査中とだけ持つ）");
  const mvSection = buildAutoMvSection({ state: YOUTUBE_DATA_STATE.READY, videos, data: { fetchedAt: "2027-03-09T20:00:00.000Z" } }, SONGS, SEICHI_MV_LEDGER);
  assertEqual([mvSection?.querySelectorAll(".auto-feed-card").length, (mvSection?.textContent ?? "").includes("新しい MV・撮影地は調査中")], [1, true], "MV 自動：MV 図鑑に「新しい MV（撮影地は調査中）」として、確かめ済みと分けて出す");
  assertEqual([YOUTUBE_DATA_STATE.EXPIRED, YOUTUBE_DATA_STATE.MISSING].map((state) => buildAutoMvSection({ state, videos }, SONGS, SEICHI_MV_LEDGER)), [null, null], "MV 自動：データが期限切れ・無いときは出さない");

  // ---- 手順の約束 ----
  const source = await fetchText("./js/autoLiveMv.js");
  assertEqual(/fetch\(|XMLHttpRequest|\(\?<[=!]/.test(source), false, "自動の第1段：新しい外部アクセスをしない・後ろを見る正規表現を使わない");
  const sw = await fetchText("./sw.js");
  assertEqual(sw.includes('"./js/autoLiveMv.js"'), true, "自動の第1段：Service Worker に入れる");
}

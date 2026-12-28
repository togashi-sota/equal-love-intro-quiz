// 【2026-12-27 v467 info14】MV の公開日の根拠・映画の種類・DVD の品番の根拠・合同のイベント・CDTV の放送の告知のテスト
// 記録：C:\EqualLove-ai-lab\v467\info14\NOTES.md
// ・MV の台帳（js/data/seichiMvLedger.js）の各項目に、公開日の根拠の種類（dateSource）と独立した根拠の URL（dateSourceUrl）がある。
//   公式 NEWS で MV の公開を知らせている4曲だけが official-news。ほかの日付は 2026-12-03 に YouTube のページを道具で読んだもの。日付の無い曲は unknown（推測しない）
// ・MV 公開記念日に使う日付は mvAnniversaryDate で決める（独立した根拠 → 使う側が渡す YouTube Data API の日付 → 切り替えが true のときだけページの読み取り）
// ・映画は種類「映画」（movie。前は OTHER）。ドラマ・テレビとは分ける。映画に関係するトークのイベントはイベントのまま
// ・DVD の品番 VVBL-235・236 は根拠の URL を項目に持ち、公式 DISCOGRAPHY の表記の揺れ（VVXL）は記録だけ（画面・検索に出さない）
// ・合同のイベントはライブ履歴に入れない。CDTV などの放送は、カレンダーに放送の予定が出れば、放送日のあとで音楽番組の記録の漏れの点検に出る
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import {
  SEICHI_MV_LEDGER,
  MV_DATE_SOURCE,
  MV_INDEPENDENT_DATE_SOURCES,
  MV_ANNIVERSARY_ALLOW_YOUTUBE_PAGE_DATES,
  mvLedgerDateSource,
  hasIndependentMvDate,
  mvAnniversaryDate,
} from "../js/data/seichiMvLedger.js";
import { MEMBER_ACTIVITIES, ACTIVITY_TYPE } from "../js/data/memberActivities.js";
import { ACTIVITY_TYPE_LABELS, activityTypeLabel } from "../js/membersScreen.js";
import { buildAppSearchEntries } from "../js/appSearchIndex.js";
import { LIVE_EVENTS, LIVE_TYPE } from "../js/data/liveHistory.js";
import { LIVE_VIDEO_PRODUCTS } from "../js/data/setlists.js";
import { TV_APPEARANCE_RECORDS } from "../js/data/tvAppearances.js";
import { runPropagationChecks } from "../tools/data-check/propagationChecks.mjs";
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-27";
const ask = (question, today = TODAY) => answerQuestion(question, { today, conversation: createQaConversation() });
const NEWS = (id) => `https://equal-love.jp/news/detail/${id}`;

// ---- 1. MV の公開日の根拠 ----
// 公式 NEWS（その日に MV の公開を知らせた記事。動画 ID と日付を 2026-12-27 に確かめた）
const OFFICIAL_NEWS_MV = { love: 42, "want-you-want-you": 947, "sagase-diamond-lily": 1518, "iranai-twintail": 1728 };

function runMvDateSourceTests() {
  const values = Object.values(MV_DATE_SOURCE);
  assertEqual(values, ["official-news", "official-site", "label", "youtube-page-2026-12-03", "unknown"], "infoV467: 公開日の根拠の種類は5つ");
  assertEqual(SEICHI_MV_LEDGER.filter((entry) => !values.includes(entry.dateSource)).map((entry) => entry.songId), [], "infoV467: 台帳のすべての項目に、決まった値の根拠の種類がある");
  assertEqual(
    SEICHI_MV_LEDGER.filter((entry) => (entry.publishedAt === null) !== (entry.dateSource === MV_DATE_SOURCE.UNKNOWN)).map((entry) => entry.songId),
    [],
    "infoV467: 公開日が無い曲だけが unknown（日付のある曲を unknown にしない・日付の無い曲に根拠を付けない）"
  );
  const official = SEICHI_MV_LEDGER.filter((entry) => entry.dateSource === MV_DATE_SOURCE.OFFICIAL_NEWS);
  assertEqual(
    official.map((entry) => `${entry.songId}:${entry.dateSourceUrl}`).sort(),
    Object.entries(OFFICIAL_NEWS_MV).map(([songId, id]) => `${songId}:${NEWS(id)}`).sort(),
    "infoV467: 公式 NEWS が根拠の公開日は4曲（＝LOVE・Want you！Want you！・探せ ダイヤモンドリリー・いらない ツインテール）で、その記事の URL を持つ"
  );
  assertEqual(
    SEICHI_MV_LEDGER.filter((entry) => !MV_INDEPENDENT_DATE_SOURCES.includes(entry.dateSource) && entry.dateSourceUrl !== null).map((entry) => entry.songId),
    [],
    "infoV467: 独立した根拠でない項目は dateSourceUrl が null（YouTube のページの URL を根拠として書かない）"
  );
  const counts = {};
  SEICHI_MV_LEDGER.forEach((entry) => { counts[entry.dateSource] = (counts[entry.dateSource] ?? 0) + 1; });
  // 【v471 data 係】レーベルの PR TIMES の発表（「本日 MV が公開された」・発表の日と動画 ID が台帳と同じ）で 8 曲を label にした（75 → 67）
  assertEqual(counts, { "official-news": 4, unknown: 5, "youtube-page-2026-12-03": 67, label: 8 }, "infoV467: 根拠の内わけ（公式 NEWS 4・レーベルの発表 8・12/03 のページの読み取り 67・日付なし 5）");
  assertEqual(
    SEICHI_MV_LEDGER.filter((entry) => entry.dateSource === "label").every((entry) => /^https:\/\/prtimes\.jp\/main\/html\/rd\/p\/\d{9}\.000013546\.html$/.test(entry.dateSourceUrl ?? "") && /^\d{4}-\d{2}-\d{2}$/.test(entry.publishedAt ?? "")),
    true,
    "infoV471: レーベルの告知が根拠の公開日は、ソニー・ミュージックレーベルズの PR TIMES の発表（会社 13546）の URL を持つ"
  );
  // 台帳には YouTube API から取った値（再生回数・題・説明など）を持たない（独自の調べだけ）
  assertEqual(SEICHI_MV_LEDGER.some((entry) => Object.keys(entry).some((key) => /view|statistic|title|description|thumbnail|fetchedAt/i.test(key))), false, "infoV467: 台帳に API の値の項目が無い");

  // 古い形（dateSource の無い項目）も読める
  assertEqual([mvLedgerDateSource({ publishedAt: "2020-01-01" }), mvLedgerDateSource({ publishedAt: null }), mvLedgerDateSource({ publishedAt: "2020-01-01", dateSource: "nonsense" })], ["youtube-page-2026-12-03", "unknown", "youtube-page-2026-12-03"], "infoV467: 根拠の無い古い形の項目は、日付があれば 12/03 のページの読み取り・無ければ unknown");

  // MV 公開記念日に使う日付
  const love = SEICHI_MV_LEDGER.find((entry) => entry.songId === "love");
  const zurui = SEICHI_MV_LEDGER.find((entry) => entry.songId === "zurui-yo-zurui-ne");
  const none = SEICHI_MV_LEDGER.find((entry) => entry.mv === "none");
  assertEqual([hasIndependentMvDate(love), hasIndependentMvDate(zurui), hasIndependentMvDate(none)], [true, false, false], "infoV467: 独立した根拠があるのは公式 NEWS の日付だけ");
  assertEqual(mvAnniversaryDate(love, { allowYoutubePageDates: false }), { date: "2017-08-18", source: "official-news" }, "infoV467: 記念日：公式 NEWS の日付はそのまま使う");
  assertEqual(mvAnniversaryDate(zurui, { allowYoutubePageDates: false }), null, "infoV467: 記念日（安全な形）：12/03 のページの読み取りだけの日付は使わない");
  assertEqual(mvAnniversaryDate(zurui, { allowYoutubePageDates: false, apiPublishedOn: "2019-10-04" }), { date: "2019-10-04", source: "youtube-data-api" }, "infoV467: 記念日：使う側が渡した API の日付（期限内・同意の後）は使う");
  assertEqual(mvAnniversaryDate(zurui, { allowYoutubePageDates: false, apiPublishedOn: "2019/10/04" }), null, "infoV467: 記念日：形の違う API の日付は使わない（推測しない）");
  assertEqual(mvAnniversaryDate(zurui, { allowYoutubePageDates: true }), { date: zurui.publishedAt, source: "youtube-page-2026-12-03" }, "infoV467: 記念日：切り替えが true なら v466 と同じく台帳の日付を使う");
  assertEqual(mvAnniversaryDate(love, { apiPublishedOn: "2017-08-19" })?.date, "2017-08-18", "infoV467: 記念日：独立した根拠の日付は API の日付より先");
  assertEqual([mvAnniversaryDate(none, { allowYoutubePageDates: true }), mvAnniversaryDate(null)], [null, null], "infoV467: 記念日：MV が無い曲・項目が無いときは null");
  assertEqual(typeof MV_ANNIVERSARY_ALLOW_YOUTUBE_PAGE_DATES, "boolean", "infoV467: 切り替えは true／false の1行");
  assertEqual(SEICHI_MV_LEDGER.filter((entry) => mvAnniversaryDate(entry, { allowYoutubePageDates: true })).length, 79, "infoV467: 切り替えが true のとき、記念日に使える日付は v466 と同じ 79本");
  assertEqual(SEICHI_MV_LEDGER.filter((entry) => mvAnniversaryDate(entry, { allowYoutubePageDates: false })).length, 12, "infoV467: 安全な形で API の日付が無いときに使える日付は12本（公式 NEWS 4・v471 でレーベルの発表 8）");
}

// ---- 2. 映画（種類「映画」） ----
const MOVIE_IDS = ["noguchi-movie-osomatsu", "noguchi-movie-grotesqque"];

function runMovieTests() {
  assertEqual([ACTIVITY_TYPE.MOVIE, ACTIVITY_TYPE_LABELS.movie], ["movie", "映画"], "infoV467: 個人の活動の種類に「映画」（movie）がある");
  const movies = MEMBER_ACTIVITIES.filter((activity) => activity.type === ACTIVITY_TYPE.MOVIE);
  assertEqual(movies.map((activity) => activity.id).sort(), [...MOVIE_IDS].sort(), "infoV467: 映画の記録は2件（おそ松さん・GROTESQQQUE。前は OTHER で代用）");
  assertEqual(movies.every((activity) => activityTypeLabel(activity) === "映画" && /^映画『/.test(activity.title)), true, "infoV467: 個人ページの札は「映画」");
  assertEqual(MEMBER_ACTIVITIES.filter((activity) => /^映画『/.test(activity.title) && activity.type !== ACTIVITY_TYPE.MOVIE && !activity.memberEvent).map((activity) => activity.id), [], "infoV467: 題が「映画『…』」の記録（イベントを除く）は、どれも種類が映画");
  const talk = MEMBER_ACTIVITIES.find((activity) => activity.id === "saito-nagisa-natsuyozora-talk-2020");
  assertEqual([talk?.type, Boolean(talk?.memberEvent)], [ACTIVITY_TYPE.OTHER, true], "infoV467: 映画の DVD 発売記念のトークはイベントのまま（映画の出演に数えない）");
  assertEqual(movies.some((activity) => [ACTIVITY_TYPE.TV, ACTIVITY_TYPE.DRAMA].includes(activity.type)), false, "infoV467: 映画はテレビ・ドラマと混ぜない");

  // 検索：映画は「出演作品」（ドラマ・舞台・声の出演と同じ）
  const entries = buildAppSearchEntries().filter((entry) => MOVIE_IDS.some((id) => entry.key === `activity:${id}`));
  assertEqual([entries.length, entries.every((entry) => entry.category === "work"), entries.every((entry) => /^映画／/.test(entry.subtitle ?? ""))], [2, true, true], "infoV467: 検索：映画は「出演作品」の分類で、札は「映画」");

  // 質問AI
  const all = ask("映画に出たメンバーは？");
  assertEqual([all.intent, /映画の活動の記録があるメンバーは、野口衣織です（1人/.test(all.text)], ["activityKind", true], "infoV467: 質問AI「映画に出たメンバーは？」→ 映画の記録がある野口衣織（前はカレンダーの1つの予定の出演者を答えていた）");
  const now = ask("映画に出演しているメンバーは？");
  assertEqual([now.intent, /野口衣織/.test(now.text), /今続いている/.test(now.text)], ["activityKind", true, false], "infoV467: 質問AI「映画に出演しているメンバーは？」→ 映画は公開で一区切りなので「今は無い」と言わない");
  const noguchi = ask("野口衣織の映画は？");
  assertEqual([noguchi.intent, /2件/.test(noguchi.text)], ["memberDrama", true], "infoV467: 質問AI「野口衣織の映画は？」→ 2件（今まで通り）");
  const tv = ask("野口衣織のテレビ番組は？");
  assertEqual([tv.intent, (tv.details ?? []).some((line) => /映画/.test(line))], ["memberTv", false], "infoV467: 質問AI「野口衣織のテレビ番組は？」に映画が混ざらない");
  const drama = ask("ドラマに出たメンバーは？");
  assertEqual([drama.intent, /5人/.test(drama.text)], ["activityKind", true], "infoV467: 質問AI「ドラマに出たメンバーは？」は v466 のまま（5人）");
}

// ---- 3. DVD の品番の根拠 ----
function runProductCodeSourceTests() {
  const video = LIVE_VIDEO_PRODUCTS.find((item) => item.id === "video-stadium-beyond-kyun");
  const dvd = (video?.editions ?? []).filter((edition) => edition.format === "DVD");
  assertEqual(dvd.map((edition) => edition.productCode), ["VVBL-235", "VVBL-236"], "infoV467: DVD の品番は VVBL-235・236 のまま");
  assertEqual(
    dvd.map((edition) => [
      (edition.productCodeSources ?? []).filter((source) => source.kind === "official-news").map((source) => source.url),
      (edition.productCodeSources ?? []).some((source) => source.kind === "label" && source.url.endsWith(`/discography/${edition.productCode}`)),
    ]),
    [[[NEWS(12281), NEWS(12483), NEWS(12551)], true], [[NEWS(12281), NEWS(12483), NEWS(12551)], true]],
    "infoV467: 品番の根拠（公式 NEWS 3つとレーベルの商品ページ）をデータの項目に持つ"
  );
  assertEqual(dvd.map((edition) => edition.officialSiteCodeVariant?.code), ["VVXL-235", "VVXL-236"], "infoV467: 公式 DISCOGRAPHY の表記の揺れ（VVXL）は記録だけ");
  const searchText = JSON.stringify(buildAppSearchEntries().filter((entry) => /video-stadium-beyond-kyun/.test(entry.key)));
  assertEqual([searchText.includes("VVBL-236"), searchText.includes("VVXL-236")], [true, false], "infoV467: 検索には正しい品番だけが入る（表記の揺れは入れない）");
}

// ---- 4. 合同のイベント・CDTV の放送の告知 ----
function runGuestEventTests() {
  assertEqual(LIVE_EVENTS.filter((event) => /※|CDTV|INKIGAYO|人気歌謡/i.test(event.title)).map((event) => event.id), [], "infoV467: ライブ履歴にほかの主催の番組・合同のイベント（「…」※＝LOVE）が入っていない");
  assertEqual(LIVE_EVENTS.filter((event) => event.type === LIVE_TYPE.FESTIVAL).map((event) => event.id), ["live-tif2017-first-stage"], "infoV467: フェスの記録は初ステージ（TIF 2017）の1件だけ（今の仕様のまま）");

  const last = TV_APPEARANCE_RECORDS.map((record) => record.date).sort().at(-1);
  const after = new Date(Date.parse(`${last}T00:00:00Z`) + 3 * 86400000).toISOString().slice(0, 10);
  const later = new Date(Date.parse(`${last}T00:00:00Z`) + 9 * 86400000).toISOString().slice(0, 10);
  const calendar = {
    schema: 1, compact: 1, fetchedAt: "2026-12-27T00:00:00Z", events: [
      // 去年（2026）と同じ形：公演はライブ・イベントの分類、放送は別の予定（CS 放送）として出る
      { s: 92001, d: [after], t: "「CDTVライブ！ライブ！春の大感謝祭2027」※＝LOVE", c: "live-event", k: "live", g: "group", u: "2026-12-27T00:00:00Z" },
      { s: 92002, d: [after], t: "CS 放送 TBS チャンネル 1 「CDTVライブ！ライブ！春の大感謝祭 2027」 ※＝LOVE", c: "media", k: "tv", g: "group", u: "2026-12-27T00:00:00Z" },
    ],
  };
  const ids = runPropagationChecks({ today: later, calendar }).warnings.filter((finding) => finding.area === "tv-music-missing").map((finding) => finding.id);
  assertEqual(ids, ["schedule-92002"], "infoV467: CDTV の放送の予定（カレンダーの放送）は、放送日のあと音楽番組の記録の漏れとして知らせる。公演そのもの（ライブ・イベント）はテレビの記録の点検に出さない");
}

// ---- 5. 木更津・西武園（v466 の分類のまま） ----
function runSeichiKeepTests() {
  const kisarazu = SEICHI_SPOTS.find((spot) => spot.spotId === "mitsui-outlet-park-kisarazu");
  const seibuen = SEICHI_SPOTS.find((spot) => spot.spotId === "seibuen-yuenchi");
  assertEqual([kisarazu?.status, (kisarazu?.sources ?? []).some((source) => source.url === NEWS(12569)), seibuen?.category, seibuen?.status], ["confirmed", true, "sightseeing", "fan-probable"], "infoV467: 木更津は公式 NEWS 12569 で確認済み・西武園は観光地（撮影地はファンの推定）のまま");
}

export async function runInfoV467Tests() {
  console.log("--- v467 info14：MV の公開日の根拠・映画・品番の根拠・合同のイベント ---");
  runMvDateSourceTests();
  runMovieTests();
  runProductCodeSourceTests();
  runGuestEventTests();
  runSeichiKeepTests();
}

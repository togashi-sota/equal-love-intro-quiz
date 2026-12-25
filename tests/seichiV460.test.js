// 【2026-12-23 v460 seichi9】聖地巡礼の自動化の点検と追加調査（本人の依頼 5）のテスト
// 記録：C:\EqualLove-ai-lab\v460\seichi9\NOTES.md
// ・聖地の確認待ちの候補をまとめて見つける手順（scripts/candidates/seichiAutoCandidates.mjs）：候補を出すだけで、聖地のデータは変えない
// ・足した場所・登場：東京ドーム公演の開催記念 三井アウトレットパーク・ららぽーとコラボ（新しい 11 施設＋既存 2）、GIFT 2026（TOKYO DREAM PARK の SGCホール有明）、
//   ラブ!!Jリーグ（エディオンピースウイング広島）、第77回紅白（NHKホール）、渋谷3店の直筆POP展示。どれも公式・施設の発表で確かめた確認済み
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { SEICHI_APPEARANCES } from "../js/data/seichiAppearances.js";
import { SEICHI_SEARCH_SPOTS } from "../js/data/seichiSearchSummary.js";
import { QA_SEICHI_TRAITS_TEXT } from "../js/data/qaSeichiTraits.js";
import { QA_SEICHI_FACTS } from "../js/data/qaSeichiFacts.js";
import { SONGS } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
import { SETLIST_PERFORMANCES } from "../js/data/setlists.js";
import { SEICHI_MV_LEDGER } from "../js/data/seichiMvLedger.js";
import { validateSeichiData, looksLikeLodging, isUpcomingAppearance } from "../js/seichiSchema.js";
import { buildSeichiIndex, filterSeichiEntries, sortSeichiEntries, DEFAULT_SEICHI_FILTERS } from "../js/seichiModel.js";
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import {
  buildSeichiAutoCandidates,
  describeSeichiAutoCandidates,
  isMainMvTitle,
  venueKeys,
  findVenueCandidates,
  findScheduleCandidates,
  youtubePlaceWordsOf,
  findRecheckCandidates,
  facilityLinksOf,
  SEICHI_AUTO_KIND_LABELS,
} from "../scripts/candidates/seichiAutoCandidates.mjs";
import { assertEqual } from "./test-utils.js";

const spot = (id) => SEICHI_SPOTS.find((item) => item.spotId === id);
const app = (id) => SEICHI_APPEARANCES.find((item) => item.appearanceId === id);
const ask = (question) => answerQuestion(question, { today: "2026-12-23", conversation: createQaConversation() });

const MALL_IDS = [
  "mitsui-outlet-park-sapporo-kitahiroshima", "mitsui-outlet-park-sendai-port", "mitsui-outlet-park-makuhari", "mitsui-outlet-park-yokohama-bayside",
  "mitsui-outlet-park-hokuriku-oyabe", "mitsui-outlet-park-jazz-dream-nagashima", "mitsui-outlet-park-osaka-kadoma", "mitsui-outlet-park-marinpia-kobe",
  "lalaport-anjo", "lalaport-fukuoka", "lalaport-fujimi",
];
// 都道府県ごとのおおよその範囲（座標の打ち間違い〈緯度と経度の入れ替え・別の県〉を見つけるため）
const PREF_BOX = {
  北海道: [41, 46, 139, 146], 宮城県: [37.7, 39, 140.2, 141.7], 千葉県: [34.9, 36.1, 139.7, 140.9], 神奈川県: [35.1, 35.7, 138.9, 139.8],
  富山県: [36.2, 37, 136.7, 137.8], 三重県: [33.7, 35.3, 135.8, 136.99], 大阪府: [34.2, 35.1, 135.1, 135.8], 兵庫県: [34.1, 35.7, 134.2, 135.5],
  愛知県: [34.5, 35.5, 136.6, 137.9], 福岡県: [33, 34, 130, 131.2], 埼玉県: [35.7, 36.3, 138.7, 139.95],
};

function runToolTests() {
  console.log("--- v460 seichi9 聖地の確認待ちの候補をまとめて見つける手順 ---");
  // MV の本編だけを MV とみなす（ショート動画の告知・メンバー紹介・ダンスの版は MV の撮影地の候補にしない）
  assertEqual(
    [
      isMainMvTitle("＝LOVE（イコールラブ）/ 21st Single c/w『夢の続き』【MV full】"),
      isMainMvTitle("＝LOVE 21stシングル表題曲「恋、はじめました。」Music Videoが公開！ぜひご覧ください🎬#イコラブ"),
      isMainMvTitle("【＝LOVEメンバー紹介】「恋、はじめました。」MV公開中💘"),
      isMainMvTitle("＝LOVE（イコールラブ）/ 21st Single『恋、はじめました。』Dance Practice version"),
      isMainMvTitle("8/26発売「恋、はじめました。」MV白ドレスver.🧸゛先行配信&MV公開中"),
    ],
    [true, false, false, false, false],
    "MV の本編だけを候補に（# の並ぶショートの告知・メンバー紹介・Dance Practice・別の版は外す）",
  );
  // 括弧の外と中を入れ替えた会場名も同じ場所とみなす
  assertEqual(venueKeys("MUFGスタジアム（国立競技場）").includes("国立競技場"), true, "会場名の括弧の中（国立競技場）も比べる鍵にする");
  const venues = findVenueCandidates({
    liveEvents: [
      { id: "live-a", title: "A", venues: [{ name: "MUFGスタジアム（国立競技場）", date: "2026-06-20" }], sourceUrls: ["https://equal-love.jp/news/detail/1"] },
      { id: "live-b", title: "B", venues: [{ name: "どこにも無いホール（初日）", date: "2026-01-01" }], sourceUrls: [] },
      { id: "live-c", title: "C", venues: [{ name: "別の名前の会場", date: "2017-08-05" }], sourceUrls: [] },
    ],
    spots: [{ spotId: "japan-national-stadium", name: "国立競技場（MUFGスタジアム）" }],
    appearances: [{ appearanceId: "x--c", spotId: "japan-national-stadium", liveId: "live-c" }],
  });
  assertEqual(venues.map((row) => row.title), ["どこにも無いホール（初日）"], "ライブの会場：聖地にある名前・聖地の登場につながった公演の会場は候補にしない");

  const calendarData = {
    fetchedAt: "2026-12-22T18:00:00Z",
    events: [
      { s: 1, d: ["2026-11-27"], t: "「GIFT 〜Girls Idol Festival Tokyo〜」※＝LOVE", k: "live" },
      { s: 2, d: ["2027-03-27"], t: "「CDTVライブ！ライブ！春の大感謝祭2027」TBS系※＝LOVE", k: "live" },
      { s: 3, d: ["2026-11-14"], t: "＝LOVE 諸橋沙夏 2nd Solo concert 埼玉県・さいたま市文化センター 大ホール", k: "live" },
      { s: 4, d: ["2025-01-01"], t: "古いライブ", k: "live" },
      { s: 5, d: ["2026-12-30"], t: "ラジオの出演", k: "radio" },
    ],
  };
  const schedule = findScheduleCandidates({
    calendarData,
    today: "2026-12-23",
    spots: [{ spotId: "saitama-city-cultural-center", name: "さいたま市文化センター" }],
    appearances: [{ appearanceId: "y", spotId: "saitama-city-cultural-center", date: "2026-11-14", title: "諸橋沙夏 2nd Solo concert" }],
  });
  assertEqual(schedule.map((row) => row.id), ["seichi-auto-schedule-1"], "公式 SCHEDULE：テレビの音楽番組・ラジオ・古い公演・同じ日に同じ会場の登場があるものは候補にしない");
  assertEqual(schedule[0].evidence[0].url, "https://equal-love.jp/schedule/detail/1", "公式 SCHEDULE の候補は根拠に詳細のページのリンク");

  assertEqual(
    [youtubePlaceWordsOf("【Vlog】木更津のアウトレットでお買い物").length > 0, youtubePlaceWordsOf("恋、はじめました。 -from 9th ANNIVERSARY PREMIUM CONCERT- 【LIVE full】").length, youtubePlaceWordsOf("【ゲーム実況】旅のゲーム").length],
    [true, 0, 0],
    "公式 YouTube：出かけた先の言葉があるものだけ（ライブ映像・ゲーム実況は外す）",
  );
  // 【v461 seichi10】閉館の印のある場所は、確かめてから 90 日を過ぎたときだけ出す（毎日 14 件が並んで本当の見直しが埋もれたため。本人の依頼【7】の候補の道具の改善）。
  //   b（閉館の印・確かめたのは 2026-12-01）は 12/23 には出ず、90 日を過ぎた 2027-03-10 に出る
  const recheckSpots = [{ spotId: "a", name: "A", lastChecked: "2026-01-01", closed: null }, { spotId: "b", name: "B", lastChecked: "2026-12-01", closed: "closed" }, { spotId: "c", name: "C", lastChecked: "2026-12-01", closed: null }];
  const recheck = findRecheckCandidates({ spots: recheckSpots, today: "2026-12-23", recheckDays: 180 });
  assertEqual(recheck.map((row) => row.spotId), ["a"], "見直し：最後に確かめてから 180 日より前の場所（閉館の印は 90 日たつまで出さない）");
  assertEqual(findRecheckCandidates({ spots: recheckSpots, today: "2027-03-10", recheckDays: 180 }).map((row) => row.spotId), ["a", "b"], "見直し：閉館の印のある場所は確かめてから 90 日を過ぎたら出す");
  assertEqual(
    facilityLinksOf([{ spotId: "a", name: "A", sources: [{ url: "https://x.com/foo/status/1" }, { url: "https://equallove-2017.blog.jp/archives/1.html" }, { url: "https://equal-love.jp/news/detail/1", kind: "official" }, { url: "https://example.jp/access/", kind: "facility" }] }]).map((link) => link.url),
    ["https://example.jp/access/"],
    "リンクの見直しは施設のページだけ（X・＝LOVE 公式・ファンのブログは見ない）",
  );

  // 本物の固定データで：候補を作っても聖地のデータは変わらない・すべて未確認（pending）・人の判断のある候補は出ない
  const before = JSON.stringify([SEICHI_SPOTS.length, SEICHI_APPEARANCES.length, SEICHI_SPOTS[0]]);
  const youtubeData = {
    fetchedAt: "2026-12-22T18:00:00Z",
    officialChannel: { videos: [{ id: "AAAAAAAAAAA", title: "＝LOVE（イコールラブ）/ 新曲『テスト』【MV full】", publishedAt: "2027-01-01" }, { id: "RjHjQlEjs_E", title: "＝LOVE（イコールラブ）/ 21st Single c/w『夢の続き』【MV full】", publishedAt: "2026-08-25" }] },
    videos: [{ id: "BBBBBBBBBBB", title: "【鎌倉旅#1】食べ歩き", publishedAt: "2023-05-06" }],
  };
  const result = buildSeichiAutoCandidates({
    calendarData,
    youtubeData,
    fixed: { songs: SONGS, mvLedger: SEICHI_MV_LEDGER, liveEvents: LIVE_EVENTS, setlistPerformances: SETLIST_PERFORMANCES, spots: SEICHI_SPOTS, appearances: SEICHI_APPEARANCES },
    decisions: [{ decisions: [{ id: "seichi-auto-youtube-BBBBBBBBBBB", decision: "rejected" }] }],
    today: "2026-12-23",
  });
  assertEqual(JSON.stringify([SEICHI_SPOTS.length, SEICHI_APPEARANCES.length, SEICHI_SPOTS[0]]), before, "候補を作っても聖地のデータ（場所・登場）は変わらない");
  assertEqual(result.candidates.every((row) => row.review === "pending" && row.todo && Array.isArray(row.evidence)), true, "候補はすべて未確認（pending）で、人がすることと根拠のリンクの欄がある");
  assertEqual(result.candidates.filter((row) => row.kind === "mv").map((row) => row.id), ["seichi-auto-mv-AAAAAAAAAAA"], "新しい MV：台帳にある MV（夢の続き）は出さず、台帳に無い MV の本編だけ");
  assertEqual([result.skippedByDecision, result.candidates.some((row) => row.id === "seichi-auto-youtube-BBBBBBBBBBB")], [1, false], "人の判断（rejected）のある候補は一覧に出さない");
  // 今回足した GIFT 2026・SGCホール有明は、もう候補に出ない（データに入ったので）
  assertEqual(
    [result.candidates.some((row) => row.id === "seichi-auto-schedule-1"), result.candidates.some((row) => row.kind === "live-venue" && /SGC/.test(row.title))],
    [false, false],
    "本物のデータ：GIFT 2026（公式 SCHEDULE）・SGCホール有明（セットリストの会場）は聖地に入ったので候補に出ない",
  );
  const text = describeSeichiAutoCandidates(result);
  assertEqual(Object.values(SEICHI_AUTO_KIND_LABELS).every((label) => text.includes(label)) && /未確認/.test(text), true, "人が読む一覧：種類ごとの見出しと「未確認」の断り");
}

function runDataTests() {
  console.log("--- v460 seichi9 足した聖地（確認済み） ---");
  const check = validateSeichiData(SEICHI_SPOTS, SEICHI_APPEARANCES);
  assertEqual(check.errors, [], "聖地のデータの検証：エラー 0");
  const malls = MALL_IDS.map(spot);
  assertEqual(malls.every(Boolean), true, "コラボの新しい施設 11 か所がある");
  assertEqual(
    malls.every((item) => item.status === "confirmed" && item.category === "collab-shop" && item.confirmScope === "featured" && item.visit === "ok" && item.precision === "facility"),
    true,
    "コラボの施設：確認済み・コラボの場所・公式の企画で施設名が明示（featured）・訪問できる",
  );
  assertEqual(
    malls.every((item) => item.sources.some((source) => source.url === "https://equal-love.jp/news/detail/12569" && source.kind === "official") && item.sources.some((source) => /mitsui-shopping-park\.com\/.+\/event\/\d+\.html$/.test(source.url) && source.kind === "facility")),
    true,
    "コラボの施設：情報源に ＝LOVE 公式のお知らせと、施設のイベントページ",
  );
  assertEqual(
    malls.filter((item) => {
      const box = PREF_BOX[item.prefecture];
      return !box || item.lat < box[0] || item.lat > box[1] || item.lng < box[2] || item.lng > box[3];
    }).map((item) => item.spotId),
    [],
    "コラボの施設：座標が住所の都道府県の範囲の中（打ち間違いが無い）",
  );
  assertEqual(malls.some((item) => looksLikeLodging(item)), false, "コラボの施設：宿泊の施設ではない");
  const collabs = SEICHI_APPEARANCES.filter((item) => /--tokyo-dome-collab-2027$/.test(item.appearanceId));
  assertEqual(
    [collabs.length, collabs.every((item) => item.kind === "collab" && item.date === "2027-01-08" && item.memberIds.length === 0 && /2027-01-08〜01-20/.test(item.scene) && /来場は書かれていない/.test(item.evidence))],
    [22, true],
    // 【2026-12-25 v465 info12】最後の施設のカラフルタウン岐阜（施設のイベントページが出た）を足して 22件（三井の実施施設 22 がそろった）
    "コラボの登場 22件（v460 の新しい 11＋木更津・ららぽーと豊洲、v461 seichi10 で残りの施設 8、v465 info12 でカラフルタウン岐阜を足した）：2027-01-08 から・メンバーの来場とは書かない",
  );
  assertEqual(isUpcomingAppearance(collabs[0], "2026-12-23"), true, "コラボはまだ始まっていない予定として扱う（日付で表示が変わる）");

  const peace = spot("edion-peace-wing-hiroshima");
  assertEqual([peace.name, peace.confirmScope], ["エディオンピースウイング広島", "filmed-at-facility"], "エディオンピースウイング広島：今回は中で観戦したので名前の「（スタジアムの周り）」を外し、確かさの範囲を施設で撮影に");
  const jleague = app("edion-peace-wing-hiroshima--love-j-league-2026");
  assertEqual(
    [jleague?.kind, jleague?.status, jleague?.memberIds, jleague?.sources.some((source) => /jleague\.jp/.test(source.url)), jleague?.sources.some((source) => /sanfrecce_SFC/.test(source.url))],
    ["tv", "confirmed", ["yamamoto-anna", "oba-hana"], true, true],
    "ラブ!!Jリーグ：テレビ・確認済み・山本杏奈と大場花菜・Ｊリーグ公式とクラブ公式の情報源",
  );
  const gift = app("tokyo-dream-park--gift-2026");
  assertEqual([gift?.kind, gift?.date, spot("tokyo-dream-park").name.includes("SGCホール有明")], ["live", "2026-11-27", true], "GIFT 2026：TOKYO DREAM PARK（中の SGCホール有明）の登場。場所は1つのまま名前で探せる");
  const kouhaku = app("nhk-hall--kouhaku-77-2026");
  assertEqual([kouhaku?.date, kouhaku?.songIds, kouhaku?.sources[0].url], ["2026-12-31", ["tokubechu-shite"], "https://equal-love.jp/news/detail/12572"], "第77回紅白：NHKホール・2026-12-31・披露曲「とくべチュ、して」・公式のお知らせ");
  const pops = ["shibuya-modi", "shibuya-tsutaya", "tower-records-shibuya"].map((id) => app(`${id}--beyond-kyun-pop-2026`));
  assertEqual(pops.every((item) => item?.kind === "exhibition" && item.sources[0].url === "https://equal-love.jp/news/detail/12550"), true, "渋谷3店の直筆POP展示：公式のお知らせつきの展示の登場");
  // 足した登場はすべて確認済みで、曲・メンバーは既存のデータにある
  const added = [...collabs, jleague, gift, kouhaku, ...pops];
  const songIds = new Set(SONGS.map((song) => song.id));
  const memberIds = new Set(MEMBERS.map((member) => member.id));
  assertEqual(added.every((item) => item.status === "confirmed" && item.evidenceKind === "official-statement" && item.songIds.every((id) => songIds.has(id)) && item.memberIds.every((id) => memberIds.has(id))), true, "足した登場 19件：確認済み・公式の発表が根拠・曲とメンバーは既存");
}

function runWiringTests() {
  console.log("--- v460 seichi9 足した聖地が検索・近くの聖地・質問AI に出る ---");
  const searchIds = new Set(SEICHI_SEARCH_SPOTS.map((row) => row[0]));
  assertEqual(MALL_IDS.every((id) => searchIds.has(id)), true, "全体検索の索引に新しい 11 か所がある");
  assertEqual(MALL_IDS.every((id) => QA_SEICHI_TRAITS_TEXT.includes(`${id}:co0`) && Array.isArray(QA_SEICHI_FACTS[id])), true, "質問AI の聖地の表（確かさ・訪問・根拠）に新しい 11 か所がある");
  const index = buildSeichiIndex({ spots: SEICHI_SPOTS, appearances: SEICHI_APPEARANCES, songs: SONGS, members: MEMBERS, lives: LIVE_EVENTS });
  const origin = { lat: 33.5651, lng: 130.4389 }; // ららぽーと福岡の前（試験用の位置）
  const near = sortSeichiEntries(filterSeichiEntries(index, DEFAULT_SEICHI_FILTERS, null, origin), "near", origin);
  assertEqual(near[0]?.id, "lalaport-fukuoka", "近くの聖地：ららぽーと福岡の前では、いちばん近い聖地がららぽーと福岡");
  const fukuoka = ask("ららぽーと福岡はどんな聖地？");
  assertEqual([fukuoka.status, /ららぽーと福岡/.test(fukuoka.text)], ["answer", true], "質問AI：「ららぽーと福岡はどんな聖地？」に答える");
  const toyama = ask("富山の聖地は？");
  assertEqual([toyama.status, /北陸小矢部/.test(toyama.text)], ["answer", true], "質問AI：「富山の聖地は？」に三井アウトレットパーク 北陸小矢部が入る");
}

export async function runSeichiV460Tests() {
  runToolTests();
  runDataTests();
  runWiringTests();
}

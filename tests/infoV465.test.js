// 【2026-12-25 v465 info12】確認待ちの主要7件・カラフルタウン岐阜・「それでは聴いてください」の種類・地図のピンの見方のテスト
// 記録：C:\EqualLove-ai-lab\v465\info12\NOTES.md
// ・公式で確かめて入れたデータ（スタジアム公演の映像商品の発売・紅白の披露曲・野口衣織のアニメ・大谷映美里のドラマ）が、図鑑と質問AI に出る
// ・更新漏れの点検（buildFreshnessChecks）が、スタジアム公演の2件を今日はもう出さない（データを直したので自動で片づく）
// ・判断のファイルに足した5行が正しい形で読める（本人の判断が要るものは足していない）
// ・「それでは聴いてください」6本は歌の映像ではなく「トーク」（新しい種類のキー talk）。札・見出し・絞り込み・質問AI がそれに合う
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import { OFFICIAL_VIDEO_KINDS, listAllOfficialVideos, officialVideosForSong, groupVideosByKind, officialVideoBadges } from "../js/officialVideos.js";
import { buildFreshnessChecks, readReviewDecisions } from "../js/autoFeedCore.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
import { LIVE_VIDEO_PRODUCTS } from "../js/data/setlists.js";
import { HISTORY_EVENTS } from "../js/data/historyEvents.js";
import { VOICE_APPEARANCES } from "../js/data/memberStageVoice.js";
import { MEMBER_ACTIVITIES } from "../js/data/memberActivities.js";
import { UPCOMING_RELEASE } from "../js/data/upcomingRelease.js";
import { ANNIVERSARY_EVENTS } from "../js/data/anniversaryHistory.js";
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { SEICHI_APPEARANCES } from "../js/data/seichiAppearances.js";
import { assertEqual } from "./test-utils.js";

const ask = (question, today = "2026-12-25") => answerQuestion(question, { today, conversation: createQaConversation() });
const SOREDEWA_IDS = ["AhfOAk6iHoM", "9NvttCwINa0", "UlYk63I4KNk", "Nnq2PlX9xIg", "66TRIhLISBY", "VOgnz5VXBJI"];
const NEWS = (id) => `https://equal-love.jp/news/detail/${id}`;

// ---- 1. 確認待ちの主要7件で入れたデータ ----
function runDataTests() {
  const live = LIVE_EVENTS.find((event) => event.id === "live-stadium-beyond-kyun");
  assertEqual([live?.blurayReleased, live?.lastVerifiedDate], [true, "2026-12-25"], "infoV465: スタジアム公演の映像商品は発売済み（公式 DISCOGRAPHY の RELEASE 2026.12.23）");
  const video = LIVE_VIDEO_PRODUCTS.find((item) => item.id === "video-stadium-beyond-kyun");
  assertEqual([video?.status, (video?.editions ?? []).map((edition) => edition.url)], ["released", [153, 154, 155, 156, 157].map((id) => `https://equal-love.jp/discography/detail/${id}/`)], "infoV465: 映像商品のページは発売済み・形ごとに公式 DISCOGRAPHY の詳しいページ");
  assertEqual(video?.streaming?.status, "none", "infoV465: 映像の配信の告知は無い（推測で「配信あり」と書かない）");

  const kouhaku = HISTORY_EVENTS.find((event) => event.date === "2026-12-31" && /紅白/.test(event.title ?? ""));
  assertEqual([Boolean(kouhaku), /とくべチュ、して/.test(kouhaku?.description ?? ""), /披露曲.*発表された/.test(kouhaku?.description ?? ""), (kouhaku?.sourceUrls ?? []).includes(NEWS(12572))], [true, true, true, true], "infoV465: 紅白（12/31・予定）に披露曲の発表を足した（放送前なので「披露した」とは書かない）");

  const voice = VOICE_APPEARANCES.find((item) => item.id === "voice-zatsuyo-fuyo-2027");
  assertEqual([voice?.sortKey, (voice?.casts ?? []).map((cast) => `${cast.memberId}:${cast.role}`), (voice?.links ?? []).some((link) => link.url === NEWS(12524))], ["2027-01-04", ["noguchi-iori:ラウラ"], true], "infoV465: 野口衣織のアニメ「雑用付与術師が自分の最強に気付くまで」（ラウラ・公式 NEWS 12524）");

  const drama = MEMBER_ACTIVITIES.find((item) => item.id === "otani-drama-fujiyama-boy");
  assertEqual([drama?.memberId, drama?.startDate, drama?.status, (drama?.sourceUrls ?? []).includes(NEWS(12548))], ["otani-emiri", "2027-01-21", "upcoming", true], "infoV465: 大谷映美里のドラマ「フジヤマBOY」（配信前・公式 NEWS 12548）");

  // 点検：スタジアム公演の2件は今日（2026-12-25）出ない。ドラマは配信の次の日に「始まった」と知らせる（PAST に直す合図）
  const checksOn = (today) => buildFreshnessChecks({ liveEvents: LIVE_EVENTS, memberActivities: MEMBER_ACTIVITIES, upcomingRelease: UPCOMING_RELEASE, liveVideos: LIVE_VIDEO_PRODUCTS, historyEvents: HISTORY_EVENTS, anniversaryEvents: ANNIVERSARY_EVENTS, seichiAppearances: SEICHI_APPEARANCES, today }).map((check) => check.key);
  const today = checksOn("2026-12-25");
  assertEqual(today.filter((key) => /beyond-kyun/.test(key)), [], "infoV465: 点検：スタジアム公演の映像商品の2件は、データを直したので出ない");
  assertEqual(checksOn("2027-01-22").some((key) => key.includes("otani-drama-fujiyama-boy")), true, "infoV465: 点検：「フジヤマBOY」は配信が始まった次の日に知らせる");
}

// ---- 2. 判断のファイル ----
async function runDecisionTests() {
  const json = JSON.parse(await (await fetch("./data/review/decisions.json", { cache: "no-store" })).text());
  const read = readReviewDecisions(json);
  assertEqual(read.errors, [], "infoV465: 判断のファイルは正しい形");
  const states = ["live:808cd966", "news:12572", "news:12576", "news:12548", "news:12524"].map((key) => read.map.get(key)?.state ?? null);
  assertEqual(states, ["verified", "registered", "verified", "registered", "registered"], "infoV465: 主要7件のうち5件の判断（合同イベント・音源の販促は「確かめた」、入れた3件は「登録した」）");
  // 点検の印は判断に書かない（書くと、データがまた古くなったときの知らせまで隠れる）
  assertEqual(json.decisions.filter((row) => /beyond-kyun/.test(row.key)).length, 0, "infoV465: 点検の印（スタジアム公演）は判断に書かない");
}

// ---- 3. カラフルタウン岐阜 ----
function runSeichiTests() {
  const spot = SEICHI_SPOTS.find((item) => item.spotId === "colorful-town-gifu");
  assertEqual([spot?.status, spot?.category, spot?.prefecture, (spot?.sources ?? []).some((source) => source.url === NEWS(12569) && source.kind === "official"), spot?.addedIn], ["confirmed", "collab-shop", "岐阜県", true, "v465"], "infoV465: カラフルタウン岐阜（公式 NEWS 12569 に実施施設として名前がある・確認済み）");
  const appearance = SEICHI_APPEARANCES.find((item) => item.spotId === "colorful-town-gifu");
  assertEqual([appearance?.kind, appearance?.date, appearance?.endDate, /来場は書かれていない/.test(appearance?.evidence ?? "")], ["collab", "2027-01-08", "2027-01-20", true], "infoV465: カラフルタウン岐阜の登場：東京ドーム公演の開催記念コラボ（2027-01-08〜01-20・メンバーの来場とは書かない）");
}

// ---- 4. 「それでは聴いてください」＝トーク ----
function runTalkKindTests() {
  assertEqual([OFFICIAL_VIDEO_KINDS.talk?.label, OFFICIAL_VIDEO_KINDS.making.order < OFFICIAL_VIDEO_KINDS.talk.order, OFFICIAL_VIDEO_KINDS.talk.order < OFFICIAL_VIDEO_KINDS.other.order], ["トーク", true, true], "infoV465: 種類「トーク」（talk）はメイキングと「そのほか」の間");
  const all = listAllOfficialVideos();
  const soredewa = all.filter((video) => video.variant === "soredewa");
  assertEqual([soredewa.map((video) => video.id).sort(), soredewa.every((video) => video.kind === "talk")], [[...SOREDEWA_IDS].sort(), true], "infoV465: 「それでは聴いてください」6本はどれもトーク");
  assertEqual(officialVideoBadges(soredewa[0]), ["トーク", "それでは聴いてください"], "infoV465: 札は「トーク」＋「それでは聴いてください」（前は「そのほか」）");
  const groups = groupVideosByKind(officialVideosForSong("tokubechu-shite")).map((group) => group.kind);
  assertEqual([groups.includes("talk"), groups.indexOf("talk") > groups.indexOf("making"), groups[groups.length - 1] === "talk" || groups.indexOf("talk") < groups.indexOf("other")], [true, true, true], "infoV465: 曲のページの見出し：「トーク」はメイキングの後・「そのほか」の前");
  // 歌の映像の種類（MV・ダンス・ライブ・歌唱…）にトークは入らない（MV ギャラリーの新着を「音楽の種類だけ」にしたとき外れる）
  const musicKinds = Object.keys(OFFICIAL_VIDEO_KINDS).filter((kind) => !["making", "talk", "other"].includes(kind));
  assertEqual(soredewa.some((video) => musicKinds.includes(video.kind)), false, "infoV465: トークは音楽の種類に入らない");

  // 質問AI：「○○のそれでは聴いてください」「トーク動画」はトークの3本。「歌唱映像」には入れない
  [
    ["とくべチュ、してのそれでは聴いてください", "tokubechu-shite"],
    ["恋、はじめましたのそれでは聴いてくださいある？", "koi-hajimemashita"],
    ["とくべチュのトーク動画", "tokubechu-shite"],
  ].forEach(([question, songId]) => {
    const answer = ask(question);
    const ids = (answer.links ?? []).map((link) => /v=([\w-]{11})/.exec(link.url ?? "")?.[1]).filter(Boolean);
    assertEqual([answer.intent, answer.answerSongId, /3本/.test(answer.text), (answer.details ?? []).filter((line) => line.startsWith("トーク：")).length, ids.every((id) => SOREDEWA_IDS.includes(id))], ["officialVideos", songId, true, 3, true], `infoV465: 「${question}」→ トークの3本`);
  });
  const singing = ask("とくべチュの歌唱映像");
  assertEqual([singing.intent, /登録がありません/.test(singing.text), /トーク 3本/.test((singing.details ?? []).join("\n"))], ["officialVideos", true, true], "infoV465: 「歌唱映像」にトークを数えない（ほかの公式動画として「トーク 3本」）");
}

export async function runInfoV465Tests() {
  runDataTests();
  await runDecisionTests();
  runSeichiTests();
  runTalkKindTests();
}

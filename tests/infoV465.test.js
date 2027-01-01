// 【2026-12-25 v465 info12】確認待ちの主要7件・カラフルタウン岐阜・「それでは聴いてください」の種類・地図のピンの見方のテスト
// 記録：C:\EqualLove-ai-lab\v465\info12\NOTES.md
// ・公式で確かめて入れたデータ（スタジアム公演の映像商品の発売・紅白の披露曲・野口衣織のアニメ・大谷映美里のドラマ）が、図鑑と質問AI に出る
// ・更新漏れの点検（buildFreshnessChecks）が、スタジアム公演の2件を今日はもう出さない（データを直したので自動で片づく）
// ・判断のファイルに足した5行が正しい形で読める（本人の判断が要るものは足していない）
// ・「それでは聴いてください」6本は歌の映像ではなく「トーク」（新しい種類のキー talk）。札・見出し・絞り込み・質問AI がそれに合う
// ・地図の［ピンの見方］（開け閉めできる・初めは閉じる）：色・字ごとの説明・字の無いピン・いちばん前の字だけ・320px と 393px で横にはみ出さない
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
import { SEICHI_PLACE_ROLE_LABELS, SEICHI_PLACE_ROLE_TEXTS } from "../js/seichiSchema.js";
import { openSeichi } from "../js/seichiScreen.js";
import { setupSeichiScreenForTest, measureInFrame } from "./seichiUx4.test.js";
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
  assertEqual([Boolean(kouhaku), /とくべチュ、して/.test(kouhaku?.description ?? ""), /披露曲が発表/.test(kouhaku?.description ?? ""), (kouhaku?.sourceUrls ?? []).includes(NEWS(12572))], [true, true, true, true], "infoV465: 紅白（12/31）の説明に披露曲の発表（公式 NEWS 12572）。v474 で放送後の報道で確かめて「披露した」に直した（infoGapsV438 B）");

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

// ---- 5. 地図の［ピンの見方］ ----
async function runMapLegendTests() {
  const screen = setupSeichiScreenForTest();
  const { main } = screen;
  try {
    openSeichi({ returnScreen: "start" });
    main.querySelector('[data-seichi-tab="map"]').click();
    // 今までの2行の凡例はそのまま（名前だけの短い行）
    assertEqual([...main.querySelectorAll("#seichi-map-legend li")].map((item) => item.textContent), ["確認済み", "推定", "行きたい", "行った"], "infoV465: 地図の凡例（色と形）は今まで通り");
    assertEqual(main.querySelectorAll("#seichi-map-legend-roles li").length, 5, "infoV465: 地図の凡例（中の字）は5つのまま");
    const help = main.querySelector("#seichi-map-legend-help");
    assertEqual([help?.tagName, help?.open, help?.querySelector("summary")?.textContent], ["DETAILS", false, "ピンの見方（色・中の字の意味）"], "infoV465: ［ピンの見方］は開け閉めでき、初めは閉じている（地図を狭くしない）");
    // 凡例の後ろ・地図の説明（選んだ場所）の前に置く
    const order = [...main.querySelectorAll("#seichi-map-legend, #seichi-map-legend-roles, #seichi-map-legend-help, #seichi-map-selected")].map((node) => node.id);
    assertEqual(order, ["seichi-map-legend", "seichi-map-legend-roles", "seichi-map-legend-help", "seichi-map-selected"], "infoV465: ［ピンの見方］は2行の凡例のすぐ下");
    const colors = [...help.querySelectorAll("#seichi-map-legend-help-colors li")].map((item) => item.textContent);
    assertEqual([colors.length, /確認済み/.test(colors[0]), /推定/.test(colors[1]) && /根拠/.test(colors[1]) && /不確かな理由/.test(colors[1]), /紫/.test(colors[2]), /♥/.test(colors[3]) && /✓/.test(colors[3])], [4, true, true, true, true], "infoV465: 色の意味（推定は［詳しく見る］で根拠と不確かな理由が出る・紫は選んでいる場所・♥ ✓ は字の代わり）");
    const roles = [...help.querySelectorAll("#seichi-map-legend-help-roles li")];
    const roleIds = ["upcoming", "collab", "venue", "filming", "visit"];
    assertEqual(roles.map((item) => item.textContent), [...roleIds.map((id) => `${SEICHI_PLACE_ROLE_LABELS[id]}：${SEICHI_PLACE_ROLE_TEXTS[id]}`), `中が白い点（字なし）＝${SEICHI_PLACE_ROLE_LABELS.featured}：${SEICHI_PLACE_ROLE_TEXTS.featured}`], "infoV465: 字ごとの説明（詳しい画面と同じ文）と、字の無いピン＝取り上げられた場所");
    assertEqual(roles.slice(0, 5).map((item) => [...item.querySelector(".seichi-pin-wrap").classList].find((name) => name.startsWith("is-role-"))), roleIds.map((id) => `is-role-${id}`), "infoV465: 説明の横のピンは地図と同じ字のピン");
    assertEqual(/予→コ→会→撮→訪 の順で、いちばん前の字だけ/.test(help.querySelector("#seichi-map-legend-help-order")?.textContent ?? ""), true, "infoV465: 種類が2つ以上なら、いちばん前の字だけ（押すと全部）");

    // 本物の CSS で：閉じた［ピンの見方］は 44px 以上・開いても横にはみ出さない・凡例の字つきピンの字は 10px（前は 12px で欠けていた）
    for (const width of [320, 393]) {
      const report = await measureInFrame(main, width, (doc, win) => {
        const frameHelp = doc.getElementById("seichi-map-legend-help");
        const closedHeight = frameHelp.querySelector("summary").getBoundingClientRect().height;
        frameHelp.open = true;
        const viewWidth = doc.documentElement.clientWidth;
        const outside = [...frameHelp.querySelectorAll("*"), ...doc.querySelectorAll("#seichi-map-legend-roles *")].filter((node) => node.getBoundingClientRect().right > viewWidth + 0.5).length;
        const legendPin = doc.querySelector("#seichi-map-legend-roles .seichi-pin-wrap.is-role-filming .seichi-pin");
        const pinSize = Math.round(legendPin.getBoundingClientRect().width * 10) / 10;
        const glyph = win.getComputedStyle(legendPin, "::after").fontSize;
        return { closedHeight: closedHeight >= 44, outside, scrollWide: doc.documentElement.scrollWidth > viewWidth, glyph, pinBigEnough: pinSize >= 18 };
      });
      assertEqual(report, { closedHeight: true, outside: 0, scrollWide: false, glyph: "10px", pinBigEnough: true }, `infoV465: ${width}px：［ピンの見方］は押しやすく（44px 以上）、開いても横にはみ出さない・凡例の字は 10px で欠けない`);
    }
  } finally {
    screen.cleanup();
  }
}

export async function runInfoV465Tests() {
  runDataTests();
  await runDecisionTests();
  runSeichiTests();
  runTalkKindTests();
  await runMapLegendTests();
}

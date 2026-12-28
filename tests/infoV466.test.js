// 【2026-12-26 v466 info13】聖地の種類と確かさ・個人のドラマ・合同のイベント・コンサート音源の配信・MV の解説動画・映像の品番のテスト
// 記録：C:\EqualLove-ai-lab\v466\info13\NOTES.md
// ・聖地：公式のコラボの施設（三井アウトレットパーク木更津）は「確認済み」、来訪の動画はファンの調査の「推定」のまま分けて出す。
//   西武園ゆうえんちは公演・イベントの会場ではない（撮影地の遊園地）。渋谷の直筆POPパネルの展示は終わりの日があり、過ぎたら「予定」に出ない
// ・個人のドラマは種類「ドラマ」（drama。前は TV で代用）。札・検索の分類・質問AI がそれに合う。始まる前のドラマは「今も」と言わない
// ・ほかの主催の番組・合同のイベント（「…」※＝LOVE）は、ライブ履歴に入れない。自動の欄では合同のイベントと分かるように出す
// ・9周年公演の DAY2「恋、はじめました。」のコンサート音源の配信は、公式のお知らせへ案内する（映像の商品とは分ける）
// ・MV の解説動画2本は「トーク」。映像の DVD の品番は VVBL-235・236 のまま
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import { answerActivityKindAsk } from "../js/qaWorkAsk.js";
import { MEMBER_ACTIVITIES, ACTIVITY_TYPE } from "../js/data/memberActivities.js";
import { ACTIVITY_TYPE_LABELS, activityTypeLabel } from "../js/membersScreen.js";
import { buildAppSearchEntries } from "../js/appSearchIndex.js";
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { SEICHI_APPEARANCES } from "../js/data/seichiAppearances.js";
import { seichiPlaceRoles, hasOfficialVisit, appearancePhase } from "../js/seichiSchema.js";
import { isAutoLiveTitle, isGroupGuestAppearance, buildAutoLiveGroups, buildAutoLiveSection } from "../js/autoLiveMv.js";
import { buildLiveItems } from "../js/autoFeedCore.js";
import { CALENDAR_STATE } from "../js/calendarData.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
import { LIVE_VIDEO_PRODUCTS } from "../js/data/setlists.js";
import { initLiveHubScreen, openLiveHubScreen } from "../js/liveHubScreen.js";
import { listAllOfficialVideos, officialVideoBadges } from "../js/officialVideos.js";
import { classifyOfficialVideoTitle } from "../scripts/candidates/officialVideoCandidates.mjs";
import { SONGS } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-26";
const ask = (question, today = TODAY) => answerQuestion(question, { today, conversation: createQaConversation() });
const NEWS = (id) => `https://equal-love.jp/news/detail/${id}`;
const spotOf = (spotId) => SEICHI_SPOTS.find((spot) => spot.spotId === spotId);
const appearancesOf = (spotId) => SEICHI_APPEARANCES.filter((item) => item.spotId === spotId);

// ---- 1. 聖地の種類と確かさ ----
function runSeichiTests() {
  const kisarazu = spotOf("mitsui-outlet-park-kisarazu");
  assertEqual([kisarazu?.status, kisarazu?.confirmScope, kisarazu?.secondaryScopes, (kisarazu?.sources ?? []).some((source) => source.url === NEWS(12569))], ["confirmed", "featured", ["fan-estimate"], true], "infoV466: 木更津のアウトレットは公式のコラボの実施施設（NEWS 12569）なので確認済み。来訪はファンの推定のまま（fan-estimate）");
  const roles = seichiPlaceRoles(kisarazu, appearancesOf("mitsui-outlet-park-kisarazu"), { today: TODAY });
  assertEqual(roles.map((role) => `${role.id}:${role.estimated}`), ["upcoming:false", "collab:false", "visit:true"], "infoV466: 木更津：開催予定とコラボは確認済み、メンバーが訪れた場所は推定と分けて出す");
  assertEqual(hasOfficialVisit(roles), false, "infoV466: 木更津：コラボの施設でも、公式の訪問の記録が無いので「訪れた（確認済み）」とは言わない");
  const kisarazuVisits = appearancesOf("mitsui-outlet-park-kisarazu").filter((item) => item.kind === "youtube");
  assertEqual([kisarazuVisits.length, kisarazuVisits.every((item) => item.status === "fan-probable" && item.evidenceKind === "fan-research")], [2, true], "infoV466: 木更津の来訪の動画2本は、ファンの調査の推定のまま");

  const seibuen = spotOf("seibuen-yuenchi");
  const seibuenKinds = appearancesOf("seibuen-yuenchi").map((item) => item.kind);
  assertEqual([seibuen?.category, seibuenKinds.some((kind) => ["live", "event", "exhibition", "collab"].includes(kind))], ["sightseeing", false], "infoV466: 西武園ゆうえんちは公演・イベントの会場ではない（MV・特典映像の撮影地の遊園地）");

  const pops = SEICHI_APPEARANCES.filter((item) => /--beyond-kyun-pop-2026$/.test(item.appearanceId));
  assertEqual(pops.map((item) => item.spotId).sort(), ["shibuya-modi", "shibuya-tsutaya", "tower-records-shibuya"], "infoV466: 渋谷の直筆POPパネルの展示は3か所");
  assertEqual(
    [pops.every((item) => item.endDate === "2026-12-28"), pops.map((item) => appearancePhase(item, TODAY)), pops.map((item) => appearancePhase(item, "2026-12-29"))],
    [true, ["ongoing", "ongoing", "ongoing"], ["past", "past", "past"]],
    "infoV466: 直筆POPパネルの展示は 12-28 までで、過ぎたら「これからの予定」に出ない（前は終わりの日が無く、ずっと予定のままだった）"
  );
  assertEqual(SEICHI_SPOTS.filter((spot) => spot.status === "fan-probable").length, 177, "infoV466: 推定の場所は 177（木更津が確認済みになって1つ減った。v471 で芝公園も確認済みにした）");
}

// ---- 2. 個人のドラマ（種類「ドラマ」） ----
const DRAMA_IDS = [
  "sasaki-drama-caster",
  "sasaki-drama-maybe-koi",
  "sasaki-drama-ikinokotta-6nin",
  "sasaki-drama-sachiiro",
  "noguchi-drama-diy",
  "noguchi-drama-yanten",
  "takamatsu-drama-fake-mommy",
  "otani-drama-fujiyama-boy",
  "saito-nagisa-acting",
];

function runDramaTests() {
  assertEqual([ACTIVITY_TYPE.DRAMA, ACTIVITY_TYPE_LABELS.drama], ["drama", "ドラマ"], "infoV466: 個人の活動の種類に「ドラマ」（drama）がある");
  const dramas = MEMBER_ACTIVITIES.filter((activity) => activity.type === ACTIVITY_TYPE.DRAMA);
  assertEqual(dramas.map((activity) => activity.id).sort(), [...DRAMA_IDS].sort(), "infoV466: ドラマの記録は9件（前は TV で代用していた8件＋ヤンテン）");
  assertEqual(MEMBER_ACTIVITIES.filter((activity) => /（ドラマ）/.test(activity.title) && activity.type !== ACTIVITY_TYPE.DRAMA).map((activity) => activity.id), [], "infoV466: 題に「（ドラマ）」がある記録は、どれも種類がドラマ（テレビのまま残っていない）");
  assertEqual(dramas.map((activity) => activityTypeLabel(activity)).every((label) => label === "ドラマ"), true, "infoV466: 個人ページの札は「ドラマ」");

  const yanten = MEMBER_ACTIVITIES.find((activity) => activity.id === "noguchi-drama-yanten");
  assertEqual(
    [yanten?.memberId, yanten?.relatedMemberIds, yanten?.startDate, yanten?.endDate, yanten?.status, yanten?.url, (yanten?.sourceUrls ?? []).includes("https://equal-love.jp/schedule/detail/11726")],
    ["noguchi-iori", ["oba-hana"], "2026-07-01", "2026-07-15", "past", NEWS(11509), true],
    "infoV466: ヤンテン（日本テレビ・関東ローカルの連続ドラマ）：野口衣織（7/1・7/15）と大場花菜（7/15）の出演（公式 NEWS 11509・SCHEDULE 11626・11726）"
  );

  // 検索：ドラマは「出演作品」（舞台・声の出演と同じ）の分類
  const entries = buildAppSearchEntries();
  const dramaEntries = entries.filter((entry) => DRAMA_IDS.some((id) => entry.key === `activity:${id}`));
  assertEqual([dramaEntries.length, dramaEntries.every((entry) => entry.category === "work"), dramaEntries.every((entry) => /^ドラマ／/.test(entry.subtitle ?? ""))], [DRAMA_IDS.length, true, true], "infoV466: 検索：ドラマは「出演作品」の分類で、札は「ドラマ」");

  // 質問AI：「ドラマに出たメンバーは？」は記録のある人（卒業メンバーは入れない）。前はヤンテンの番組の出演者を答えていた
  const all = ask("ドラマに出たメンバーは？");
  assertEqual(
    [all.intent, ["大谷映美里", "野口衣織", "大場花菜", "髙松瞳", "佐々木舞香"].every((name) => all.text.includes(name)), all.text.includes("齊藤なぎさ"), /5人/.test(all.text)],
    ["activityKind", true, false, true],
    "infoV466: 質問AI「ドラマに出たメンバーは？」→ ドラマの記録があるメンバー5人（卒業メンバーは入れない）"
  );
  assertEqual((all.details ?? []).some((line) => /大谷映美里：.*フジヤマBOY.*（これから）/.test(line)), true, "infoV466: 配信前のドラマは「（これから）」と書く（「今も」と言わない）");
  // 「出演している」：始まる前のドラマしか無い日は、今続いているものは無いと言い、これからのものを伝える
  const now = ask("ドラマに出演しているメンバーは？");
  assertEqual([now.intent, /今続いているドラマの活動の記録はありません/.test(now.text), /これから始まるもの.*大谷映美里/.test(now.text)], ["activityKind", true, true], "infoV466: 質問AI「ドラマに出演しているメンバーは？」（配信の前）→ 今は無い・これからは大谷映美里");
  const started = answerActivityKindAsk("ドラマに出演しているメンバーは？", { memberIds: [], today: "2027-02-01" });
  assertEqual([started?.status, /^今、ドラマの活動の記録があるメンバーは、大谷映美里です/.test(started?.text ?? ""), (started?.details ?? []).some((line) => /フジヤマBOY.*（今も）/.test(line))], ["answer", true, true], "infoV466: 配信が始まったあとは「今、…大谷映美里」「（今も）」");
  const noguchi = ask("野口衣織のドラマ");
  assertEqual([noguchi.intent, /2件/.test(noguchi.text), (noguchi.details ?? []).some((line) => /ヤンキー激戦区/.test(line))], ["memberDrama", true, true], "infoV466: 質問AI「野口衣織のドラマ」→ DIY!! とヤンテンの2件");
  const fujiyama = ask("大谷映美里のドラマは？");
  assertEqual([fujiyama.intent, (fujiyama.details ?? []).some((line) => /フジヤマBOY/.test(line))], ["memberDrama", true], "infoV466: 質問AI「大谷映美里のドラマは？」→ フジヤマBOY");
}

// ---- 3. ほかの主催の番組・合同のイベント（ライブ履歴に入れない） ----
const CDTV = "「CDTVライブ！ライブ！春の大感謝祭2027」※＝LOVE";
const calendarEvent = (sourceId, title, date, venue = null) => ({ sourceId, category: "live", title, dates: [date], status: null, url: `https://equal-love.jp/schedule/detail/${sourceId}`, detail: venue ? { venue } : {} });

function runGuestAppearanceTests() {
  assertEqual(
    [CDTV, "「INKIGAYO LIVE in TOKYO」※＝LOVE", "＝LOVE 10周年記念コンサート ※＝LOVE", "「シャインポスト Virtual LIVE 2027」※齋藤樹愛羅", "＝LOVE 全国ツアー2027"].map(isGroupGuestAppearance),
    [true, true, false, false, false],
    "infoV466: 合同のイベント＝題の「※」より前に ＝LOVE が無く、後ろが ＝LOVE"
  );
  assertEqual(isAutoLiveTitle(CDTV), true, "infoV466: 合同のイベントも自動の欄・推しフォトスタジオには今までどおり出る（カレンダーにも出る）");
  const events = [calendarEvent(12553, CDTV, "2027-03-27"), calendarEvent(99001, "＝LOVE 全国ツアー2027「見本」", "2027-04-10", "見本ホール")];
  const groups = buildAutoLiveGroups({ events, liveEvents: LIVE_EVENTS, today: TODAY });
  assertEqual(groups.map((group) => [group.title, group.guest]), [["＝LOVE 全国ツアー2027「見本」", false], [CDTV, true]], "infoV466: 自動のまとめに「合同のイベント」の印（guest）が付く");
  const items = buildLiveItems({ calendarData: { events, fetchedAt: "2026-12-26T00:00:00Z" }, liveEvents: LIVE_EVENTS, today: TODAY });
  const cdtvItem = items.find((item) => item.title === CDTV);
  const ownItem = items.find((item) => item.title !== CDTV);
  assertEqual([/ライブ履歴（liveHistory\.js）には入れない/.test(cdtvItem?.todo ?? ""), /に足すか確かめる/.test(ownItem?.todo ?? "")], [true, true], "infoV466: 確認待ちの「やること」：合同のイベントは「ライブ履歴には入れない」、＝LOVE の公演は今までどおり「足すか確かめる」");

  const snapshot = { state: CALENDAR_STATE.READY, events, fetchedAt: "2026-12-26T00:00:00Z" };
  const section = buildAutoLiveSection(snapshot, LIVE_EVENTS, TODAY, []);
  const guestCard = section?.querySelector('[data-auto-live-guest="true"]');
  assertEqual(
    [section?.querySelectorAll(".auto-feed-card").length, guestCard?.querySelector(".auto-feed-title")?.textContent, /合同のイベントなので、ライブ履歴には入れません/.test(guestCard?.textContent ?? ""), section?.querySelectorAll('[data-auto-live-guest="true"]').length],
    [2, CDTV, true, 1],
    "infoV466: 自動の欄：合同のイベントのカードに「ほかの主催の番組・イベントへの出演（ライブ履歴には入れません）」と書く"
  );
  assertEqual(/ライブ履歴にまだ無い公演です/.test(section?.querySelector(".auto-feed-note")?.textContent ?? ""), true, "infoV466: 自動の欄：＝LOVE の公演がまじるときの説明は今までどおり");
  const onlyGuest = buildAutoLiveSection({ ...snapshot, events: [events[0]] }, LIVE_EVENTS, TODAY, []);
  assertEqual([/ライブ履歴にまだ無い公演/.test(onlyGuest?.textContent ?? ""), /これからの出演の予定です/.test(onlyGuest?.querySelector(".auto-feed-note")?.textContent ?? "")], [false, true], "infoV466: 自動の欄：合同のイベントだけのときは「ライブ履歴にまだ無い公演」と書かない");
  assertEqual(LIVE_EVENTS.some((event) => /CDTV|INKIGAYO|大感謝祭/.test(event.title ?? "")), false, "infoV466: ライブ履歴に合同のイベント（CDTV・INKIGAYO）は入っていない");
}

// ---- 4. コンサート音源の配信（9周年公演 DAY2「恋、はじめました。」） ----
function runConcertAudioTests() {
  const ninth = LIVE_EVENTS.find((event) => event.id === "live-9th-anniversary-premium-concert");
  const audio = (ninth?.productLinks ?? []).find((link) => link.kind === "audio");
  assertEqual(
    [audio?.url, /恋、はじめました。/.test(audio?.label ?? ""), /2026年12月18日から配信/.test(audio?.label ?? ""), /\d{4}\.\d{1,2}\.\d{1,2}/.test(audio?.label ?? ""), ninth?.blurayReleased, (ninth?.sourceUrls ?? []).includes(NEWS(12566)), ninth?.lastVerifiedDate],
    [NEWS(12566), true, true, false, null, true, "2026-12-26"],
    "infoV466: 9周年公演：DAY2「恋、はじめました。」のコンサート音源の配信（2026-12-18〜）を公式のお知らせ（NEWS 12566）へ案内する。映像の発売の印は変えない"
  );
  assertEqual(/恋、はじめました。」のコンサート音源が、2026年12月18日から/.test(ninth?.episodeNote ?? ""), true, "infoV466: 9周年公演の補足に、音源の配信を書く");
  // 画面：ライブ履歴の「詳しく見る」に「公式のお知らせ（…）↗」で出る（「公式商品ページ」とは書かない）
  const container = document.createElement("div");
  initLiveHubScreen({ container }, { onOpenSong: () => {}, onOpenAction: () => {}, onRevealTarget: () => {} });
  openLiveHubScreen({ view: "history", liveId: "live-9th-anniversary-premium-concert" });
  const card = container.querySelector('[data-view="history"] [data-live-id="live-9th-anniversary-premium-concert"]');
  const buttons = [...(card?.querySelectorAll(".live-video-link-button") ?? [])];
  assertEqual(
    [buttons.length, buttons[0]?.textContent?.startsWith("公式のお知らせ（DAY2の「恋、はじめました。」コンサート音源"), buttons[0]?.getAttribute("href"), buttons.some((button) => /公式商品ページ/.test(button.textContent))],
    [1, true, NEWS(12566), false],
    "infoV466: ライブ履歴の画面：音源の配信は「公式のお知らせ（…）↗」"
  );
  const otherButtons = [...container.querySelectorAll('[data-view="history"] [data-live-id]:not([data-live-id="live-9th-anniversary-premium-concert"]) .live-video-link-button')];
  assertEqual([otherButtons.length > 0, otherButtons.every((button) => button.textContent.startsWith("公式商品ページ（"))], [true, true], "infoV466: ほかの公演の映像の商品ページは今までどおり「公式商品ページ」");
}

// ---- 5. MV の解説動画はトーク ----
function runCommentaryTests() {
  const all = listAllOfficialVideos();
  const commentary = all.filter((video) => video.variant === "commentary");
  assertEqual([commentary.map((video) => video.id).sort(), commentary.every((video) => video.kind === "talk")], [["0OyydFeFGhk", "noI_pkrUIT0"], true], "infoV466: MV の解説動画2本（ウィークエンドシトロン・知らんけど）は種類「トーク」（題がメンバーの解説・トーク）");
  assertEqual(officialVideoBadges(commentary[0])[0], "トーク", "infoV466: 解説動画の札の1つめは「トーク」（前は「そのほか」）");
  assertEqual(
    [classifyOfficialVideoTitle("【=LOVE】ウィークエンドシトロンのMVをメンバーが徹底解説します！", { songs: SONGS, members: MEMBERS }), classifyOfficialVideoTitle("【知らんけど】MVをイコラブメンバーが完全解説しちゃいます！", { songs: SONGS, members: MEMBERS })].map((result) => `${result?.kind}/${result?.variant}/${(result?.songIds ?? []).join(",")}`),
    ["talk/commentary/weekend-citron", "talk/commentary/shiran-kedo"],
    "infoV466: 候補の自動の調べ：MV の解説の題は「トーク・MV 解説」に分ける"
  );
  const talk = ask("知らんけどのトーク動画");
  assertEqual([talk.intent, /1本/.test(talk.text)], ["officialVideos", true], "infoV466: 質問AI「知らんけどのトーク動画」→ 1本（前は「登録がありません」）");
}

// ---- 6. スタジアム公演の DVD の品番 ----
function runProductCodeTests() {
  const video = LIVE_VIDEO_PRODUCTS.find((item) => item.id === "video-stadium-beyond-kyun");
  const dvd = (video?.editions ?? []).filter((edition) => edition.format === "DVD").map((edition) => `${edition.label.slice(0, 6)}:${edition.productCode}`);
  assertEqual(dvd, ["TYPE-D:VVBL-235", "TYPE-E:VVBL-236"], "infoV466: DVD の品番は VVBL-235・236 のまま（公式 NEWS とレーベルの商品ページ。公式 DISCOGRAPHY の VVXL は運営の判断待ち）");
  assertEqual(/DVD VVBL-235・236/.test(video?.productCodes ?? ""), true, "infoV466: 品番のまとめの文も VVBL-235・236");
}

export async function runInfoV466Tests() {
  runSeichiTests();
  runDramaTests();
  runGuestAppearanceTests();
  runConcertAudioTests();
  runCommentaryTests();
  runProductCodeTests();
}

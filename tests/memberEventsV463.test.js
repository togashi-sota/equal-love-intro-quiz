// 【v463 info11 新設】残りの情報の追加と、メンバーの「個人イベント」の区別のテスト（2026-12-24）
//   1. 音楽番組の記録：2026-12-12 Venue101・12-14／12-21 の CDTV（公式の出演告知と番組公式の「過去の放送」で確かめたもの）
//   2. 音楽番組の漏れの点検：前にも出た番組（Venue101 など）・年末の特番（歌合戦・レコード大賞など）も点検に入る
//   3. 公式動画：「それでは聴いてください」#05・#06 の登録。シリーズの種類はトークの回として「そのほか」。MV の判定で off-shot を本編にしない
//   4. 個人イベント（本人の決定）：歌の無いサイン会・トークなどは「個人イベント」。ソロ公演の一覧・数・質問AI のソロ公演の答えに混ぜない
// データは読むだけ。Firebase・端末の保存場所・外の通信には触れない。
import { TV_APPEARANCE_RECORDS, TV_APPEARANCES } from "../js/data/tvAppearances.js";
import { SONGS } from "../js/data/songs.js";
import { runPropagationChecks } from "../tools/data-check/propagationChecks.mjs";
import { OFFICIAL_VIDEOS } from "../js/data/officialVideos.js";
import { isMvTitle } from "../js/autoLiveMv.js";
import { MEMBER_ACTIVITIES, MEMBER_EVENT_KIND, ACTIVITY_STATUS } from "../js/data/memberActivities.js";
import { MEMBERS } from "../js/data/members.js";
import { listMemberSoloConcerts, memberSoloKindOf, memberEventDates, MEMBER_SOLO_KIND } from "../js/liveSetlistStats.js";
import { activityTypeLabel, buildMemberSoloEventsSection, buildActivityCard, memberEventMetaText } from "../js/membersScreen.js";
import { getMemberActivities } from "../js/memberUtils.js";
import { buildMemberEvents } from "../js/onThisDayData.js";
import { answerQuestion, createQaConversation, QA_STATUS } from "../js/qaEngine.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-24";
const ask = (question) => answerQuestion(question, { today: TODAY, conversation: createQaConversation() });
const textOf = (answer) => [answer.text, ...(answer.details ?? [])].join("\n");
const songIds = new Set(SONGS.map((song) => song.id));
const memberEvents = () => MEMBER_ACTIVITIES.filter((activity) => activity.memberEvent);

function runTvRecordTests() {
  const added = ["2026-12-12", "2026-12-14", "2026-12-21"].map((date) => TV_APPEARANCE_RECORDS.find((record) => record.date === date));
  assertEqual(added.map((record) => record?.program ?? null), ["Venue101", "CDTVライブ！ライブ！クリスマス LOVE SONG Fes.", "CDTVライブ！ライブ！クリスマス年間ランキングFes."], "音楽番組：12-12 Venue101・12-14／12-21 の CDTV を記録した");
  assertEqual(added.map((record) => record.publish && record.confidence === "確認済み"), [true, true, true], "音楽番組：3回とも確認済みで、一覧に出す");
  assertEqual(
    added.map((record) => record.sources.some((source) => /^https:\/\/equal-love\.jp\/news\/detail\/\d+$/.test(source.url)) && record.sources.some((source) => /^https:\/\/equal-love\.jp\/schedule\/detail\/\d+$/.test(source.url))),
    [true, true, true],
    "音楽番組：3回とも ＝LOVE 公式の NEWS と SCHEDULE を出典に持つ"
  );
  assertEqual(added.slice(1).map((record) => record.sources.some((source) => source.url.startsWith("https://www.tbs.co.jp/cdtv_livelive/archives/"))), [true, true], "音楽番組：CDTV の2回は番組公式の「過去の放送」も出典に持つ");
  assertEqual(added.flatMap((record) => record.songs.map((song) => songIds.has(song.songId))).every(Boolean), true, "音楽番組：披露した曲は、アプリの曲につながる");
  assertEqual(added.map((record) => record.songs.length), [1, 2, 2], "音楽番組：曲は告知の「披露します」の曲だけ（1・2・2曲）");
  assertEqual([added[2].collabs.length, added[2].collabs[0]?.kind], [1, "cover"], "音楽番組：12-21 のカバー企画はコラボの欄（＝LOVE の曲の数には入れない）");
  assertEqual(new Set(TV_APPEARANCE_RECORDS.map((record) => `${record.date}|${record.program}`)).size, TV_APPEARANCE_RECORDS.length, "音楽番組：同じ日・同じ番組の記録が二重にない");
  assertEqual(TV_APPEARANCES.length <= TV_APPEARANCE_RECORDS.length, true, "音楽番組：一覧に出す回は記録の中だけ");
}

function runTvPropagationTests() {
  const last = TV_APPEARANCE_RECORDS.map((record) => record.date).sort().at(-1);
  const after = new Date(Date.parse(`${last}T00:00:00Z`) + 3 * 86400000).toISOString().slice(0, 10);
  const later = new Date(Date.parse(`${last}T00:00:00Z`) + 9 * 86400000).toISOString().slice(0, 10);
  const calendar = {
    schema: 1, compact: 1, fetchedAt: "2026-12-24T00:00:00Z", events: [
      { s: 91001, d: [after], t: "NHK総合「Venue101」※＝LOVE", c: "media", k: "tv", g: "group", u: "2026-12-24T00:00:00Z" },
      { s: 91002, d: [after], t: "TBS系「第99回 見本のレコード大賞」※＝LOVE", c: "media", k: "tv", g: "group", u: "2026-12-24T00:00:00Z" },
      { s: 91003, d: [after], t: "NHK総合「第99回 見本の歌合戦」※＝LOVE", c: "media", k: "tv", g: "group", u: "2026-12-24T00:00:00Z" },
      { s: 91004, d: [after], t: "見本の情報番組 ※＝LOVE", c: "media", k: "tv", g: "group", u: "2026-12-24T00:00:00Z" },
      { s: 91005, d: [after], t: "NHK総合「Venue101」※大谷映美里", c: "media", k: "tv", g: "members", m: ["otani-emiri"], u: "2026-12-24T00:00:00Z" },
      { s: 91006, d: [last], t: "NHK総合「Venue101」※＝LOVE", c: "media", k: "tv", g: "group", u: "2026-12-24T00:00:00Z" },
    ],
  };
  const ids = runPropagationChecks({ today: later, calendar }).warnings.filter((finding) => finding.area === "tv-music-missing").map((finding) => finding.id).sort();
  assertEqual(ids, ["schedule-91001", "schedule-91002", "schedule-91003"], "漏れの点検：前にも出た番組（Venue101）・年末の特番（レコード大賞・歌合戦）を出し、情報番組・個人の回・記録済みの日は出さない");
  assertEqual(runPropagationChecks({ today: TODAY }).errors, [], "漏れの点検：今のデータで error 0 件");
}

function runOfficialVideoTests() {
  const byId = new Map(OFFICIAL_VIDEOS.map((video) => [video.id, video]));
  const added = ["66TRIhLISBY", "VOgnz5VXBJI"].map((id) => byId.get(id));
  assertEqual(added.map((video) => video ? [video.channel, video.kind, video.variant, video.songIds.every((id) => songIds.has(id))] : null), [["equallove", "talk", "soredewa", true], ["equallove", "talk", "soredewa", true]], "公式動画：「それでは聴いてください」#05・#06 を登録した（曲につながる）");
  const soredewa = OFFICIAL_VIDEOS.filter((video) => video.variant === "soredewa");
  // 【v465 info12】種類「トーク」（talk）を足したので、「そのほか」から「トーク」に（歌の映像に数えないのは同じ）
  assertEqual([soredewa.length, soredewa.every((video) => video.kind === "talk")], [6, true], "公式動画：「それでは聴いてください」は6本とも、トークの回として「トーク」（歌の映像に数えない）");
  assertEqual(OFFICIAL_VIDEOS.every((video) => !("publishedOn" in video) && !("title" in video)), true, "公式動画：題・公開日は git のデータに書かない（YouTube のデータは30日を超えて残さない）");
  assertEqual(
    [isMvTitle("＝LOVE（イコールラブ）/ 見本の曲【MV off-shot Edit】"), isMvTitle("＝LOVE / 見本の曲 MV OFF SHOT"), isMvTitle("＝LOVE（イコールラブ）/ 見本の曲【MV】"), isMvTitle("＝LOVE / 見本の曲【MV full】")],
    [false, false, true, true],
    "MV の判定：off-shot（英語の書き方）は MV の本編にしない"
  );
}

function runMemberEventDataTests() {
  const events = memberEvents();
  const memberIds = new Set(MEMBERS.map((member) => member.id));
  const kinds = new Set(Object.values(MEMBER_EVENT_KIND));
  assertEqual(events.length, 7, "個人イベント：公式で確かめた7件を登録した");
  assertEqual(MEMBER_ACTIVITIES.filter((activity) => activity.memberEvent && activity.soloConcert).map((activity) => activity.id), [], "個人イベント：1件の活動に、ソロ公演と個人イベントの両方を付けない");
  assertEqual(events.filter((activity) => !kinds.has(activity.memberEvent.kind)).map((activity) => activity.id), [], "個人イベント：種類はサイン会・トーク・発売記念イベントのどれか");
  assertEqual(events.filter((activity) => activity.status !== ACTIVITY_STATUS.SINGLE || activity.sourceType !== "official").map((activity) => activity.id), [], "個人イベント：1回きりの活動で、出典は公式");
  assertEqual(
    events.filter((activity) => !(activity.sourceUrls ?? []).length || !(activity.sourceUrls ?? []).every((url) => /^https:\/\/equal-love\.jp\/(news|schedule)\/detail\/\d+$/.test(url)) || !(activity.sourceUrls ?? []).includes(activity.url)).map((activity) => activity.id),
    [],
    "個人イベント：出典は ＝LOVE 公式サイトの NEWS・SCHEDULE だけで、ボタンの先も出典の1つ"
  );
  assertEqual(
    events.filter((activity) => {
      const dates = activity.memberEvent.dates ?? [];
      return !dates.length || dates[0] !== activity.startDate || dates[dates.length - 1] !== activity.endDate || dates.some((date, index) => index > 0 && date <= dates[index - 1]);
    }).map((activity) => activity.id),
    [],
    "個人イベント：開いた日は古い順で、最初の日・最後の日が startDate・endDate と同じ"
  );
  assertEqual(events.filter((activity) => !memberIds.has(activity.memberId) || (activity.relatedMemberIds ?? []).length > 0).map((activity) => activity.id), [], "個人イベント：メンバー1人の催し（共演の人を付けない）");
  assertEqual(events.filter((activity) => !activity.memberEvent.venue && !activity.memberEvent.online).map((activity) => activity.id), [], "個人イベント：会場か、オンラインかのどちらかが分かる");
  assertEqual(events.filter((activity) => /ソロ(コンサート|公演|ライブ|ステージ)/.test(activity.title)).map((activity) => activity.id), [], "個人イベント：題名に「ソロ公演」の言葉を使わない（質問AI の見分けを守る）");
  assertEqual(memberEventDates(MEMBER_ACTIVITIES.find((activity) => activity.id === "noguchi-photobook-online-sign-2021")), ["2021-07-20", "2021-07-28", "2021-08-02"], "個人イベント：日が分かれたサイン会は3日とも");
}

function runSoloCountingTests() {
  const kinds = MEMBER_ACTIVITIES.map((activity) => memberSoloKindOf(activity));
  assertEqual([kinds.filter((kind) => kind === MEMBER_SOLO_KIND.CONCERT).length, kinds.filter((kind) => kind === MEMBER_SOLO_KIND.EVENT).length], [2, 7], "見分け方：ソロ公演2件・個人イベント7件");
  assertEqual([memberSoloKindOf({ soloConcert: { venue: "x" } }), memberSoloKindOf({ memberEvent: { kind: "sign" } }), memberSoloKindOf({ soloConcert: {}, memberEvent: {} }), memberSoloKindOf({ title: "ソロコンサート" }), memberSoloKindOf(null)], ["concert", "event", "event", null, null], "見分け方：両方が付いた誤りは数を多く見せないよう個人イベント。題名だけでは決めない");
  const concerts = listMemberSoloConcerts({ today: TODAY });
  assertEqual(concerts.map((concert) => concert.activityId), ["morohashi-2nd-solo-concert-2026", "morohashi-1st-solo-concert-2023"], "ライブのページ：メンバーのソロ公演は今までどおり2件（個人イベントを混ぜない）");
  const withSample = listMemberSoloConcerts({ activities: [...MEMBER_ACTIVITIES, { id: "sample-event", memberId: "otani-emiri", title: "見本のトークショー", startDate: "2026-12-30", memberEvent: { kind: "talk", dates: ["2026-12-30"], venue: null, online: true } }], today: TODAY });
  assertEqual(withSample.length, 2, "ライブのページ：個人イベントを足しても、ソロ公演の数は増えない");
  const otd = buildMemberEvents(MEMBERS, MEMBER_ACTIVITIES, TODAY).filter((event) => event?.sources?.[0] === "soloConcerts").flatMap((event) => event.sourceIds).sort();
  assertEqual(otd, ["soloConcerts:morohashi-1st-solo-concert-2023", "soloConcerts:morohashi-2nd-solo-concert-2026"], "今日は何の日：「ソロ公演」に個人イベントを混ぜない");
  assertEqual([activityTypeLabel(MEMBER_ACTIVITIES.find((activity) => activity.id === "otani-women-only-talk-show-2023")), activityTypeLabel(MEMBER_ACTIVITIES.find((activity) => activity.id === "morohashi-1st-solo-concert-2023")), activityTypeLabel(MEMBER_ACTIVITIES.find((activity) => activity.id === "otani-emiri-youtube"))], ["個人イベント", "ソロ公演", "YouTube"], "カードの札：個人イベント・ソロ公演・ほかは今までの種類");
}

function runMemberPageSectionTests() {
  const section = (memberId) => {
    const holder = document.createElement("div");
    holder.appendChild(buildMemberSoloEventsSection(getMemberActivities(MEMBER_ACTIVITIES, memberId), memberId));
    return holder;
  };
  const otani = section("otani-emiri");
  const groupsOf = (holder) => [...holder.querySelectorAll(".member-solo-events-group")].map((group) => [group.dataset.soloKind, group.querySelectorAll(".activity-card").length]);
  assertEqual([otani.querySelector('[data-member-section="solo-events"]')?.textContent, groupsOf(otani)], ["ソロ公演・個人イベント", [["event", 4]]], "メンバーのページ：大谷映美里は個人イベント4件だけ（ソロ公演の欄は出さない）");
  assertEqual([...otani.querySelectorAll(".activity-card-type")].map((tag) => tag.textContent), ["個人イベント", "個人イベント", "個人イベント", "個人イベント"], "メンバーのページ：個人イベントのカードの札は「個人イベント」");
  assertEqual(otani.querySelector(".member-solo-events-label")?.textContent, "個人イベント（歌なし）　4件", "メンバーのページ：見出しに「歌なし」と件数");
  assertEqual(otani.querySelector(".member-solo-events-note")?.textContent.includes("個人イベントは、ソロ公演の数に入れていません"), true, "メンバーのページ：ソロ公演の数に入れないことを書く");
  const order = [...otani.querySelectorAll(".activity-card")].map((card) => card.dataset.activityId);
  assertEqual(order[0], "otani-women-only-talk-show-2023", "メンバーのページ：新しい順");
  const morohashi = section("morohashi-sana");
  assertEqual(groupsOf(morohashi), [["concert", 2]], "メンバーのページ：諸橋沙夏はソロ公演（歌あり）2件だけ（フェスのソロステージは今までどおり個人活動の欄）");
  assertEqual([section("sasaki-maika").childNodes.length, section("saito-nagisa").querySelectorAll(".activity-card").length], [0, 1], "メンバーのページ：どちらも無い人は欄ごと出さない・卒業メンバーも同じ形");
  const noguchiCard = section("noguchi-iori").querySelector(".activity-card");
  assertEqual(noguchiCard?.querySelector(".activity-card-meta")?.textContent, "サイン会・3日・オンライン", "メンバーのページ：個人イベントのカードに種類・日数・会場（オンライン）の1行");
  assertEqual(memberEventMetaText(MEMBER_ACTIVITIES.find((activity) => activity.id === "oba-hanakomi-release-event-2026")), "発売記念イベント・2日・HMV&BOOKS SHIBUYA 6F イベントスペース／オンライン", "メンバーのページ：会場とオンラインの両方がある回");
  assertEqual(buildActivityCard(MEMBER_ACTIVITIES.find((activity) => activity.id === "otani-emiri-youtube")).querySelector(".activity-card-meta"), null, "メンバーのページ：ほかの活動のカードは今までどおり（1行を足さない）");
}

function runQaTests() {
  const otani = ask("大谷映美里の個人イベントは？");
  assertEqual([otani.status, otani.intent, otani.text.includes("登録上4件"), otani.text.includes("女性限定トークショー")], [QA_STATUS.ANSWER, "memberEvents", true, true], "質問AI：「個人イベント」は個人イベントだけで答える");
  const all = ask("個人イベントをしたメンバーは？");
  assertEqual([all.intent, all.text.includes("登録上7件"), all.text.includes("諸橋沙夏")], ["memberEvents", true, false], "質問AI：個人イベントの一覧に、ソロ公演の人を混ぜない");
  const solo = ask("ソロライブをしたことがあるメンバーは？");
  assertEqual([solo.intent, solo.text.includes("諸橋沙夏"), solo.text.includes("大谷映美里"), /サイン会|トークショー/.test((solo.details ?? []).filter((line) => /^\S+：/.test(line)).join(""))], ["soloEvents", true, false, false], "質問AI：ソロ公演の答えに個人イベントを混ぜない");
  const oba = ask("大場花菜のソロイベントは？");
  assertEqual([oba.status, oba.text.includes("ソロ公演・ソロステージの記録は、アプリに登録されていません"), textOf(oba).includes("大場花菜は登録上1件")], [QA_STATUS.NOT_FOUND, true, true], "質問AI：ソロ公演の無い人は「無い」と言い、個人イベントは数えずに件数だけ書き添える");
  const noguchi = ask("野口衣織の個人イベントはいつ？");
  assertEqual([noguchi.intent, noguchi.text.includes("2021年7月20日・2021年7月28日・2021年8月2日"), noguchi.text.includes("〜")], ["memberEvents", true, false], "質問AI：日が分かれた個人イベントは日を並べる（間の日も続けたように見せない）");
  const oldest = ask("大谷映美里の初めての個人イベントは？");
  assertEqual([oldest.intent, oldest.text.includes("登録の中でいちばん古い"), oldest.text.includes("2018年7月29日")], ["memberEvents", true, true], "質問AI：「初めて」は登録の中でいちばん古いもの、と言う");
  const none = ask("佐々木舞香の個人イベントは？");
  assertEqual([none.status, none.intent], [QA_STATUS.NOT_FOUND, "memberEvents"], "質問AI：登録の無い人は、登録が無いと言う");
  const tif = ask("TIFにソロで出たメンバーは？");
  assertEqual([tif.intent, tif.answerMemberIds, textOf(tif).includes("個人イベント（サイン会")], ["soloEvents", ["morohashi-sana"], false], "質問AI：フェスで絞ったときは個人イベントの書き添えを出さない");
}

export async function runMemberEventsV463Tests() {
  console.log("--- v463 info11：音楽番組の追加・漏れの点検・公式動画・個人イベントの区別 ---");
  runTvRecordTests();
  runTvPropagationTests();
  runOfficialVideoTests();
  runMemberEventDataTests();
  runSoloCountingTests();
  runMemberPageSectionTests();
  runQaTests();
}

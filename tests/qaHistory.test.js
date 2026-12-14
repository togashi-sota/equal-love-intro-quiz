// 【2026-12-14 v447 history 新設】グループの歴史（活動休止と復帰・曲ごとの参加の例外・確かめたエピソード）のテスト。
// 1) データの形（js/data/groupHistory.js）：id・人・曲が既存のデータにある、日付の順、出典の URL、病名などを書いていない
// 2) 曲の参加の組み合わせ（js/songParticipation.js）：休止中の作品の不参加・発売日だけで不参加にしない・ユニット曲・MV の不明
// 3) 質問AI（js/qaHistory.js）：休止の時期・回数・復帰・休止中の曲・センター・不参加・何人で歌う・MV・センター交代の経緯・違い・エピソード・会話の続き
// 4) 使わない質問（休みの日・センター曲・同じシングルのソロ曲・復帰公演の1曲目）
// 5) ほかの画面：年表・曲の一覧の1行・個人ページのカード
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import { MEMBER_HIATUS, SONG_PARTICIPATION_EXCEPTIONS, HISTORY_EPISODES } from "../js/data/groupHistory.js";
import { describeSongParticipation, songsMemberDidNotSing, songsReleasedDuring, participationNoteLine, hiatusTimelineEntries, getMemberHiatuses, participationRowsForMember, participationRowOf, participationCell, liveCell } from "../js/songParticipation.js";
import { GROUP_INFO } from "../js/data/groupInfo.js";
import { buildQaAnswerView } from "../js/qaAnswerView.js";
import { buildTimelineEntries } from "../js/discographyScreen.js";
import { buildHiatusCard } from "../js/membersScreen.js";
import { SONGS } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-14";
const SONG_BY_ID = new Map(SONGS.map((song) => [song.id, song]));
const MEMBER_IDS = new Set(MEMBERS.map((member) => member.id));
function talk(questions) {
  const conversation = createQaConversation();
  return questions.map((question) => answerQuestion(question, { today: TODAY, conversation }));
}
const one = (question) => talk([question])[0];
const has = (answer, words) => words.every((word) => String(answer.text ?? "").includes(word));

export async function runQaHistoryTests() {
  // ===== 1) データの形 =====
  const ids = [...MEMBER_HIATUS, ...SONG_PARTICIPATION_EXCEPTIONS, ...HISTORY_EPISODES].map((entry) => entry.id);
  assertEqual(new Set(ids).size, ids.length, "history：記録の id が重ならない");
  assertEqual(MEMBER_HIATUS.every((record) => MEMBER_IDS.has(record.memberId) && record.from <= (record.resumedDate ?? "9999") && record.announcedDate <= record.from), true, "history：休止の記録の人がメンバーのデータにあり、発表→休止→再開の順");
  assertEqual(MEMBER_HIATUS.every((record) => record.sources.some((source) => source.basis === "official" && /^https:\/\/equal-love\.jp\/news\/detail\/\d+$/.test(source.url))), true, "history：休止の記録はどれも公式 NEWS の出典つき");
  const COLLAB_IDS = new Set((GROUP_INFO.collaborationSongs ?? []).map((song) => song.id));
  assertEqual(SONG_PARTICIPATION_EXCEPTIONS.every((entry) => entry.songIds.every((id) => (SONG_BY_ID.has(id) && SONG_BY_ID.get(id).workId === entry.workId) || (COLLAB_IDS.has(id) && entry.workId === null)) && MEMBER_IDS.has(entry.memberId)), true, "history：参加の記録の曲（songs.js か合同曲）・人・作品が既存のデータと合う");
  // 【v448】歌唱・MV・ライブは別の項目。項目ごとに値・確かめた度合い・根拠を持つ（確認済み・推定には出典が必ずある）
  const validAspect = (item, values) => item && values.includes(item.value) && ["confirmed", "probable", "unknown"].includes(item.status) && (item.value === "unknown") === (item.status === "unknown") && item.basis && (item.status === "unknown" || item.sources.length > 0);
  assertEqual(SONG_PARTICIPATION_EXCEPTIONS.every((entry) => validAspect(entry.singing, ["sang", "absent", "unknown"]) && validAspect(entry.mv, ["appeared", "absent", "unknown"]) && Array.isArray(entry.live) && entry.live.every((live) => live.value === "sang" && live.date && live.showName && live.sources.length > 0)), true, "history：参加の記録は 歌唱・MV・ライブ を別々に、値と 確認済み／推定／不明 と根拠つきで持つ");
  assertEqual(SONG_PARTICIPATION_EXCEPTIONS.every((entry) => [entry.singing, entry.mv].every((item) => item.status !== "confirmed" || item.sources.some((source) => source.basis === "official") || item.sources.filter((source) => source.basis === "press").length >= 2)), true, "history：確認済みは、公式の出典か2つ以上の報道があるものだけ");
  assertEqual(HISTORY_EPISODES.every((episode) => episode.sources.length > 0 && episode.memberIds.every((id) => MEMBER_IDS.has(id)) && episode.songIds.every((id) => SONG_BY_ID.has(id)) && (episode.collabSongIds ?? []).every((id) => COLLAB_IDS.has(id))), true, "history：エピソードは出典つきで、人・曲（合同曲も）が既存のデータにある");
  const allText = JSON.stringify([MEMBER_HIATUS, SONG_PARTICIPATION_EXCEPTIONS, HISTORY_EPISODES]);
  assertEqual(/適応障害|うつ|鬱|パニック|摂食|ヘルニア|骨折|手術|入院|コロナに感染|新型コロナウイルスに感染/.test(allText), false, "history：病名・症状・入院などを書いていない（公式の発表の言葉だけ）");
  assertEqual(getMemberHiatuses("sasaki-maika").map((record) => record.wording), ["活動休止", "休養"], "history：佐々木舞香は2回（2018年は活動休止・2024年は休養と、公式の言葉のまま）");

  // ===== 2) 曲の参加の組み合わせ =====
  const zurui = describeSongParticipation(SONG_BY_ID.get("zurui-yo-zurui-ne"));
  assertEqual([zurui.singers.length, zurui.absent.map((row) => row.member.id), zurui.mvAbsent.map((row) => row.member.id)], [11, ["takamatsu-hitomi"], ["takamatsu-hitomi"]], "history：6th「ズルいよ ズルいね」は11人・髙松瞳は公式に不参加");
  const want = describeSongParticipation(SONG_BY_ID.get("want-you-want-you"));
  assertEqual([want.singers.length, want.absent[0]?.member.id, want.mvUnknown[0]?.member.id], [11, "sasaki-maika", "sasaki-maika"], "history：4th は11人、佐々木舞香の MV 出演は「不明」のまま");
  const sweetest = describeSongParticipation(SONG_BY_ID.get("sweetest-girl"));
  assertEqual([sweetest.singers.length, sweetest.unitAbsentFromWork.map((row) => row.member.id)], [5, ["takamatsu-hitomi"]], "history：ユニット曲の歌唱メンバーは songs.js のまま（休止中の人は作品への不参加として添える）");
  const myVoice = describeSongParticipation(SONG_BY_ID.get("my-voice-is-for-you"));
  assertEqual([myVoice.isSolo, myVoice.absent.length], [true, 0], "history：ソロ曲（My Voice Is For You）は不参加の記録を付けない（もともと諸橋沙夏のソロ）");
  const zettai = describeSongParticipation(SONG_BY_ID.get("zettai-idol-yamenaide"));
  assertEqual([zettai.absent.length, zettai.singers.some((member) => member.id === "sasaki-maika")], [0, true], "history：休養の時期に MV が公開された曲でも、記録が無ければ不参加にしない（17th は佐々木舞香も参加）");
  assertEqual(songsMemberDidNotSing("takamatsu-hitomi").map((song) => song.id), ["zurui-yo-zurui-ne", "cameo", "kimi-to-watashi-no-uta"], "history：髙松瞳が歌っていない曲（ユニット曲の歌唱メンバーでない曲は数えない）");
  assertEqual(songsReleasedDuring(MEMBER_HIATUS[0]).length, 6, "history：髙松瞳の休止の間に発売された曲は6曲（発売日だけの一覧）");
  assertEqual(participationNoteLine(SONG_BY_ID.get("cameo")), "髙松瞳は活動休止中のため不参加（推定）", "history：曲の一覧の1行（CAMEO は推定と書く）");
  assertEqual(participationNoteLine(SONG_BY_ID.get("zurui-yo-zurui-ne")), "髙松瞳は活動休止中のため不参加", "history：曲の一覧の1行（6th は公式の発表で確認済みなので言い切る）");
  // 【v448】歌唱と MV の区別：CAMEO は歌唱が推定・MV は公式の告知で確認済み、4th は歌唱が推定・MV は不明、合同曲は歌唱に参加
  const cameoRow = participationRowOf("cameo", "takamatsu-hitomi");
  assertEqual([cameoRow.singing.value, cameoRow.singing.status, cameoRow.mv.value, cameoRow.mv.status, cameoRow.mv.sources[0].url], ["absent", "probable", "absent", "confirmed", "https://equal-love.jp/news/detail/3068"], "history：CAMEO の髙松瞳は、歌唱＝不参加（推定）と MV＝出ていない（確認済み・公式のプレゼント告知）を分ける");
  assertEqual([participationCell("singing", cameoRow.singing), participationCell("mv", cameoRow.mv), liveCell(cameoRow.live[0])], ["歌唱：不参加（推定）", "MV：出ていない（確認済み）", "ライブ：2020年9月6日のデビュー3周年記念コンサートで歌唱（推定）"], "history：歌唱・MV・ライブの札の言い方");
  const wantRow = participationRowOf("want-you-want-you", "sasaki-maika");
  assertEqual([wantRow.singing.status, wantRow.mv.value, wantRow.mv.status], ["probable", "unknown", "unknown"], "history：4th の佐々木舞香は、歌唱＝推定・MV＝不明（公式の発表は「4thにまつわる活動もお休み」だけ）");
  const collabRow = participationRowOf("collab-tsugi-ni-aeta-toki", "takamatsu-hitomi");
  assertEqual([collabRow?.isCollab, collabRow?.singing.value, collabRow?.singing.status], [true, "sang", "confirmed"], "history：「次に会えた時 何を話そうかな」は、休止中でも髙松瞳が歌唱に参加（確認済み）");
  assertEqual(songsMemberDidNotSing("takamatsu-hitomi").some((song) => song.title.includes("次に会えた時")), false, "history：休止中の合同曲を不参加に入れない");
  assertEqual(participationRowsForMember("takamatsu-hitomi").map((row) => row.songId), ["zurui-yo-zurui-ne", "cameo", "kimi-to-watashi-no-uta", "collab-tsugi-ni-aeta-toki"], "history：個人ページ・質問AI の曲の参加の記録に、もともと歌唱メンバーでないユニット曲（Sweetest girl など）を並べない");
  assertEqual(participationNoteLine(SONG_BY_ID.get("love")), null, "history：例外の無い曲には1行を出さない");

  // ===== 3) 質問AI =====
  const h1 = one("ひとみんっていつからいつまで休んでたの？");
  assertEqual([h1.intent, has(h1, ["2019年9月12日", "2020年9月6日"])], ["historyHiatus", true], "history：休止の時期（愛称「ひとみん」）");
  assertEqual(h1.sources?.some((source) => source.file === "js/data/groupHistory.js"), true, "history：答えの根拠のファイルは groupHistory.js");
  const h2 = one("まいかは何度お休みした？");
  assertEqual([h2.intent, has(h2, ["2回"])], ["historyHiatus", true], "history：休止の回数");
  const h3 = one("舞香が1回目の休止から復帰したのはいつ？");
  assertEqual([has(h3, ["2018年12月9日"]), has(h3, ["2024年6月26日に"])], [true, false], "history：「1回目」の復帰だけ");
  const h4 = one("活動休止中のメンバーはいる？");
  assertEqual(has(h4, ["今、活動休止・休養中のメンバーはいません"]), true, "history：今休んでいる人（登録上いない）と、これまでの人を分ける");
  const s1 = one("瞳がいない間のセンターは誰だった？");
  assertEqual([s1.intent, has(s1, ["齊藤なぎさ", "大谷映美里"])], ["historyHiatusCenter", true], "history：休止の間の表題曲のセンター");
  const p1 = one("髙松瞳が参加してないシングルある？");
  assertEqual([p1.intent, has(p1, ["ズルいよ ズルいね", "CAMEO", "推定"]), /「ズルいよ ズルいね」.*です。.*「CAMEO」.*推定/.test(p1.text)], ["historyNotParticipated", true, true], "history：参加していないシングル（確認済みは言い切り、推定は「推定」と分ける）");
  const c1 = one("ウォンチューは何人で歌ってる？");
  assertEqual([c1.intent, has(c1, ["11人", "佐々木舞香"])], ["songSingers", true], "history：何人で歌う（休止で不参加の人を引く）");
  const c2 = one("CAMEOのMVに瞳は出ている？");
  assertEqual([c2.intent, has(c2, ["いいえ", "出ていません"])], ["historySongMember", true], "history：CAMEO の MV に髙松瞳は出ていない（公式のプレゼント告知で確認済み）");
  const c2b = one("ウォンチューのMVに舞香は出てる？");
  assertEqual([c2b.intent, has(c2b, ["不明"])], ["historySongMember", true], "history：確かめられない MV の出演は「不明」（4th の佐々木舞香）");
  const c2c = one("CAMEOは瞳も歌ってる？");
  assertEqual([has(c2c, ["参加していないとみられます", "推定"]), has(c2c, ["出ていません"])], [true, false], "history：歌唱を聞かれたら歌唱で答える（MV の答えと混ぜない）");
  const c3 = one("君と私の歌のMVにひとみんは出てる？");
  assertEqual(has(c3, ["いいえ", "出ていません"]), true, "history：報道で確かめた MV の不出演");
  const f1 = one("ひとみんが戻ってきて最初にセンターをやった曲は？");
  assertEqual([f1.intent, has(f1, ["サブリミナル"])], ["historyFirstAfterReturn", true], "history：復帰して最初のセンター曲");
  const f2 = one("舞香が2回目の休養から復帰して初めてセンターになった曲は？");
  assertEqual(has(f2, ["絶対アイドル辞めないで"]), true, "history：2回目の休養のあとの最初のセンター曲");
  const d1 = one("瞳はなんでセンターを降りたの？");
  assertEqual([d1.intent, has(d1, ["自分から", "指原莉乃", "見てみたい", "後悔していない", "佐々木舞香"])], ["historyCenterStepDown", true], "history：センターを降りた理由（本人の言葉の範囲）");
  assertEqual(d1.notes.some((line) => line.startsWith("本人の発言")) && d1.notes.some((line) => line.startsWith("ファンとしての受け止め")) && d1.notes.some((line) => line.startsWith("事実")), true, "history：事実／本人の発言／受け止めを分けて［詳しく見る］に出す");
  const d2 = one("11枚目からセンターが変わったのはなぜ？");
  assertEqual(d2.intent, "historyCenterStepDown", "history：「11枚目から変わった」でも経緯を答える");
  const d3 = one("休止とセンター交代って何が違うの？");
  assertEqual([d3.intent, has(d3, ["活動休止は", "センター交代は"])], ["historyHiatusVsCenter", true], "history：活動休止とセンター交代の違い");
  const e1 = one("My Voice Is For YouのMV撮影のエピソードは？");
  assertEqual([e1.intent, has(e1, ["沖縄", "約2年"])], ["historyEpisode", true], "history：MV 撮影のエピソード");
  const e2 = one("舞香が初めてセンターに決まった経緯は？");
  assertEqual(has(e2, ["プリプロ"]), true, "history：初めての表題曲センターの経緯（本人のインタビュー）");
  const [g1, g2] = talk(["ズルいよ ズルいねは何人で歌ってる？", "卒業メンバーも含めて参加者を教えて"]);
  assertEqual([has(g1, ["11人"]), has(g2, ["齊藤なぎさ", "佐竹のん乃"])], [true, true], "history：会話：卒業メンバーも含めた参加者");
  const [, g4] = talk(["舞香はいつ活動休止した？", "その時期の曲を一覧にして"]);
  assertEqual([g4.intent, (g4.resultSet?.items ?? []).some((item) => /Want you/.test(item.label))], ["historyHiatusSongs", true], "history：会話：「その時期の曲」は前の答えの人の休止の間（曲は一覧に）");
  const [, g6] = talk(["瞳はなんでセンターを降りたの？", "次のセンターは誰だった？"]);
  assertEqual(has(g6, ["佐々木舞香"]), true, "history：会話：センター交代の次のセンター");

  const show1 = one("髙松瞳が休養に入る前の最後の公演、その日いちばん最後に歌った曲は？");
  assertEqual([show1.intent, has(show1, ["デビュー2周年記念コンサート"])], ["setlistPosition", true], "history：休止の前の最後の公演を公演の名前に置きかえて、曲順で答える");
  const show2 = one("瞳が復帰したライブの1曲目は？");
  assertEqual([show2.intent, has(show2, ["3rd ANNIVERSARY PREMIUM CONCERT"])], ["setlistPosition", true], "history：復帰の公演の1曲目");

  // 【v448】合同曲・復帰のきっかけ
  const k1 = one("次に会えた時 何を話そうかなに瞳は参加してる？");
  assertEqual([k1.intent, has(k1, ["はい", "歌唱に参加しています", "2020年9月6日"])], ["historyCollabMember", true], "history：「次に会えた時 何を話そうかな」に髙松瞳は歌唱参加（休止中）");
  const k2 = one("次に会えた時何を話そうかなのMVに瞳は出てる？");
  assertEqual([k2.intent, has(k2, ["MV に出ているとみられます", "推定"])], ["historyCollabMember", true], "history：合同曲の MV は報道1つなので推定");
  const k3 = one("瞳が復帰したきっかけは？");
  assertEqual([k3.intent, has(k3, ["次に会えた時 何を話そうかな", "指原莉乃"])], ["historyEpisode", true], "history：復帰のきっかけ（本人のインタビュー）");
  const k4 = one("瞳が休止中に参加した曲は？");
  assertEqual([k4.intent, has(k4, ["次に会えた時 何を話そうかな"])], ["historySangDuringHiatus", true], "history：休止中に参加した曲");

  // 【v448】まず短い答え（1〜2文）、詳しくは［詳しく見る］。見える所に注意を重ねない
  const sentences = (answer) => (String(answer.text).match(/。/g) ?? []).length;
  for (const question of ["瞳はいつ活動休止した？", "瞳はなんでセンターを降りたの？", "瞳が参加していない曲は？", "CAMEOのMVに瞳は出ている？", "瞳が復帰したきっかけは？", "休止とセンター交代って何が違うの？", "My Voice Is For YouのMV撮影のエピソードは？"]) {
    const answer = one(question);
    const view = buildQaAnswerView(answer);
    assertEqual([sentences(answer) <= 2, (answer.notes ?? []).length > 0, view.cautions.length, view.more.length], [true, true, 0, 0], `history：短い答え＋［詳しく見る］（${question}）`);
  }
  // 【v448】質問AI と個人ページで同じ言い方（共通の関数から）：一覧の札が、個人ページの行と同じ
  const p1Rows = one("瞳が参加していない曲は？").display?.rows ?? [];
  const memberRows = participationRowsForMember("takamatsu-hitomi");
  assertEqual(p1Rows.every((row) => { const record = memberRows.find((entry) => entry.songId === row.songId); return record && row.note === [participationCell("singing", record.singing), participationCell("mv", record.mv), ...record.live.map(liveCell)].join("／"); }), true, "history：質問AI の一覧の札（確認済み／推定）が、共通の記録の言い方と同じ");
  assertEqual(p1Rows.map((row) => row.name).includes("「君と私の歌」"), true, "history：曲名のかっこを重ねない（「「君と私の歌」」にしない）");

  // ===== 4) 使わない質問 =====
  assertEqual(/^history/.test(one("瞳はお休みの日に何してる？").intent ?? ""), false, "history：休みの日の過ごし方は活動休止と読まない");
  assertEqual(one("瞳のセンター曲は？").intent, "songsCenteredBy", "history：センター曲の質問はそのまま");
  assertEqual(/^history/.test(one("「CAMEO」と同じシングルに入っているソロ曲は、誰が歌ってる？").intent ?? ""), false, "history：同じシングルのほかの曲は、その曲の参加者として答えない");
  assertEqual(/^history/.test(one("3周年のパシフィコで髙松瞳が復帰して1曲目に歌ったのって何？").intent ?? ""), false, "history：復帰公演の1曲目（セトリ）は歴史の答え方で答えない");
  assertEqual(/^history/.test(one("3人以上で歌うユニット曲で、齊藤なぎさが参加してないのはどれ？").intent ?? ""), false, "history：ユニット曲の参加の絞り込みは今までの答え方");
  assertEqual(one("CAMEOのセンターは？").intent, "centerOfSong", "history：センターの質問はそのまま");

  // ===== 5) ほかの画面 =====
  const timeline = buildTimelineEntries([], [], [], TODAY);
  assertEqual(["2019-08-20", "2020-09-06", "2018-08-02", "2018-12-09", "2024-05-28", "2024-06-26"].every((date) => timeline.some((entry) => entry.date === date)), true, "history：年表に休止の発表と再開の日が出る（groupHistory.js から作る）");
  assertEqual(hiatusTimelineEntries().find((entry) => entry.date === "2024-05-28")?.title, "佐々木舞香 休養を発表", "history：年表の題は公式の言葉（休養）");
  if (typeof document !== "undefined") {
    const rows = participationRowsForMember("takamatsu-hitomi");
    const card = buildHiatusCard(getMemberHiatuses("takamatsu-hitomi"), rows, HISTORY_EPISODES.filter((episode) => episode.kind === "hiatus" && episode.memberIds.includes("takamatsu-hitomi")));
    const more = card.querySelector("details.member-hiatus-more");
    assertEqual([card.querySelectorAll(".member-hiatus-item").length, /2020年9月6日に再開（約1年）/.test(card.textContent), Boolean(more), more?.open, /参加していない曲/.test(card.textContent)], [1, true, true, false, false], "history：個人ページの「活動休止と復帰」は期間だけを見せ、曲の参加は［曲の参加と経緯］にたたむ（「参加していない曲」と言い切らない）");
    const songLines = [...card.querySelectorAll(".member-hiatus-song")];
    assertEqual(songLines.every((line) => { const record = rows.find((entry) => entry.songId === line.dataset.songId); return record && line.querySelector(".member-hiatus-song-cells").textContent === [participationCell("singing", record.singing), participationCell("mv", record.mv), ...record.live.map(liveCell)].join("／"); }) && songLines.length === rows.length, true, "history：個人ページの曲の参加の札は、質問AI と同じ共通の言い方");
    assertEqual([/「CAMEO」[\s\S]*歌唱：不参加（推定）/.test(more.textContent), /次に会えた時 何を話そうかな」（合同曲）歌唱：参加（確認済み）/.test(more.textContent)], [true, true], "history：個人ページでも CAMEO は推定、合同曲は参加（確認済み）");
  }
}

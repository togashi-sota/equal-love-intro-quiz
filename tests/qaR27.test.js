// 【2026-12-05新設・R27】質問AI：会話の中の1つの外れ（答えの種類が違う続き・指す言葉・一覧の中を記録で比べる）と、
//   作成者が違う言い回し（集合の言い方の順番・名前だけの呼び方・人を言い表す言葉・名詞の無い番号）を、仕組みとして読むためのテスト。
//   質問の多くは開発担当が作った言い方。開発用の集（第16・22・24・25・26集A／第24・25集B）の問題文をそのまま・少し変えて使ったものもある
//   （id は C:/EqualLove-ai-lab/r27/R27_NOTES.md の 8 章。確かめ用の第26集B・封をした第27集の問題は入れていない）。答えの値は、テストの中でデータから計算する。
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import { setQaNewsProvider } from "../js/qaNewsBridge.js";
import { setYoutubeAppearanceSnapshotForTest } from "../js/youtubeAppearanceData.js";
import { mvPublishedAt, mvStatusOf } from "../js/qaMv.js";
import { answerMemberGroups } from "../js/qaMemberCommon.js";
import { answerMemberSetQuestion, answerJointRecords } from "../js/qaMemberSets.js";
import { detectResultOp, makeResultSet, memberItems } from "../js/qaResultSet.js";
import { SETLIST_PERFORMANCES } from "../js/data/setlists.js";
import { TV_APPEARANCES } from "../js/data/tvAppearances.js";
import { MEMBERS, MEMBER_STATUS } from "../js/data/members.js";
import { SONGS, CATEGORY } from "../js/data/songs.js";
import { loadSeedCalendarForQaTests } from "./qaNatural.test.js";
import { QA_FAKE_YOUTUBE, QA_FAKE_NEWS } from "./fixtures/qa/qaFakeSources.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-02";
const askOne = (question) => answerQuestion(question, { today: TODAY, conversation: createQaConversation() });
function askFlow(questions) {
  const conversation = createQaConversation();
  return questions.map((question) => answerQuestion(question, { today: TODAY, conversation }));
}
const memberByName = (name) => MEMBERS.find((member) => member.name === name);
const songById = (id) => SONGS.find((song) => song.id === id);
const fmtDay = (iso) => { const [, m, d] = iso.split("-").map(Number); return `${m}月${d}日`; };

// ---- 答えの種類が違う続き（何回・何日目・あと何日）----
function runAnswerKindTests() {
  // ライブの中で1曲が何回・何日目に歌われたか（テレビの回数にしない）
  const nine = SETLIST_PERFORMANCES.filter((perf) => /9th ANNIVERSARY/.test(perf.title)).sort((a, b) => a.date.localeCompare(b.date));
  const firstSong = nine[0].items.filter((item) => item.order > 0 && !item.referenceOnly).sort((a, b) => a.order - b.order)[0];
  const countIn = (perf, songId) => perf.items.filter((item) => item.order > 0 && !item.referenceOnly && item.songId === songId).length;
  const flow = askFlow(["9周年の1曲目は？", "その曲、2日目は何回歌ってた？"]);
  assertEqual([flow[1].intent, flow[1].text.includes(`${countIn(nine[1], firstSong.songId)}回`)], ["songInShow", true], "R27 何回：前の公演のライブの、聞かれた日の曲順で数える");
  const tvOnly = askOne(`9周年の2日目で${songById(firstSong.songId).title}は何回歌った？`);
  assertEqual(tvOnly.intent, "songInShow", "R27 何回：ライブの言葉があればテレビの回数で答えない");
  // 何日目に歌われたか：1日目だけにある曲
  const onlyDay2 = nine[1].items.find((item) => item.songId && item.order > 0 && !item.referenceOnly && !countIn(nine[0], item.songId));
  if (onlyDay2) {
    const day = askOne(`9周年で${songById(onlyDay2.songId).title}は何日目に歌った？`);
    assertEqual([day.intent, day.text.includes("2日目"), day.text.includes(fmtDay(nine[1].date)), day.text.includes(fmtDay(nine[0].date))], ["songInShow", true, true, false], "R27 何日目：歌われた日だけを答える（歌われていない日の日付を書かない）");
  }
  // あと何日・何日たった
  const until = askFlow(["ナゴヤドームのライブっていつ？", "そのライブまで、今日からあと何日？"]);
  assertEqual(until[1].intent, "eventCountdown", "R27 あと何日：「そのライブまで」はライブの名前にして日数を聞き直す");
  assertEqual(askOne("2026年10月15日から何日たった？").text.includes("48日"), true, "R27 何日たった：日付そのものからの日数");
  const birthday = askOne("髙松瞳の誕生日が次に来るのは、あと何日先？");
  assertEqual([birthday.intent, birthday.text.includes("2027年1月19日")], ["arith:daysUntil", true], "R27 あと何日先：「誕生日が次に来るのは」も誕生日まで");
}

// ---- 指す言葉（位置の言葉・そっち・〜ほう・そこ）----
function runPointerTests() {
  // 「その幕開けの曲」：前の答えの曲（ほかの公演の1曲目を探さない）
  const opening = askFlow(["IGアリーナでやった8周年の2日目、1曲目は何？", "その幕開けの曲、センターのポジションは誰と誰？"]);
  const pickedSong = songById(opening[0].answerSongId ?? "") ?? SONGS.find((song) => opening[0].text.includes(`「${song.title}」`));
  assertEqual(Boolean(pickedSong) && pickedSong.center.every((name) => opening[1].text.includes(name)), true, "R27 位置の言葉：「その幕開けの曲」は前の答えの曲");
  assertEqual(askFlow(["9周年の1曲目は？", "その最後の曲は？"])[1].intent !== "centerOfSong", true, "R27 位置の言葉：指した曲について何も聞いていないときは置きかえない");
  // 「そっち」：直前に選んだ曲（人ではない）
  const pair = askFlow(["髙松瞳が1人でセンターの曲で2023年以降に出たのは？", "挙がった曲のMV、公開日が早かったのはどっちの曲？", "そっちのMVのロケ地はどこ？"]);
  assertEqual([pair[1].intent, pair[2].intent], ["mvPublishedCompare", "mvPlace"], "R27 そっち：直前に MV の公開日で選んだ曲");
  // 「早いほう」：直前に選んだ曲（同じ向きのときだけ）
  const side = askFlow(["髙松瞳が1人でセンターの曲で2023年以降に出たのは？", "挙がった曲のMV、公開日が早かったのはどっちの曲？", "その先に出たほうでセンターを任されたのは？"]);
  assertEqual(side[2].intent, "centerOfSong", "R27 〜ほう：比べて選んだ曲の、同じ向きの言い方");
  // 「そこって何県？」
  const place = askFlow(["劇薬中毒のMVの撮影場所は？", "そこって何県？"]);
  const pref = ["静岡県", "東京都", "神奈川県", "千葉県", "埼玉県"].find((name) => place[0].text.includes(name));
  if (pref) assertEqual(place[1].text.includes(pref), true, "R27 そこ：前の答えの文の県");
  // 「逆に一番少ないのは？」
  const reverse = askFlow(["テレビで一番多く歌ってる曲は？", "逆に一番少ないのは？"]);
  assertEqual([reverse[1].intent, /少な/.test(reverse[1].text)], ["tvSongStats", true], "R27 逆に：前の質問の反対の言葉で聞き直す");
  // 「じゃあ2日目は？」：頭のつなぎの言葉を外して日だけ入れかえる（前の質問にライブ名が無ければ足す）
  const swap = askFlow(["横浜スタジアムのライブっていつだっけ", "2日目の最後の曲は？", "じゃあ1日目は？"]);
  assertEqual(swap[2].intent, "setlistPosition", "R27 日の入れかえ：前の質問にライブ名が無くても、前の公演のライブで");
}

// ---- 一覧の中を記録で比べる・それぞれ ----
function runListTests() {
  // 一覧の中でテレビで一番歌っている曲（回数の言葉が無い言い方）
  const tvCount = (id) => TV_APPEARANCES.filter((record) => (record.songs ?? []).some((entry) => entry.songId === id)).length;
  const list = askFlow(["2026年に出た全員曲は？", "その中でテレビでいちばん歌ってるのは？"]);
  const pool = SONGS.filter((song) => song.category === CATEGORY.GROUP_SONG && String(song.releaseDate).startsWith("2026"));
  const best = Math.max(...pool.map((song) => tvCount(song.id)));
  const top = pool.filter((song) => tvCount(song.id) === best).map((song) => song.title);
  assertEqual([list[1].intent, top.every((title) => list[1].text.includes(title))], ["tvSongStats", true], "R27 一覧：「いちばん歌ってる」は回数がいちばん多い");
  // 「一番早かった放送は何の番組？」：過去の形・選んだ項目について聞く言葉
  const early = askFlow(["ラストノートしか知らないって、テレビで何回披露してる？", "その4回で一番早かった放送は何の番組？"]);
  assertEqual(early[1].intent, "resultPick", "R27 一覧：「一番早かった」は一番古いもの（聞いている言葉で絞らない）");
  // MV の公開日で比べる（数が違えば使わない）
  const mv = askFlow(["2026年の表題曲は？", "その2曲で、MV公開が早いほうのセンターは？"]);
  const titles = SONGS.filter((song) => song.category === CATEGORY.TITLE_TRACK && String(song.releaseDate).startsWith("2026")).filter((song) => mvPublishedAt(song.id)).sort((a, b) => mvPublishedAt(a.id).localeCompare(mvPublishedAt(b.id)));
  assertEqual(titles[0].center.every((name) => mv[1].text.includes(name)), true, "R27 一覧：MV の公開が早いほうの曲のセンター");
  assertEqual(askFlow(["2026年の表題曲は？", "その5曲でMVの公開が一番早かったのは？"])[1].intent !== "mvPublishedCompare", true, "R27 一覧：「その5曲」と言った数が一覧と違えば比べない");
  // 一覧の曲のそれぞれのセンター
  const each = askFlow(["2024年の表題曲は？", "その2曲、センターはそれぞれ誰が務めた？"]);
  const titles2024 = SONGS.filter((song) => song.category === CATEGORY.TITLE_TRACK && String(song.releaseDate).startsWith("2024"));
  assertEqual([each[1].intent, titles2024.every((song) => song.center.every((name) => each[1].text.includes(name)))], ["centerOfSongs", true], "R27 それぞれ：一覧の曲のセンターを1曲ずつ");
  // センターが2人の曲の「それぞれの出身」
  const both = askFlow(["24/7のセンターは？", "その曲のWセンター2人、それぞれどこの県出身？"]);
  const centers = songById("24-7").center.map((name) => memberByName(name));
  assertEqual(centers.every((member) => both[1].text.includes(member.birthplace)), true, "R27 センターの人の性質：2人のセンターの出身を1人ずつ");
  // 記録で集めた人の一覧を、生まれで絞る・「その1998年生まれの2人は、それぞれ出身どこ？」
  const aoki = askFlow(["AOKIのキャンペーンキャラクターをやってるメンバーは？", "その中で2001年以降に生まれた人は？"]);
  assertEqual(aoki[0].resultSet?.type, "member", "R27 一覧：記録で集めた人を一覧にする");
  const set = makeResultSet("member", "テスト", memberItems(MEMBERS.slice(0, 4)), "given");
  assertEqual(detectResultOp("そのうち2025年にやったのは？", set, { memberIds: [], year: 2025 }), null, "R27 人の一覧：生まれと言わない年は誕生日で絞らない");
  // MV の曲の一覧
  const mvEach = askOne("Billboard Hot 100で1位になった曲のうち、2026年に出た曲のMV公開日は？");
  assertEqual(mvEach.intent === "mvPublishedEach" || /MV の公開日/.test(mvEach.text), true, "R27 一覧：曲の一覧で答えたのに MV の公開日を聞いているときは1曲ずつ");
}

// ---- 集合・人の組・名前の呼び方・番号 ----
function runSetAndNameTests() {
  // 言い方の順番が違う集合
  const and = answerMemberSetQuestion("アサヒのチューハイ開発とAOKIのキャラクター、両方やってる人は？");
  assertEqual(and?.intent, "memberSetIntersection", "R27 集合：「AとB、両方やってる人」");
  const diff = answerMemberSetQuestion("AOKIのキャンペーンキャラクターには入ってるけど、ソフトバンクのGalaxyのCMには出てない人は？");
  assertEqual(diff?.intent, "memberSetDiff", "R27 集合：「Aには入ってるけど、Bには出てない人」");
  assertEqual(answerMemberSetQuestion("シャインポストに出てて、けものフレンズ3には出てないメンバーは？")?.intent, "memberSetDiff", "R27 集合：て形でつなぐ差");
  // 一緒に出た記録
  const joint = answerJointRecords("音嶋莉沙と野口衣織が一緒にやったモデルの仕事って何？", [memberByName("音嶋莉沙").id, memberByName("野口衣織").id]);
  assertEqual(Boolean(joint) && /モデル/.test(joint.text), true, "R27 一緒に：2人が一緒に出たモデルの記録");
  assertEqual(answerJointRecords("大谷映美里と佐々木舞香が2人とも出ているテレビCMは？", [memberByName("大谷映美里").id, memberByName("佐々木舞香").id]), null, "R27 一緒に：2人の CM は今までの答え方に任せる");
  // 性質が同じメンバー同士
  const active = MEMBERS.filter((member) => member.status !== MEMBER_STATUS.GRADUATED);
  const heights = new Map();
  active.forEach((member) => heights.set(member.heightCm, [...(heights.get(member.heightCm) ?? []), member.name]));
  const sameHeight = [...heights.values()].filter((names) => names.length >= 2).flat();
  const grouped = answerMemberGroups("身長がぴったり同じメンバー同士の組み合わせってある？");
  assertEqual(sameHeight.every((name) => grouped?.text.includes(name)), true, "R27 同じ性質の組：身長が同じ人の組を全部");
  assertEqual(answerMemberGroups("リーダーと血液型が同じメンバーは？"), null, "R27 同じ性質の組：1人と比べる質問は使わない");
  assertEqual(answerMemberGroups("同じ月に生まれたメンバーっている？", { inDialog: true }), null, "R27 同じ性質の組：会話の中で組の言葉が無ければ使わない");
  // 名前だけの呼び方
  assertEqual(askOne("アンナって今いくつになったんだっけ").intent, "memberAge", "R27 名前：カタカナの「アンナ」");
  assertEqual(askOne("樹愛羅と瞳だと背が高いのはどっち？").intent, "compareTwo", "R27 名前：1文字の名「瞳」（前後が区切り）");
  assertEqual(askOne("佐々木舞香って何型？").intent, "memberBloodType", "R27 言いかえ：「何型」は血液型");
  assertEqual(askOne("齋藤樹愛羅が生まれ育ったのは何県？").intent, "memberBirthplace", "R27 言いかえ：「生まれ育った」は出身");
  // 人を言い表す言葉・名詞の無い番号
  const youngest = askOne("最年少メンバーが1人でセンターの表題曲、そのシングルのビルボード初週売上は何枚？");
  assertEqual(youngest.intent, "salesRecord", "R27 人を言い表す言葉：最年少メンバーを名前にして答える");
  assertEqual(askOne("最年長メンバーを教えてください").intent, "ageRank", "R27 人を言い表す言葉：その言葉そのものを聞く質問は置きかえない");
  assertEqual(askOne("19thと20th、ビルボードの初週売上が多かったのはどっち？").intent, "compareTwo", "R27 番号：名詞の無い番号は CD の言葉があればシングル");
  // 「最後に〜した表題曲」・「（人）の出身県で撮影されたMV」・CD の一覧を売上で比べる・「1位を逃した」
  const maikaTitles = SONGS.filter((song) => song.category === CATEGORY.TITLE_TRACK && song.center.includes("佐々木舞香")).sort((a, b) => a.releaseDate.localeCompare(b.releaseDate));
  const last = askOne("佐々木舞香が最後にセンターをした表題曲は？");
  assertEqual([last.intent, last.text.includes(maikaTitles.at(-1).title)], ["resultPick", true], "R27 最後に：曲の一覧から発売日が一番新しい曲");
  assertEqual(askOne("とくべチュ、してを初めてテレビで歌った番組は？").intent, "musicTvOfSong", "R27 最後に・初めて：番組を聞く質問は曲を選ばない");
  const home = askOne("諸橋沙夏の出身県で撮影されたMVは？");
  assertEqual([home.intent, home.text.includes(memberByName("諸橋沙夏").birthplace)], ["seichiReverse", true], "R27 出身県：人の出身の県に置きかえて答え直す");
  const sales = askFlow(["2024年に出たシングルは？", "その中で売上が一番多かったのは？"]);
  assertEqual(sales[1].intent, "resultPick", "R27 一覧：CD の一覧を初週売上で比べて選ぶ");
  const missed = askOne("2020年以降のシングルで、オリコン週間1位を逃したものは？");
  assertEqual([missed.intent, /ならなかった/.test(missed.text)], ["salesConditions", true], "R27 否定：「1位を逃した」は1位ではなかったもの");
  const mvPlace = askFlow(["8周年のツアーのIGアリーナ公演の2日目の1曲目は？", "その曲のMVの撮影場所は？"]);
  assertEqual(mvPlace[1].intent, "mvPlace", "R27 続き：「その曲のMVの撮影場所は？」はライブの会場にしない");
  // 曲の条件：MV があるか・並べた人の否定
  const none = SONGS.filter((song) => mvStatusOf(song.id) === "none" && song.category === CATEGORY.TITLE_TRACK);
  const noMv = askOne("MVがない表題曲は？");
  assertEqual(noMv.intent, "songConditions", "R27 曲の条件：「MVがない」は MV の台帳で");
  if (none.length) assertEqual(none.every((song) => noMv.text.includes(song.title)), true, "R27 曲の条件：公式の MV が無い曲");
  const neg = askOne("全員曲で、センターが佐々木舞香でも野口衣織でもない曲は？");
  assertEqual([neg.intent, /佐々木舞香がセンターに入っていない/.test(neg.text) && /野口衣織がセンターに入っていない/.test(neg.text)], ["songConditions", true], "R27 曲の条件：「AでもBでもない」は両方の否定");
}

export async function runQaR27Tests() {
  await loadSeedCalendarForQaTests();
  setYoutubeAppearanceSnapshotForTest(QA_FAKE_YOUTUBE);
  setQaNewsProvider(() => QA_FAKE_NEWS);
  runAnswerKindTests();
  runPointerTests();
  runListTests();
  runSetAndNameTests();
}

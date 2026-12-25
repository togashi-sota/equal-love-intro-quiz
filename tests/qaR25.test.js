// 【2026-12-05新設・R25】質問AI：状態の質問・聖地を場所から引く質問・メンバー同士の共通点・記録で人を集める集合・名詞を飾る節を先に解く質問・
//   アプリ内の案内の行き先・候補への位置の返事 のテスト。質問は開発担当が自分で作った言い方（評価の集の問題文ではない）。
//   答えの値は、テストの中でデータから計算する（データが変わってもテストの意味が変わらないように）。
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import { setQaNewsProvider } from "../js/qaNewsBridge.js";
import { setYoutubeAppearanceSnapshotForTest } from "../js/youtubeAppearanceData.js";
import { readStatusAsk } from "../js/qaStatus.js";
import { findRecordsInText, resolveLiveEvents } from "../js/qaRecords.js";
import { SEICHI_NON_MV_LINKS } from "../js/qaSeichiAsk.js";
import { findClausePivots } from "../js/qaClauseChain.js";
import { isValidQaAction } from "../js/qaActions.js";
import { SEICHI_SEARCH_SPOTS } from "../js/data/seichiSearchSummary.js";
import { SEICHI_APPEARANCES } from "../js/data/seichiAppearances.js";
import { MEMBERS } from "../js/data/members.js";
import { SONGS } from "../js/data/songs.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
import { LIVE_VIDEO_PRODUCTS } from "../js/data/setlists.js"; // 【v465 info12】STADIUM LIVE の映像を発売前に戻す見本
import { loadSeedCalendarForQaTests } from "./qaNatural.test.js";
import { QA_FAKE_YOUTUBE, QA_FAKE_NEWS } from "./fixtures/qa/qaFakeSources.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-02";
const askOne = (question) => answerQuestion(question, { today: TODAY, conversation: createQaConversation() });
function askFlow(questions) {
  const conversation = createQaConversation();
  return questions.map((question) => answerQuestion(question, { today: TODAY, conversation }));
}
const memberIdsOf = (answer) => [...new Set(answer.answerMemberIds ?? [])].sort();
const songIdsOf = (answer) => (answer.resultSet?.items ?? []).map((item) => item.songId ?? item.id).sort();
const nameOf = (id) => MEMBERS.find((member) => member.id === id)?.name;

// ---- 状態の質問 ----
function runStatusTests() {
  const dome = askOne("東京ドームのライブってもう終わってる？");
  assertEqual([dome.intent, /開催予定/.test(dome.text), /1月19日/.test(dome.text)], ["recordStatus", true, true], "R25 状態：開催前のライブは「開催予定」と日にち");
  const seventh = askOne("7周年のコンサートってもう終わってる？");
  assertEqual([seventh.intent, /開催済み/.test(seventh.text)], ["recordStatus", true], "R25 状態：開催したライブは「開催済み」");
  // 【2026-12-25 v465 info12】STADIUM LIVE の映像は公式で発売を確かめて released にしたので、発売前の答え方は
  //   データを一時的に発売前（upcoming）に戻した見本で確かめる（質問AI はデータの物をそのまま読む。終わったら必ず元に戻す）
  const stadiumVideo = LIVE_VIDEO_PRODUCTS.find((product) => product.id === "video-stadium-beyond-kyun");
  const savedStatus = stadiumVideo.status;
  stadiumVideo.status = "upcoming";
  let video;
  try {
    video = askOne("Beyond KYUNの円盤ってもう出てる？");
  } finally {
    stadiumVideo.status = savedStatus;
  }
  assertEqual([video.intent, /発売予定/.test(video.text), /12月23日/.test(video.text)], ["recordStatus", true, true], "R25 状態：発売前の映像は「発売予定」と発売日（見本）");
  const videoNow = answerQuestion("Beyond KYUNの円盤ってもう出てる？", { today: "2026-12-25", conversation: createQaConversation() });
  assertEqual([videoNow.intent, /発売済み/.test(videoNow.text), /12月23日/.test(videoNow.text)], ["recordStatus", true, true], "R25 状態：公式で発売を確かめた映像（2026-12-25）は「発売済み」と発売日");
  const ig = askOne("IGアリーナ公演のBlu-rayはもう発売された？");
  assertEqual([ig.intent, /発売済み/.test(ig.text)], ["recordStatus", true], "R25 状態：発売した映像は「発売済み」");
  assertEqual(/継続中/.test(askOne("とちぎ未来大使って今もやってる？").text), true, "R25 状態：続いている活動は「継続中」");
  assertEqual(/終了/.test(askOne("koeのWebモデルって今もやってる？").text), true, "R25 状態：終わった Web モデルは「終了」（2つの記録が同じ状態ならまとめる）");
  assertEqual(/上演済み/.test(askOne("けものフレンズの舞台ってもうやった？").text), true, "R25 状態：舞台の期間が終わっていれば「上演済み」");
  // ふつうの答えが使った記録（個人活動）に、状態の文を足す
  // 【v460 qa9】ソロ公演には開催を確かめた印が無いので、日付を過ぎても「終了」とは言わず日付だけを言う（本人の決まり 2026-12-23・releaseStatus.js）。
  // 確かめることは同じ：ふつうの答えが使った記録（2回目のソロコン）の状態の文が、答えの頭に足されること
  const soloState = askOne("諸橋沙夏の2回目のソロコンってもう終わった？").text;
  assertEqual(/2026年11月14日開催です（開催日を過ぎています）/.test(soloState) && !/終了|開催済み/.test(soloState), true, "R25 状態：ふつうの答えが使った記録の状態を足す（日付だけ・終了と言わない）");
  // 状態ではない質問・周りのものを聞く質問には使わない
  ["東京ドームのチケットってもう発売されてる？", "9周年でもうやった曲は？", "名古屋ドームのライブで歌う曲ってもう出てる？", "22枚目のシングルってもう出た？"].forEach((question) => {
    assertEqual(askOne(question).intent === "recordStatus", false, `R25 状態：使わない「${question}」`);
  });
  assertEqual(readStatusAsk("ソロ曲をまだ持ってない人は？"), null, "R25 状態：「まだ持ってない」は状態の質問ではない");
  // MV の撮影地の確かさ（曲ごとの確かさ。公式と推定がまざる曲は答えない）
  assertEqual(/推定/.test(askOne("流星群のロケ地って公式に発表されてるの？").text), true, "R25 状態：撮影地の確かさ（推定）");
  assertEqual(/確認済み/.test(askOne("大谷資料館で撮ったあの子コンプレックスのMVって、確定してる？").text), true, "R25 状態：撮影地の確かさ（確認済み）");
  assertEqual(askOne("The 5thのMVのロケ地は公式に確認されてる？").intent === "recordStatus", false, "R25 状態：公式と推定がまざる曲は、確かさで答えない");
}

// ---- 聖地を場所から引く ----
function runSeichiTests() {
  // 索引の「MV ではない登場」の表が、聖地のデータ本体と同じか
  const computed = [];
  SEICHI_SEARCH_SPOTS.forEach((row) => (row[5] ?? []).forEach((songId) => {
    const kinds = SEICHI_APPEARANCES.filter((entry) => entry.spotId === row[0] && (entry.songIds ?? []).includes(songId)).map((entry) => entry.kind);
    if (!kinds.includes("mv")) computed.push(`${row[0]}--${songId}`);
  }));
  assertEqual([...computed].sort(), [...SEICHI_NON_MV_LINKS].sort(), "R25 聖地：MV ではない登場の表がデータ本体と同じ");
  const songsOfSpot = (spotId) => SEICHI_APPEARANCES.filter((entry) => entry.kind === "mv" && entry.spotId === spotId).flatMap((entry) => entry.songIds).sort();
  assertEqual(songIdsOf(askOne("富士急ハイランドで撮ったMVは？")), [...new Set(songsOfSpot("fuji-q-highland"))], "R25 聖地：場所の名前から MV の曲");
  const hokkaido = askOne("北海道で撮影されたMVってある？");
  const hokkaidoSongs = [...new Set(SEICHI_SEARCH_SPOTS.filter((row) => row[2] === "北海道").flatMap((row) => row[5]))].filter((id) => !SEICHI_NON_MV_LINKS.some((link) => link.endsWith(`--${id}`))).sort();
  assertEqual(songIdsOf(hokkaido), hokkaidoSongs, "R25 聖地：都道府県から MV の曲");
  assertEqual(songIdsOf(askOne("角島のあたりがロケ地のMVは？")), ["seishun-subliminal"], "R25 聖地：「X のあたり」の X が名前に入る聖地から MV の曲");
  const count = SEICHI_SEARCH_SPOTS.filter((row) => (row[5] ?? []).includes("ryuseigun")).length;
  assertEqual(new RegExp(`${count}か所`).test(askOne("流星群のロケ地は聖地のデータで何か所？").text), true, "R25 聖地：曲の撮影地の数");
  const unknown = askOne("姫路城がロケ地のMVを教えて"); // v442：首里城はテレビの聖地として載ったので、データに無い別の場所で確かめる
  assertEqual([unknown.status, unknown.intent], ["notFound", "seichiPlaceUnknown"], "R25 聖地：データに無い場所は無いと答える（同じ県の別の場所で答えない）");
  assertEqual(askOne("君の第3ボタンのMVのロケ地に行きたい、行き方は？").intent, "seichiNoVisit", "R25 聖地：訪問をおすすめしない場所の行き方は案内しない");
  assertEqual(/^seichi/.test(askOne("MVが発売日より前に出た曲は？").intent ?? ""), false, "R25 聖地：場所の言葉が無い MV の質問には使わない");
  const near = askOne("幕張の近くにある聖地って？");
  assertEqual([near.intent, /幕張メッセ/.test(near.text)], ["seichiNear", true], "R25 聖地：「X の近く」の聖地を場所の一覧で");
}

// ---- メンバー同士の共通点・違い ----
function runMemberCommonTests() {
  const blood = MEMBERS.find((member) => member.id === "noguchi-iori").bloodType;
  const sameBlood = MEMBERS.filter((member) => member.id !== "noguchi-iori" && member.bloodType === blood).map((member) => member.id).sort();
  assertEqual(memberIdsOf(askOne("野口衣織と血液型が同じメンバーは？")), sameBlood, "R25 共通点：同じ血液型のメンバー（本人を除く）");
  const height = MEMBERS.find((member) => member.id === "otoshima-risa").heightCm;
  assertEqual(memberIdsOf(askOne("音嶋莉沙と身長がぴったり同じなのは誰？")), MEMBERS.filter((member) => member.id !== "otoshima-risa" && member.heightCm === height).map((member) => member.id).sort(), "R25 共通点：「ぴったり同じ」の言い方");
  assertEqual(/どちらも東京都/.test(askOne("髙松瞳と大谷映美里って出身同じ？").text), true, "R25 共通点：2人の出身を比べる");
  const two = askOne("山本杏奈と齋藤樹愛羅、星座と血液型はそれぞれ同じ？");
  assertEqual([/いて座/.test(two.text), /血液型は違います/.test(two.text)], [true, true], "R25 共通点：2人の性質を1つずつ比べる");
  assertEqual(askOne("野口衣織と同じ年に加入したメンバーは？").intent === "memberCommonSame", false, "R25 共通点：性質の表に無いこと（加入の年）は読み残しがあるので答えない");
}

// ---- 記録で人を集める集合 ----
function runMemberSetTests() {
  const union = askOne("AOKIのキャンペーンキャラクターか、アサヒのチューハイ開発か、どっちかに入ってる人");
  assertEqual(union.intent, "memberSetUnion", "R25 集合：記録の和");
  const diff = askOne("アサヒのチューハイ開発のメンバーのうち、AOKIのキャラクターには入ってない人");
  assertEqual(memberIdsOf(diff), ["morohashi-sana", "sasaki-maika"], "R25 集合：記録の差");
  // 答えでない人の名前を、本文にも詳しくにも並べない
  const others = MEMBERS.filter((member) => !diff.answerMemberIds.includes(member.id)).map((member) => member.name);
  assertEqual(others.some((name) => [diff.text, ...(diff.details ?? [])].join(" ").includes(name)), false, "R25 集合：答えでない人の名前を並べない");
  assertEqual(memberIdsOf(askOne("けものフレンズの舞台に出たメンバーのうち、卒業した人は？")), MEMBERS.filter((member) => member.status === "graduated").map((member) => member.id).sort(), "R25 集合：記録の人を卒業で絞る");
  assertEqual(memberIdsOf(askOne("始球式をしたことがあるメンバーは？")).length, 4, "R25 集合：個人活動の種類（始球式）で人を集める");
  assertEqual(askOne("2025年に始球式をしたメンバーは？").intent === "memberSetActivity", false, "R25 集合：ほかの条件（年）がある質問は、種類だけで集めない");
  const flow = askFlow(["始球式をしたことがあるメンバーは？", "どこの球場？"]);
  assertEqual(flow[1].status, "answer", "R25 集合：集めた記録を次の質問が指せる（refs）");
}

// ---- 名詞を飾る節を先に解く ----
function runClauseChainTests() {
  const pivots = findClausePivots("ナツマトペが出た年の全国ツアーで、追加公演をやった会場は？");
  assertEqual(pivots[0]?.kind, "year", "R25 節：「〜が出た年」を年の節として読む");
  const fifth = LIVE_EVENTS.find((event) => event.id === "live-5th-anniversary");
  const venue = askOne("佐々木舞香が表題曲で初めてセンターに立った年、アニバーサリーコンサートの会場はどこだった？");
  assertEqual(venue.text.includes(fifth.venues[0].name), true, "R25 節：年の節 → その年の周年コンサートの会場");
  const born = askOne("国立競技場ライブ1日目の一番最後の曲でセンターだった人って、どこの出身？");
  assertEqual([/^clauseChain/.test(born.trace?.route ?? ""), /出身/.test(born.text)], [true, true], "R25 節：曲の節 → 人の節 → 出身");
  assertEqual(resolveLiveEvents("2023年の全国ツアーの追加公演")?.events.map((event) => event.id), ["live-nationwide-tour-2023-budokan"], "R25 節：ライブの特徴（年・ツアーの種類・追加公演）で1つに決める");
  // 発売の期間（「A年からB年の間」は両方の年を含む・「Y年M月に出た」はその月）
  const range = askOne("2022年から2024年の間に出た表題曲は？");
  const expected = SONGS.filter((song) => song.category === "表題曲" && song.releaseDate >= "2022-01-01" && song.releaseDate <= "2024-12-31").map((song) => song.id).sort();
  assertEqual(songIdsOf(range), expected, "R25 条件：「A年からB年の間」の発売");
  const month = askOne("2017年12月に出たシングルの表題曲は？");
  assertEqual(songIdsOf(month), SONGS.filter((song) => song.category === "表題曲" && String(song.releaseDate).startsWith("2017-12")).map((song) => song.id).sort(), "R25 条件：「Y年M月に出た」の発売");
}

// ---- アプリ内の案内 ----
function runNavigationTests() {
  const cd = askOne("21枚目のシングルのページを開きたい");
  assertEqual(cd.actions.some((action) => action.screen === "cd" && action.params.workId === "single-21"), true, "R25 案内：CD の番号から作品のページ");
  const live = askOne("7周年のライブのページってある？");
  assertEqual(live.actions.some((action) => action.screen === "liveHistory" && action.params.liveId === "live-7th-anniversary"), true, "R25 案内：ライブの特徴からライブの記録");
  const birthday = askOne("大場花菜の誕生日をカレンダーで見たい");
  const md = MEMBERS.find((member) => member.id === "oba-hana").birthday.slice(5);
  const next = `${TODAY.slice(5) <= md ? TODAY.slice(0, 4) : Number(TODAY.slice(0, 4)) + 1}-${md}`;
  assertEqual(birthday.actions.some((action) => action.screen === "calendar" && action.params.date === next), true, "R25 案内：誕生日は次に来る日のカレンダー");
  // v442：あの子コンプレックスはロケ地が2か所になったので、撮影地が1か所の「祝祭」で確かめる
  const card = askOne("祝祭のロケ地で撮った写真をカードにしたい");
  assertEqual(card.actions.some((action) => action.screen === "photoStudio" && action.params.spotId === "lockhart-castle" && action.params.template === "seichi-card"), true, "R25 案内：撮影地が1か所の曲は、その場所のカード");
  [cd, live, birthday, card].forEach((answer, index) => assertEqual(answer.actions.every(isValidQaAction), true, `R25 案内：確かめられる案内だけ（${index + 1}）`));
  // 事実も聞いている質問は、答えの文を案内の文で置きかえない
  const fact = askOne("那須ハイランドパークってイコラブの聖地なの？ページを見たい");
  assertEqual([/仲直りシュークリーム/.test(fact.text), fact.actions.length > 0], [true, true], "R25 案内：事実も聞いている質問は、答えの文を残して案内を足す");
}

// ---- 候補への位置の返事・記録の索引 ----
function runDialogAndIndexTests() {
  const flow = askFlow(["国立競技場のライブの最後の曲は？", "今の答えで後ろに並んでた日のほうで"]);
  assertEqual([flow[0].status, /DAY2/.test(flow[1].text)], ["candidates", true], "R25 会話：「今の答えで後ろに並んでた方」を2つ目の候補と読む");
  // 記録の名前に入っているメンバーの名前では、記録を決めない
  assertEqual(findRecordsInText("諸橋沙夏の2回目のソロコン", { minCoverage: 0.6 }).some((hit) => /スナック/.test(hit.record.title)), false, "R25 索引：人の名前だけで記録を決めない");
}

export async function runQaR25Tests() {
  await loadSeedCalendarForQaTests();
  setYoutubeAppearanceSnapshotForTest(QA_FAKE_YOUTUBE);
  setQaNewsProvider(() => QA_FAKE_NEWS);
  runStatusTests();
  runSeichiTests();
  runMemberCommonTests();
  runMemberSetTests();
  runClauseChainTests();
  runNavigationTests();
  runDialogAndIndexTests();
}

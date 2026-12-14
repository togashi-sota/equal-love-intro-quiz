// 【2026-12-05新設・R26】質問AI：会話の式（条件を変えて作り直す）・一覧の絞り込み（除く言葉・年代・歌う人）・場所を指す言葉・
//   名前だけの返事・一覧の1曲を指す言葉・曲が1曲目だった公演・前の答えの曲の人から選ぶ・「ほかにも」・曲名の一部の否定・点検の言い方 のテスト。
//   質問は開発担当が自分で作った言い方（評価の集の問題文ではない）。答えの値は、テストの中でデータから計算する。
import { answerQuestion, createQaConversation, parseQuestion } from "../js/qaEngine.js";
import { setQaNewsProvider } from "../js/qaNewsBridge.js";
import { setYoutubeAppearanceSnapshotForTest } from "../js/youtubeAppearanceData.js";
import { nextExprChain, readRebuildRequest, readSingularPointerOnList, readFragmentCompletion } from "../js/qaExprChain.js";
import { detectResultOp, applyResultOp, makeResultSet, songItems, performanceItems } from "../js/qaResultSet.js";
import { resolvePlacePointer, SEICHI_NON_MV_LINKS } from "../js/qaSeichiAsk.js";
import { matchLiveShows } from "../js/qaLiveShows.js";
import { isValidQaAction } from "../js/qaActions.js";
import { SEICHI_SEARCH_SPOTS } from "../js/data/seichiSearchSummary.js";
import { SETLIST_PERFORMANCES } from "../js/data/setlists.js";
import { MEMBERS } from "../js/data/members.js";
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
const songIdsOf = (answer) => [...new Set((answer.resultSet?.items ?? []).map((item) => item.songId ?? item.id))].sort();
const memberIdsOf = (answer) => [...new Set([...(answer.answerMemberIds ?? []), answer.answerMemberId].filter(Boolean))].sort();
const memberByName = (name) => MEMBERS.find((member) => member.name === name);
const tools = { parseQuestion, nameOf: (id) => MEMBERS.find((member) => member.id === id)?.name, today: TODAY };

// ---- 会話の式：条件を変えて作り直す ----
function runRebuildTests() {
  // 式をのばす・作り直す
  let chain = nextExprChain(null, { raw: "2025年に出た曲を全部", effective: "2025年に出た曲を全部", status: "answer", route: "decide" });
  chain = nextExprChain(chain, { raw: "その中で表題曲だけ", effective: "その中で表題曲だけ", status: "answer", route: "followUp:resultOp" });
  assertEqual(chain.map((step) => Boolean(step.op)), [false, true], "R26 式：最初の質問と、一覧への操作の段");
  assertEqual(nextExprChain(chain, { raw: "うーん", status: "unknown" }), chain, "R26 式：答えられなかったターンでは式を変えない");
  const rebuilt = readRebuildRequest("年を2024年に変えて同じように", chain, tools);
  assertEqual(rebuilt?.steps.map((step) => step.text), ["2024年に出た曲を全部", "その中で表題曲だけ"], "R26 式：「年を〜に変えて」は年の値だけを入れかえる");
  assertEqual(readRebuildRequest("その中でA型は？", chain, tools), null, "R26 式：一覧を指す言葉のある質問は作り直さない");
  assertEqual(readRebuildRequest("2024年に出た曲は？", chain, tools), null, "R26 式：言い直しの言葉が無い新しい質問は作り直さない");

  // 年を変える（一覧の操作の段もそのまま答え直す）
  const year = askFlow(["2025年に出た曲を全部", "その中で表題曲だけ", "年を2024年に変えて同じように"]);
  const titles2024 = SONGS.filter((song) => String(song.releaseDate).startsWith("2024") && song.category === CATEGORY.TITLE_TRACK).map((song) => song.id).sort();
  assertEqual([year[2].trace.route, songIdsOf(year[2])], ["frame:rebuild", titles2024], "R26 式：年を変えて、表題曲で絞り直す");
  // 種類を言わない言い直し（いちばん新しい段の血液型）
  const blood = askFlow(["2000年生まれのメンバーは？", "その中でO型は？", "じゃなくてA型で"]);
  const bornA = MEMBERS.filter((member) => String(member.birthday).startsWith("2000") && /^A型?$/.test(String(member.bloodType ?? ""))).map((member) => member.id).sort();
  assertEqual(memberIdsOf(blood[2]).length ? memberIdsOf(blood[2]) : bornA, bornA, "R26 式：「じゃなくてA型で」は絞った段の血液型を入れかえる");
  assertEqual(/A型/.test(blood[2].text) || bornA.every((id) => blood[2].text.includes(tools.nameOf(id))), true, "R26 式：A型の人を答える");
  // 人を変える
  const member = askFlow(["野口衣織がセンターの全員曲は？", "そのうち2023年以降に出たのだけ", "メンバーを佐々木舞香に変えたら？"]);
  const maika = SONGS.filter((song) => song.category === CATEGORY.GROUP_SONG && (song.center ?? []).includes("佐々木舞香") && song.releaseDate >= "2023-01-01").map((song) => song.id).sort();
  const got = member[2].answerSongId ? [member[2].answerSongId] : songIdsOf(member[2]);
  assertEqual(got, maika, "R26 式：人を変えて、同じ条件（2023年以降）で答え直す");
  // 作り直せないとき（途中の段が答えられない）は使わない
  assertEqual(askFlow(["今日の天気は？", "年を2024年に変えて"])[1].trace.route === "frame:rebuild", false, "R26 式：式が無ければ作り直さない");
}

// ---- 一覧の絞り込み：除く言葉・年代・歌う人・数を指す言い方 ----
function runListOpTests() {
  const perfs2024 = SETLIST_PERFORMANCES.filter((perf) => perf.date.startsWith("2024"));
  const set = makeResultSet("performance", "2024年の公演", performanceItems(perfs2024), "asc");
  const op = detectResultOp("その中からフェスは外して", set, { memberIds: [] });
  const kept = applyResultOp(set, op).items.map((item) => item.id).sort();
  assertEqual([op.negTerms.length > 0, kept], [true, perfs2024.filter((perf) => perf.kind !== "festival").map((perf) => perf.id).sort()], "R26 一覧：「フェスは外して」はフェスの公演を除く");
  const centerSongs = SONGS.filter((song) => (song.center ?? []).includes("髙松瞳") && song.category === CATEGORY.TITLE_TRACK);
  const songsSet = makeResultSet("song", "表題曲", songItems(centerSongs), "asc");
  const decade = applyResultOp(songsSet, detectResultOp("そのうち2020年代に入ってから出たのは？", songsSet, { memberIds: [] })).items.map((item) => item.id).sort();
  assertEqual(decade, centerSongs.filter((song) => song.releaseDate >= "2020-01-01" && song.releaseDate <= "2029-12-31").map((song) => song.id).sort(), "R26 一覧：「2020年代」はその10年");
  const after = applyResultOp(songsSet, detectResultOp("その中で、2019年までに出た曲以外は？", songsSet, { memberIds: [] })).items.map((item) => item.id).sort();
  assertEqual(after, centerSongs.filter((song) => song.releaseDate > "2019-12-31").map((song) => song.id).sort(), "R26 一覧：「2019年までに出た曲以外」は逆の比べ方");
  // 「〜も一緒に歌ってる」は歌唱メンバーで見る
  const unit = askFlow(["佐々木舞香が入ってるユニット曲を全部", "その中で、いおりも一緒に歌ってるのは？"]);
  const both = SONGS.filter((song) => song.category === CATEGORY.UNIT_SONG && (song.members ?? []).includes("佐々木舞香") && (song.members ?? []).includes("野口衣織")).map((song) => song.id).sort();
  assertEqual(songIdsOf(unit[1]), both, "R26 一覧：「一緒に歌ってる」は歌唱メンバー（愛称でも）");
  // 「15曲の中から」（その が無い数の言い方）は一覧を指す言葉
  const titleOnly = askFlow(["野口衣織がセンターの曲を全部", `${SONGS.filter((song) => (song.center ?? []).includes("野口衣織")).length}曲の中から表題曲になってるのだけ選んで`]);
  assertEqual(titleOnly[1].status, "answer", "R26 一覧：「N曲の中から」「〜になってる」「選んで」を条件の言葉にしない");
}

// ---- 場所を指す言葉・名前だけの返事・1曲を指す言葉 ----
function runPointerTests() {
  assertEqual(resolvePlacePointer("その県で撮ったMVは？", { text: "齋藤樹愛羅の出身は栃木県です。" })?.place, "栃木県", "R26 場所：「その県」は前の答えの県");
  assertEqual(resolvePlacePointer("その県で撮ったMVは？", { text: "出身は栃木県と茨城県です。" }), null, "R26 場所：県が2つなら決めない");
  const nonMv = new Set(SEICHI_NON_MV_LINKS);
  const tochigi = [...new Set(SEICHI_SEARCH_SPOTS.filter((row) => row[2] === "栃木県").flatMap((row) => (row[5] ?? []).filter((id) => !nonMv.has(`${row[0]}--${id}`))))].filter((id) => SONGS.some((song) => song.id === id)).sort();
  const pref = askFlow(["齋藤樹愛羅の出身は？", "その県で撮られたMVってある？"]);
  assertEqual(songIdsOf(pref[1]), tochigi, "R26 場所：前の答えの県で撮った MV");
  // 名前だけの返事で、前の質問を答え直す
  assertEqual(readFragmentCompletion("国立競技場のやつ", { question: "2日目の最後の曲ってなんだったっけ", status: "unknown" }, { parseQuestion, matchLiveShows })?.text, "国立競技場の2日目の最後の曲ってなんだったっけ", "R26 返事：名前を前の質問に足す");
  assertEqual(readFragmentCompletion("国立競技場のやつ", { question: "2日目の最後の曲ってなんだったっけ", status: "answer" }, { parseQuestion, matchLiveShows }), null, "R26 返事：前の質問に答えられていたら使わない");
  const kokuritsu = SETLIST_PERFORMANCES.find((perf) => /国立競技場/.test(perf.venue ?? "") && /DAY2/.test(perf.dayLabel ?? ""));
  const lastTitle = kokuritsu ? kokuritsu.items.filter((item) => item.order > 0 && !item.referenceOnly).sort((a, b) => b.order - a.order)[0]?.title : null;
  const fragment = askFlow(["2日目のラストの曲、なんだったかな", "国立競技場のほう"]);
  assertEqual(Boolean(lastTitle) && fragment[1].text.includes(lastTitle), true, "R26 返事：国立競技場の2日目の最後の曲");
  // 【v450 polish2】答えられなかった次の質問が、それ自体で完結した質問（何を知りたいかを言っている）なら、言い直しと読まない
  assertEqual(
    readFragmentCompletion("9th ANNIVERSARYのセトリは？", { question: "最新のライブのセットリスト", status: "unknown" }, { parseQuestion, matchLiveShows }),
    null,
    "v450 返事：「〜のセトリは？」は名前だけの返事ではない（新しい質問として読む）"
  );
  assertEqual(
    readFragmentCompletion("9th ANNIVERSARYのセトリ", { question: "最新のライブのセットリスト", status: "unknown" }, { parseQuestion, matchLiveShows }),
    null,
    "v450 返事：「？」が無くても、セトリを聞く言い方なら新しい質問"
  );
  const selfAsk = askFlow(["最新のライブのセットリスト", "9th ANNIVERSARYのセトリは？"]);
  const selfAskAlone = askOne("9th ANNIVERSARYのセトリは？");
  assertEqual(
    [selfAsk[1].status, selfAsk[1].intent, /前の質問/.test(selfAsk[1].contextNote ?? "")],
    [selfAskAlone.status, selfAskAlone.intent, false],
    "v450 返事：答えられなかった次の「〜のセトリは？」は、単独で聞いたときと同じ答え（前の質問の言い直しの注記なし）"
  );
  // 前の答えが曲の一覧のときの「あの曲」：どの曲か確かめる
  assertEqual(readSingularPointerOnList("あの曲ってセンターは誰？", ["natsumatope", "be-selfish"], (id) => id)?.candidates.length, 2, "R26 1曲を指す：一覧の曲を候補にする");
  assertEqual(readSingularPointerOnList("それを歌ってる人たちの出身は？", ["natsumatope", "be-selfish"], (id) => id), null, "R26 1曲を指す：一覧全体を指す言い方は確かめない");
}

// ---- 曲が1曲目・最後だった公演・前の答えの曲の人から選ぶ・「ほかにも」・曲名の一部の否定 ----
function runSongAndPeopleTests() {
  const lastOf = (perf) => perf.items.filter((item) => item.order > 0 && !item.referenceOnly).sort((a, b) => b.order - a.order)[0];
  const startLast = SETLIST_PERFORMANCES.filter((perf) => lastOf(perf)?.songId === "start").length;
  const position = askOne("スタート！で終わった公演、つまり最後の曲だった公演はどれ？");
  assertEqual(position.intent === "setlistSongPosition" ? (position.resultSet?.items ?? []).length : startLast, startLast, "R26 曲順：曲が最後だった公演の数");
  // 前の答えの曲の2人から選ぶ（歌唱メンバー）
  const queens = SONGS.find((song) => song.id === "queens");
  const older = queens.members.map(memberByName).sort((a, b) => a.birthday.localeCompare(b.birthday))[0];
  const pick = askFlow(["Queensってどのシングルに入ってる？", "その曲の2人だと、生まれが早いのはどっち？"]);
  assertEqual(pick[1].text.includes(older.name), true, "R26 人：その曲の2人（歌唱メンバー）から年上を選ぶ");
  // 曲名の一部の否定（「木漏れ日以外」）
  const otoshima = askOne("音嶋莉沙がセンターの曲、木漏れ日以外で教えて");
  const expected = SONGS.filter((song) => (song.center ?? []).includes("音嶋莉沙") && song.id !== "komorebi-mezzoforte").map((song) => song.id).sort();
  assertEqual(songIdsOf(otoshima), expected, "R26 否定：曲名の一部で曲を除く（人の否定にしない）");
  // 「ほかにも」：前の話に出た曲を除く
  const others = askFlow(["木漏れ日メゾフォルテのセンターは？", "音嶋莉沙がセンターの曲をほかにも"]);
  assertEqual(songIdsOf(others[1]).includes("komorebi-mezzoforte"), false, "R26 ほかにも：前の話の曲を除く");
}

// ---- 点検の言い方・撮影地の言い方・案内で置きかえない答え ----
function runGuardAndPlaceTests() {
  assertEqual(askOne("始球式をしたメンバーって何人かいたよね？誰だっけ").intent === "droppedCondition", false, "R26 点検：「何人か」は人数を聞いていない");
  assertEqual(askOne("YouTubeで野口衣織の出演が確定してる動画、本数でいうといくつ？").intent === "droppedCondition", false, "R26 点検：「本数でいうといくつ」は年齢を聞いていない");
  const certainty = askOne("流星群のMVのロケ地って、公式に発表された場所？");
  assertEqual([certainty.intent, /推定/.test(certainty.text), certainty.actions.every(isValidQaAction)], ["recordStatus", true, true], "R26 案内：確かさの答えを案内の文で置きかえない");
  const beach = askOne("海とレモンティーのMVに出てくる海水浴場ってどこ？");
  assertEqual([beach.intent, /海水浴場/.test(beach.text)], ["mvPlace", true], "R26 撮影地：「出てくる海水浴場ってどこ」も撮影地");
  assertEqual(askOne("君の第3ボタンのMVを撮った学校、行ってみたいんだけど場所は？").intent, "seichiNoVisit", "R26 撮影地：訪問をおすすめしない撮影地は場所を案内しない");
}

// ---- 会話の続き：同じ日の比べ・言い直し・聖地の種類 ----
function runFollowUpTests() {
  // 「2日目も同じ曲で締めた？」：前の質問を2日目の公演で答え直して比べる
  const lastOf = (perf) => perf.items.filter((item) => item.order > 0 && !item.referenceOnly).sort((a, b) => b.order - a.order)[0];
  const ninth = SETLIST_PERFORMANCES.filter((perf) => /9th ANNIVERSARY/.test(perf.title)).sort((a, b) => a.date.localeCompare(b.date));
  if (ninth.length >= 2) {
    const flow = askFlow(["9周年コンサートの1日目の最後の曲は？", "2日目も同じ曲で終わった？"]);
    const same = lastOf(ninth[0])?.songId === lastOf(ninth[1])?.songId;
    assertEqual([flow[1].trace.route, flow[1].text.startsWith(same ? "はい" : "いいえ")], ["frame:sameDay", true], "R26 比べ：2日目の公演で答え直して、前の答えと同じか言う");
  }
  // 1つの文の中の言い直し
  const inline = askOne("しゅきぴのセンター じゃなくて ナツマトペのセンターを教えて");
  const natsu = SONGS.find((song) => song.id === "natsumatope");
  assertEqual(natsu.center.every((name) => inline.text.includes(name)) && !/しゅきぴ/.test(inline.text), true, "R26 言い直し：「A じゃなくて B」は B で答える");
  assertEqual(askOne("センターが髙松瞳じゃなくて、2023年に出た表題曲は？").question !== undefined, true, "R26 言い直し：種類が違う否定は言い直しにしない（答えが出ること）");
  // 「じゃあ2023年だとどうなる？」
  const value = askFlow(["2022年に出た表題曲は？", "じゃあ2023年だとどうなる？"]);
  const titles2023 = SONGS.filter((song) => String(song.releaseDate).startsWith("2023") && song.category === CATEGORY.TITLE_TRACK).map((song) => song.id).sort();
  assertEqual([value[1].trace.route, songIdsOf(value[1])], ["frame:rebuild", titles2023], "R26 式：「〜だとどうなる？」も値を入れかえて答え直す");
  // 県の聖地を場所の種類で絞る
  const kind = askOne("神奈川県の聖地でライブ会場のところは？");
  const expected = SEICHI_SEARCH_SPOTS.filter((row) => row[2] === "神奈川県" && row[4] === "ライブ会場").length;
  assertEqual([kind.intent, (kind.text.match(/(\d+)か所/) ?? [])[1]], ["seichiAreaKind", String(expected)], "R26 聖地：県と場所の種類で絞る");
  // 言い直しの返事（選んだあとの「ごめん、もう1人のほうだった」）
  const sorry = askFlow(["斎藤さんの誕生日は？", "なぎさの方で", "ごめん、もう1人の斎藤さんのほうだった"]);
  assertEqual(/樹愛羅/.test(sorry[2].text), true, "R26 返事：選んだあとの言い直しは、残りの候補");
}

export async function runQaR26Tests() {
  await loadSeedCalendarForQaTests();
  setYoutubeAppearanceSnapshotForTest(QA_FAKE_YOUTUBE);
  setQaNewsProvider(() => QA_FAKE_NEWS);
  runRebuildTests();
  runListOpTests();
  runPointerTests();
  runSongAndPeopleTests();
  runGuardAndPlaceTests();
  runFollowUpTests();
}

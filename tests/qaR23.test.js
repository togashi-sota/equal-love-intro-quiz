// 【2026-12-04新設・R23】質問AI：1つの文で続けて聞く質問（js/qaChain.js）・確かめる候補が同じ答えなら確かめない・話し言葉の言い方・
//   会話の中の一覧の操作（並べる・選び直す・回数で比べる）・MV の公開日と発売日の関係（js/qaMv.js）・歌っている関係の集合と公演の曲の集合（js/qaSetOps.js）・
//   2段の質問の言い方・前の答えの日と発売日の差 のテスト
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import { setQaNewsProvider } from "../js/qaNewsBridge.js";
import { setYoutubeAppearanceSnapshotForTest } from "../js/youtubeAppearanceData.js";
import { splitChainQuestion, chainAnchorOf } from "../js/qaChain.js";
import { canonicalizeQuestion } from "../js/qaFrame.js";
import { readMvRelation, filterSongsByMvRelation, mvPublishedAt } from "../js/qaMv.js";
import { readLiveSetOp, readMembershipSetOp } from "../js/qaSetOps.js";
import { SEICHI_MV_LEDGER } from "../js/data/seichiMvLedger.js";
import { SONGS } from "../js/data/songs.js";
import { loadSeedCalendarForQaTests } from "./qaNatural.test.js";
import { QA_FAKE_YOUTUBE, QA_FAKE_NEWS } from "./fixtures/qa/qaFakeSources.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-02";

function askFlow(questions) {
  const conversation = createQaConversation();
  return questions.map((question) => answerQuestion(question, { today: TODAY, conversation }));
}
// 画面と同じく、会話を持って1問だけ聞く
const askOne = (question) => askFlow([question])[0];
const textOf = (answer) => [answer.text, ...(answer.details ?? [])].join("\n");
const dateText = (iso) => {
  const [year, month, day] = iso.split("-").map(Number);
  return `${year}年${month}月${day}日`;
};

// ---- 1つの文で続けて聞く質問 ----
function runChainTests() {
  const chain = splitChainQuestion("9周年コンサート1日目の最後の曲、そのMVが公開された日は？");
  assertEqual(chain?.kind === "chain" && chain.head === "9周年コンサート1日目の最後の曲は？" && chain.tail.startsWith("その"), true, "R23 続けて聞く：「〜の曲、その〜」を2段に分ける");
  assertEqual(splitChainQuestion("絶アイのセンターだれ？あとその人どこ出身")?.tail, "その人どこ出身？", "R23 続けて聞く：「？あと〜」の2段目");
  assertEqual(splitChainQuestion("髙松瞳がセンターの表題曲で、2020年以降に出たものは？（Wセンターも含めて）"), null, "R23 続けて聞く：条件の付け足し（〜も含めて）は分けない");
  assertEqual(splitChainQuestion("5thシングルと6thシングルって、Billboardの初週の売上はどっちが上だった？"), null, "R23 続けて聞く：話題を先に言っただけの「〜って、」は分けない");
  assertEqual(splitChainQuestion("佐竹のん乃と齊藤なぎさ、グループを先に卒業したのは"), null, "R23 続けて聞く：「AとB、」（2つを並べた質問）は分けない");
  assertEqual(chainAnchorOf({ status: "answer", answerSongId: "love" })?.kind, "song", "R23 続けて聞く：1段目の答えが曲1つに決まる");
  assertEqual(chainAnchorOf({ status: "answer", answerMemberIds: ["oba-hana", "sasaki-maika"] }), null, "R23 続けて聞く：1段目が2人なら続けない");

  const mv = askOne("9周年コンサート1日目の最後の曲、そのMVが公開された日は？");
  const lastSong = SONGS.find((song) => mv.text.includes(`「${song.title}」`));
  // R29 から、この2段の質問は式（js/qaFormula.js）でも答える（そのときの答えの種類は mvDateFormula）
  assertEqual(mv.status === "answer" && ["mvPublished", "mvDateFormula"].includes(mv.intent) && Boolean(lastSong) && mv.text.includes(dateText(mvPublishedAt(lastSong.id))), true, "R23 続けて聞く：最後の曲の MV の公開日（発売日ではない）");
  const pair = askOne("ひとみんっていくつ？身長も");
  assertEqual(pair.status === "answer" && /\d+歳/.test(pair.text) && pair.text.includes("163"), true, "R23 続けて聞く：「〜いくつ？身長も」を2つとも答える");
  // 分けて答えたあとも会話は続く（次の「その人」は2段目の答えの人）
  const flow = askFlow(["絶アイのセンターだれ？あとその人どこ出身", "その人の血液型は？"]);
  assertEqual(flow[0].text.includes("愛知") && flow[1].status === "answer" && flow[1].text.includes("佐々木舞香"), true, "R23 続けて聞く：分けて答えたあとも、次の「その人」が指せる");
}

// ---- 確かめる候補が同じ答えなら確かめない／話し言葉 ----
function runCandidatesAndSpokenTests() {
  const budokan = askOne("武道館公演のオーラスの曲は何？");
  assertEqual(budokan.status === "answer" && budokan.text.includes("どれでも同じ"), true, "R23 候補：どの武道館公演でも最後の曲が同じなら、確かめずに答える");
  const differ = askOne("6周年コンサートの最後の曲は何だった？");
  assertEqual(differ.status, "candidates", "R23 候補：日によって最後の曲が違えば、今まで通り確かめる");
  const singer = askOne("6周年ライブで「わたし、魔法使い」を歌ったのは誰？");
  assertEqual(singer.status, "candidates", "R23 候補：日によって歌った人が違えば、同じ曲でも確かめる");

  assertEqual(canonicalizeQuestion("えーっと、ナツマトペのMVはいつ？")?.startsWith("ナツマトペ"), true, "R23 話し言葉：頭の言いよどみを外す");
  assertEqual(canonicalizeQuestion("國立のライブ1日目のアンコールさいご")?.includes("国立"), true, "R23 話し言葉：旧字（國）");
  assertEqual(canonicalizeQuestion("ライブじゃなくてテレビで、とくべチュ、してを最初に歌った番組は？")?.startsWith("テレビで"), true, "R23 話し言葉：「AじゃなくてB」は A を外す");
  assertEqual(canonicalizeQuestion("そっちじゃなくて1日目の方"), null, "R23 話し言葉：「そっちじゃなくて」（確かめた候補への返事）は変えない");
  const tallest = askOne("メンバーで一番背高いの誰？何センチ");
  assertEqual(tallest.status === "answer" && tallest.text.includes("髙松瞳") && tallest.text.includes("163"), true, "R23 話し言葉：助詞の抜け（一番背高いの誰）");
  const count = askOne("最近ファンになったんだけど今のメンバーって何人いるの");
  assertEqual(count.status === "answer" && count.text.includes("10人"), true, "R23 話し言葉：前置き（最近ファンになったんだけど）を外す");
  const founding = askOne("イコラブって何人でデビューしたの");
  assertEqual(founding.status === "answer" && founding.text.includes("12人"), true, "R23 言い換え：何人でデビュー → 結成時の人数");
  const sameYear = askOne("佐々木舞香と大場花菜は同い年らしいけど、先に生まれたのはどっち？");
  assertEqual(sameYear.status === "answer" && sameYear.text.includes("佐々木舞香"), true, "R23 言い換え：同じ年の前置きを外して年上を比べる");
  const saito = askOne("齋藤さんがセンターの曲を教えて");
  assertEqual(saito.status, "candidates", "R23 名字に「さん」だけの呼び方は、どちらの人かを確かめる");
}

// ---- 会話の中の一覧の操作 ----
function runListOpsTests() {
  const sorted = askFlow(["2023年に出た曲は何曲ある？", "そのうち全員曲は？", "さらに野口衣織がセンターのものに絞って", "その3曲をリリースが新しいほうから並べて"]);
  const last = sorted[3];
  assertEqual(last.status === "answer" && last.intent === "listSorted" && last.text.indexOf("狂想カタストロフィ") < last.text.indexOf("ラブクリエイト"), true, "R23 一覧：曲の一覧を発売日の新しい順に並べる");
  const younger = askFlow(["『仲直りシュークリーム』はWセンターだったと思うけど、2人は誰？", "その2人だとどっちが年上？", "年下のほうの出身地は？"]);
  assertEqual(younger[2].status === "answer" && younger[2].text.includes("髙松瞳") && younger[2].text.includes("東京"), true, "R23 一覧：比べた2人から、年下のほうを選び直す");
  const singers = askFlow(["7周年コンサートで2日目にだけ歌った曲は？", "その2曲のうち、ユニット曲に分類されるのはどっち？", "そのユニット曲を歌ってるメンバーは？"]);
  assertEqual(singers[2].status === "answer" && singers[2].intent === "songSingers", true, "R23 一覧：前の答えの曲を歌っている人をそのまま答える");
  const notList = askFlow(["東京で生まれたメンバーって誰？", "そのふたり、血液型はそれぞれ何型？", "誕生日が1月にあるメンバーって誰？"]);
  assertEqual(notList[1].status === "answer" && notList[1].text.includes("O型") && notList[2].status === "answer" && notList[2].intent !== "memberChoice", true, "R23 一覧：「そのふたり」は1人ずつ答え、指す言葉の無い次の質問は前の2人から選ばない");
  const negated = askFlow(["2017年にリリースされた曲はいくつある？", "その中で髙松瞳がセンターじゃない曲は？", "そのうち現役メンバーがセンターなのは？"]);
  assertEqual(negated[1].status === "answer" && negated[1].text.includes("2件") && negated[2].status === "answer" && negated[2].text.includes("記憶のどこかで"), true, "R23 一覧：「その中で〇〇がセンターじゃない」「そのうち現役メンバーがセンター」");
  const bothActive = askOne("ダブルセンターの表題曲で、センターの2人とも今も在籍しているのは？");
  assertEqual(bothActive.status === "answer" && bothActive.text.includes("劇薬中毒") && !bothActive.text.includes("CAMEO"), true, "R23 一覧：センターの2人とも今のメンバー");
  const tv = askFlow(["2024年に出たシングルの表題曲を教えて", "最初に言ったほうのセンターは？", "2曲のうち、テレビで多く歌ってるのはどっち？"]);
  assertEqual(tv[2].status === "answer" && tv[2].intent === "compareTwo", true, "R23 一覧：少し前の2曲をテレビで歌った回数で比べる");
  const ordinal = askFlow(["佐々木舞香が入ってるWセンターの表題曲は？", "上のほうのMVの公開日は？"]);
  assertEqual(ordinal[1].status === "answer" && ordinal[1].intent === "mvPublished" && ordinal[1].text.includes("ナツマトペ"), true, "R23 一覧：「上のほうの〜」（並びの位置）");
  const notOrdinal = askFlow(["東京出身のメンバーの誕生日は？", "話変わるけど、CAMEOのセンターは？", "さっきの東京出身の2人のうち、年下の方の身長は？"]);
  assertEqual(notOrdinal[2].text.includes("163"), true, "R23 一覧：「年下の方」の「下の方」は並びの位置ではない");
  const back = askFlow(["瀧脇笙古の趣味は？", "話は変わるけど、ROCK IN JAPAN 2026では何曲歌った？", "そういえばさっきの子は何県の出身なの？"]);
  assertEqual(back[2].status === "answer" && back[2].text.includes("神奈川"), true, "R23 一覧：話題を切り替えたあとの「さっきの子」");
}

// ---- MV の公開日と発売日 ----
function runMvRelationTests() {
  assertEqual(readMvRelation("発売日とMV公開日がまったく同じ日だった曲を全部")?.op, "same", "R23 MV：同じ日の言い方");
  assertEqual(readMvRelation("18thシングルの収録曲で、MVの公開が発売日よりあとになった曲")?.op, "after", "R23 MV：発売日よりあとの言い方");
  assertEqual(readMvRelation("MVが発売より前に公開されていて")?.op, "before", "R23 MV：発売より前の言い方");
  assertEqual(readMvRelation("表題曲の中で、MVが出てから発売されるまでの期間がいちばん長かったのは？")?.op, "maxGap", "R23 MV：一番長い間の言い方");
  // 台帳と曲のデータから計算した答えと一致する
  const same = filterSongsByMvRelation(SONGS.map((song) => song.id), { op: "same" });
  const expected = SONGS.filter((song) => song.releaseDate && mvPublishedAt(song.id) === song.releaseDate).map((song) => song.id).sort();
  assertEqual(same.items.map((row) => row.id).sort().join(","), expected.join(","), "R23 MV：発売日と公開日が同じ曲を台帳から選ぶ");
  const answer = askOne("発売日とMV公開日がまったく同じ日だった曲を全部");
  assertEqual(answer.status === "answer" && answer.intent === "mvRelation" && expected.every((id) => answer.text.includes(SONGS.find((song) => song.id === id).title)), true, "R23 MV：同じ日の曲を一覧で答える");
  const gap = askOne("ラブソングに襲われるは、MVが出てから発売まで何日あった？");
  assertEqual(gap.status === "answer" && gap.intent === "mvPublished" && /\d+日前/.test(gap.text), true, "R23 MV：MV から発売まで何日（あと何日として読まない）");
  const none = SEICHI_MV_LEDGER.find((entry) => entry.mv === "none");
  const noneSong = none ? SONGS.find((song) => song.id === none.songId) : null;
  if (noneSong) {
    assertEqual(askOne(`${noneSong.title}のミュージックビデオの公開日`).status, "notFound", "R23 MV：MV が無い曲の公開日は「無い」（答えにしない）");
    assertEqual(askOne(`${noneSong.title}のMVはある？`).status, "answer", "R23 MV：MV があるかだけを聞かれたら「ありません」と答える");
  }
  // MV の撮影地（台帳の注・聖地の索引）
  const overseas = askOne("Be SelfishのMVはどこで撮影された？");
  assertEqual(overseas.status === "answer" && overseas.intent === "mvPlace" && overseas.text.includes("海外"), true, "R23 MV：撮影地（海外で撮影された MV は台帳の注で）");
  const domestic = askOne("流星群のMVのロケ地は？");
  assertEqual(domestic.status === "answer" && domestic.text.includes("北海道"), true, "R23 MV：撮影地（聖地の索引の場所）");
  const others = askFlow(["Be SelfishのMVって海外で撮った？", "ほかに海外で撮影されたMVの曲は？"]);
  assertEqual(others[0].text.startsWith("はい") && others[1].status === "answer" && !others[1].text.split("のほかは")[1]?.includes("Be Selfish"), true, "R23 MV：海外で撮った？・ほかに海外で撮影された曲");
  // 発売日で答えてしまった答えを、MV の公開日で答え直す
  const flow = askFlow(["現メンバーで身長がいちばん小さいのは誰？", "その人が最初にセンターポジションに立った曲はどれ？", "それが入っているCDは、通算何作目のシングル？", "そのシングルの表題曲のMV公開日は？"]);
  assertEqual(flow[3].intent, "mvPublished", "R23 MV：「表題曲のMV公開日」を発売日で答えない");
}

// ---- 集合（歌っている関係・公演の曲） ----
function runSetOpsTests() {
  const diff = askOne("大場花菜は入っているけど佐々木舞香は入っていないユニット曲");
  assertEqual(diff.status === "answer" && diff.intent === "setOp" && diff.text.includes("ラブロケ") && !diff.text.includes("推しのいる世界"), true, "R23 集合：Aは入っていてBは入っていない曲");
  const neither = askOne("『24/7』にも『お姉さんじゃダメですか？』にも参加してないメンバーって誰？（卒業生も入れて）");
  assertEqual(neither.status === "answer" && neither.text.includes("佐竹のん乃"), true, "R23 集合：どちらにも入っていない人（卒業生も）");
  const both = askOne("ラブロケとBPM170の君へ、どっちのユニットにも入ってるのは？");
  assertEqual(both.status === "answer" && both.text.includes("瀧脇笙古") && !both.text.split("\n")[0].includes("音嶋莉沙"), true, "R23 集合：両方に入っている人（分けて聞いた答えは参考）");
  assertEqual((both.details ?? []).every((line) => line.startsWith("参考")), true, "R23 集合：分けて聞いた答えは「参考」として出す");
  assertEqual(readMembershipSetOp("齋藤樹愛羅か野口衣織、少なくともどちらかが歌っているユニット曲", { memberIdsIn: () => ["saito-kiara", "noguchi-iori"], surfaceOf: (raw, id) => (id === "saito-kiara" ? "齋藤樹愛羅" : "野口衣織"), nameOf: (id) => id })?.op, "or", "R23 集合：「少なくともどちらか」は和");
  assertEqual(readLiveSetOp("TIF2024でもLuckyFes'25でも歌った曲はどれ？")?.op, "and", "R23 公演：AでもBでも");
  assertEqual(readLiveSetOp("ROCK IN JAPAN 2026には入ってなくて、STARフェスのほうでだけ披露された曲を挙げて")?.values?.[0], "STARフェス", "R23 公演：Bには無くて Aだけ（A を先に）");
  const and = askOne("TIF2024でもLuckyFes'25でも歌った曲はどれ？");
  assertEqual(and.status === "answer" && and.intent === "setOp" && and.text.includes("絶対アイドル辞めないで"), true, "R23 公演：両方で歌った曲");
  const countMore = askOne("TIF2024とLuckyFes'25、＝LOVEが歌った曲の数が多かったのはどっちのフェス？");
  assertEqual(countMore.status === "answer" && countMore.text.startsWith("LuckyFes'25"), true, "R23 公演：曲数の比べ");
  const unit = askOne("2周年か3周年、どちらかのコンサートで歌われたユニット曲は？");
  assertEqual(unit.status === "answer" && unit.text.includes("ユニット曲") && unit.text.includes("虹の素"), true, "R23 公演：どちらかで歌った曲を、後ろの条件（ユニット曲）で絞る");
}

// ---- 2段の質問・日の差・予想を断る ----
function runHopAndDateTests() {
  const year = askOne("Kiara Tiara が出たのと同じ年にリリースされた表題曲を全部");
  assertEqual(year.status === "answer" && year.text.includes("2023年") && year.text.includes("ナツマトペ"), true, "R23 2段：〜が出たのと同じ年の表題曲");
  const venue = askOne("野口衣織が初めて表題曲のセンターになった年の、周年記念コンサートの会場は？");
  assertEqual(venue.status === "answer" && venue.text.includes("代々木"), true, "R23 2段：〜した年の周年記念コンサート");
  const releaseGap = askFlow(["5周年コンサートのオープニング曲は？", "その時点で、その曲の発売まで何日あった？"]);
  assertEqual(releaseGap[1].status === "answer" && releaseGap[1].text.includes("3日前"), true, "R23 日の差：前の答えの日と、話の曲の発売日");
  // 【2026-12-05 v438】ベストアーティスト 2026（11/28）の記録を公式の出演告知で足したので、2026 は答えられる。記録の無い年（2020）で「ほかの年の曲で答えない」を確かめる
  const has2026 = askOne("ベストアーティスト2026で＝LOVEが披露した曲名は？");
  assertEqual(has2026.status === "answer" && has2026.text.includes("恋、はじめました。"), true, "R23 番組の年：記録のある年はその年の曲で答える");
  const notYet = askOne("ベストアーティスト2020で＝LOVEが披露した曲名は？");
  assertEqual(notYet.status, "notFound", "R23 番組の年：聞かれた年の記録が無ければ、ほかの年の曲で答えない");
  assertEqual(askOne("東京ドームで新曲やるかな").status, "refuse", "R23 予想：これからの披露の予想は答えない");
  assertEqual(askOne("髙松瞳の好きな映画は？").status, "notFound", "R23 近い別の情報：好きな映画を、出演した映画で答えない");
  assertEqual(askOne("山本杏奈の好きな色は？").status, "notFound", "R23 近い別の情報：好きな色を、メンバーカラーで答えない");
  const announced = askOne("髙松瞳がセンター交代を発表した年に出たシングルを教えて");
  assertEqual(announced.status === "answer" && announced.text.includes("2022年"), true, "R23 2段：〜を発表した年（年表の出来事の年）");
  const compare = askOne("20枚目と21枚目のシングル、Billboard初週の枚数が多かったのは");
  assertEqual(compare.status === "answer" && compare.text.includes("恋、はじめました。"), true, "R23 比べる：シングルの番号2つをビルボード初週売上で");
}

function runSpeedTests() {
  const started = performance.now();
  ["9周年コンサート1日目の最後の曲、そのMVが公開された日は？", "武道館公演のオーラスの曲は何？", "発売日とMV公開日がまったく同じ日だった曲を全部", "TIF2024でもLuckyFes'25でも歌った曲はどれ？", "大場花菜は入っているけど佐々木舞香は入っていないユニット曲"].forEach(askOne);
  assertEqual(performance.now() - started < 3000, true, "R23 速さ：分けて答える質問 5問が 3 秒以内");
}

export async function runQaR23Tests() {
  console.log("\n=== 質問AI R23（続けて聞く質問・同じ答えの候補・話し言葉・一覧の操作・MV と発売日・集合・2段の質問） ===");
  await loadSeedCalendarForQaTests();
  setYoutubeAppearanceSnapshotForTest(QA_FAKE_YOUTUBE);
  setQaNewsProvider(() => QA_FAKE_NEWS);
  try {
    runChainTests();
    runCandidatesAndSpokenTests();
    runListOpsTests();
    runMvRelationTests();
    runSetOpsTests();
    runHopAndDateTests();
    runSpeedTests();
  } finally {
    setYoutubeAppearanceSnapshotForTest(null);
    setQaNewsProvider(null);
  }
}

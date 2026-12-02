// 【2026-12-03新設・R18】質問AI：会話の状態と確かめる流れ（js/qaDialog.js）・一覧の答えの仕上げ・順位の続き・
// 「2日目だけ」の曲・答えの構造（frame）と段ごとの記録（trace）のテスト。
//   未知の評価（第13集・第14集）と封をした最終の集（第2版）の記録は QA_R18_RECORDED に書く（一度だけ測った値。あとから書き換えない）。
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import { setQaNewsProvider } from "../js/qaNewsBridge.js";
import { setYoutubeAppearanceSnapshotForTest } from "../js/youtubeAppearanceData.js";
import { resolveClarifyReply, buildAnswerFrame } from "../js/qaDialog.js";
import { extractWorkNumber } from "../js/qaText.js";
import { loadSeedCalendarForQaTests } from "./qaNatural.test.js";
import { SONGS } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { CD_BONUS_WORKS } from "../js/data/cdBonus.js";
import { QA_FAKE_YOUTUBE, QA_FAKE_NEWS } from "./fixtures/qa/qaFakeSources.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-02";

function askFlow(questions) {
  const conversation = createQaConversation();
  return questions.map((question) => answerQuestion(question, { today: TODAY, conversation }));
}
const textOf = (answer) => [answer.text, ...(answer.details ?? [])].join("\n");

// ---- 確かめる流れ：確認 → 返事 → 元の質問の答え ----
function runClarifyTests() {
  // 順番で選ぶ・言い直し
  let answers = askFlow(["さいとうさんのソロ曲は？", "2番目", "違う、もう1人の方"]);
  assertEqual(answers[0].status, "candidates", "R18 確かめる：「さいとうさん」は2人いるので確かめる");
  assertEqual(answers[1].status === "answer" && textOf(answers[1]).includes("君だけの花道"), true, "R18 確かめる：「2番目」で2番目の候補（齊藤なぎさ）の、元の質問（ソロ曲）に答える");
  assertEqual(answers[2].status === "answer" && textOf(answers[2]).includes("Kiara Tiara"), true, "R18 確かめる：「違う、もう1人の方」で、選ばなかった候補（齋藤樹愛羅）の元の質問に答える");
  // 年で選ぶ・当てはまらない年はもう一度確かめる・言い直し
  answers = askFlow(["武道館のライブで最初に歌った曲は？", "去年の方", "2023年のほう", "違う、もう1つの方"]);
  assertEqual(answers[1].status, "candidates", "R18 確かめる：「去年の方」に当てはまる候補が無ければ、勝手に決めずにもう一度確かめる");
  assertEqual(answers[2].status === "answer" && answers[2].text.includes("この空がトリガー"), true, "R18 確かめる：「2023年のほう」で選び、元の質問（最初に歌った曲）をそのライブで答える");
  assertEqual(answers[3].status === "answer" && answers[3].text.includes("1曲目") && answers[3].text.includes("WINTER TOUR"), true, "R18 確かめる：言い直しで、もう1つのライブの元の質問に答える");
  // 比べ方で選ぶ・言い直し
  answers = askFlow(["ナツマトペのセンターは？", "その人の誕生日は？", "年上の方", "違う、もう1人"]);
  assertEqual(answers[2].text.includes("佐々木舞香") && answers[2].text.includes("1月21日"), true, "R18 確かめる：「年上の方」で年上の候補を選ぶ");
  assertEqual(answers[3].text.includes("野口衣織") && answers[3].text.includes("4月26日"), true, "R18 確かめる：「違う、もう1人」で、もう1人の誕生日に答える");
  // 両方
  answers = askFlow(["さいとうさんの誕生日は？", "両方"]);
  assertEqual(answers[1].status === "answer" && answers[1].text.includes("齋藤樹愛羅") && answers[1].text.includes("齊藤なぎさ"), true, "R18 確かめる：「両方」で、候補の全員の元の質問に答える");
  // 今もいる方・卒業した方
  answers = askFlow(["さいとうさんの誕生日っていつ？", "いまもいる方のさいとうさん", "いま何歳？", "卒業した方のさいとうさんは、いつ卒業した？"]);
  assertEqual(answers[1].text.includes("齋藤樹愛羅"), true, "R18 確かめる：「いまもいる方」で今のメンバーを選ぶ");
  assertEqual(answers[2].text.includes("齋藤樹愛羅") && answers[2].text.includes("22歳"), true, "R18 確かめる：選んだ人を、次の質問の話題にする");
  assertEqual(answers[3].text.includes("齊藤なぎさ") && answers[3].text.includes("2023年1月13日"), true, "R18 確かめる：質問の中の「卒業した方の」で、あいまいな名前を決める");
  // 返事ではない質問：確かめた候補を使わない
  const conversation = createQaConversation();
  answerQuestion("さいとうさんのソロ曲は？", { today: TODAY, conversation });
  assertEqual(resolveClarifyReply("野口衣織の誕生日は？", conversation, { today: TODAY }), null, "R18 確かめる：ふつうの質問は返事として読まない");
}

// ---- 一覧の答えの仕上げ・順位の続き・「2日目だけ」 ----
function runListTests() {
  const ask = (question) => answerQuestion(question, { today: TODAY });
  assertEqual(ask("野口衣織が初めてセンターを務めた表題曲は？").text.includes("Be Selfish"), true, "R18 一覧の仕上げ：「初めて」「表題曲」を一覧に当てる（野口衣織の初めての表題曲のセンター）");
  assertEqual(ask("表題曲で初めてセンターが2人になった曲は？").text.includes("CAMEO"), true, "R18 一覧の仕上げ：「初めて」で一番古いものを選ぶ");
  assertEqual(ask("国立競技場公演で2日目だけ歌われた曲は？").text.includes("笑顔のレシピ"), true, "R18 2日目だけ：ほかの日に歌っていない曲");
  assertEqual(ask("2番目に背が高いメンバーは？").text.includes("野口衣織"), true, "R18 順位：「2番目に背が高い」を CD の番号と取り違えない");
  assertEqual(extractWorkNumber("2番目のしんぐる"), 2, "R18 順位：「2番目のシングル」は CD の番号");
  assertEqual(extractWorkNumber("2番目にせがたかい"), null, "R18 順位：「2番目に〜」は CD の番号ではない");
  let answers = askFlow(["Billboardの初週売上が一番多かったシングルは？", "2番目は？", "その次は？"]);
  assertEqual(answers[1].text.includes("劇薬中毒") && answers[2].text.includes("ラブソングに襲われる"), true, "R18 順位の続き：「2番目は？」「その次は？」");
  answers = askFlow(["最年長のメンバーは？", "その次は？", "その人の出身地は？"]);
  assertEqual(answers[1].text.includes("山本杏奈") && answers[2].text.includes("広島県"), true, "R18 順位の続き：「その次は？」の人を、次の質問の話題にする");
  answers = askFlow(["山本杏奈が振付をした曲は？", "そのうち佐々木舞香のソロ曲は？"]);
  assertEqual(answers[1].text.includes("真夜中マーメイド"), true, "R18 一覧の絞り込み：「〜のソロ曲」を曲の条件（歌う人）で当てる（センターと取り違えない）");
  answers = askFlow(["ROCK IN JAPAN FESTIVAL 2026のセトリを教えて", "その中で21stシングルの曲は？"]);
  assertEqual(textOf(answers[1]).includes("恋、はじめました。"), true, "R18 一覧の絞り込み：「21stシングルの曲」を CD の条件で当てる");
  answers = askFlow(["大谷映美里の身長は？", "関東出身のメンバーは全部で何人？"]);
  assertEqual(answers[1].text.includes("6人"), true, "R18 話題の切り替え：メンバーの集まりを聞く質問に、前の人の話題を付けない");
  assertEqual(ask("卒業メンバーも含めて、メンバーカラーが青なのは誰？").text.includes("山本杏奈"), true, "R18 条件：「卒業メンバーも含めて」は卒業した人だけに絞らない");
  assertEqual(ask("フジテレビのSTARフェスで1曲目に歌った曲は？").text.includes("青春"), true, "R18 セトリ：「STARフェス」をテレビ番組「STAR」と取り違えない");
}

// ---- 答えの構造（frame）と段ごとの記録（trace） ----
function runFrameTests() {
  const answer = answerQuestion("木漏れ日メゾフォルテのセンターは？", { today: TODAY });
  assertEqual(Boolean(answer.trace?.route) && Boolean(answer.trace?.intent), true, "R18 段ごとの記録：どの段で答えたかを答えに付ける");
  const frame = buildAnswerFrame({ status: "answer", intent: "x", answerMemberIds: ["otoshima-risa"], resultSet: { type: "song", items: [{ id: "a" }] } }, TODAY);
  assertEqual(frame.kind === "members" && frame.ids[0] === "otoshima-risa" && frame.byKind.songs[0] === "a", true, "R18 答えの構造：答えの人を先に、一覧も種類ごとに残す");
  const conversation = createQaConversation();
  answerQuestion("さいとうさんのソロ曲は？", { today: TODAY, conversation });
  assertEqual(conversation.dialog.clarify?.original, "さいとうさんのソロ曲は？", "R18 会話の状態：確かめた元の質問を残す");
}

// ---- 全曲の発売の順番・初めての人の質問・メンバーと曲の基本（全員・全曲で点検） ----
function runCoverageTests() {
  const ask = (question) => answerQuestion(question, { today: TODAY });
  const fmt = (date) => { const [y, m, d] = date.split("-").map(Number); return `${y}年${m}月${d}日`; };
  const singles = CD_BONUS_WORKS.filter((work) => work.kind === "single" && work.releaseDate).sort((a, b) => a.releaseDate.localeCompare(b.releaseDate));
  const songs = SONGS.filter((song) => song.releaseDate && song.category !== "特別収録曲" && !/^Overture$/i.test(song.title));
  let dateOk = 0;
  let afterOk = 0;
  songs.forEach((song) => {
    if ([ask(`${song.title}っていつ出た？`).text, ...(ask(`${song.title}っていつ出た？`).details ?? [])].join("").includes(fmt(song.releaseDate))) dateOk += 1;
    const want = singles.find((work) => work.releaseDate === song.releaseDate) ?? singles.filter((work) => work.releaseDate < song.releaseDate).at(-1);
    if (!want || ask(`${song.title}って何枚目のシングルの後に出た？`).text.includes(want.title)) afterOk += 1;
  });
  assertEqual(dateOk, songs.length, `R18 全曲：「（曲）っていつ出た？」に最初に出た日で答える（${songs.length}曲）`);
  assertEqual(afterOk, songs.length, `R18 全曲：「（曲）って何枚目のシングルの後に出た？」に前の・同じ日のシングルで答える（${songs.length}曲）`);
  const naisho = ask("内緒バナシって何枚目のシングルの後に出た？").text;
  assertEqual(naisho.includes("18thシングル") && naisho.includes("19thシングル"), true, "R18 発売の順番：配信限定の曲の前後のシングル");
  assertEqual(ask("内緒バナシと呪って呪って、どっちが発売早い？").text.includes("呪って呪って"), true, "R18 発売の順番：2曲のどちらが先");
  assertEqual(ask("＝LOVEとウィークエンドシトロン、どっちが先に出た？").text.normalize("NFKC").includes("=LOVE」のほうが先"), true, "R18 発売の順番：曲名「＝LOVE」を曲として読む");
  // 初めての人の質問
  const glossary = ask("オンラインサイン会って何？");
  assertEqual(glossary.intent === "glossary" && glossary.details.some((line) => /公式の情報ではありません/.test(line)), true, "R18 初めての人：言葉の意味は、公式の情報ではないと書く");
  assertEqual(ask("初めてのライブで持っていくものは？").text.includes("本人確認書類"), true, "R18 初めての人：ライブの持ち物（ライブ初心者ガイド）");
  assertEqual(ask("ペンライトって何本いる？").text.includes("1本"), true, "R18 初めての人：ペンライトは何本");
  assertEqual(ask("恋、はじめました。のType-AとType-Bの違いは？").intent, "typeDifference", "R18 初めての人：CD の Type の違い");
  assertEqual(ask("大谷映美里がひとりで出てる動画は？").intent !== "liveBeginner", true, "R18 初めての人：「ひとりで出てる動画」を一人参加の質問と取り違えない");
  assertEqual(ask("その曲のセンターって？").intent !== "glossary", true, "R18 初めての人：「センターって？」だけでは言葉の意味にしない（前の話の続き）");
  // メンバーと曲の基本
  let centerOk = 0;
  const actives = MEMBERS.filter((member) => member.status === "active");
  actives.forEach((member) => { if (ask(`${member.name}がセンターの曲って何曲ある？`).text.includes(`${SONGS.filter((song) => (song.center ?? []).includes(member.name)).length}曲`)) centerOk += 1; });
  assertEqual(centerOk, actives.length, "R18 全員：「〇〇がセンターの曲って何曲ある？」（会場の「〜センター」と取り違えない）");
  assertEqual(ask("「ドライブ デート 都内」のセンターは？").status, "answer", "R18 曲名の中の「ライブ」をライブの条件にしない");
  assertEqual(ask("瞳ちゃんってどこ出身？").text.includes("東京都"), true, "R18 1文字の名前＋ちゃん（瞳ちゃん）");
}

// 【R18（その23）】テレビで歌った曲の数え方・CD の一覧の表題曲・CM の曲と人・アニメ・配信限定・0人の答え
function runCrossTests() {
  const ask = (question) => answerQuestion(question, { today: TODAY });
  const last = (questions) => askFlow(questions).at(-1);
  const most = ask("テレビでいちばん多く歌った曲は？");
  assertEqual(most.intent === "tvSongStats" && most.text.includes("回"), true, "R23 テレビでいちばん多く歌った曲（曲ごとに数える）");
  const once = ask("表題曲のうち、テレビで歌った記録（確認済み）がちょうど1回だけの曲は？");
  assertEqual(once.intent === "tvSongStats" && once.text.includes("The 5th") && !once.text.includes("呪って呪って"), true, "R23 表題曲・確認済みの放送だけ・ちょうど1回");
  assertEqual(ask("2024年にテレビで歌った曲を全部教えて").text.includes("呪って呪って"), true, "R23 その年にテレビで歌った曲の一覧（放送の年で数える）");
  const flow = last(["2025年に出たCDシングルは？", "その表題曲のセンターは？", "その表題曲の中で、テレビでいちばん多く歌われたのは？", "そのうち2026年に放送されたのは何回？"]);
  assertEqual(flow.intent === "resultCount" && /[0-9]+回/.test(flow.text), true, "R23 CD の一覧 → 表題曲ごと → 一覧の中でテレビの回数 → その曲の放送を年で数える");
  assertEqual(last(["2025年に出たCDシングルは？", "その表題曲のセンターは？"]).text.split("センターは").length - 1 >= 3, true, "R23 「その表題曲」：CD の一覧の表題曲ごとに答える");
  assertEqual(ask("阿部寛とCMで共演したメンバーの出身地は？").text.includes("愛知県"), true, "R23 CM の共演者（coStars）から人をたどる");
  assertEqual(ask("ソフトバンクのGalaxyのCMでアルパカ役をしたメンバーの血液型は？").contextNote.includes("佐々木舞香"), true, "R23 CM の説明の役から人をたどる");
  assertEqual(ask("ホットペッパービューティーのWebCMで流れてた曲は？").text.includes("超特急逃走中"), true, "R23 CM で使われた曲（説明の『』）");
  assertEqual(ask("ホットペッパービューティーのWebCMでBGMになった曲は、何枚目のシングルに入ってる？").text.includes("18"), true, "R23 CM の曲 → 何枚目のシングル");
  assertEqual(ask("『走り続けてよかったって。』に声で出ていたメンバーは？").text.includes("野口衣織"), true, "R23 題名に「。」がある作品の声優");
  assertEqual(last(["アイカツハッピーエンドのアニメは？", "話変わって、ホットペッパービューティーのWebCMで使われた曲は？", "さっきのアニメの放送が始まった日は？"]).text.includes("2018年10月8日"), true, "R23 「さっきのアニメ」：少し前の答えの『』の作品");
  assertEqual(ask("大谷映美里がセンターの配信限定シングルは？").text.includes("内緒バナシ"), true, "R23 配信限定シングル（CD の表題曲と分ける）");
  assertEqual(ask("ソロの配信限定シングルは？").text.includes("内緒バナシ"), false, "R23 配信限定シングル × ソロ（条件を落とさない）");
  assertEqual(ask("今月が誕生日のメンバーは何人？").status, "answer", "R23 「何人？」は0人でも答える");
  assertEqual(last(["瀧脇笙古の出身地は？", "同じ県の出身のメンバーはほかにいる？"]).status, "answer", "R23 同じ出身のメンバー：いなければ0人と答える");
  assertEqual(last(["舞台『けものフレンズ』でニホンオオカミを演じたのは誰？", "その人の出身地は？", "同じ東京都出身の現役メンバーはほかに誰がいる？"]).text.includes("髙松瞳と同じ"), true, "R23 「同じ東京都出身」：値を書いても、前の人を除く");
  // 【R18（その24）】
  assertEqual(ask("劇薬中毒の通常盤ってどのタイプですか").text.includes("Type-F"), true, "R24 曲の名前＋通常盤（その曲のシングル）");
  assertEqual(ask("恋、はじめました。のCDは何タイプ出てますか？").text.includes("6タイプ"), true, "R24 TYPE の数");
  assertEqual(ask("最新シングルで、映像がついてないCDだけのタイプはどれ？").text.includes("Type-E"), true, "R24 最新シングルの CD だけの TYPE");
  assertEqual(ask("アニメ『クラスの大嫌いな女子と結婚することになった。』のOPって＝LOVEの何て曲？").status, "answer", "R24 作品名の中の「結婚」を推測の質問にしない");
  assertEqual(ask("大谷映美里は結婚する？").status, "refuse", "R24 作品名でなければ、今まで通り推測の質問として断る");
  assertEqual(ask("アニメ『クラスの大嫌いな女子と結婚することになった。』のオープニング曲のセンターは？").text.includes("佐々木舞香"), true, "R24 アニメの主題歌 → その曲のセンター");
  assertEqual(ask("内緒バナシって何年に配信されたっけ").text.includes("2025年"), true, "R24 「配信された」も発売日の質問");
  assertEqual(ask("16枚目のシングルの次に出たシングルって何？").text.includes("絶対アイドル辞めないで"), true, "R24 番号で書いたシングルの次のシングル");
  assertEqual(ask("Be Selfishとナツマトペの間に出たCDシングルを教えてください").text.includes("この空がトリガー"), true, "R24 2曲の間に出たシングル");
  assertEqual(ask("とーきょードームいつ？").text.includes("2027年1月19日"), true, "R24 会場のかな書き");
  const dome = askFlow(["ドーム公演の開場って何時から？", "東京の方", "やっぱり名古屋の方を教えて", "名古屋の公演の正式な名前は？", "東京ドームまであとどれくらい？"]);
  assertEqual(dome[0].status === "candidates" && dome[1].text.includes("16:00") && dome[2].status === "notFound" && dome[3].text.includes("NAGOYA") && dome[4].text.includes("48日"), true, "R24 ドーム公演：確かめる → 場所で選ぶ → 「やっぱり」で言い直す → 候補の正式な名前 → あとどれくらい");
  assertEqual(ask("1月か2月生まれで、身長が160cm以上のメンバーは？").text.includes("髙松瞳"), true, "R24 「1月か2月生まれ」");
  assertEqual(ask("いて座のメンバーで、ソロ曲を持ってる人は？").text.includes("山本杏奈"), true, "R24 ソロ曲を持っている人（メンバーの条件）");
  assertEqual(ask("ソフトバンクのGalaxy ZのCMに出てるメンバーのうち、ソロ曲を持ってる人は？").text.includes("大谷映美里"), false, "R24 CM の人の中から、ソロ曲を持っている人");
  assertEqual(last(["プロ野球ニュースでMCをしてる2人は？", "その2人を年上の順に並べて", "一番上と一番下は何歳差？"]).intent, "ageGap", "R24 前の答えの人を並べる → 端の2人の年の差");
  assertEqual(ask("プロ野球ニュースでMCをしてる2人のうち、SASUKEに出たことがあるのは？").text.includes("瀧脇笙古"), true, "R24 2人のうち、記録に名前がある人（「ニュース」を公式の発表と読まない）");
  assertEqual(ask("劇薬中毒のセンター2人のうち、年下の方の出身地は？").text.includes("茨城県"), true, "R24 2人のうち年下の方 → その人のこと");
  assertEqual(ask("TVアニメ『シャインポスト』に出た2人のうち、年上の方がセンターの一番新しい曲は？").text.includes("劇薬中毒"), true, "R24 選んだあとに聞くことが続く");
  assertEqual(ask("結成した日から2周年記念コンサートまで何日？").text.includes("866日"), true, "R24 「〜から（ライブ）まで何日」");
  assertEqual(last(["劇薬中毒のType-Bに入ってるライブ映像って、どこの会場？", "その映像の1曲目は？", "その曲のセンターは？", "その人が始球式をした球団は？"]).details.join("").includes("日本ハム"), true, "R24 映像の会場 → 映像の1曲目 → センター → 始球式");
  assertEqual(last(["劇薬中毒のセンターは？", "その人が始球式をした球団は？"]).contextNote.includes("記録があるのは"), true, "R24 2人のうち記録があるのが1人だけなら、その人で答える");
  // 【R18（その25）】
  assertEqual(last(["横浜スタジアムのライブで最後に歌った曲って何？", "1日目のほう", "あ、違った、もう1日の方で"]).text.includes("DAY2"), true, "R25 「違った、もう1日の方」で言い直す");
  assertEqual(ask("髙松瞳がセンター交代を自分で発表したのはいつ？").text.includes("2022年4月29日"), true, "R25 年表の出来事の日付（新しいお知らせと分ける）");
  assertEqual(ask("初めての東京ドーム公演が発表されたライブの会場はどこ？").text.includes("国立競技場"), true, "R25 発表があったライブの会場");
  const kiara = askFlow(["『キアラ』って曲、何枚目のシングルだっけ？", "下の方"]);
  assertEqual(kiara[0].status === "candidates" && kiara[1].text.includes("13枚目"), true, "R25 「〜って曲」が2曲に当たれば確かめる → 順番で選ぶ");
  assertEqual(last(["＝LOVEのユニット曲って全部で何曲ある？", "そのうちソロ曲はどれ？", "その中で、今もグループにいるメンバーのソロ曲だけだと？", "そのうち配信限定のものは？", "それぞれの配信日は？"]).text.includes("2023年11月29日"), true, "R25 曲の数 → 絞る → 今のメンバー → 配信限定 → それぞれの配信日");
  assertEqual(last(["9周年コンサートDAY1のセトリ教えて", "その中で2026年に出た曲は？", "そのうちテレビで披露したことがある（確認済みの）曲は？", "テレビで歌った回数が多いのはどっち？"]).intent, "tvSongStats", "R25 2曲のうちテレビで歌った回数が多いのはどっち");
  assertEqual(last(["武道館でやったライブのセトリ教えて", "2023年の方", "その中でソロ曲はどれ？", "その3曲で一番新しく出たのは？", "それを歌ってる人の誕生日は？"]).text.includes("齋藤樹愛羅"), true, "R25 「その3曲で」→ 選んだ1曲を歌う人");
  assertEqual(last(["そのアニメで野口衣織は何の役？", "ちなみに18thシングルの表題曲のセンターは？"]).text.includes("佐々木舞香"), true, "R25 番号で書いた CD の質問に、前の人の話題を付けない");
  assertEqual(last(["佐々木舞香がセンターの曲を全部教えて", "その中で表題曲だけにして", "そこからWセンターの曲を除くと？"]).text.includes("6件"), true, "R25 一覧から Wセンターの曲を除く");
  assertEqual(ask("樹愛羅ちゃんのソロ曲って何枚目のシングルに入ってる？").text.includes("13枚目"), true, "R25 条件の曲が1曲なら、その曲の何枚目");
  // 【R18（その26）】
  assertEqual(ask("6周年のDAY1で、野口衣織のソロ曲を代わりに歌ったのは誰？").text.includes("佐々木舞香"), true, "R26 ソロ曲を代わりに歌った人（曲順の注記）");
  const cover = askFlow(["髙松瞳のソロ曲は？", "さっきのソロ曲、ライブで別のメンバーが歌ったことある？", "それはいつのライブ？"]);
  assertEqual(cover[1].text.includes("佐々木舞香") && cover[2].text.includes("2025年11月16日"), true, "R26 さっきのソロ曲 → ほかのメンバーが歌った → それはいつのライブ");
  assertEqual(last(["海とレモンティーのセンターは？", "2025年のFNS歌謡祭では何歌ったの？", "その曲のセンターは？", "最初に聞いた曲のセンターの人は、出身どこ？"]).text.includes("埼玉県"), true, "R26 「最初に聞いた曲」のセンターの人の出身");
  assertEqual(ask("プロ野球ニュースのMCって誰がやってる？").intent, "memberReference", "R26 「〜のMCって誰がやってる？」は人を答える");
  const encore = askFlow(["国立競技場のライブ、アンコールで何歌った？", "2日目", "その中で最初に歌った曲のセンターは？", "その人の誕生日は？", "あと何日？"]);
  assertEqual(encore[0].status === "candidates" && encore[2].text.includes("だからとて") && encore[4].text.includes("145日"), true, "R26 日によって違うアンコールは確かめる → 選ぶ → 最初の曲のセンター → 誕生日 → あと何日");
  assertEqual(last(["2024年のライブ教えて", "その中で横浜のやつは？", "2日目は？", "最後に歌った曲は？"]).intent !== "resultPick", true, "R26 一覧を指さない「最後に歌った曲は？」は曲順の質問のまま");
  // 【R18（その27）】
  assertEqual(ask("みりにゃのアパレルブランドなんだっけ").text.includes("Rosé Muse"), true, "R27 本人のアパレルブランド（モデルをしたブランドと分ける）");
  assertEqual(last(["大谷映美里がプロデュースしてるカラコンのブランド名は？", "それっていつ発売開始？"]).text.includes("2023年8月31日"), true, "R27 カラコンのブランド → いつから");
  assertEqual(ask("いおりのそろ曲なに").text.includes("拝啓 貴方様"), true, "R27 「そろ曲」のかな書き");
  assertEqual(last(["現役メンバーを年上の順に並べて", "その中で2000年生まれだけにして", "そのうちA型は？", "その2人で背が高いのはどっち？"]).text.includes("大場花菜"), true, "R27 人の一覧から背が高い方を選ぶ");
  assertEqual(last(["＝LOVEのデビュー日っていつ？", "その日って何曜日だった？"]).text.includes("水曜日"), true, "R27 デビュー日 → その日の曜日");
  assertEqual(last(["髙松瞳が始球式をしたのはいつ？", "そのときの球場はどこ？"]).text.includes("エスコンフィールド"), true, "R27 始球式 → 球場");
  assertEqual(last(["瀧脇笙古のフルマラソンの自己ベストって？", "それはどの大会の記録？"]).text.includes("東京マラソン2023"), true, "R27 記録 → どの大会");
  assertEqual(last(["舞台『フルーツバスケット 2nd season』に出たメンバーは？", "その人の役名は？"]).text.includes("草摩依鈴"), true, "R27 舞台の出演者 → その人の役名");
  assertEqual(last(["TVアニメ『シャインポスト』に出てたイコラブのメンバーは？", "そのうち劇中で歌も担当したのは誰？"]).text.includes("齋藤樹愛羅"), true, "R27 作品の出演者のうち、説明に歌の担当がある人");
  // 【R18（その28）】
  assertEqual(last(["ラブソングに襲われるに入ってるユニット曲は？", "それを歌ってるのは誰？"]).text.includes("齋藤樹愛羅・野口衣織"), true, "R28 表題曲の名前で CD のユニット曲 → それを歌ってるのは誰");
  assertEqual(ask("山本杏奈が生まれた日って何曜日？").text.includes("日曜日"), true, "R28 生まれた日の曜日");
  assertEqual(ask("現役メンバーで一番若いのは誰？何歳？").text.includes("22歳"), true, "R28 一番若い人と年齢");
  assertEqual(ask("イコラブ今なんにん？").text.includes("10人"), true, "R28 「なんにん」のかな書き");
  assertEqual(ask("9周年コンサート1日目のセトリって、Overtureを除くと何曲？").text.includes("26曲"), true, "R28 セトリの曲数（Overture を除く）");
  const solo = askFlow(["2021年に発売された曲は、Overtureを除くと何曲ある？", "そのうちユニット曲は？", "ソロ曲は除いて"]);
  assertEqual(solo[0].text.includes("16曲") && solo[2].text.includes("3件"), true, "R28 名前の曲を除く → ユニット曲 → ソロ曲は除いて");
  // 【R18（その29）】
  assertEqual(ask("国立競技場の2日間で、どっちの日もアンコールで歌われた曲は？").intent, "setlistSectionCommon", "R29 2日ともアンコールで歌われた曲（確かめずに答える）");
  assertEqual(ask("国立競技場の2日目、アンコールはWアンコールも入れて何曲歌った？").text.includes("6曲"), true, "R29 アンコール＋Wアンコールの曲数");
  assertEqual(last(["国立競技場のライブって何日間やった？", "2日目のWアンコールの曲は？"]).text.includes("スタート"), true, "R29 何日間 → 2日目のWアンコール");
  assertEqual(last(["佐々木舞香の誕生日っていつ？", "同じ月生まれのメンバーは他にいる？"]).text.includes("髙松瞳"), true, "R29 同じ月生まれ");
  assertEqual(ask("海とレモンティーのセンターが就任した観光大使は？").text.includes("さいたま観光大使"), true, "R29 曲のセンター → その人の大使");
  assertEqual(last(["齋藤樹愛羅の出身地は？", "その県の大使もやってるって本当？何て名前？"]).text.includes("とちぎ未来大使"), true, "R29 その県の大使");
  const green = askFlow(["宝物はグリーンって誰のソロ曲？", "その曲を初めて歌ったのはどのライブ？", "その会場は？", "そのソロコンサートの映像って、どのCDに入ってる？", "そのシングルの表題曲のセンターは？"]);
  assertEqual(green[1].text.includes("ソロコンサート") && green[2].text.includes("品川ステラボール") && green[4].text.includes("齋藤樹愛羅"), true, "R29 曲の説明の初披露 → 会場 → 映像の CD → 表題曲のセンター");
  // 【R18（その30）】
  assertEqual(ask("20thシングルの発売日っていつだった？").intent, "releaseDate", "R30 番号の CD の発売日（予定の検索にしない）");
  assertEqual(ask("齊藤なぎさが卒業した日は何曜日？").text.includes("金曜日"), true, "R30 答えの日付の曜日を書き足す");
  assertEqual(ask("2025年に発売されたCDシングルを教えて（配信限定は入れないで）").intent, "worksInYear", "R30 「配信限定は入れないで」を配信限定の質問にしない");
  assertEqual(ask("2025年に出た作品を、配信限定も含めて全部教えて").text.includes("3作"), true, "R30 配信限定も含めた作品");
  assertEqual(ask("Wセンターの表題曲はどれ？（センターが全員の曲は除く）").text.includes("3曲"), true, "R30 センターが「全員」の曲を除く");
  assertEqual(ask("2024年に音楽番組で披露した曲は？（確認済みのものだけ）").intent, "tvSongStats", "R30 括弧の注記がある聞き方");
  assertEqual(ask("山本杏奈が生まれた県は？").text.includes("広島県"), true, "R30 「生まれた県」は出身地で答える（注意を書く）");
  assertEqual(ask("現役メンバーで、誕生日が1月から6月の人は？").text.includes("5人"), true, "R30 誕生日の月の範囲");
  assertEqual(ask("ペンライトの色が白と紫なのは誰？").text.includes("大谷映美里"), true, "R30 ペンライトの色を2つとも");
  // 【R18（その31）】
  assertEqual(last(["6周年コンサートDAY2の最後の曲は？", "その曲のセンターは？"]).text.includes("髙松瞳"), true, "R31 曲「＝LOVE」を「その曲」で指す（グループ名と取り違えない）");
  assertEqual(last(["国立競技場ライブのアンコール1曲目は？", "最初の方", "そのライブの公演中に開催が発表された公演は？"]).intent, "showAnnouncements", "R31 そのライブで発表されたこと");
  assertEqual(last(["その東京ドーム公演はいつ？", "初日まであと何日？"]).text.includes("48日"), true, "R31 「初日まであと何日？」");
  const domeDays = askFlow(["ドーム公演の日程を教えて", "東京の方まであと何日？", "ところで大場花菜の誕生日は？", "さっきの名古屋の公演まではあと何日？"]);
  assertEqual(domeDays[1].text.includes("48日") && domeDays[3].text.includes("84日"), true, "R31 確かめた候補を場所で選んで別の聞き方 → さっきの名古屋の公演");
  assertEqual(last(["ソフトバンクのCMに出たのは？", "その中でGalaxyのCMで通訳の役だったのは？"]).text.includes("野口衣織"), true, "R31 CM の出演者から説明の役で選ぶ");
  assertEqual(ask("夏名残サマーチューンが入ってるシングルの表題曲は？").text.includes("恋、はじめました。"), true, "R31 曲が入っている CD の表題曲");
  // 【R18（その32）】
  assertEqual(ask("TVアニメ「走り続けてよかったって。」のエンディング曲のセンターは誰？").text.includes("髙松瞳"), true, "R32 アニメの主題歌のセンター（主題歌の一覧で答えない）");
  assertEqual(ask("Timeless Talesの代々木2日目、ダブルアンコールの曲は？").text.includes("とくべチュ"), true, "R32 ライブの名前の言葉で絞らず、会場の言葉で公演を選ぶ");
  assertEqual(ask("国立競技場ライブの2日目から今日で何日たった？").text.includes("164日"), true, "R32 ライブのその日から今日まで");
  // 【R18（その33）】
  assertEqual(last(["佐々木舞香が出たマクドナルドのCMを教えて", "その中で堺雅人と共演したのは？"]).text.includes("サムライマック"), true, "R33 CM の一覧から共演者で選ぶ");
  assertEqual(ask("≠MEの鈴木瞳美とCMで共演したメンバーの出身地は？").text.includes("愛知県"), true, "R33 グループ名つきの共演者");
  assertEqual(ask("マクドナルドの「月見パイもち子」の声をやったメンバーのメンバーカラーは？").text.includes("薄ピンク"), true, "R33 キャラクターの声（CM の説明の CV）");
  assertEqual(ask("ファンネームが「もちごころ」なのはどのメンバー？").text.includes("佐々木舞香"), true, "R33 ファンの呼び方から人");
  assertEqual(ask("「劇薬中毒」のMVって今何回再生されてる？").status, "notFound", "R33 再生回数は登録していない（曲の紹介で答えない）");
  assertEqual(ask("イコラブが初めてテレビの音楽番組に出た日は？").text.includes("2017年8月29日"), true, "R33 初めての音楽番組の出演");
  assertEqual(ask("マクドナルドの全員出演のCMで替え歌になった曲は、いつ発売された？").text.includes("2025年10月8日"), true, "R33 全員出演の CM の曲 → 発売日");
  assertEqual(ask("6周年コンサートの1日目で初披露された曲の、センターの出身地は？").text.includes("栃木県"), true, "R33 ライブで初披露された曲 → センター → 出身");
  assertEqual(ask("FNS歌謡祭で中島健人とコラボした曲の、もともとのセンターは？").text.includes("佐々木舞香"), true, "R33 番組でコラボした曲 → センター");
  assertEqual(ask("ヒロインの曲ってどのシングルに入ってる？").status, "candidates", "R33 「」の無い名前の一部でも、2曲なら確かめる");
  // 【R18（その34）】
  assertEqual(ask("斎藤さんがセンターの表題曲は？").status, "candidates", "R34 どちらの人の字でもない「斎藤さん」は確かめる（「齋藤」「齊藤」はその人）");
  assertEqual(ask("齋藤樹愛羅の誕生日は？").status, "answer", "R34 名前まであれば確かめない");
  assertEqual(last(["「ラストノートしか知らない」のセンターは？", "その曲を初めて披露したのはいつ？", "そのライブで「拝啓 貴方様」を歌ったのは？"]).text.includes("佐々木舞香"), true, "R34 初めて披露した公演に決めて「そのライブで〜を歌ったのは」");
  // 【R18（その35）】
  assertEqual(last(["有明アリーナのライブの1曲目は？", "2番目の方", "じゃあ、アリーナツアー2024のファイナルの会場は？"]).text.includes("2024"), true, "R35 年の違うライブの名前を書いたら、選んでいたライブの続きにしない");
  assertEqual(last(["「超特急逃走中」のセンターは？", "その曲がBGMに使われたCMは？"]).text.includes("ホットペッパービューティー"), true, "R35 曲が使われた CM");
  assertEqual(last(["2026年にグループで出たテレビCMは？", "そのCMで共演したキャラクターは？"]).text.includes("マイナちゃん"), true, "R35 CM で共演したキャラクター（説明の「と共演」）");
  const dig = askFlow(["2025年に出たCDシングルは？", "配信限定も含めると？", "その中でセンターが大谷映美里の曲は？"]);
  assertEqual(dig[1].text.includes("3作") && dig[2].text.includes("内緒バナシ"), true, "R35 条件を足して聞き直す → 作品の一覧の中でセンター");
  assertEqual(last(["髙松瞳がセンターの表題曲は？", "そのうち2019年以降のものは？", "アルバムの曲は除いて"]).text.includes("4件"), true, "R35 アルバムの曲を除く");
  // 【R18（その36）】
  assertEqual(last(["佐々木舞香が参加しているユニット曲は？", "そのうち野口衣織も参加しているのは？", "その中で2人だけで歌う曲は？"]).text.includes("虹の素"), true, "R36 一覧から2人だけで歌う曲（これから歌う曲の質問と取り違えない）");
  assertEqual(ask("紅白で歌う曲は何？").status !== "answer" || !ask("紅白で歌う曲は何？").text.includes("予定は"), true, "R36 「紅白で歌う曲」は、これから歌う曲の質問のまま");
  assertEqual(last(["モラトリアムが初披露されたのはいつ？", "その日、モラトリアムは何曲目だった？", "その1つ前に歌った曲は？"]).intent, "setlistNeighbor", "R36 曲順の1つ前の曲");
  assertEqual(ask("2026年にバラエティや情報番組（単発の出演）に一番たくさん出てるメンバーは？").intent, "varietyRank", "R36 テレビ出演（バラエティ）の回数を人ごとに数える");
  assertEqual(ask("会場でグッズの交換（トレード）ってしていいの？").text.includes("禁止"), true, "R36 グッズのトレード（ライブ初心者ガイド）");
}

export async function runQaR18Tests() {
  console.log("\n=== 質問AI R18（会話の状態・確かめる流れ・一覧の仕上げ・順位の続き） ===");
  await loadSeedCalendarForQaTests();
  setYoutubeAppearanceSnapshotForTest(QA_FAKE_YOUTUBE);
  setQaNewsProvider(() => QA_FAKE_NEWS);
  try {
    runClarifyTests();
    runListTests();
    runFrameTests();
    runCoverageTests();
    runCrossTests();
  } finally {
    setYoutubeAppearanceSnapshotForTest(null);
    setQaNewsProvider(null);
  }
}

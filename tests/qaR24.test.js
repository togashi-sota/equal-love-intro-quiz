// 【2026-12-04新設・R24】質問AI：アプリ内の案内（actions・CONTRACTS C）・答えの出典（sources）・公演の曲順の関係の表（js/qaSetlistRel.js）・
//   メンバーの条件の否定と組み合わせ・曲の条件と記録の関係（テレビ・セトリ・MV）・歌っている関係の集合の言い方・曲の候補への返事 のテスト
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import { setQaNewsProvider } from "../js/qaNewsBridge.js";
import { setYoutubeAppearanceSnapshotForTest } from "../js/youtubeAppearanceData.js";
import { QA_ACTION_SCREENS, QA_PREFECTURE_REGIONS, isValidQaAction, qaActionToTarget, readNavigationIntent, readSeichiPlace, photoStudioArgs } from "../js/qaActions.js";
import { deriveAnswerSources } from "../js/qaSources.js";
import { resolvePerformances, readSetlistRelation, readPerformanceSetOp, setlistRows, relationLeftover } from "../js/qaSetlistRel.js";
import { PREFECTURE_REGIONS } from "../js/seichiSchema.js";
import { SETLIST_PERFORMANCES } from "../js/data/setlists.js";
import { loadSeedCalendarForQaTests } from "./qaNatural.test.js";
import { QA_FAKE_YOUTUBE, QA_FAKE_NEWS } from "./fixtures/qa/qaFakeSources.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-02";
const askOne = (question) => answerQuestion(question, { today: TODAY, conversation: createQaConversation() });
function askFlow(questions) {
  const conversation = createQaConversation();
  return questions.map((question) => answerQuestion(question, { today: TODAY, conversation }));
}
const songIdsOf = (answer) => (answer.resultSet?.items ?? []).map((item) => item.songId ?? item.id).sort();
const memberIdsOf = (answer) => [...(answer.answerMemberIds ?? (answer.resultSet?.type === "member" ? answer.resultSet.items.map((item) => item.id) : []))].sort();

// ---- アプリ内の案内（actions） ----
function runActionTests() {
  // 画面を開く行き先：全部の種類が、確かめられる例で行き先（openSearchTarget の kind）になる
  const examples = {
    song: { songId: "love" },
    call: { songId: "be-selfish" },
    mvBook: { songId: "natsumatope" },
    seichiSpot: { spotId: "otaru-canal" },
    seichiSearch: { area: "千葉県" },
    member: { memberId: "oba-hana" },
    memberActivities: { memberId: "oba-hana" },
    photoStudio: { liveId: "live-9th-anniversary-premium-concert", template: "live-card" },
    liveHistory: { liveId: "live-9th-anniversary-premium-concert" },
    cd: { workId: "single-20" },
    calendar: { date: "2027-01-19" },
    // 【v441】アプリの使い方の案内：機能の入口（js/data/qaAppGuide.js）・遊び方・機能ガイドの項目
    appFeature: { featureId: "seichi" },
    appGuide: { sectionId: "intro" },
    // 【v470 係F】巡礼プランナー・新着聖地（条件を先に入れて開く。プランは作り始めない）
    seichiPlanner: { template: "short-1h" },
  };
  const kinds = new Set(["song", "call", "mvBook", "seichi", "seichiSearch", "member", "membersList", "photoStudio", "liveHub", "work", "cdBonus", "calendar", "feature", "guide", "seichiPlanner"]);
  assertEqual(QA_ACTION_SCREENS.every((screen) => examples[screen]), true, "R24 案内：CONTRACTS C の全部の画面に例がある");
  QA_ACTION_SCREENS.forEach((screen) => {
    const action = { type: "open", screen, params: examples[screen], label: screen };
    assertEqual(isValidQaAction(action), true, `R24 案内：${screen} の例は確かめられる`);
    assertEqual(kinds.has(qaActionToTarget(action)?.kind), true, `R24 案内：${screen} は画面を開く行き先になる`);
  });
  // 存在しないもの・知らない画面は作らない
  assertEqual(isValidQaAction({ type: "open", screen: "song", params: { songId: "no-such-song" }, label: "x" }), false, "R24 案内：知らない曲の id は使わない");
  assertEqual(isValidQaAction({ type: "open", screen: "cd", params: { workId: "single-99" }, label: "x" }), false, "R24 案内：知らない CD は使わない");
  assertEqual(isValidQaAction({ type: "open", screen: "goodsShop", params: {}, label: "x" }), false, "R24 案内：CONTRACTS C に無い画面は使わない");
  assertEqual(isValidQaAction({ type: "open", screen: "memberActivities", params: { memberId: "saito-nagisa" }, label: "x" }), false, "R24 案内：卒業したメンバーには個人ページ（活動）が無い");
  assertEqual(isValidQaAction({ type: "open", screen: "seichiSearch", params: { query: "存在しない地名ほげ" }, label: "x" }), false, "R24 案内：当てはまる聖地の無い言葉では、さがすを開かない");
  assertEqual(qaActionToTarget({ type: "open", screen: "member", params: { memberId: "saito-nagisa" } })?.kind, "membersList", "R24 案内：卒業したメンバーは一覧のカードへ");
  // 聖地の地域の表は、聖地の画面の表と同じ
  assertEqual(JSON.stringify(QA_PREFECTURE_REGIONS), JSON.stringify(PREFECTURE_REGIONS), "R24 案内：都道府県と地方の表が聖地の画面と同じ");
  // 「アンコール」は「コール」ではない
  assertEqual(readNavigationIntent("9周年のアンコールの曲を見たい").screens.includes("call"), false, "R24 案内：アンコールをコールと読まない");
  assertEqual(readSeichiPlace("幕張周辺の聖地を知りたい")?.query, "幕張", "R24 案内：「〇〇周辺の聖地」の場所の言葉");
  assertEqual(readSeichiPlace("千葉県の聖地をめぐりたい")?.area, "千葉県", "R24 案内：都道府県の聖地");
  assertEqual(photoStudioArgs({ liveId: "live-9th-anniversary-premium-concert" }).fields.liveId, "live-9th-anniversary-premium-concert", "R24 案内：フォトスタジオにライブの情報を渡す（CONTRACTS A）");
  assertEqual(photoStudioArgs({ liveId: "live-9th-anniversary-premium-concert" }).photo, null, "R24 案内：フォトスタジオに写真は渡さない");

  // 答えに付く案内
  const call = askOne("Be Selfishのコールを覚えたい");
  assertEqual(call.actions?.[0]?.screen === "call" && call.actions[0].params.songId === "be-selfish", true, "R24 案内：コールを覚えたい → コールの画面");
  const flow = askFlow(["ズルいよ ズルいねのセンターは？", "この曲のコールを練習したい"]);
  assertEqual(flow[1].actions?.[0]?.params?.songId, "zurui-yo-zurui-ne", "R24 案内：「この曲」は前の答えの曲");
  const livePhoto = askFlow(["9周年コンサートの会場は？", "このライブの思い出を残したい"]);
  assertEqual(livePhoto[1].actions?.[0]?.params?.liveId, "live-9th-anniversary-premium-concert", "R24 案内：「このライブ」は前の答えのライブ（続きの読み直しのあとでも）");
  const mv = askOne("ナツマトペのMVどこで撮った？");
  assertEqual(mv.actions?.some((action) => action.screen === "mvBook" && action.params.songId === "natsumatope"), true, "R24 案内：MV の撮影地 → MV 図鑑");
  const activities = askOne("大場花菜の個人活動を見たい");
  assertEqual(activities.actions?.[0]?.screen, "memberActivities", "R24 案内：個人活動 → メンバーの活動");
  const seichi = askOne("幕張周辺の聖地を知りたい");
  assertEqual(seichi.status === "answer" && seichi.actions?.[0]?.screen === "seichiSearch", true, "R24 案内：幕張周辺の聖地 → 聖地のさがす");
  const photo = askOne("9周年コンサートの思い出を残したい");
  assertEqual(photo.actions?.[0]?.screen === "photoStudio" && photo.actions[0].params.liveId === "live-9th-anniversary-premium-concert", true, "R24 案内：ライブの思い出 → フォトスタジオ（ライブの情報つき）");
  assertEqual(askOne("ズルいよ ズルいねのセンターは？").actions?.length ?? 0, 0, "R24 案内：ふつうの質問にはボタンを付けない");
  assertEqual(askOne("22枚目のシングルの特典映像を見たい").actions?.length ?? 0, 0, "R24 案内：登録の無い CD へは案内しない");
  assertEqual(askOne("ラブソングに襲われるのMVってどこで撮影したの？").actions?.length ?? 0, 0, "R24 案内：撮影地が登録されていない答えは、そのまま（案内の文で置きかえない）");
  assertEqual(askOne("海とレモンティーのコール考えた人の出身地は？").actions?.length ?? 0, 0, "R24 案内：コールを考えた人の質問は、コールの画面に案内しない");
  assertEqual((askOne("Be Selfishのコールを覚えたい").actions ?? []).length <= 2, true, "R24 案内：ボタンは最大2つ");
}

// ---- 答えの出典 ----
function runSourceTests() {
  const answer = askOne("9周年コンサート1日目の最後の曲は？");
  const sources = answer.sources ?? [];
  assertEqual(sources.some((source) => source.file === "js/data/setlists.js" && source.key === "perf-9th-anniversary-premium-concert-day1"), true, "R24 出典：曲順の答えは setlists.js の公演の id");
  assertEqual(sources.some((source) => source.file === "js/data/songs.js" && source.key === "sagase-diamond-lily"), true, "R24 出典：答えの曲は songs.js の曲の id");
  assertEqual(deriveAnswerSources({ status: "unknown" }).length, 0, "R24 出典：答えられなかったときは出典なし");
  assertEqual(deriveAnswerSources({ status: "answer", intent: "x", selectedLiveId: "perf:fest-tif-2024" }).some((source) => source.file === "js/data/setlists.js" && source.key === "fest-tif-2024"), true, "R24 出典：カードの無いフェスの公演は setlists.js の公演");
}

// ---- 公演の曲順の関係の表 ----
function runSetlistRelationTests() {
  assertEqual(resolvePerformances("TOYOTA ARENA TOKYOの9周年コンサート初日")?.perfs.map((perf) => perf.id).join(), "perf-9th-anniversary-premium-concert-day1", "R24 公演：会場・周年・初日で1つに選ぶ");
  assertEqual(resolvePerformances("Today is your Trigger の日本武道館追加公演（夜の部）")?.perfs.length, 1, "R24 公演：ツアー名と会場で、別の年の武道館を選ばない");
  assertEqual(resolvePerformances("2021年1月の武道館")?.perfs.map((perf) => perf.id).join(), "perf-winter-tour-2021-budokan", "R24 公演：年と月で選ぶ");
  assertEqual(resolvePerformances("Kアリーナの7周年のDAY1")?.perfs.map((perf) => perf.id).join(), "perf-7th-anniversary-day1", "R24 公演：DAY1");
  assertEqual(resolvePerformances("有明アリーナのアリーナツアー2024の1日目")?.missingDay, true, "R24 公演：登録の無い日（1日目）は選ばない");
  assertEqual(resolvePerformances("今日の天気"), null, "R24 公演：公演の言葉が無ければ選ばない");
  assertEqual(readSetlistRelation("アンコール前の最後の曲は？")?.section, "main", "R24 関係：アンコール前の最後＝本編の最後");
  assertEqual(readSetlistRelation("アンコールの頭は何の曲から")?.section, "encore", "R24 関係：アンコールの頭");
  assertEqual(readSetlistRelation("Wアンコールの最後"), null, "R24 関係：Wアンコールの最後は今までの答え方に任せる");
  assertEqual(setlistRows(SETLIST_PERFORMANCES.find((perf) => perf.id === "perf-8th-anniversary-tour-ig-arena-day2")).some((row) => /Dance Track/i.test(row.title)), false, "R24 表：ダンストラックは曲として数えない");
  const cases = [
    ["TOYOTA ARENA TOKYOの9周年コンサート初日、アンコール前の最後の曲は？", "yume-no-tsuzuki"],
    ["3周年のパシフィコ横浜公演、アンコールの頭は何の曲から始まった？", "866"],
    ["8周年ツアーの愛知IGアリーナ2日目、ダンストラックが明けて最初の曲は？", "queens"],
    ["人見記念講堂の1stコンサート（夜）で、カバー曲のメドレーが終わってすぐ歌ったオリジナル曲は？", "kioku-no-dokoka-de"],
    ["Today is your Trigger の日本武道館追加公演（夜の部）、アンコール前の本編最後の曲を教えて", "love-create"],
  ];
  cases.forEach(([question, songId]) => assertEqual(askOne(question).answerSongId, songId, `R24 関係：${question}`));
  const firstLast = askOne("全部、内緒。ツアーの横浜アリーナ公演は、オープニング曲とラストの曲が同じだったって本当？何の曲？");
  assertEqual(firstLast.answerSongId === "sakura-no-saku-oto-ga-shita" && /本当/.test(firstLast.text), true, "R24 関係：1曲目とラストが同じか");
  const countLast = askOne("Beyond KYUN の国立1日目、アンコールは何曲あって、最後は何だった？");
  assertEqual(/6曲/.test(countLast.text) && countLast.answerSongId === "love", true, "R24 関係：アンコールの曲数と最後の曲");
  assertEqual(/8曲/.test(askOne("5周年の代々木第一体育館のコンサート、ユニットやソロのブロックでは合わせて何曲やった？").text), true, "R24 関係：ユニット・ソロのブロックの曲数");
  // 読み残しがあれば答えない（センターを聞いている）
  assertEqual(relationLeftover("9周年1日目のアンコール前の最後の曲のセンターは？").includes("センター"), true, "R24 関係：ほかに聞いていること（センター）は読み残し");
  // 公演どうし
  assertEqual(readPerformanceSetOp("DAY2には無くてDAY1にだけあった曲")?.keep, "first", "R24 集合：「〜には無くて〜にだけ」の向き");
  assertEqual(readPerformanceSetOp("2日目だけにあったWアンコールの曲"), null, "R24 集合：区分（Wアンコール）を指した集合は読まない");
  assertEqual(songIdsOf(askOne("さいたまスーパーアリーナの6周年コンサートで、DAY2には無くてDAY1にだけあった曲")).join(), "mayonaka-mermaid", "R24 集合：DAY1 だけの曲");
  assertEqual(songIdsOf(askOne("ヨコハマ夏祭りの2部限定で披露されたユニット曲を挙げて（1部と共通の曲は抜きで）")).join(), ["24-7", "oneesan-ja-dame-desuka"].sort().join(), "R24 集合：2部だけのユニット曲");
  assertEqual(/10月19日/.test(askOne("6周年のさいたまスーパーアリーナ、1日目と2日目で曲数が多かったのはどっちの日？").text), true, "R24 集合：曲数が多い日");
  assertEqual(/どちらも30曲/.test(askOne("国立競技場のライブ、1日目と2日目で歌った曲数に差はあった？").text), true, "R24 集合：曲数が同じ");
}

// ---- メンバーの条件・歌っている関係の集合・曲の条件 ----
function runConditionTests() {
  assertEqual(memberIdsOf(askOne("現役で身長160cm以上の人から、血液型がO型の人を除くと誰が残る？")).join(), ["oba-hana", "otoshima-risa", "takamatsu-hitomi"].sort().join(), "R24 メンバー：「〜を除くと誰が残る」");
  assertEqual(/いて座以外/.test(askOne("いて座以外でB型のメンバーは？").text), true, "R24 メンバー：星座の否定");
  assertEqual(/1月から3月生まれ/.test(askOne("1〜3月生まれで身長155cm以上のメンバー").text), true, "R24 メンバー：月の範囲（前に来る形）");
  assertEqual(/今20代/.test(askOne("20代でO型のメンバー").text), true, "R24 メンバー：年代とほかの条件の組み合わせ");
  assertEqual(askOne("20代のメンバーは何人？").intent !== "memberFilter", true, "R24 メンバー：年代だけの質問は今までの答え方");
  assertEqual(/始球式/.test(askOne("始球式をしたことがあるメンバーでO型の人").text), true, "R24 メンバー：記録（始球式）と血液型の組み合わせ");
  assertEqual(memberIdsOf(askOne("「Sweetest girl」と「24/7」のうち、「Sweetest girl」にだけ参加している人を教えて")).join(), ["otani-emiri", "otoshima-risa", "saito-nagisa"].sort().join(), "R24 集合：「Aにだけ」参加");
  assertEqual(memberIdsOf(askOne("BPM170の君へのメンバーのうち、推しのいる世界には参加していない人")).join(), "takamatsu-hitomi", "R24 集合：「Aのうち、Bには参加していない」");
  assertEqual(memberIdsOf(askOne("ラブロケかBPM170の君へに参加したことのあるメンバー、全部で誰と誰？")).length, 7, "R24 集合：「AかB」");
  assertEqual(songIdsOf(askOne("2022年に出たユニット曲のうち、野口衣織が入っていない曲を教えて")).join(), "watashi-mahoutsukai", "R24 曲：歌唱メンバーに入っていない（v450 本人の判断：ユニット曲にソロ曲の「僕のヒロイン」「真夜中マーメイド」を含めない）");
  assertEqual(songIdsOf(askOne("2人だけで歌うユニット曲から、なぎさが参加してる曲を抜いたら何が残る？")).join(), ["niji-no-moto", "queens"].sort().join(), "R24 曲：「〜が参加してる曲を抜いたら」");
  assertEqual(songIdsOf(askOne("Wセンターの表題曲で、センターの2人がどちらも今も現役の曲は？")).join(), ["natsumatope", "gekiyaku-chudoku"].sort().join(), "R24 曲：センターの2人がどちらも現役");
  assertEqual(songIdsOf(askOne("2024年以降に出た曲の中で、テレビの歌唱が5回以上あって、しかもセトリの記録が10公演以上ある曲はどれ？")).join(), ["zettai-idol-yamenaide", "tokubechu-shite"].sort().join(), "R24 曲：テレビの回数とセトリの公演の数");
  assertEqual(songIdsOf(askOne("2023年に出た全員曲で、CDの発売日よりあとにMVが公開されたものはある？")).join(), ["junkies", "love-create"].sort().join(), "R24 曲：MV が発売日よりあと");
  assertEqual(songIdsOf(askOne("表題曲じゃない全員曲で、2025年以降に出て、しかもテレビで歌われたことがあるものを教えて")).length, 4, "R24 曲：表題曲じゃない・テレビで歌った記録");
}

// ---- 曲の候補への返事（新しいほう・みんなで歌うほう） ----
function runClarifyTests() {
  const heroine = askFlow(["ヒロインっていう曲のMVを見たいんだけど、公開されたのはいつ？", "みんなで歌うほう"]);
  assertEqual(heroine[1].answerSongId ?? heroine[1].frame?.ids?.[0], "heroines", "R24 返事：「みんなで歌うほう」＝全員曲の候補");
  const princess = askFlow(["タイトルにお姫様が付いてる曲、リリース日を教えて", "新しいほうの曲"]);
  assertEqual(/お姫様の作り方/.test(princess[1].text), true, "R24 返事：曲の候補の「新しいほう」は発売日で選ぶ");
}

// ---- 会話の中の一覧の操作・言い換え・確かめる ----
function runListAndPhraseTests() {
  const mv = askFlow(["テレビで8回以上歌われてる曲を挙げて", "その中でまいかがセンターのものは？", "2025年以降に出た曲だけ残して", "残った曲でMVの公開がいちばん早いのは？"]);
  assertEqual(mv[3].intent === "listMvPick" && mv[3].answerSongId === "tokubechu-shite", true, "R24 一覧：残った曲で MV の公開がいちばん早い曲");
  const notIn = askFlow(["推しのいる世界を歌ってる6人は？", "そのうちBPM170の君へには入っていない人は？"]);
  assertEqual(memberIdsOf(notIn[1]).join(), ["sasaki-maika", "satake-nonno"].sort().join(), "R24 一覧：人の一覧を、ある曲に入っていないかで絞る");
  assertEqual(/大場花菜/.test([notIn[1].text, ...(notIn[1].details ?? [])].join("")), false, "R24 一覧：答えの本文・詳しくに、答えではない人を並べない（絞るのに使った人は注へ）");
  const union = askFlow(["国立競技場のBeyond KYUN、ユニット枠で歌われた曲は？", "その2曲のメンバーを合わせると何人になる？", "3人の中で最年少なのは誰？"]);
  assertEqual(/3人/.test(union[1].text) && memberIdsOf(union[2]).join() === "saito-kiara", true, "R24 一覧：2曲の歌唱メンバーを合わせる・その中の最年少");
  const wrongCount = askFlow(["2026年に出た曲を全部", "その3曲でMVの公開が一番早かったのは？"]);
  assertEqual(wrongCount[1].intent !== "listMvPick", true, "R24 一覧：「その3曲」と前の一覧の数が違えば、その一覧からは選ばない");
  const perfList = askFlow(["2024年に行われた公演の中で、曲順まで記録されているものを日付で", "その中からKアリーナ横浜のだけにして", "9月8日の方は、アンコールの頭に何をやった？", "そのナンバーでセンターポジションに立っているのは誰と誰？"]);
  assertEqual(perfList[0].resultSet?.type, "performance", "R24 公演：曲順が記録されている公演の一覧");
  assertEqual(perfList[2].answerSongId, "natsumatope", "R24 公演：日付で選んだ公演のアンコールの頭");
  assertEqual(/佐々木舞香/.test(perfList[3].text) && /野口衣織/.test(perfList[3].text), true, "R24 言い換え：そのナンバー・センターポジション");
  assertEqual(askOne("髙松瞳と諸橋沙夏、誕生日が早いのはどっち？").intent !== "compareTwo", true, "R24 比べる：年上と月日で答えが変わる「誕生日が早い」は1人を選ばない（2人の誕生日を並べる）");
  assertEqual(/1月21日/.test(askOne("佐々木舞香と大場花菜は生まれ年が同じだけど、誕生日が早いのはどっち？").text), true, "R24 比べる：生まれ年が同じなら月日で答える");
  assertEqual(/諸橋沙夏/.test(askOne("宝物はグリーンを1人で歌ってるのはどのメンバー？").text), true, "R24 言い換え：「〜を1人で歌ってるのは」");
  assertEqual(askFlow(["CAMEOのセンターを教えて", "2人のうち、まだ卒業してないメンバーは？"])[1].text.includes("大谷映美里"), true, "R24 会話：「まだ卒業してない」は今のメンバー");
  assertEqual(askOne("らぶそんぐにおそわれるのえむぶいっていつこうかい").intent, "mvPublished", "R24 言い換え：音声入力のひらがな（えむぶい・こうかい）");
  assertEqual(askOne("ひとみんの靴のサイズって何センチ？").intent !== "memberHeight", true, "R24 言い換え：靴のサイズを身長と読まない");
  assertEqual(/センター/.test(askOne("BPM170の君へのセンターとMV公開日").text) && /2021年12月17日/.test(askOne("BPM170の君へのセンターとMV公開日").text), true, "R24 2つを聞く：センターと MV の公開日");
  const two = askFlow(["タイトルにお姫様が付いてる曲、リリース日を教えて", "古いほうの曲", "その曲が収録されているシングルって、表題曲は何だった？", "その表題曲とさっきの曲、MVが先に出たのはどっち？"]);
  assertEqual(two[3].intent === "compareTwo" && two[3].answerSongId === "the-5th", true, "R24 会話：「その表題曲とさっきの曲」の2つの指す言葉");
}

// 速さ：新しい部品を通る質問が、1問 300ms を超えない（ふだんは数ms）
function runSpeedTests() {
  const questions = ["TOYOTA ARENA TOKYOの9周年コンサート初日、アンコール前の最後の曲は？", "2024年以降に出た曲の中で、テレビの歌唱が5回以上あって、しかもセトリの記録が10公演以上ある曲はどれ？", "幕張周辺の聖地を知りたい", "現役で身長160cm以上の人から、血液型がO型の人を除くと誰が残る？"];
  askOne(questions[0]);
  const times = questions.map((question) => { const t0 = performance.now(); askOne(question); return performance.now() - t0; });
  assertEqual(Math.max(...times) < 300, true, `R24 速さ：新しい部品の質問が1問 300ms 未満（${times.map((t) => t.toFixed(0)).join("・")}ms）`);
}

export async function runQaR24Tests() {
  await loadSeedCalendarForQaTests();
  setYoutubeAppearanceSnapshotForTest(QA_FAKE_YOUTUBE);
  setQaNewsProvider(() => QA_FAKE_NEWS);
  runActionTests();
  runSourceTests();
  runSetlistRelationTests();
  runConditionTests();
  runClarifyTests();
  runListAndPhraseTests();
  runSpeedTests();
}

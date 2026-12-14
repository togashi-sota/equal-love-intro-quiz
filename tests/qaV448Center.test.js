// 【2026-12-14 v448 center 新設】センターの歴史（初センター・初単独センター・初表題曲センター・単独／W・相手・曲数）を
// 曲データ（js/data/songs.js）から計算すること（js/centerChart.js の summarizeMemberCenters）と、質問AI（js/qaCenterFacts.js）・答えの形（切り替え・札）・
// 個人ページと同じ数になること、「」付きの曲名を二重に囲まないことのテスト。
// 期待の値は、公式 YouTube の MV 説明欄・音楽ナタリー・本人のブログで確かめた事実（C:\EqualLove-ai-lab\v448\center\NOTES.md）に合わせている。
import { SONGS, SONGS_DATA_VERSION } from "../js/data/songs.js";
import { MEMBERS, MEMBER_STATUS } from "../js/data/members.js";
import { summarizeMemberCenters, centerCheckStatus, centerShape, describeCenterSongKind, describeCenterSongPlace, centerRowTags, formatCenterLine } from "../js/centerChart.js";
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import { renderQaDisplay } from "../js/qaDisplayView.js";
import { attachAnswerDisplay } from "../js/qaAnswerDisplay.js";
import { quoteTitle } from "../js/titleQuote.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-14";
function talk(questions) {
  const conversation = createQaConversation();
  return questions.map((question) => answerQuestion(question, { today: TODAY, conversation }));
}
const one = (question) => talk([question])[0];
const titles = (rows) => rows.map((row) => row.song.title);
const songIdsOf = (answer) => (answer.resultSet?.items ?? []).map((item) => item.songId ?? item.id);
const hasDoubleQuote = (value) => /「「|」」/.test(JSON.stringify(value ?? ""));

export async function runQaV448CenterTests() {
  // 1) 単独と W の区別・初センター／初単独センター／初表題曲センター（野口衣織：本人の指示 B-5 の例）
  {
    const iori = summarizeMemberCenters("野口衣織", SONGS);
    assertEqual([iori.total, iori.singleCount, iori.multiCount, iori.titleCount], [15, 9, 6, 4], "v448 center：野口衣織のセンター曲は15曲（単独9・W6）、表題曲4");
    assertEqual([iori.firstCenter?.song.id, iori.firstCenter?.shape, iori.firstSingleCenter?.song.id, iori.firstTitleCenter?.song.id], ["kioku-no-dokoka-de", "double", "kimi-to-watashi-no-uta", "be-selfish"], "v448 center：初センター＝記憶のどこかで（W）・初単独＝「君と私の歌」・初表題曲＝Be Selfish（混同しない）");
    assertEqual(iori.firstCenter.partners, ["諸橋沙夏"], "v448 center：記憶のどこかでの W の相手は諸橋沙夏");
    assertEqual(iori.partners.map((entry) => `${entry.name}${entry.rows.length}`).sort(), ["佐々木舞香2", "大場花菜1", "諸橋沙夏2", "髙松瞳1"].sort(), "v448 center：W の相手が全員出る（諸橋2・佐々木2・大場1・髙松1）");
    assertEqual(centerRowTags(iori.rows[0]), ["Wセンター", "初センター"], "v448 center：札は［Wセンター］［初センター］");
    assertEqual(centerRowTags(iori.rows[1]), ["単独センター", "初単独センター"], "v448 center：「君と私の歌」の札は［単独センター］［初単独センター］（本人の例のとおり）");
    assertEqual(describeCenterSongPlace(iori.rows[0].song), "1st・カップリング", "v448 center：記憶のどこかでは「1st・カップリング」");
    assertEqual(describeCenterSongPlace(SONGS.find((song) => song.id === "24-7")), "1stアルバム・ユニット曲", "v448 center：24/7 は「1stアルバム・ユニット曲」");
  }
  // 2) 公式の MV 説明欄・報道の「初」の言葉と、計算の結果が合う（丸暗記ではなく計算で合っているか）
  {
    const first = (name, key) => summarizeMemberCenters(name, SONGS)[key]?.song.id ?? null;
    assertEqual(first("齊藤なぎさ", "firstCenter"), "todoite-love-you", "v448 center：齊藤なぎさの初センター＝届いてLOVE YOU♡（公式 MV 説明欄「初センターの曲」）");
    assertEqual(first("齊藤なぎさ", "firstTitleCenter"), "zurui-yo-zurui-ne", "v448 center：齊藤なぎさの初表題曲センター＝ズルいよ ズルいね（音楽ナタリー）");
    assertEqual(first("音嶋莉沙", "firstCenter"), "cinema", "v448 center：音嶋莉沙の初センター＝cinema（公式 MV 説明欄）");
    assertEqual([first("山本杏奈", "firstCenter"), first("山本杏奈", "firstSingleCenter")], ["ima-kono-fune-ni-nore", "egao-no-recipe"], "v448 center：山本杏奈は初センター＝今、この船に乗れ！（W）、初単独＝笑顔のレシピ（公式 MV 説明欄・報道）");
    assertEqual(first("佐々木舞香", "firstTitleCenter"), "ano-ko-complex", "v448 center：佐々木舞香の初表題曲センター＝あの子コンプレックス（公式 MV 説明欄）");
    assertEqual(first("齋藤樹愛羅", "firstTitleCenter"), "last-note-shika-shiranai", "v448 center：齋藤樹愛羅の初表題曲センター＝ラストノートしか知らない（公式 MV 説明欄）");
    assertEqual(first("大場花菜", "firstTitleCenter"), null, "v448 center：表題曲のセンターが無い人は null（無理に決めない）");
  }
  // 3) ソロ曲・2人の曲・ユニット参加だけはセンターにしない・「全員」は数えない・重複なし・卒業メンバーも同じ計算
  {
    const iori = summarizeMemberCenters("野口衣織", SONGS);
    assertEqual(["haikei-anata-sama", "niji-no-moto", "queens", "doko-ga-suki-ka-itte"].some((id) => iori.rows.some((row) => row.song.id === id)), false, "v448 center：ソロ曲（拝啓 貴方様）・2人の曲（虹の素・Queens）・「全員」の曲（どこが好きか言って）はセンター曲に入れない");
    assertEqual([describeCenterSongKind(SONGS.find((song) => song.id === "haikei-anata-sama")).kind, centerShape(SONGS.find((song) => song.id === "haikei-anata-sama"))], ["solo", null], "v448 center：ソロ曲と単独センター曲は別");
    MEMBERS.forEach((member) => {
      const summary = summarizeMemberCenters(member.name, SONGS);
      const ids = summary.rows.map((row) => row.song.id);
      assertEqual(new Set(ids).size === ids.length && summary.total === summary.singleCount + summary.multiCount, true, `v448 center：${member.name}のセンター曲に同じ曲が二重に入らない・単独＋W/複数＝合計`);
      assertEqual(ids.join(",") === summary.rows.slice().sort((a, b) => a.song.releaseDate.localeCompare(b.song.releaseDate)).map((row) => row.song.id).join(","), true, `v448 center：${member.name}は発売順`);
    });
    assertEqual([summarizeMemberCenters("佐竹のん乃", SONGS).total, summarizeMemberCenters("佐竹のん乃", SONGS).firstCenter?.song.id, summarizeMemberCenters("齊藤なぎさ", SONGS).total], [1, "oshi-no-iru-sekai", 5], "v448 center：卒業メンバー（佐竹のん乃1曲＝推しのいる世界・齊藤なぎさ5曲）も同じ計算");
    assertEqual([centerCheckStatus(SONGS.find((song) => song.id === "kioku-no-dokoka-de")), centerCheckStatus(SONGS.find((song) => song.id === "ima-kono-fune-ni-nore")), centerCheckStatus(SONGS.find((song) => song.id === "start")), centerCheckStatus(SONGS.find((song) => song.id === "866"))], ["confirmed", "estimated", "estimated", "unknown"], "v448 center：確認の状態（記憶のどこかで＝確認済み・今、この船に乗れ！＝相手が未確認で推定・スタート！＝ファン資料のみで推定・866＝確認できない）");
    assertEqual(formatCenterLine(["A", "B", "C"], "double"), "3人センター：A・B・C", "v448 center：3人以上は「Wセンター」と書かない");
    assertEqual([SONGS_DATA_VERSION, SONGS.find((song) => song.id === "kioku-no-dokoka-de").center.join("・")], [2, "野口衣織・諸橋沙夏"], "v448 center：曲データ（ゲームの出題に使う版・センター）は変えていない");
  }
  // 4) 質問AI：B-8 の質問（言い換えも）。答えはデータから
  {
    const firstAny = one("衣織が初めてセンターになった曲は？");
    assertEqual([firstAny.intent, firstAny.answerSongId, /諸橋沙夏とのWセンター/.test(firstAny.text)], ["centerFactsFirst", "kioku-no-dokoka-de", true], "v448 center：初センター＝記憶のどこかで（諸橋沙夏との W と書く）");
    assertEqual([one("いおりの初単独センターは？").answerSongId, one("のぐちいおりの初めての単独センター").answerSongId], ["kimi-to-watashi-no-uta", "kimi-to-watashi-no-uta"], "v448 center：初単独センター（いおり・のぐちいおり の言い方でも）");
    assertEqual(one("衣織が初めて表題曲のセンターを務めたのは？").answerSongId, "be-selfish", "v448 center：初表題曲センター＝Be Selfish");
    const singles = one("衣織の単独センター曲だけ");
    assertEqual([singles.intent, songIdsOf(singles).length, songIdsOf(singles).includes("kioku-no-dokoka-de")], ["songConditions", 9, false], "v448 center：単独センター曲だけ（9曲・W を含まない。今までの条件の答え方のまま）");
    const doubles = one("いおりのダブルセンターの曲");
    assertEqual(songIdsOf(doubles), ["kioku-no-dokoka-de", "24-7", "shukusai", "natsumatope", "nakanaori-shu-cream", "gekiyaku-chudoku"], "v448 center：W センター曲（ダブルセンターの言い方でも・発売順）");
    const partners = one("衣織は誰とWセンターを務めた？");
    assertEqual([partners.intent, (partners.display?.rows ?? []).map((row) => row.name)], ["centerFactsPartners", ["諸橋沙夏", "佐々木舞香", "大場花菜", "髙松瞳"]], "v448 center：誰と W センター（相手を全員・曲の多い順）");
    const [pair, pairTitle] = talk(["舞香と衣織がWセンターの曲は？", "その中で表題曲だけ"]);
    assertEqual([songIdsOf(pair), songIdsOf(pairTitle)], [["natsumatope", "gekiyaku-chudoku"], ["natsumatope", "gekiyaku-chudoku"]], "v448 center：舞香と衣織が W の曲＝ナツマトペ・劇薬中毒、その中で表題曲だけ（2曲とも表題曲）");
    const [, count] = talk(["衣織のセンター曲は？", "単独センターの曲数は？"]);
    assertEqual([count.intent, /単独センター・野口衣織がセンター/.test(count.text), /登録上9曲/.test(count.text)], ["songConditions", true, true], "v448 center：前の人の単独センターの曲数（今までの話題の引き継ぎで9曲）");
    const plainList = one("衣織がセンターの曲は？");
    assertEqual([plainList.intent, /^野口衣織がセンター（Wセンターなどを含む）の曲は、登録上15曲です。$/.test(plainList.text), plainList.display?.filters?.length, /ソロ曲と「全員」の曲は含めません/.test(plainList.display?.note ?? "")], ["songsCenteredBy", true, 4, true], "v448 center：ふつうのセンター曲の答えは文・答え方をそのままに、画面だけ札と切り替え・数え方つき");
    const except = one("髙松瞳以外で、表題曲のセンターを務めたことがある現役メンバーは？");
    assertEqual([except.intent, /大谷映美里/.test(except.text)], ["songConditions", true], "v448 center：「以外」などの条件つきの質問は取らない（今までの答え方のまま）");
    const ranking = one("単独センターの曲数は？");
    assertEqual([ranking.intent, ranking.display?.type, ranking.display?.rows[0]?.name, ranking.display?.rows[0]?.values.count], ["centerFactsRanking", "ranking", "髙松瞳", 16], "v448 center：人の名前が無い「単独センターの曲数は？」は全員の曲数（ランキング）");
    const titleRanking = one("表題曲のセンターが多いメンバーは？");
    assertEqual([titleRanking.display?.rows.slice(0, 2).map((row) => [row.name, row.rank, row.values.count])], [[["佐々木舞香", 1, 8], ["髙松瞳", 1, 8]]], "v448 center：表題曲のセンターが多い人（同じ曲数は同じ順位）");
    assertEqual(/アルバムのリード曲は含めません/.test(titleRanking.details.join(" ")), true, "v448 center：表題曲の数え方（アルバムのリード曲を含めない・両A面は2曲）を書く");
    const [allNow, allWithGrads, ordered] = talk(["全員の初センター曲", "卒業メンバーも含めて", "発売順に並べて"]);
    assertEqual([allNow.display?.rows.length, allWithGrads.display?.rows.length, ordered.display?.rows.length], [10, 12, 12], "v448 center：全員の初センター（今の10人）→ 卒業メンバーも含めて（12人）→ 発売順に並べて（12人のまま、人の名前を落とさない）");
    assertEqual(allWithGrads.display.rows.map((row) => row.memberId).includes("satake-nonno"), true, "v448 center：卒業込みに佐竹のん乃が入る");
    const song = talk(["記憶のどこかでは誰と誰がセンター？"])[0];
    assertEqual([song.intent, /野口衣織・諸橋沙夏/.test(song.text)], ["centerOfSong", true], "v448 center：曲のセンター（誰と誰）は今までの答え方で、両方の名前");
    assertEqual(one("衣織と舞香、どっちがセンター多い？").intent, "centerCompare", "v448 center：2人の比べは今までの答え方のまま");
    assertEqual(one("髙松瞳がセンター交代を発表したのはいつ？").intent, "historyEventDate", "v448 center：センター交代（歴史）の質問は取らない");
  }
  // 5) 答えの形（B-7）：最初に曲数、歴史の小さな行、各曲の札と「センター：〜」、切り替え［すべて］［単独センター］［W・複数センター］［表題曲］
  {
    const list = one("野口衣織がセンターの曲を発売順に教えて");
    const display = list.display;
    assertEqual([display?.type, /^野口衣織のセンター曲は、登録上15曲/.test(display?.lead ?? ""), display?.history.map((line) => line.label)], ["list", true, ["初センター", "初単独センター", "初表題曲センター"]], "v448 center：最初に曲数、その下に初センター・初単独・初表題曲");
    assertEqual([display.rows[0].name, display.rows[0].note, display.rows[0].tags, display.rows[0].sub], ["「記憶のどこかで」", "2017年9月6日・1st・カップリング", ["Wセンター", "初センター"], "センター：野口衣織・諸橋沙夏"], "v448 center：曲名・発売日・「1st・カップリング」・札・W の2人");
    assertEqual(display.rows[1].name, "「君と私の歌」", "v448 center：「君と私の歌」の括弧を重ねない");
    assertEqual(display.filters.map((entry) => `${entry.label}${entry.count}`), ["すべて15", "単独センター9", "W・複数センター6", "表題曲4"], "v448 center：切り替えの数");
    // 画面の部品は、本物の DOM があるとき（tests.html）だけ確かめる
    if (typeof HTMLElement !== "undefined" && typeof document !== "undefined" && document.createElement("div") instanceof HTMLElement) {
      const node = renderQaDisplay(display, {});
      const visibleRows = () => node.querySelectorAll(".qa-display-list-row").length;
      const buttons = [...node.querySelectorAll(".qa-display-filter")];
      assertEqual([buttons.length, visibleRows(), node.querySelectorAll(".qa-display-history-row").length], [4, 15, 3], "v448 center：描いた画面に切り替え4つ・15曲（すべて見るの中も含む）・歴史3行");
      buttons[1].click();
      assertEqual([visibleRows(), buttons[1].getAttribute("aria-pressed")], [9, "true"], "v448 center：［単独センター］で9曲");
      buttons[2].click();
      assertEqual(visibleRows(), 6, "v448 center：［W・複数センター］で6曲");
      buttons[3].click();
      assertEqual([...node.querySelectorAll(".qa-display-name")].map((item) => item.textContent), ["「Be Selfish」", "「ナツマトペ」", "「呪って呪って」", "「劇薬中毒」"], "v448 center：［表題曲］で4曲");
      assertEqual(node.querySelectorAll(".qa-display-tag").length > 0, true, "v448 center：札を描く");
      // 札の無い答え（今までの一覧）は、切り替えも札も描かない
      const plain = renderQaDisplay({ type: "list", rows: [{ name: "A" }, { name: "B" }] }, {});
      assertEqual([plain.querySelectorAll(".qa-display-filter").length, plain.querySelectorAll(".qa-display-tag").length, plain.querySelectorAll(".qa-display-history").length], [0, 0, 0], "v448 center：ほかの答えの形は今までどおり");
    }
  }
  // 6) 「」付きの曲名を二重にしない（質問AIのすべての欄・今までの曲の一覧の形・ゲームの部品）
  {
    assertEqual([quoteTitle("君と私の歌"), quoteTitle("「君と私の歌」"), quoteTitle("「ドライブ デート 都内」"), quoteTitle("")], ["「君と私の歌」", "「君と私の歌」", "「ドライブ デート 都内」", ""], "v448 center：quoteTitle は「」付きの名前を囲まない");
    ["君と私の歌のセンターは？", "君と私の歌っていつ発売？", "部活中に目が合うなって思ってたんだのセンター", "ドライブデート都内は何枚目のシングル？", "野口衣織がセンターの曲を発売順に教えて", "髙松瞳のセンター曲", "7thシングルの収録曲は？", "全員の初単独センター"].forEach((question) => {
      const answer = one(question);
      const { trace, structure, frame, sources, ...shown } = answer;
      assertEqual(hasDoubleQuote(shown), false, `v448 center：「${question}」の答えのどこにも「「 」」が無い`);
    });
    const legacy = attachAnswerDisplay({ status: "answer", text: "x", resultSet: { type: "song", label: "曲", items: ["kimi-to-watashi-no-uta", "love", "cameo"].map((id) => ({ type: "song", id, songId: id, label: SONGS.find((song) => song.id === id).title, date: "2020-07-08" })) } });
    assertEqual(legacy.display.rows.map((row) => row.name), ["「君と私の歌」", "「＝LOVE」", "「CAMEO」"], "v448 center：今までの曲の一覧の形（qaAnswerDisplay）でも二重にしない");
  }
  // 7) 質問AI と個人ページ・歴代センターの数が同じ計算（同じ関数）であること：曲データの center と一致
  {
    MEMBERS.forEach((member) => {
      const fromSongs = SONGS.filter((song) => (song.center ?? []).includes(member.name)).length;
      assertEqual(summarizeMemberCenters(member.name, SONGS).total, fromSongs, `v448 center：${member.name}のセンター曲数＝曲データの center の数（個人ページ・質問AI・歴代センターで同じ）`);
    });
    const active = MEMBERS.filter((member) => member.status !== MEMBER_STATUS.GRADUATED).length;
    assertEqual([active, MEMBERS.length], [10, 12], "v448 center：今のメンバー10人・歴代12人");
  }
}

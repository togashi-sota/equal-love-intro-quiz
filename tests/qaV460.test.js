// 【2026-12-23 v460 qa9】質問AI と今回の新しい機能のつながり（本人の依頼 6・2）のテスト
// 記録：C:\EqualLove-ai-lab\v460\qa9\NOTES.md
// ・発売・開催の言い方（js/releaseStatus.js）：日付を過ぎただけで「発売済み・開催済み」と言わない。12/22・12/23・12/24・2027-01-19・2027-01-21 で確かめる
// ・MV の再生回数（自動の取得の数と取得の日時／無いときは「準備中」と公式の節目）・順位は作らない・公式動画（種類・曲の略し方・この曲）
// ・今日はイコラブの何の日？（日本時間の月日・今年の予定と過去を分ける）・最近追加した聖地（足した日の記録がある回だけ）・括弧の中の聖地の名前
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import { answerStatusQuestion } from "../js/qaStatus.js";
import { videoReleaseWord } from "../js/qaReleaseWords.js";
import { readSeichiSpot } from "../js/qaActions.js";
import { readOtdQuestion, readViewThreshold, officialVideosLink, answerV460Question } from "../js/qaV460.js";
import { setOfficialVideoStats, resetOfficialVideoStats, listMilestoneSongs } from "../js/officialVideos.js";
import { LIVE_VIDEO_PRODUCTS } from "../js/data/setlists.js";
import { SEICHI_RECENT_ADDITIONS } from "../js/data/seichiRecentAdditions.js";
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { SEICHI_APPEARANCES } from "../js/data/seichiAppearances.js";
import { assertEqual } from "./test-utils.js";

const ask = (question, today = "2026-12-23", conversation = createQaConversation()) => answerQuestion(question, { today, conversation });
const all = (answer) => [answer.text, ...(answer.details ?? [])].join("\n");
const status = (question, today) => answerStatusQuestion(question, { today })?.text ?? "";

// 【2026-12-25 v465 info12】STADIUM LIVE の映像は公式 DISCOGRAPHY（RELEASE 2026.12.23）で発売を確かめて released にした。
//   「データが upcoming のうちは、日付を過ぎても発売済みと言わない」決まりは、データを一時的に発売前に戻した見本で確かめる
//   （質問AI はデータの物をそのまま読むので、写しではなく元の物の status を戻す。終わったら必ず元に戻す）
function withStadiumBeforeRelease(check) {
  const video = LIVE_VIDEO_PRODUCTS.find((product) => product.id === "video-stadium-beyond-kyun");
  const saved = video.status;
  video.status = "upcoming";
  try {
    return check();
  } finally {
    video.status = saved;
  }
}

function runReleaseWordTests() {
  // ---- ライブの映像（Beyond "KYUN"♡。見本：発売前の upcoming に戻したデータ） ----
  const q = "スタジアムの円盤ってもう発売された？";
  withStadiumBeforeRelease(() => {
    assertEqual(/発売予定です/.test(status(q, "2026-12-22")), true, "qaV460: 12/22 はスタジアムの映像は「発売予定」");
    assertEqual(/今日（2026年12月23日（水））が発売日です/.test(status(q, "2026-12-23")), true, "qaV460: 12/23 は「今日が発売日」");
    assertEqual(status(q, "2026-12-24"), "「＝LOVE STADIUM LIVE「Beyond \"KYUN\"♡」」の映像は、2026年12月23日発売です（発売日を過ぎています）。", "qaV460: 12/24 は日付だけ（発売日を過ぎています）");
    assertEqual(/発売済み/.test(status(q, "2027-01-21")), false, "qaV460: 2027-01-21 でも、データが upcoming のうちは「発売済み」と言わない");
    ["Beyond KYUNのBlu-rayは発売済み？", "スタジアムライブの円盤もう出た？", "ビヨキュンのDVDってもう出てる？"].forEach((question) => {
      ["2026-12-22", "2026-12-23", "2026-12-24", "2027-01-21"].forEach((today) => assertEqual(/発売済み/.test(status(question, today)), false, `qaV460: 「${question}」（${today}）で「発売済み」と言わない`));
    });
  });
  assertEqual(LIVE_VIDEO_PRODUCTS.find((product) => product.id === "video-stadium-beyond-kyun").status, "released", "qaV460: 見本のあと、データは released に戻っている");
  // 今のデータ（v465 で released）：発売日の後は「発売済み」
  ["スタジアムの円盤ってもう発売された？", "Beyond KYUNのBlu-rayは発売済み？", "ビヨキュンのDVDってもう出てる？"].forEach((question) => {
    assertEqual(status(question, "2026-12-25"), "「＝LOVE STADIUM LIVE「Beyond \"KYUN\"♡」」の映像は発売済みです（2026年12月23日（水）発売）。", `qaV460: 「${question}」（2026-12-25・公式で発売を確かめた後）は「発売済み」`);
  });
  // 発売を確かめた映像（status released）は「発売済み」のまま
  assertEqual(/発売済みです/.test(status("横浜スタジアムの映像ってもう出た？", "2026-12-23")), true, "qaV460: released の映像（横浜スタジアム）は「発売済み」");
  // 「スタジアム」の前に会場の名前が付くものは STADIUM LIVE にしない
  assertEqual(/横浜スタジアム/.test(status("横浜スタジアムの映像ってもう出た？", "2026-12-23")), true, "qaV460: 横浜スタジアムを STADIUM LIVE と読まない");
  assertEqual(/Beyond/.test(all(ask("ハマスタ公演の円盤って、発売日いつだった？", "2026-12-14"))), false, "qaV460: ハマスタを STADIUM LIVE と読まない");

  // ---- ライブ（東京ドーム：announced。9周年：held） ----
  const dome = "東京ドームってもう終わった？";
  assertEqual(/開催予定です/.test(status(dome, "2026-12-22")), true, "qaV460: 東京ドームは 12/22 に開催予定");
  assertEqual(/今日が開催日です/.test(status(dome, "2027-01-19")), true, "qaV460: 東京ドームの初日は「今日が開催日」（開催中とは言わない）");
  const domeAfter = status(dome, "2027-01-21");
  assertEqual(/開催済み/.test(domeAfter), false, "qaV460: 2027-01-21 でも announced の東京ドームを「開催済み」と言わない");
  assertEqual(/2027年1月19日〜20日開催です（開催日を過ぎています/.test(domeAfter), true, "qaV460: 2027-01-21 は日付だけ（開催日を過ぎています）");
  assertEqual(/開催済みです/.test(status("9周年ライブもう終わった？", "2026-12-23")), true, "qaV460: held の9周年は「開催済み」");
  assertEqual(/に開催）/.test(status("9周年ライブもう終わった？", "2026-12-23")), false, "qaV460: 「TOYOTA ARENA TOKYOに開催」のような言い方にしない");

  // ---- ソロ公演（開催を確かめた印が無い）・曲 ----
  ["諸橋沙夏の2nd Solo concertはもう開催された？", "さなつんのソロコンサート、2回目のほうはもう開催済み？", "諸橋沙夏のソロコンサートの会場は？"].forEach((question) => {
    const text = all(ask(question, "2026-12-14"));
    assertEqual(/開催済み|終了しています/.test(text), false, `qaV460: 「${question}」で日付だけから「開催済み・終了」と言わない`);
  });
  assertEqual(/開催日を過ぎています/.test(all(ask("諸橋沙夏の2nd Solo concertはもう開催された？", "2026-12-14"))), true, "qaV460: ソロ公演は「開催日を過ぎています」");

  // ---- 映像商品の言葉（qaRelated・qaLiveShows・qaSetlist で共通） ----
  // 【v465 info12】発売前の言葉は、status を upcoming に戻した写し（見本）で確かめる
  const beyondNow = LIVE_VIDEO_PRODUCTS.find((product) => /Beyond/.test(product.title));
  const beyond = { ...beyondNow, status: "upcoming" };
  assertEqual(videoReleaseWord(beyond, "2026-12-22"), "発売予定", "qaV460: 映像の言葉 12/22 発売予定");
  assertEqual(videoReleaseWord(beyond, "2026-12-23"), "発売（今日が発売日）", "qaV460: 映像の言葉 12/23 当日");
  assertEqual(videoReleaseWord(beyond, "2026-12-24"), "発売", "qaV460: 映像の言葉 12/24 は日付だけ（発売済みとは言わない）");
  assertEqual(videoReleaseWord(beyondNow, "2026-12-25"), "発売", "qaV460: 今のデータ（released）でも映像の言葉は「発売」");
  assertEqual(videoReleaseWord({ ...beyond, status: "postponed" }, "2026-12-24"), "発売の予定（延期）", "qaV460: 延期はデータに書かれたときだけ");
  const list = all(ask("これから発売のライブBlu-rayは？", "2026-12-23"));
  assertEqual(/発売済み/.test(list), false, "qaV460: 映像商品の一覧で「発売済み」と言わない");
}

const FAKE_STATS = {
  schema: 1,
  source: "youtube-data-api-v3",
  fetchedAt: "2026-12-22T21:00:00Z",
  expiresAt: "2027-01-05T21:00:00Z",
  videos: { F3P8vcZkIh4: { viewCount: "31234567", fetchedAt: "2026-12-22T21:00:00Z" } },
  unavailable: [{ id: "hTu7a1kRXYQ", since: "2026-12-22" }],
};

function runViewCountTests() {
  resetOfficialVideoStats();
  // 取得の数が無いとき：準備中・公式の節目（発表した日）。数を推定しない
  const none = ask("とくべチュのMVって何万回再生？");
  assertEqual(none.intent, "mvViewCount", "qaV460: とくべチュの再生回数の質問を読む");
  // 【v463 qa11】言い方を「準備中」→「今は再生回数を取得できていません」に変えた（本人の依頼【8】の決まり）
  assertEqual(/今は再生回数を取得できていません/.test(none.text), true, "qaV460: 取得の数が無いときは「今は再生回数を取得できていません」");
  assertEqual(/3,000万回再生を公式が発表（2026年1月7日/.test(all(none)), true, "qaV460: 公式の節目を発表の日つきで出す");
  assertEqual(/約|およそ|推定/.test(none.text.replace("推定の数は答えません", "")), false, "qaV460: 数を推定しない");
  assertEqual(/0回/.test(all(none)), false, "qaV460: 0回と言わない");
  assertEqual(none.links.some((link) => link.target?.action?.type === "officialVideos" && link.target.action.songId === "tokubechu-shite"), true, "qaV460: 図鑑の曲のページへの行き先");
  // 言い方・曲の略し方（3曲以上）
  [["絶アイのMVって何回再生？", "zettai-idol-yamenaide"], ["あの子コンプのMV再生数は？", "ano-ko-complex"], ["ずっとものMVどのくらい再生されてる？", "zuttomo-anken"], ["しゅきぴのMVの再生回数", "shukipi"], ["お姫様の作り方のMVって500万回いった？", "ohimesama-no-tsukurikata"]].forEach(([question, songId]) => {
    const answer = ask(question);
    assertEqual([answer.intent, answer.answerSongId], ["mvViewCount", songId], `qaV460: 「${question}」→ ${songId} の再生回数`);
  });
  assertEqual(/500万回再生を公式が発表しています（2026年6月26日/.test(ask("お姫様の作り方のMVって500万回いった？").text), true, "qaV460: 節目を聞かれたら公式の発表を先に");
  assertEqual(/公式の発表は、アプリに登録されていません（まだ届いていない、という意味ではありません）/.test(ask("しゅきぴのMV3000万回いった？").text), true, "qaV460: 発表が無い節目は「届いていない」と言わない");
  // 取得の数があるとき：数と取得の日時（日本時間）
  setOfficialVideoStats(FAKE_STATS, { now: new Date("2026-12-23T03:00:00Z") });
  // 【v463 qa11】文は「約○万回（○月○日 ○時 時点・YouTube）」、正確な数と取得の日時（分まで）は details に
  const fetched = ask("とくべチュのMVって何万回再生？");
  assertEqual(fetched.text, "「とくべチュ、して」の公式 MV の再生回数は、約3,123万回（12月23日 6時 時点・YouTube）です。", "qaV460: 取得の数と取得の日時");
  assertEqual(all(fetched).includes("正確な数：31,234,567回（2026年12月23日 06:00 時点）"), true, "qaV460: 正確な数と取得の日時も添える");
  const unavailable = ask("しゅきぴのMV再生回数");
  assertEqual([/今は再生回数を取得できていません（前回の自動の取得で、動画の情報が返ってきませんでした）/.test(unavailable.text), /\d回/.test(unavailable.text)], [true, false], "qaV460: 返ってこなかった動画は数を言わない");
  assertEqual(/今は再生回数を取得できていません（自動の取得の対象に入っていません/.test(ask("絶アイのMV再生回数").text), true, "qaV460: 取得に入っていない動画は数を言わない");
  // 30日を過ぎた数は今の数として言わない（文にも details にも、正確な数も約の数も出さない）
  const expired = all(ask("とくべチュのMVって何万回再生？", "2027-01-30"));
  assertEqual([/31,234,567/.test(expired), /3,123万/.test(expired)], [false, false], "qaV460: 30日を過ぎた数を言わない");
  resetOfficialVideoStats();
  // 曲どうしの比べは作らない（数の順に並べない）
  // 【v468 q15】本人の依頼（2026-12-27【3】【6】）で、公式 MV の再生回数 TOP30 だけは順位を答える（js/qaMvTop30.js。くわしくは tests/qaMvTop30V468.test.js）。
  //   前はここで「一番再生されてるMVは？」なども「順位を作らない」と確かめていた。今は TOP30 の答えになることと、TOP30 の画面への行き先を確かめる
  // 【v469】「とくべチュとしゅきぴどっちが再生されてる？」は本人の依頼でそれぞれの今の数を答えるようになった（tests/qaMvTop30V469.test.js）。
  //   ここでは、合計のような新しい数を作る言い方が、今までどおり作らない答えになることを確かめる
  ["とくべチュとしゅきぴの再生回数を合わせると？"].forEach((question) => {
    const answer = ask(question);
    assertEqual(/^mvView(Ranking|Compare)Declined$/.test(answer.intent), true, `qaV460: 「${question}」は比べを作らないと答える`);
    assertEqual(answer.links.some((link) => link.target?.action?.tab === "memorial") || answer.links.some((link) => link.target?.action?.type === "officialVideos"), true, `qaV460: 「${question}」に図鑑・メモリアルの行き先`);
  });
  ["一番再生されてるMVは？", "再生回数ランキング教えて", "再生数が多い順にMVを並べて"].forEach((question) => {
    const answer = ask(question);
    assertEqual(answer.intent, "mvViewTop30", `qaV460: 「${question}」は MV の再生回数 TOP30 の答え（v468）`);
    assertEqual(answer.links.some((link) => link.target?.action?.tab === "gallery:top30"), true, `qaV460: 「${question}」に TOP30 の行き先`);
  });
  // 「人気のMVは？」（再生回数の言葉が無い）：人気の比べはしないと答えて、TOP30 を案内する
  const popular = ask("人気のMVは？");
  assertEqual([popular.intent, popular.links.some((link) => link.target?.action?.tab === "gallery:top30")], ["mvViewPopularityDeclined", true], "qaV460: 「人気のMVは？」は人気の比べはしないと答え、TOP30 を案内する（v468）");
  // 「1000万回いったMVは？」：公式の発表がある曲だけ、曲の発売の順
  // 【v463 qa11】今の数で答える（js/qaV463.js）。数が取れていないときは「取得できていません」と言い、公式の発表で答える
  const milestone = ask("1000万回いったMVは？");
  assertEqual([milestone.intent, /今は再生回数を取得できていない/.test(milestone.text)], ["mvViewsAtLeast", true], "qaV460: 1000万回いったMV（数が無いときは公式の発表）");
  const order = listMilestoneSongs().filter((row) => row.milestones.some((entry) => entry.kind === "mv" && entry.views >= 10_000_000)).map((row) => `「${row.song.title}」`).join("・");
  assertEqual(milestone.text.includes(order), true, "qaV460: 曲の発売の順（数の順ではない）");
  assertEqual(readViewThreshold("3,000万回いった？"), 30_000_000, "qaV460: 3,000万回を読む");
  assertEqual(readViewThreshold("一千万回"), 10_000_000, "qaV460: 一千万回を読む");
  const oku = ask("1億回再生を超えた曲は？");
  assertEqual(/1億回/.test(oku.text) && !/10,000万回/.test(oku.text), true, "qaV460: 1億回は「1億回」と書く（10,000万回と書かない）");
  // ストリーミングの再生回数（認定）は MV の再生回数として答えない
  assertEqual(ask("とくべチュ、してってストリーミングで何回くらい再生されてる？").intent === "mvViewCount", false, "qaV460: ストリーミングの質問を MV の再生回数にしない");
}

function runOfficialVideoTests() {
  // ライブ映像・Dance Practice・種類の言い方
  const shukipi = ask("しゅきぴのライブ映像ある？");
  assertEqual([shukipi.intent, shukipi.status], ["officialVideos", "notFound"], "qaV460: しゅきぴの公式ライブ映像は無いと答える");
  assertEqual(/披露の記録：\d+公演/.test(all(shukipi)), true, "qaV460: 代わりにセトリの披露の記録を添える");
  assertEqual(/公演全体の収録/.test(all(shukipi)), true, "qaV460: 公演全体の映像（Blu-ray）と分けて言う");
  const dp = ask("絶対アイドル辞めないでのDance Practice見たい");
  assertEqual([dp.intent, dp.status], ["officialVideos", "notFound"], "qaV460: 絶アイの Dance Practice は登録なし");
  assertEqual(/ダンス映像 \d+本/.test(all(dp)), true, "qaV460: ほかの種類を添える（代わりに答えない）");
  // 【v461 qa10】細かい形（THE FIRST TAKE・FAN CAM）の言葉は、その形だけで答えるようになった（v460 は種類「歌唱映像」「ダンス映像」の全部）
  [["とくべチュのダンプラ見たい", "Dance Practice"], ["とくべチュのDance Practice", "Dance Practice"], ["とくべチュのダンス練習動画ある？", "Dance Practice"], ["とくべチュのライブ動画ある？", "ライブ映像"], ["絶アイのライブ映像ある？", "ライブ映像"], ["絶アイのファーストテイク", "THE FIRST TAKE"], ["とくべチュのメイキング見たい", "メイキング"], ["とくべチュの推しカメラ", "FAN CAM"]].forEach(([question, label]) => {
    const answer = ask(question);
    assertEqual([answer.intent, answer.status, answer.text.includes(`の${label}は、MV・公式動画図鑑に`)], ["officialVideos", "answer", true], `qaV460: 「${question}」→ ${label}`);
  });
  // メンバーの名前：その人の映像
  assertEqual(/佐々木舞香/.test(all(ask("まいかのFAN CAMある？とくべチュの"))), true, "qaV460: まいかの FAN CAM");
  // 曲ごとの公式動画（3曲）
  ["ナツマトペの公式動画ある？", "あの子コンプの動画見たい", "絶アイの公式動画"].forEach((question) => assertEqual(ask(question).intent, "officialVideos", `qaV460: 「${question}」→ 公式動画`));
  // 「この曲」：前の答えの曲。前の曲が無ければ聞き返す
  const conversation = createQaConversation();
  ask("絶アイ", "2026-12-23", conversation);
  const pointed = ask("この曲の公式動画見せて", "2026-12-23", conversation);
  assertEqual([pointed.intent, pointed.answerSongId], ["officialVideos", "zettai-idol-yamenaide"], "qaV460: この曲の公式動画（前の答えの曲）");
  assertEqual(/前の答えの曲/.test(pointed.contextNote ?? ""), true, "qaV460: 前の答えの曲で答えたと書く");
  const performed = ask("この曲を披露したライブは？", "2026-12-23", conversation);
  assertEqual([performed.intent, /公式 YouTube のライブ映像（2本）/.test(all(performed))], ["songPerformances", true], "qaV460: 披露したライブに公式のライブ映像を添える");
  assertEqual(ask("この曲の公式動画見せて").reason, "needSong", "qaV460: 前の曲が無ければ曲を聞き返す");
  // 公演の公式 YouTube（Blu-ray とは別）
  assertEqual(/6th ANNIVERSARY.*公式 YouTube の映像は、MV・公式動画図鑑に\d+本/.test(ask("6th ANNIVERSARYの公式動画ある？").text), true, "qaV460: 公演の公式 YouTube の映像");
  // MV のほかの話は今までの答え方のまま
  assertEqual(ask("スタート！のMVって、公式YouTubeだと何年何月何日に公開？", "2026-12-14").intent === "officialVideos", false, "qaV460: MV の公開日の質問を公式動画の一覧にしない");
  assertEqual(ask("このMVの撮影場所は？", "2026-12-23", conversation).intent, "mvPlace", "qaV460: このMVの撮影場所（前の答えの曲）");
  assertEqual(officialVideosLink("shukipi").target, { kind: "feature", action: { type: "officialVideos", songId: "shukipi", tab: null } }, "qaV460: 図鑑の行き先の形");
}

function runOnThisDayTests() {
  const today = ask("今日はイコラブの何の日？");
  assertEqual(today.intent, "onThisDay", "qaV460: 今日はイコラブの何の日？");
  assertEqual(/本日発売/.test(today.text) && !/発売済み/.test(all(today)), true, "qaV460: 12/23 の映像は「本日発売」（発売済みとは言わない）");
  assertEqual(/過去の同じ日（12月23日）の出来事は、アプリのデータにはありません/.test(today.text), true, "qaV460: 過去の出来事が無い日はそう言う（今年の予定と分ける）");
  assertEqual(/発売済み/.test(all(ask("今日はイコラブの何の日？", "2026-12-24"))), false, "qaV460: 12/24 でも発売済みと言わない");
  const sep = ask("9月6日は何の日？");
  assertEqual(/2017年（9年前）|2017年9月6日（9年前・発売日）/.test(all(sep)), true, "qaV460: 9月6日はデビューの日（9年前）");
  assertEqual(/公開日/.test(all(sep)) && /開催日/.test(all(sep)) && /発売日/.test(all(sep)), true, "qaV460: 日付の種類（公開日・開催日・発売日）を分けて書く");
  assertEqual(ask("去年の今日何があった？").intent, "onThisDay", "qaV460: 去年の今日");
  assertEqual(/1年前の今日（2025年12月23日）/.test(ask("去年の今日何があった？").text), true, "qaV460: 去年の今日の日付");
  assertEqual(/3年前の今日（2023年12月23日）/.test(ask("3年前の今日").text), true, "qaV460: 3年前の今日");
  assertEqual(/8周年ツアー/.test(ask("去年の9月6日って何があった？", "2026-12-23").text) || /8周年ツアー/.test(all(ask("1年前の9月6日は何の日？"))), true, "qaV460: 1年前の9月6日");
  assertEqual(/12月25日/.test(ask("12/25は何の日").text), true, "qaV460: 12/25 の言い方");
  assertEqual(/クリスマス（12月25日）は/.test(ask("クリスマスは何かあった日？").text), true, "qaV460: クリスマス");
  assertEqual(/明日（12月24日）/.test(ask("明日は何の日？").text), true, "qaV460: 明日（日本時間の次の日）");
  assertEqual(/暦にない日付/.test(ask("2月30日は何の日").text), true, "qaV460: 暦に無い日");
  // 【v461 qa10】何の日のシートを開くため、聞かれた日（iso）も返す
  assertEqual(readOtdQuestion("今日は何の日？", "2027-01-01"), { month: 1, day: 1, label: "今日", yearsAgo: null, isToday: true, iso: "2027-01-01" }, "qaV460: 今日は渡した日本時間の日付");
  assertEqual(readOtdQuestion("昨日は何の日だった？", "2027-01-01")?.month, 12, "qaV460: 昨日は年をまたぐ");
  // 予定・誕生日・記念日の日付の質問は、今までの答え方
  ["今日の予定は？", "今日何かある？", "＝LOVEのデビュー記念日は何月何日？"].forEach((question) => assertEqual(ask(question).intent === "onThisDay", false, `qaV460: 「${question}」は何の日にしない`));
}

function runSeichiTests() {
  // 最近足した聖地：控えのデータが聖地のデータと同じか（場所の id・登場の id と題）
  const ids = new Set(SEICHI_SPOTS.map((spot) => spot.spotId));
  SEICHI_RECENT_ADDITIONS.forEach((entry) => {
    assertEqual(/^\d{4}-\d{2}-\d{2}$/.test(entry.addedOn) && /^v\d+$/.test(entry.version), true, `qaV460: 追加の控え ${entry.version} の日付と版`);
    assertEqual(entry.spotIds.filter((id) => !ids.has(id)), [], `qaV460: 追加の控え ${entry.version} の場所が聖地のデータにある`);
    entry.appearances.forEach((appearance) => {
      const real = SEICHI_APPEARANCES.find((item) => item.appearanceId === appearance.id);
      assertEqual([real?.spotId, real?.title], [appearance.spotId, appearance.title], `qaV460: 追加の控えの登場 ${appearance.id} がデータと同じ`);
    });
  });
  ["最近追加された聖地は？", "新しく増えた聖地ある？", "聖地で最近追加されたところは？", "新しい聖地教えて"].forEach((question) => {
    const answer = ask(question);
    assertEqual(answer.intent, "seichiRecentAdditions", `qaV460: 「${question}」→ 最近足した聖地`);
  });
  const recent = ask("最近追加された聖地は？");
  assertEqual(/262か所/.test(all(recent)), false, "qaV460: 古いお知らせの「262か所」を答えない");
  // 【v461 qa10】v461 seichi10 で全部の場所に足した日（addedOn）が入ったので、「記録していない」は事実と違う → 言わない。
  //   日付を作らない決まりは、「追加の日はデータに載せた日（訪れた日・発表の日ではない）」と書くことで守る（tests/qaV461.test.js でも確かめる）
  assertEqual(/足した日を記録していない/.test(all(recent)), false, "qaV460: 古い「足した日を記録していない」を言わない（v461 から全部の場所に日付がある）");
  assertEqual(/「追加」の日は、この聖地巡礼に場所を載せた日です（メンバーが訪れた日・公式の発表の日ではありません）/.test(all(recent)), true, "qaV460: 追加の日の意味を書く（日付を作らない）");
  // 括弧の中の名前・別の名前で聖地を当てる（施設の名前らしく、1か所に決まるものだけ）
  [["SGCホール有明は聖地？", "tokyo-dream-park"], ["宮下公園は聖地？", "miyashita-park"], ["渋谷公会堂は聖地？", "line-cube-shibuya"], ["TDCホールって聖地？", "tokyo-dome-city-hall"], ["ナゴヤドームは聖地？", "vantelin-dome-nagoya"]].forEach(([question, spotId]) => {
    assertEqual(readSeichiSpot(question)?.spotId ?? null, spotId, `qaV460: 「${question}」→ ${spotId}`);
    // 「ナゴヤドーム」は予定の名前（カレンダー）の質問にもなるので、答えの確かめは場所の名前だけの4つ
    if (spotId !== "vantelin-dome-nagoya") assertEqual(/聖地巡礼に登録されています/.test(ask(question).text), true, `qaV460: 「${question}」に答える`);
  });
  ["浅草は聖地？", "ラーメン", "広島市", "金沢"].forEach((question) => assertEqual(readSeichiSpot(question), null, `qaV460: 「${question}」を括弧の中の言葉で1か所に決めない`));
}

async function runSourceTests() {
  // 画面の行き先（main.js）と、新しいファイルの登録（sw.js）
  const main = await (await fetch("./js/main.js")).text();
  assertEqual(main.includes('action.type === "officialVideos"') && main.includes('screen: "officialVideos"'), true, "qaV460: main.js が図鑑の行き先を開く");
  const sw = await (await fetch("./sw.js")).text();
  ["./js/qaV460.js", "./js/qaReleaseWords.js", "./js/data/seichiRecentAdditions.js"].forEach((file) => assertEqual(sw.includes(`"${file}"`), true, `qaV460: sw.js に ${file}`));
  // 答えの入口は、当たらない質問に null を返す（今までの答え方に任せる）
  assertEqual(answerV460Question("センターは誰？", { today: "2026-12-23", parsed: { songIds: [], memberIds: [] } }), null, "qaV460: 関係ない質問は null");
}

export async function runQaV460Tests() {
  runReleaseWordTests();
  runViewCountTests();
  runOfficialVideoTests();
  runOnThisDayTests();
  runSeichiTests();
  await runSourceTests();
}

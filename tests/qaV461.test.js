// 【2026-12-23 v461 qa10】質問AI と v461 の新しい機能のつながり（本人の依頼【9】）のテスト
// 記録：C:\EqualLove-ai-lab\v461\qa10\NOTES.md
// ・例の質問（再生回数・ライブ映像・FAN CAM・センター曲の MV・この公演の公式映像・何の日・去年の今日・最近増えた聖地・今日発売）が自然に答えられる
// ・1問直したら同じ種類の言い方（別の曲・別のメンバー・愛称・言い方違い）も確かめる
// ・答えの文だけでなく、動画・曲・公演・聖地・何の日のシートへ進む行き先がある
// ・無い映像・確かめられない情報を推測で答えない（「登録がありません（調べた範囲）」・再生回数は取得の日時つき・0回と言わない）
// ・今までの答え（ソロ曲・センターの条件・YouTube 出演）を横取りしない
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import { readVideoVariant, answerMemberVideos, answerCenterSongVideos, answerLiveOfficialVideos } from "../js/qaV461.js";
import { setOfficialVideoStats, resetOfficialVideoStats } from "../js/officialVideos.js";
import { SEICHI_RECENT_ADDITIONS } from "../js/data/seichiRecentAdditions.js";
import { getCalendarSnapshot, interpretCalendarData, setCalendarSnapshotForTest } from "../js/calendarData.js";
import { assertEqual } from "./test-utils.js";

const ask = (question, today = "2026-12-23", conversation = createQaConversation()) => answerQuestion(question, { today, conversation });
const all = (answer) => [answer.text, ...(answer.details ?? [])].join("\n");
const actionsOf = (answer) => (answer.links ?? []).map((link) => link.target?.action).filter(Boolean);
const hasLinkKind = (answer, kind) => (answer.links ?? []).some((link) => link.target?.kind === kind);
const hasYoutube = (answer) => (answer.links ?? []).some((link) => /^https:\/\/www\.youtube\.com\/watch\?v=/.test(link.url ?? ""));

const FAKE_STATS = {
  schema: 1,
  source: "youtube-data-api-v3",
  fetchedAt: "2026-12-22T21:00:00Z",
  expiresAt: "2027-01-21T21:00:00Z",
  videos: { F3P8vcZkIh4: { viewCount: "31234567", fetchedAt: "2026-12-22T21:00:00Z" } },
  unavailable: [],
};

// ---- 1. 再生回数（とくべチュの再生回数は？） ----
function runViewCountTests() {
  resetOfficialVideoStats();
  ["とくべチュの再生回数は？", "とくべチュ、してのMV何回再生されてる？", "とくべちゅのMVの再生数", "「とくべチュ、して」って何万回再生？"].forEach((question) => {
    const answer = ask(question);
    assertEqual([answer.intent, answer.answerSongId], ["mvViewCount", "tokubechu-shite"], `qaV461: 「${question}」→ とくべチュの再生回数`);
    // 【v463 qa11】「準備中」→「今は再生回数を取得できていません」（本人の依頼【8】の決まり）
    assertEqual(/今は再生回数を取得できていません/.test(answer.text), true, `qaV461: 「${question}」取得の数が無いときは「今は再生回数を取得できていません」`);
    assertEqual(/(^|[^\d,])0回/.test(all(answer)), false, `qaV461: 「${question}」0回と言わない`);
    assertEqual(hasYoutube(answer), true, `qaV461: 「${question}」公式 MV を YouTube で開くリンク`);
    assertEqual(actionsOf(answer).some((action) => action.type === "officialVideos" && action.songId === "tokubechu-shite"), true, `qaV461: 「${question}」図鑑の曲のページへ`);
  });
  setOfficialVideoStats(FAKE_STATS, { now: new Date("2026-12-23T03:00:00Z") });
  const fresh = ask("とくべチュの再生回数は？");
  // 【v463 qa11】「約○万回（○月○日 ○時 時点・YouTube）」。正確な数（分までの日時）は details
  assertEqual([/約3,123万回（12月23日 6時 時点・YouTube）です/.test(fresh.text), all(fresh).includes("31,234,567回（2026年12月23日 06:00 時点）")], [true, true], "qaV461: 取得の数は取得の日時（日本時間）つき");
  const stale = ask("とくべチュの再生回数は？", "2026-12-28");
  assertEqual(/約3,123万回（12月23日 6時 時点・YouTube）でした（自動の取得が止まっているため、最新の数ではありません）/.test(stale.text), true, "qaV461: 3日を過ぎた数は「最新の数ではありません」");
  const expired = all(ask("とくべチュの再生回数は？", "2027-01-25"));
  assertEqual([/31,234,567/.test(expired), /3,123万/.test(expired)], [false, false], "qaV461: 30日を過ぎた数は言わない");
  resetOfficialVideoStats();
}

// ---- 2. 曲のライブ映像・細かい形（しゅきぴのライブ映像見たい・とくべチュの FAN CAM） ----
function runSongVideoTests() {
  const shukipi = ask("しゅきぴのライブ映像見たい");
  assertEqual([shukipi.intent, shukipi.status], ["officialVideos", "notFound"], "qaV461: しゅきぴのライブ映像は図鑑に無い（notFound）");
  assertEqual(/MV・公式動画図鑑には登録がありません（調べた範囲/.test(shukipi.text), true, "qaV461: 無いときは「登録がありません（調べた範囲）」");
  assertEqual(/披露の記録/.test(all(shukipi)), true, "qaV461: ライブ映像が無い曲は披露の記録を添える");
  // 同じ種類：別の曲・言い方違い（ある曲）
  [["とくべチュのライブ映像ある？", "tokubechu-shite"], ["ラストノートしか知らないのライブ映像見たい", "last-note-shika-shiranai"], ["祝祭のライブの動画ある？", "shukusai"], ["The 5thのライブ映像", "the-5th"], ["ヒロインズのライブ映像見せて", "heroines"]].forEach(([question, songId]) => {
    const answer = ask(question);
    assertEqual([answer.intent, answer.answerSongId], ["officialVideos", songId], `qaV461: 「${question}」→ ${songId} の公式動画`);
    if (answer.status === "answer") assertEqual(/ライブ映像は、MV・公式動画図鑑に\d+本あります/.test(answer.text), true, `qaV461: 「${question}」本数を言う`);
  });
  // 細かい形（variant）で絞る
  const fancam = ask("とくべチュのFAN CAM");
  assertEqual(/FAN CAMは、MV・公式動画図鑑に10本あります/.test(fancam.text), true, "qaV461: 「とくべチュのFAN CAM」は FAN CAM だけ（10本）");
  assertEqual(/Dance Focus|Position Shuffle/.test(all(fancam)), false, "qaV461: FAN CAM の答えにほかの形を混ぜない");
  [["FAN CAM", "fancam"], ["ファンカム", "fancam"], ["推しカメラ", "fancam"], ["Dance Focus", "dance-focus"], ["ダンスフォーカス", "dance-focus"], ["THE FIRST TAKE", "first-take"], ["ファーストテイク", "first-take"], ["ソロVer", "solo"], ["ポジションシャッフル", "position-shuffle"], ["それでは聴いてください", "soredewa"]].forEach(([word, variant]) => {
    assertEqual(readVideoVariant(word), variant, `qaV461: 「${word}」→ ${variant}`);
  });
  assertEqual(readVideoVariant("ライブ映像"), null, "qaV461: 細かい形の言葉が無ければ null");
}

// ---- 3. メンバーが中心の動画（衣織のFAN CAMある？） ----
function runMemberVideoTests() {
  const iori = ask("衣織のFAN CAMある？");
  assertEqual([iori.intent, iori.status, iori.answerMemberId], ["memberOfficialVideos", "answer", "noguchi-iori"], "qaV461: 衣織の FAN CAM");
  assertEqual(/野口衣織が中心の FAN CAM は、MV・公式動画図鑑に1本あります：「とくべチュ、して」の FAN CAM/.test(iori.text), true, "qaV461: 衣織の FAN CAM は とくべチュの1本");
  const focus = actionsOf(iori).find((action) => action.type === "officialVideos" && action.focusVideoId);
  assertEqual(Boolean(focus) && focus.songId === "tokubechu-shite", true, "qaV461: 図鑑のその動画へ（focusVideoId）");
  assertEqual(hasYoutube(iori) && hasLinkKind(iori, "member"), true, "qaV461: YouTube とメンバーのページへのリンク");
  // 同じ種類：別のメンバー・愛称・言い方違い
  [
    ["えみりのダンスフォーカス見たい", "otani-emiri", /Dance Focus は、MV・公式動画図鑑に2本/],
    ["あんなのFAN CAM見たい", "yamamoto-anna", /FAN CAM は、MV・公式動画図鑑に1本/],
    ["りさのファンカム", "otoshima-risa", /FAN CAM は/],
    ["きあらのソロVer見たい", "saito-kiara", /ソロ Ver\. の MV は、MV・公式動画図鑑に1本/],
    ["しょこのダンス映像ある？", "takiwaki-shoko", /ダンス映像は、MV・公式動画図鑑に3本/],
    ["舞香のTHE FIRST TAKEある？", "sasaki-maika", /THE FIRST TAKE は、MV・公式動画図鑑に1本/],
    ["衣織のメイキングある？", "noguchi-iori", /メイキングは、MV・公式動画図鑑に1本/],
    ["はなちゃんのFAN CAMある？", "oba-hana", /FAN CAM は/],
    ["さなつんのDance Focusある？", "morohashi-sana", /Dance Focus は/],
  ].forEach(([question, memberId, pattern]) => {
    const answer = ask(question);
    assertEqual([answer.intent, answer.answerMemberId], ["memberOfficialVideos", memberId], `qaV461: 「${question}」→ ${memberId} の中心の動画`);
    assertEqual(pattern.test(answer.text), true, `qaV461: 「${question}」の答えの文`);
  });
  // 無いもの：推測で作らない
  const none = ask("ひとみのTHE FIRST TAKEある？");
  assertEqual([none.intent, none.status], ["memberOfficialVideos", "notFound"], "qaV461: 髙松瞳の THE FIRST TAKE は無い");
  assertEqual(/登録がありません（調べた範囲/.test(none.text), true, "qaV461: 無いときは「調べた範囲」");
  assertEqual(/髙松瞳が中心のほかの公式動画/.test(all(none)), true, "qaV461: 無いときはほかの中心の動画を案内");
  const live = ask("衣織のライブ映像ある？");
  assertEqual(live.status === "notFound" && /グループのライブ映像は、曲や公演の名前で/.test(all(live)), true, "qaV461: 本人が中心のライブ映像は無い → 曲・公演で聞く案内");
  // ソロ歌唱：少人数の映像を「ソロ」と言わない
  const solo = ask("さなつんのソロ歌唱ある？");
  // 【v463 info11】「それでは聴いてください」は公式の説明が「前口上 mini podcast」（2人で歌詞についておしゃべりする回）なので、
  // 種類を歌唱から「そのほか」に直した。少人数で歌う歌唱映像は THE FIRST TAKE の1本になる（前は「それでは聴いてください」2本も数えていた）
  assertEqual(/諸橋沙夏が1人で映るソロの映像は、MV・公式動画図鑑に1本あります：「ナツマトペ」のソロ Ver\.。少人数で歌う歌唱映像も1本あります。/.test(solo.text), true, "qaV461: ソロ歌唱は1人の映像と少人数の映像を分ける");
  assertEqual(ask("衣織が1人で歌ってる動画ある？").intent, "memberOfficialVideos", "qaV461: 「1人で歌ってる動画」も中心の動画");
  // 全員の映像に memberIds を付けない決まり：中心の動画の答えに、全員の MV（本編）は入らない
  const guide = answerMemberVideos("noguchi-iori");
  assertEqual(/［MV］/.test(all(guide)), false, "qaV461: 本編の MV（全員）を中心の動画に入れない");
}

// ---- 4. センター曲の公式動画（はなちゃんのセンター曲のMV見たい） ----
function runCenterVideoTests() {
  const hana = ask("はなちゃんのセンター曲のMV見たい");
  assertEqual([hana.intent, hana.answerMemberId], ["centerSongOfficialVideos", "oba-hana"], "qaV461: はなちゃんのセンター曲の MV");
  assertEqual(/大場花菜のセンター曲で公式 MV があるのは、4曲です（発売の順）：「祝祭」・「ラブロケ」・「海とレモンティー」・「夏名残サマーチューン」/.test(hana.text), true, "qaV461: 4曲を発売の順に");
  assertEqual(/Wセンター/.test(all(hana)) && /歴代センターと同じ数え方/.test(all(hana)), true, "qaV461: W センターと数え方を書く");
  assertEqual(hasYoutube(hana) && actionsOf(hana).some((action) => action.type === "officialVideos" && action.songId) && hasLinkKind(hana, "member"), true, "qaV461: MV・図鑑・メンバーのページへ");
  [
    ["まいかのセンター曲のMV", "sasaki-maika", /公式 MV があるのは、12曲/],
    ["衣織のセンター曲のダンプラ見たい", "noguchi-iori", /Dance Practice があるのは、2曲/],
    ["さなつんのセンター曲の公式動画ある？", "morohashi-sana", /公式動画があるのは、3曲/],
    ["ひとみがセンターの曲のMV", "takamatsu-hitomi", /公式 MV があるのは、\d+曲/],
    ["大場花菜がセンターの曲のMV見せて", "oba-hana", /公式 MV があるのは、4曲/],
  ].forEach(([question, memberId, pattern]) => {
    const answer = ask(question);
    assertEqual([answer.intent, answer.answerMemberId], ["centerSongOfficialVideos", memberId], `qaV461: 「${question}」→ ${memberId} のセンター曲の動画`);
    assertEqual(pattern.test(answer.text), true, `qaV461: 「${question}」の答えの文`);
  });
  assertEqual(answerCenterSongVideos("oba-hana", { kind: "live" }).text.includes("大場花菜のセンター曲"), true, "qaV461: 種類を変えても同じ数え方");
  // 今までの答えのまま（センターの数・初センター・条件つき）
  [["衣織のセンター曲は？", "songsCenteredBy"], ["衣織の初センター曲は？", "centerFactsFirst"], ["大場花菜がセンターの曲", "songsCenteredBy"]].forEach(([question, intent]) => {
    assertEqual(ask(question).intent, intent, `qaV461: 「${question}」は今までの答え（${intent}）`);
  });
}

// ---- 5. 公演の公式映像（この公演の公式映像ある？） ----
function runLiveVideoTests() {
  const conversation = createQaConversation();
  ask("6th ANNIVERSARY PREMIUM CONCERTのセトリは？", "2026-12-23", conversation);
  const followed = ask("この公演の公式映像ある？", "2026-12-23", conversation);
  assertEqual([followed.intent, followed.status], ["officialVideosOfLive", "answer"], "qaV461: 「この公演の公式映像」は前の答えの公演");
  assertEqual(/「＝LOVE 6th ANNIVERSARY PREMIUM CONCERT」（開催：2023年10月18日〜19日）の公式 YouTube の映像は、MV・公式動画図鑑に10本/.test(followed.text), true, "qaV461: 公演名・開催日・本数");
  assertEqual(/映像商品（Blu-ray・DVD）：ライブの映像商品は、登録上1作/.test(all(followed)), true, "qaV461: Blu-ray・DVD の答えも一緒に（公式映像は両方の意味がある）");
  const showAction = actionsOf(followed).find((action) => action.type === "officialVideos" && action.tab === "shows");
  assertEqual(showAction?.liveId, "live-6th-anniversary", "qaV461: 図鑑の「公演から探す」のその公演へ（liveId）");
  assertEqual(hasLinkKind(followed, "liveHub") && hasYoutube(followed), true, "qaV461: ライブ履歴・YouTube へ");
  // 同じ種類：別の公演・言い方違い
  [["9周年ライブの公式動画", "live-9th-anniversary-premium-concert"], ["6th ANNIVERSARY PREMIUM CONCERTの公式映像ある？", "live-6th-anniversary"], ["4th ANNIVERSARY PREMIUM CONCERTの公式YouTubeの映像ある？", "live-4th-anniversary"]].forEach(([question, liveId]) => {
    const answer = ask(question);
    assertEqual(answer.intent, "officialVideosOfLive", `qaV461: 「${question}」→ 公演の公式映像`);
    assertEqual(actionsOf(answer).some((action) => action.liveId === liveId), true, `qaV461: 「${question}」→ ${liveId}`);
  });
  // 別の言い方で前の公演を指す
  ["その公演の公式YouTubeある？", "このライブの公式動画ある？"].forEach((question) => {
    const conv = createQaConversation();
    ask("6th ANNIVERSARY PREMIUM CONCERTのセトリは？", "2026-12-23", conv);
    assertEqual(ask(question, "2026-12-23", conv).intent, "officialVideosOfLive", `qaV461: 「${question}」も前の答えの公演`);
  });
  // 図鑑に無い公演：推測しない（STADIUM LIVE は公式 YouTube の映像の登録が無い）
  const stadium = answerLiveOfficialVideos("live-stadium-beyond-kyun");
  assertEqual(/登録がありません（調べた範囲）/.test(stadium.text), true, "qaV461: 図鑑に無い公演は「登録がありません（調べた範囲）」");
  // 前の公演が無いときは答えない（今までの答え）
  assertEqual(ask("この公演の公式映像ある？").intent === "officialVideosOfLive", false, "qaV461: 前の答えの公演が無いときは決めつけない");
}

// ---- 6. 何の日（9月6日って何の日？・去年の今日イコラブ何してた？） ----
function runOnThisDayTests() {
  const sept = ask("9月6日って何の日？");
  assertEqual([sept.intent, sept.status], ["onThisDay", "answer"], "qaV461: 9月6日は何の日");
  assertEqual(/2017年9月6日（9年前・発売日）：1stシングル「＝LOVE」発売/.test(all(sept)), true, "qaV461: デビューの日の出来事");
  const sheet = (answer) => actionsOf(answer).find((action) => action.type === "onThisDay");
  assertEqual(sheet(sept)?.date, "2026-09-06", "qaV461: その日の「何の日」のシートへ");
  assertEqual(/公式の予定（カレンダー）：9月6日/.test(all(sept)), true, "qaV461: 来年の予定は「予定」のまま（載っていたもの、と言わない）");
  const lastYear = ask("去年の今日イコラブ何してた？");
  assertEqual(lastYear.intent, "onThisDay", "qaV461: 去年の今日");
  assertEqual(/予定として載っていたものが3件あります（行われたかの記録ではありません）/.test(lastYear.text), true, "qaV461: 過ぎた日の予定は「行われた」と言わない");
  assertEqual(sheet(lastYear)?.date, "2025-12-23", "qaV461: 去年の今日のシート（2025-12-23）");
  // 同じ種類：別の日・言い方違い
  [
    ["今日って何の日？", "2026-12-23"],
    ["12/31は何の日？", "2026-12-31"],
    ["クリスマスは何の日", "2026-12-25"],
    ["明日は何の日？", "2026-12-24"],
    ["3年前の今日何があった？", "2026-12-23"], // シートの範囲（去年〜来年）の外は今年の同じ日
    ["一昨年の今日って何してた？", "2026-12-23"],
    ["1月19日は何の日？", "2026-01-19"],
  ].forEach(([question, date]) => {
    const answer = ask(question);
    assertEqual(answer.intent, "onThisDay", `qaV461: 「${question}」→ 何の日`);
    assertEqual(sheet(answer)?.date, date, `qaV461: 「${question}」のシートの日 ${date}`);
  });
  assertEqual(sheet(ask("明日は何の日？", "2026-12-31"))?.date, "2027-01-01", "qaV461: 12/31 の明日は来年の 1/1（年をまたぐ）");
  assertEqual(sheet(ask("2月29日は何の日？"))?.date ?? null, null, "qaV461: 範囲にうるう年が無い 2/29 は今日のシート");
  assertEqual(sheet(ask("2月29日は何の日？", "2027-03-01"))?.date, "2028-02-29", "qaV461: 範囲の中のうるう年の 2/29");
  // 出来事の無い日もシートを開ける
  const empty = ask("6月2日は何の日？");
  if (empty.status === "notFound") assertEqual(Boolean(sheet(empty)), true, "qaV461: 出来事の無い日もシートへの行き先がある");
  assertEqual(/MV 再生の節目〈発表した日〉/.test(sept.evidence?.[0]?.label ?? ""), true, "qaV461: 根拠に MV の節目（発表した日）・初出演・フェスを書く");
}

// ---- 7. 最近増えた聖地は？ ----
function runRecentSeichiTests() {
  const latest = SEICHI_RECENT_ADDITIONS[0];
  ["最近増えた聖地は？", "最近追加された聖地は？", "新しい聖地ある？", "新しく追加された聖地教えて", "最新の聖地は？"].forEach((question) => {
    const answer = ask(question);
    assertEqual(answer.intent, "seichiRecentAdditions", `qaV461: 「${question}」→ 最近追加した聖地`);
    const text = all(answer);
    assertEqual(/足した日を記録していない/.test(text), false, `qaV461: 「${question}」古い「記録していない」の文を出さない`);
    assertEqual(/「最近追加した順」/.test(text), true, `qaV461: 「${question}」一覧の並びを案内`);
  });
  const answer = ask("最近増えた聖地は？");
  const text = all(answer);
  // 【v470 係D】placeTypes には「今ある場所に登場だけを足した場所」も入る（v470 の国立競技場の限定メニュー＝コラボなど）。
  //   答えの「新しい場所（○か所：…）」は新しい場所（spotIds）だけを数えるので、数え方を答えと同じ spotIds の範囲にそろえた（v465 までは両方が同じだった）
  const types = latest.spotIds.map((id) => latest.placeTypes[id]);
  const collab = types.filter((type) => type === "collab").length;
  const upcoming = types.filter((type) => type === "upcoming").length;
  // 【v471 data 係】v471 の新しい場所は NHK大阪ホール 1 か所（そのほか）だけで、コラボ・予定が 0。答えはそのとき内わけを出さない作り（js/qaV460.js）なので、
  //   内わけがあるときだけ数を確かめ、無いときは内わけの文が出ないことを確かめる
  assertEqual(
    collab || upcoming ? text.includes(`期間限定のコラボ・展示 ${collab}・開催前の予定の会場 ${upcoming}・そのほか ${latest.spotIds.length - collab - upcoming}`) : !text.includes("期間限定のコラボ・展示 0"),
    true,
    "qaV461: 種類ごとの数（コラボ・予定の会場・そのほか。どちらも 0 なら内わけを出さない）"
  );
  // 【v463 qa11・seichi11 の依頼】seichi11 が確かめ直しで「みなとみらいグランドセントラルタワー」（そのほか）を聖地の一覧から確認候補へ移した（聖地 586→585 か所）。
  // そのため v461 の最近の追加は 13→12 か所（コラボ 9・予定 1 は変わらず、そのほか 3→2）。種類ごとの数の確かめ（上の行）はそのまま
  if (latest.version === "v461") assertEqual([collab, upcoming, latest.spotIds.length], [9, 1, 12], "qaV461: v461 は12か所（コラボ 9・予定 1・そのほか 2。seichi11 で1か所を確認候補へ）");
  assertEqual(/メンバーが訪れた場所ではありません/.test(text), collab > 0, "qaV461: コラボはメンバーが訪れた場所ではないと書く（新しい場所にコラボがあるときだけ。v471 は 0）");
  // 「訪れた」は打ち消しの形だけ（コラボ・予定の会場を訪れた聖地と言わない）
  const visits = text.match(/[^。]*訪れ[^。]*/g) ?? [];
  assertEqual(visits.every((sentence) => /ではありません|とは言えません|ではない/.test(sentence)), true, "qaV461: 「訪れた」と言い切らない");
  // 【v465 info12】v465 でカラフルタウン岐阜（コラボ 1 か所）を足し、いちばん新しい回が v461 から v465 になった。
  //   「その前の追加」は、いちばん新しい回の1つ前の回（今は v461）から書く。決め打ちの v460 ではなく控えの並びで確かめる
  const previous = SEICHI_RECENT_ADDITIONS[1];
  assertEqual(Boolean(previous) && text.includes(`その前の追加：${previous.version}（`), true, "qaV461: その前の回の追加も（1つ前の回から）");
  assertEqual(answer.links.filter((link) => link.target?.kind === "seichi").length >= 1, true, "qaV461: 聖地のその場所へ");
  const linked = answer.links.filter((link) => link.target?.kind === "seichi").map((link) => link.target.spotId);
  // 行き先はいちばん新しい回の場所だけ。ロケ地・会場（コラボでない場所＝other）があれば、それを先に（v465 はコラボだけなので、コラボの場所へ）
  const otherIds = latest.spotIds.filter((id) => !latest.placeTypes[id] || latest.placeTypes[id] === "other");
  assertEqual(linked.every((id) => latest.spotIds.includes(id)), true, "qaV461: 行き先はいちばん新しい回の場所");
  assertEqual(linked.slice(0, Math.min(otherIds.length, linked.length)).every((id) => otherIds.includes(id)), true, "qaV461: 行き先はロケ地・会場（コラボでない場所）を先に");
}

// ---- 8. 今日発売されたものは？ ----
function runTodayReleaseTests() {
  ["今日発売されたものは？", "今日リリースのものある？", "本日発売の作品は？", "今日発売のものある？"].forEach((question) => {
    const answer = ask(question);
    assertEqual(answer.intent, "calendar", `qaV461: 「${question}」→ 公式の予定（カレンダー）`);
    assertEqual(/今日（2026年12月23日（水））が発売日です/.test(all(answer)), true, `qaV461: 「${question}」アプリの記録で「今日が発売日」`);
    assertEqual(/発売済み|発売されました/.test(all(answer)), false, `qaV461: 「${question}」日付だけで発売済みと言わない`);
    assertEqual(answer.links.some((link) => link.target?.kind === "liveHub" && link.target.liveId === "live-stadium-beyond-kyun"), true, `qaV461: 「${question}」ライブ履歴のその公演へ`);
  });
  const next = ask("今日発売されたものは？", "2026-12-24");
  assertEqual(/今日が発売日/.test(all(next)), false, "qaV461: 次の日は「今日が発売日」と言わない");
}

// ---- 9. 今までの答えを横取りしない（v460 の基準との差分で見つけて直したもの） ----
function runKeepOldAnswerTests() {
  [
    ["野口伊織が1人で歌ってる曲ある？", "unitSongs"],
    ["諸橋沙夏がひとりで歌ってる曲を教えて", "songConditions"],
    ["いーちゃんが1人で歌ってる曲ってあったよね、なんて曲？", "songConditions"],
    ["髙松瞳が最後に表題曲のセンターをした曲のMVはいつ公開された？", "mvPublished"],
    ["公式YouTubeで山本杏奈が出ている動画のタイトルは？", "youtube"],
    ["公式YouTubeで、佐々木舞香が出ていると確定している動画の本数は？", "youtube"],
  ].forEach(([question, intent]) => {
    assertEqual(ask(question).intent, intent, `qaV461: 「${question}」は今までの答え（${intent}）`);
  });
}

// ---- 10. 行き先の受け口・登録（main.js・sw.js・qaEngine.js の改行） ----
async function runWiringTests() {
  const text = async (path) => (await fetch(path, { cache: "no-store" })).text();
  const main = await text("./js/main.js");
  assertEqual(/action\.type === "onThisDay"[\s\S]{0,400}openOnThisDaySheet\(/.test(main), true, "qaV461: main.js が何の日のシートを開く（type onThisDay）");
  assertEqual(/liveId: action\.liveId \?\? null, focusVideoId: action\.focusVideoId \?\? null/.test(main), true, "qaV461: main.js が図鑑へ liveId・focusVideoId を渡す");
  const sw = await text("./sw.js");
  assertEqual(sw.includes('"./js/qaV461.js"'), true, "qaV461: sw.js に js/qaV461.js");
  const engine = await text("./js/qaEngine.js");
  assertEqual(engine.includes("\r\n") && !/[^\r]\n/.test(engine), true, "qaV461: js/qaEngine.js は CRLF のまま");
}

// カレンダーなし（読めないとき）でも「今日発売」はアプリの記録で答える
function runTodayReleaseWithoutCalendarTests() {
  const answer = ask("今日発売されたものは？");
  assertEqual(answer.status, "answer", "qaV461: カレンダーが無くてもアプリの記録で答える");
  assertEqual(/今日（2026年12月23日（水））が発売日です/.test(answer.text), true, "qaV461: カレンダーが無いときの答えの文");
}

export async function runQaV461Tests() {
  const saved = getCalendarSnapshot();
  runViewCountTests();
  runSongVideoTests();
  runMemberVideoTests();
  runCenterVideoTests();
  runLiveVideoTests();
  runRecentSeichiTests();
  runKeepOldAnswerTests();
  // 予定を使う答え（何の日・今日発売）は、公式の予定の元データ（data/calendar/official-schedule-seed.json）で確かめる
  setCalendarSnapshotForTest({ ...saved, events: [], state: "error", error: "test" });
  runTodayReleaseWithoutCalendarTests();
  try {
    const seed = await (await fetch("./data/calendar/official-schedule-seed.json", { cache: "no-store" })).json();
    setCalendarSnapshotForTest(interpretCalendarData(seed, { now: new Date("2026-12-14T00:00:00Z"), source: "published" }));
    runOnThisDayTests();
    runTodayReleaseTests();
  } finally {
    setCalendarSnapshotForTest(saved);
  }
  await runWiringTests();
}

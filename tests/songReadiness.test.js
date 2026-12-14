// 【2026-12-05 v438新設・CONTRACTS F】曲の「準備の状態」と「音源の準備がない曲は、どのクイズにも出題しない」の回帰テスト。
// 今の songs.js（84曲）は全部音源があるので、テストの間だけ1曲（"love"）の音源のデータ（AUDIO_METADATA）を外して
// 「発表済み・音源の準備はまだ」の曲を作り、全モードの出題の根元から外れることを確かめる（最後に必ず元に戻す）。
import { SONGS, CATEGORY } from "../js/data/songs.js";
import { AUDIO_METADATA, hasAudioSource } from "../js/data/audioMetadata.js";
import {
  isAwaitingAudioSource,
  isQuizReadySong,
  filterQuizReadySongs,
  getSongReadiness,
  describeSongReadiness,
  buildSongReadinessLine,
  todayInJapanForSongs,
} from "../js/songReadiness.js";
import { listAutoAnnouncedSongs, buildAutoAnnouncedSongsSection } from "../js/announcedSongsSection.js";
import {
  filterSongsByCategory,
  buildQuestionsFromSongIds,
  buildReviewQuizQuestions,
  buildQuizQuestions,
} from "../js/quiz.js";
import { QUESTION_SOURCE_TYPE, resolveSongPool, sanitizeSongIds } from "../js/questionSource.js";
import { resolveLyricsQuizSongPool } from "../js/lyricsQuizQuestionBuilder.js";
import { buildBattleQuestions, validateBattleConfig } from "../js/localBattle.js";
import {
  getBattleMode,
  createDefaultSettings,
  resolveSongPoolForSettings,
  resolveAllEligibleSongIdsForMode,
  buildQuestionsForMode,
} from "../js/battleModes/index.js";
import { buildQuestionSourceFromSettings } from "../js/partyBattleEngine.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-05";
const AWAITING_ID = "love"; // テストの間だけ「音源の準備がない曲」にする曲（表題曲）

async function fetchText(path) {
  return (await fetch(path, { cache: "no-store" })).text();
}

function songById(id) {
  return SONGS.find((song) => song.id === id);
}

function idsOfQuestions(questions) {
  return questions.flatMap((question) => [question.song.id, ...question.choices.map((choice) => choice.id)]);
}

export async function runSongReadinessTests() {
  console.log("--- 曲の準備の状態・音源の準備がない曲はクイズに出さない（v438） ---");

  // ===== A. 今のデータ（songs.js と音源のデータ）の決まり =====
  assertEqual(SONGS.every((song) => song.readiness === undefined || (typeof song.readiness === "object" && Object.values(song.readiness).every((value) => typeof value === "boolean"))), true, "A: songs.js の readiness（任意）は、歌詞・コールの準備を true/false で書くだけ");
  assertEqual(SONGS.every((song) => song.readiness?.audio === undefined), true, "A: 音源の準備は songs.js に書かない（AUDIO_METADATA＝実際の音源から作るデータで決める）");
  assertEqual(SONGS.every((song) => song.announcedOn === undefined || /^\d{4}-\d{2}-\d{2}$/.test(song.announcedOn)), true, "A: 公式の発表日 announcedOn（任意）は YYYY-MM-DD");
  assertEqual(SONGS.filter(isAwaitingAudioSource).map((song) => song.id), SONGS.filter((song) => !hasAudioSource(song)).map((song) => song.id), "A: 「音源の準備がない曲」は AUDIO_METADATA に無い曲と同じ（別の決め方を作らない）");
  assertEqual(filterQuizReadySongs(SONGS).length, SONGS.filter(hasAudioSource).length, "A: クイズに出せる曲＝音源のデータがある曲");
  assertEqual(isQuizReadySong({ id: "test-dummy-song", category: CATEGORY.TITLE_TRACK }), true, "A: songs.js に無いテスト用の曲は止めない（出題の関数の単体テストを壊さない。songs.js に無い曲は出題の根元で引けない）");
  assertEqual(/^\d{4}-\d{2}-\d{2}$/.test(todayInJapanForSongs()), true, "A: 日本時間の今日");
  assertEqual(todayInJapanForSongs(new Date("2026-12-04T15:30:00Z")), "2026-12-05", "A: 日本時間で日付が変わる（UTC 15:30＝日本 0:30）");

  // ===== B. 準備の状態の札 =====
  const normal = getSongReadiness(songById("koi-hajimemashita"), { today: TODAY });
  assertEqual([normal.origin, normal.audio, normal.quizReady, normal.preRelease, normal.mvPublished], ["app", true, true, false, true], "B: 発売済み・音源ありの曲：クイズに出る");
  assertEqual(describeSongReadiness(normal), { chips: [], pendingText: null }, "B: 普通の曲には札を出さない（曲の一覧を騒がしくしない）");
  const preRelease = getSongReadiness({ ...songById("koi-hajimemashita"), releaseDate: "2027-01-01" }, { today: TODAY });
  assertEqual(describeSongReadiness(preRelease).chips.map((chip) => chip.text), ["発売前"], "B: 音源のある発売前の曲は「発売前」だけ");

  const autoItem = { key: "song:aa11bb22", kind: "song", title: "見本の新曲", date: "2027-01-28", playable: false, readiness: { info: true, audio: false, lyrics: false, calls: false }, review: "auto", source: { label: "＝LOVE 公式サイト DISCOGRAPHY", url: "https://equal-love.jp/discography/detail/999/" } };
  const autoReadiness = getSongReadiness(autoItem, { today: TODAY });
  assertEqual([autoReadiness.origin, autoReadiness.audio, autoReadiness.lyrics, autoReadiness.calls, autoReadiness.quizReady, autoReadiness.preRelease], ["auto", false, false, false, false, true], "B: 自動で見つけた曲：確認前・音源/歌詞/コールはまだ・クイズに出ない・発売前");
  assertEqual(describeSongReadiness(autoReadiness), { chips: [{ key: "auto", text: "公式サイトで発表（アプリでは確認前）" }, { key: "preRelease", text: "発売前" }], pendingText: "音源・歌詞・コールの準備はまだ（クイズには出ません）" }, "B: 自動で見つけた曲の札");
  assertEqual(getSongReadiness({ ...autoItem, playable: true, readiness: { audio: true } }, { today: TODAY }).quizReady, false, "B: 自動の項目が playable:true でも、songs.js に無い曲はクイズに出さない");

  const line = buildSongReadinessLine(autoReadiness);
  assertEqual([...line.querySelectorAll(".song-readiness-chip")].map((chip) => chip.textContent), ["公式サイトで発表（アプリでは確認前）", "発売前"], "B: 札の行（DOM）に札が並ぶ");
  assertEqual(line.querySelector(".song-readiness-pending").textContent, "音源・歌詞・コールの準備はまだ（クイズには出ません）", "B: 札の行に「まだ」の文");
  assertEqual(buildSongReadinessLine(normal), null, "B: 札が無い曲は行を作らない");

  // ===== C. 自動で見つけた新曲の欄（曲の一覧の上） =====
  const items = [
    autoItem,
    { ...autoItem, key: "song:cc33dd44", title: "見本の新曲", date: "2027-01-20" }, // 同じ曲名は1つ
    { ...autoItem, key: "song:ee55ff66", title: "恋、はじめました。" }, // songs.js にもうある曲は出さない
    { ...autoItem, key: "song:1122aabb", title: "見本のカップリング", date: "2027-02-10" },
    { ...autoItem, key: "release:999", kind: "release", title: "見本の作品" }, // 曲ではない
    { ...autoItem, key: "song:3344ccdd", title: "遊べる見本", playable: true }, // 遊べる印の曲は出さない（自動の曲は遊べない決まり）
  ];
  assertEqual(listAutoAnnouncedSongs(items).map((item) => item.title), ["見本のカップリング", "見本の新曲"], "C: 曲だけ・songs.js にある曲と同じ曲名は外す・新しい順");
  assertEqual(listAutoAnnouncedSongs([]), [], "C: 自動の曲が無ければ空");
  const section = buildAutoAnnouncedSongsSection(items, { today: TODAY });
  assertEqual(section.querySelector(".announced-songs-heading").textContent, "公式で発表された新曲（自動取得）", "C: 欄の見出し");
  assertEqual(section.querySelectorAll(".announced-song-card").length, 2, "C: カードは2曲");
  const firstCard = section.querySelector(".announced-song-card");
  assertEqual(firstCard.querySelector(".announced-song-meta").textContent, "発売日：2027年2月10日", "C: 発売日");
  assertEqual(firstCard.querySelector(".song-readiness-pending").textContent, "音源・歌詞・コールの準備はまだ（クイズには出ません）", "C: カードに準備の状態");
  const link = firstCard.querySelector("a");
  assertEqual([link.href, link.target, link.rel.includes("noopener")], ["https://equal-love.jp/discography/detail/999/", "_blank", true], "C: 公式の作品ページは別タブ");
  assertEqual(buildAutoAnnouncedSongsSection([], { today: TODAY }), null, "C: 出す曲が無ければ欄を作らない");

  // ===== D. 「音源の準備がない曲」を作って、全モードの出題の根元から外れることを確かめる =====
  const awaitingSong = songById(AWAITING_ID);
  const savedMetadata = AUDIO_METADATA[AWAITING_ID];
  assertEqual([Boolean(awaitingSong), Boolean(savedMetadata), awaitingSong.category], [true, true, CATEGORY.TITLE_TRACK], "D: テストに使う曲（表題曲・音源のデータあり）");
  delete AUDIO_METADATA[AWAITING_ID];
  try {
    assertEqual([isAwaitingAudioSource(awaitingSong), isQuizReadySong(awaitingSong)], [true, false], "D: 音源のデータを外すと「音源の準備がない曲」になる");
    const awaitingReadiness = getSongReadiness({ ...awaitingSong, readiness: { lyrics: true } }, { today: TODAY });
    assertEqual(describeSongReadiness(awaitingReadiness), { chips: [{ key: "announced", text: "公式発表済み" }, { key: "mvPublished", text: "MV公開済み" }], pendingText: "音源・コールの準備はまだ（クイズには出ません）" }, "D: songs.js の曲で音源がまだ：公式発表済み・MV公開済み・（歌詞は準備済みと書けば）音源とコールがまだ");

    // 通常のクイズ・アウトロ・一瞬・タイムアタック・ローカル対戦・4択の候補（カテゴリから決める）
    for (const value of ["all", "title-track", "title-and-group"]) {
      assertEqual(filterSongsByCategory(SONGS, value).some((song) => song.id === AWAITING_ID), false, `D: カテゴリ「${value}」の出題の元に入らない`);
    }
    assertEqual(filterSongsByCategory(SONGS, "all").length, SONGS.length - 1, "D: ほかの曲は今までどおり");
    // 出題元（全曲・カテゴリ・選んだ曲・お気に入り・プレイリスト・共同選曲）＝オンライン対戦・パーティー・歌詞クイズの元
    assertEqual(sanitizeSongIds([AWAITING_ID, "start", "start"]), ["start"], "D: 曲IDの点検（sanitizeSongIds）で外れる");
    const sources = [
      { type: QUESTION_SOURCE_TYPE.ALL_SONGS },
      { type: QUESTION_SOURCE_TYPE.CATEGORY, categoryFilterValue: "title-track" },
      { type: QUESTION_SOURCE_TYPE.MANUAL_SELECTION, songIds: [AWAITING_ID, "start", "zurui-yo-zurui-ne", "kioku-no-dokoka-de"] },
      { type: QUESTION_SOURCE_TYPE.COLLABORATIVE_SELECTION, songIds: [AWAITING_ID, "start"] },
    ];
    sources.forEach((source) => assertEqual(resolveSongPool(source).includes(AWAITING_ID), false, `D: 出題元「${source.type}」に入らない`));
    assertEqual(resolveLyricsQuizSongPool({ type: QUESTION_SOURCE_TYPE.ALL_SONGS }).includes(AWAITING_ID), false, "D: 歌詞クイズの出題元に入らない");
    // オリジナル問題・苦手曲・復習（曲IDから問題を作る）
    const custom = buildQuestionsFromSongIds([AWAITING_ID, "start"], SONGS);
    assertEqual([custom.length, idsOfQuestions(custom).includes(AWAITING_ID)], [1, false], "D: オリジナル問題で選んでいても出題しない・選択肢にも出さない");
    assertEqual(buildQuestionsFromSongIds([AWAITING_ID], SONGS), [], "D: 音源の準備がない曲だけなら0問（開始しない守りは main.js）");
    const review = buildReviewQuizQuestions([awaitingSong, songById("start")], SONGS);
    assertEqual([review.length, idsOfQuestions(review).includes(AWAITING_ID)], [1, false], "D: 復習・苦手曲でも出題しない・選択肢にも出さない");
    // 通常のクイズ（イントロ）の問題づくり：根元のプールから作る
    const intro = buildQuizQuestions(filterSongsByCategory(SONGS, "title-track"), 100);
    assertEqual(idsOfQuestions(intro).includes(AWAITING_ID), false, "D: 表題曲の全問のクイズにも選択肢にも出ない");
    // ローカル対戦（対戦コード。端末の音源では絞らない設計だが、音源の準備がない曲はデータで外れる）
    for (let seed = 1; seed <= 5; seed++) {
      const battle = buildBattleQuestions({ seed, questionCountValue: "all", categoryFilterValue: "title-track", reserveCount: 3 });
      assertEqual(idsOfQuestions(battle).includes(AWAITING_ID), false, `D: ローカル対戦（種 ${seed}）にも出ない`);
    }
    assertEqual(validateBattleConfig({ categoryFilterValue: "title-track" }), null, "D: ローカル対戦は残りの曲で作れる");
    // オンライン対戦（タイムアタック・ランダム・歌詞・アウトロ・一瞬・一瞬の協力）
    const modes = ["timeAttack", "randomPlayback", "lyricsQuiz", "outroQuiz", "instantBattle", "instantCoop"].filter((mode) => getBattleMode(mode));
    assertEqual(modes.length, 6, "D: オンライン対戦のモードが見つかる（テストが空振りしていない）");
    modes.forEach((mode) => {
      const eligible = resolveAllEligibleSongIdsForMode(mode) ?? [];
      assertEqual(eligible.includes(AWAITING_ID), false, `D: オンライン対戦「${mode}」の出題できる曲に入らない`);
      const settings = createDefaultSettings(mode);
      const pool = settings ? resolveSongPoolForSettings(mode, settings) : null;
      if (Array.isArray(pool)) assertEqual(pool.includes(AWAITING_ID), false, `D: オンライン対戦「${mode}」の既定の出題元に入らない`);
    });
    if (getBattleMode("instantBattle")) {
      const settings = { ...createDefaultSettings("instantBattle"), categoryFilterValue: "title-track" };
      const questions = buildQuestionsForMode("instantBattle", settings, 12345, 3) ?? [];
      assertEqual(JSON.stringify(questions).includes(`"${AWAITING_ID}"`), false, "D: オンライン一瞬バトルの問題にも出ない");
    }
    // パーティー（出題元は resolveSongPool を通る）
    for (const songSource of ["all", "title-track", "title-and-group"]) {
      assertEqual(resolveSongPool(buildQuestionSourceFromSettings({ songSource })).includes(AWAITING_ID), false, `D: パーティー（${songSource}）の出題元に入らない`);
    }
  } finally {
    AUDIO_METADATA[AWAITING_ID] = savedMetadata;
  }
  assertEqual([hasAudioSource(awaitingSong), isQuizReadySong(awaitingSong), filterSongsByCategory(SONGS, "all").length], [true, true, SONGS.length], "D: テストのあと、元に戻っている");

  // ===== E. 画面のつなぎ（読み込むだけで DOM に触れる画面はソースで確かめる） =====
  const songlist = await fetchText("js/songlist.js");
  assertEqual(songlist.includes("buildSongReadinessLine(getSongReadiness(song"), true, "E: 曲の一覧の行に準備の状態の札");
  assertEqual(songlist.includes('textContent = "音源・歌詞 Coming Soon"'), false, "E: 「音源・歌詞 Coming Soon」の1行は札に置き換えた");
  assertEqual(songlist.includes("buildAutoAnnouncedSongsSection(") && songlist.includes("onAutoFeedDataChange("), true, "E: 曲の一覧の上に、自動で見つけた新曲の欄（索引が変わったら描き直す）");
  const custom = await fetchText("js/customQuizScreen.js");
  assertEqual(custom.includes("isAwaitingAudioSource(song)") && custom.includes("checkbox.disabled = true"), true, "E: オリジナル問題の選曲：音源の準備がない曲は選べない");
  assertEqual((custom.match(/input\[type="checkbox"\]:not\(:disabled\)/g) ?? []).length, 2, "E: オリジナル問題の「全選択」（シングルごと・全曲）は選べない曲を選ばない");
  const discography = await fetchText("js/discographyScreen.js");
  assertEqual(discography.includes("buildSongReadinessLine(getSongReadiness(song"), true, "E: 作品の詳細の曲の行にも札");
  const main = await fetchText("js/main.js");
  // 2026-12-15 v450：始めない理由を画面に出すようにしたので、console.warn の文を「理由は画面に表示済み」へ直した（数は同じ3か所）。
  assertEqual((main.match(/出題を作れないため始めません（理由は画面に表示済み）/g) ?? []).length, 3, "E: オリジナル問題（イントロ・アウトロ・ランダム）は0問のまま始めない");
  const instant = await fetchText("js/instantChallengeScreen.js");
  assertEqual(instant.includes("isQuizReadySong(song)"), true, "E: 一瞬チャレンジの「選んだ曲」からも外す");
  const sw = await fetchText("sw.js");
  assertEqual(["./js/songReadiness.js", "./js/announcedSongsSection.js"].every((file) => sw.includes(`"${file}"`)), true, "E: 新しいファイルを Service Worker の一覧に");
}

// 【2026-12-15 v450 data 新設】全楽曲・図鑑データの整合性テスト。
// 同じ曲の事実（曲名・発売日・収録作品・表題曲／カップリング・TYPE・歌唱メンバー・センター・公式 MV のリンク・参加の例外）が、
// データの持ち主（songs.js と、そこを参照する各データ）・画面の計算（メンバーのページ・歴代センター・クイズの出題）・質問AIで
// 食い違わないかを確かめる。曲・作品・メンバーのデータを足して食い違いが出たら、ここが落ちる。
//
// 【元のデータと派生の地図】（詳しくは C:\EqualLove-ai-lab\v450\data\NOTES.md）
//   元：js/data/songs.js（曲の事実）・members.js（加入・卒業）・cdBonus.js（CD の TYPE ごとの曲順＝公式 DISCOGRAPHY の写し）・
//       seichiMvLedger.js（公式 MV の有無）・centerSources.js（センターの根拠）・groupHistory.js（休止中の参加の例外）
//   派生：discography.js（作品の枠）・centerChart.js（歴代センター・個人ページ）・memberUtils.js・quiz.js（出題の曲）・質問AI
//
// 【歌詞】歌詞本文・ヒントは読まない（曲 ID の参照だけを確かめる）。
import { SONGS, CATEGORY } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { CD_BONUS_WORKS } from "../js/data/cdBonus.js";
import { SEICHI_MV_LEDGER } from "../js/data/seichiMvLedger.js";
import { CENTER_SOURCES } from "../js/data/centerSources.js";
import { SONG_PARTICIPATION_EXCEPTIONS, MEMBER_HIATUS } from "../js/data/groupHistory.js";
import { ALBUM_TRACK_LISTS, DISCOGRAPHY } from "../js/data/discography.js";
import { SETLIST_PERFORMANCES, MEMBER_SOLO_SETLISTS } from "../js/data/setlists.js";
import { SONG_RECORDS } from "../js/data/cdSales.js";
import { SONG_CALL_CREDITS } from "../js/data/songCallCredits.js";
import { TV_APPEARANCE_RECORDS } from "../js/data/tvAppearances.js";
import { ANNIVERSARY_EVENTS } from "../js/data/anniversaryHistory.js";
import { SEICHI_APPEARANCES } from "../js/data/seichiAppearances.js";
import { AUDIO_METADATA } from "../js/data/audioMetadata.js";
import { LYRICS_SUPERSEDED_CONTENT_HASHES } from "../js/data/lyricsSupersededVersions.js";
import { LYRICS_UNIQUENESS_MANUAL_EXCLUSIONS } from "../js/data/lyricsUniquenessManualList.js";
import { songVideoKind, songVideoButtonLabel, songVideoLinkLabel, isOfficialMvLink } from "../js/songVideo.js";
import { summarizeMemberCenters, classifyCenter } from "../js/centerChart.js";
import { getMemberCenterSongs, getMemberFirstCenterSong } from "../js/memberUtils.js";
import { filterSongsByCategory } from "../js/quiz.js";
import { hasAudioSource } from "../js/data/audioMetadata.js";
import { getSongReadiness } from "../js/songReadiness.js";
import { answerQuestion } from "../js/qaEngine.js";
import { loadSeedCalendarForQaTests } from "./qaNatural.test.js";
import { assertEqual } from "./test-utils.js";

const SONG_BY_ID = new Map(SONGS.map((song) => [song.id, song]));
const MEMBER_BY_NAME = new Map(MEMBERS.map((member) => [member.name, member]));
const ordinal = (n) => `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`;
const activeAt = (member, date) => member.joinDate <= date && (!member.graduationDate || member.graduationDate > date);
const youtubeIdOf = (url) => /[?&]v=([A-Za-z0-9_-]{11})/.exec(String(url ?? ""))?.[1] ?? null;
// 曲名の表記の違い（全角・半角、“”と"、〜と～、空白、かぎかっこ）をそろえる。表記の差は公式の書き方の写しなので許す
const looseTitle = (text) => String(text ?? "").normalize("NFKC").replace(/[\s「」『』"“”'’]/g, "").replace(/[〜~]/g, "~").toLowerCase();
const workBase = (song) => song.single.replace(/(収録)?(（.*）)?$/, "");
// 発売前の曲（新曲の発表直後）。センター・MV の台帳がまだ決まらないことがあるので、その確かめからは外す
const TODAY = new Date().toISOString().slice(0, 10);
const RELEASED_SONGS = SONGS.filter((song) => song.releaseDate <= TODAY);

// 発売日に在籍していない人が歌唱メンバーにいてよい曲（理由と出典つき）。足すときは必ず根拠を書く
const RELEASED_AFTER_GRADUATION = {
  "kimi-dake-no-hanamichi": {
    memberName: "齊藤なぎさ",
    reason: "卒業ソング。在籍中の卒業コンサート（2023-01-13）で初披露し、配信は卒業後の 2023-03-22",
    url: "https://prtimes.jp/main/html/rd/p/000003653.000013546.html",
  },
};

// ---- 1. songs.js の中 ----
function runSongsInternalTests() {
  assertEqual(new Set(SONGS.map((song) => song.id)).size, SONGS.length, "曲：id が重ならない");
  assertEqual(new Set(SONGS.map((song) => song.title)).size, SONGS.length, "曲：曲名が重ならない");
  // youtubeUrl は任意（無い曲はボタンを出さない）。あるときだけ形と重なりを確かめる
  const songsWithVideo = SONGS.filter((song) => song.youtubeUrl);
  assertEqual(songsWithVideo.filter((song) => !youtubeIdOf(song.youtubeUrl)).map((song) => song.id), [], "曲：YouTube の URL の形（js/data/songs.js の youtubeUrl を https://www.youtube.com/watch?v=… にする）");
  assertEqual(new Set(songsWithVideo.map((song) => youtubeIdOf(song.youtubeUrl))).size, songsWithVideo.length, "曲：YouTube の動画が曲どうしで重ならない（js/data/songs.js の youtubeUrl）");
  assertEqual(SONGS.filter((song) => !/^\d{4}-\d{2}-\d{2}$/.test(song.releaseDate)).map((song) => song.id), [], "曲：発売日の形");
  // 作品の番号・作品名・表題曲かどうか
  const badLabel = SONGS.filter((song) => {
    const [kind, number] = song.workId.split("-");
    if (kind === "single") return !song.single.startsWith(`${ordinal(Number(number))}シングル`);
    if (kind === "album") return !song.single.startsWith(`${ordinal(Number(number))}アルバム`);
    if (kind === "digital") return !song.single.startsWith("配信限定");
    return false;
  });
  assertEqual(badLabel.map((song) => song.id), [], "曲：workId の番号と single の「〇thシングル」が同じ");
  assertEqual(
    SONGS.filter((song) => song.workId.startsWith("single-") && (song.category === CATEGORY.TITLE_TRACK) === /収録/.test(song.single)).map((song) => song.id),
    [],
    "曲：シングルの表題曲は「収録」なし、ほかの曲は「〇〇収録」"
  );
  assertEqual(
    SONGS.filter((song) => song.workId.startsWith("single-") && song.category === CATEGORY.TITLE_TRACK && !song.single.includes(`「${song.title}`) && !song.single.includes(`${song.title}」`)).map((song) => song.id),
    [],
    "曲：表題曲の曲名が作品名と同じ書き方（Want you！Want you！ も全角の！で公式どおり。違ったら js/data/songs.js の title か single を公式 DISCOGRAPHY に合わせる）"
  );
  const works = new Map();
  SONGS.forEach((song) => works.set(song.workId, [...(works.get(song.workId) ?? []), song]));
  works.forEach((songs, workId) => {
    assertEqual(new Set(songs.map((song) => song.releaseDate)).size, 1, `作品：${workId} の曲の発売日がそろう（js/data/songs.js の releaseDate）`);
    assertEqual(new Set(songs.map(workBase)).size, 1, `作品：${workId} の作品名の書き方がそろう（js/data/songs.js の single）`);
    if (workId.startsWith("single-")) assertEqual(songs.some((song) => song.category === CATEGORY.TITLE_TRACK), true, `作品：${workId} に表題曲がある`);
  });
  assertEqual(DISCOGRAPHY.map((entry) => entry.workId).sort(), [...works.keys()].sort(), "作品：作品の枠（js/data/discography.js）は songs.js の workId と同じ（新しい作品は discography.js にも足す）");
  // 歌唱メンバー・センター
  const names = new Set(MEMBERS.map((member) => member.name));
  const problems = [];
  SONGS.forEach((song) => {
    (song.members ?? []).forEach((name) => {
      if (!names.has(name)) problems.push(`${song.id}: 歌唱 ${name} が members.js に無い`);
      else if (!activeAt(MEMBER_BY_NAME.get(name), song.releaseDate) && RELEASED_AFTER_GRADUATION[song.id]?.memberName !== name) problems.push(`${song.id}: 歌唱 ${name} は発売日に在籍していない`);
    });
    if (song.members && song.category !== CATEGORY.UNIT_SONG) problems.push(`${song.id}: members があるのに ${song.category}`);
    if (!song.members && song.category === CATEGORY.UNIT_SONG) problems.push(`${song.id}: ユニット曲なのに members が無い`);
    if (!song.center) {
      if (song.centerType) problems.push(`${song.id}: center が無いのに centerType`);
      return;
    }
    const shapeOk = { all: song.center.length === 1 && song.center[0] === "全員", single: song.center.length === 1 && song.center[0] !== "全員", double: song.center.length >= 2, none: song.center.length === 0 }[song.centerType];
    if (!shapeOk) problems.push(`${song.id}: centerType ${song.centerType} と center ${song.center.join("・")}`);
    const absent = SONG_PARTICIPATION_EXCEPTIONS.filter((entry) => entry.songIds.includes(song.id) && entry.singing?.value === "absent").map((entry) => MEMBERS.find((member) => member.id === entry.memberId)?.name);
    song.center.filter((name) => name !== "全員").forEach((name) => {
      if (!names.has(name)) problems.push(`${song.id}: センター ${name} が members.js に無い`);
      else if (!activeAt(MEMBER_BY_NAME.get(name), song.releaseDate)) problems.push(`${song.id}: センター ${name} は発売日に在籍していない`);
      if (song.members && !song.members.includes(name)) problems.push(`${song.id}: センター ${name} が歌唱メンバーにいない`);
      if (absent.includes(name)) problems.push(`${song.id}: センター ${name} が休止で不参加の記録`);
    });
  });
  assertEqual(problems, [], "曲：歌唱メンバー・センターが members.js・在籍の期間・休止の記録と食い違わない（songs.js の members・center か groupHistory.js を直す。卒業後の発売なら上の RELEASED_AFTER_GRADUATION に出典つきで足す）");
  Object.entries(RELEASED_AFTER_GRADUATION).forEach(([songId, entry]) => {
    const song = SONG_BY_ID.get(songId);
    assertEqual(Boolean(song?.members?.includes(entry.memberName) && !activeAt(MEMBER_BY_NAME.get(entry.memberName), song.releaseDate) && entry.url), true, `曲：卒業後の発売の例外「${song?.title}」は今も必要で、出典がある`);
  });
}

// ---- 2. CD の TYPE（公式 DISCOGRAPHY の写し）と収録作品 ----
function runCdTests() {
  const mismatches = [];
  const unlabeledInLabeledWork = [];
  CD_BONUS_WORKS.forEach((work) => {
    const songs = SONGS.filter((song) => song.workId === work.workId);
    const labeled = songs.some((song) => /（Type-/.test(song.single));
    songs.forEach((song) => {
      const types = work.types.filter((type) => type.tracks.some((track) => track.songId === song.id && !track.instrumental && !track.version)).map((type) => type.id);
      const label = /（Type-([^）〈]*)/.exec(song.single)?.[1] ?? null;
      if (label && label !== types.join("/")) mismatches.push(`${song.id}: 収録 Type-${label} ／ CD は ${types.join("/")}`);
      if (labeled && !label && types.length < work.types.length) unlabeledInLabeledWork.push(`${song.id}: ${types.join("/")}`);
    });
  });
  assertEqual(mismatches, [], "CD：曲の「収録（Type-〇）」が CD・特典映像図鑑の TYPE の曲順と同じ（songs.js の single の（Type-〇）か cdBonus.js の tracks を公式 DISCOGRAPHY に合わせる）");
  assertEqual(unlabeledInLabeledWork, [], "CD：同じ作品で TYPE を書いている曲があれば、一部の TYPE だけの曲はみな TYPE を書く（狂想カタストロフィ＝Type-B/E。songs.js の single に「（Type-〇/〇）」を足す）");
  Object.entries(ALBUM_TRACK_LISTS).forEach(([workId, list]) => {
    assertEqual([...new Set(list.tracks.map((track) => track.songId))].sort(), SONGS.filter((song) => song.workId === workId).map((song) => song.id).sort(), `CD：${workId} の収録順に、その作品の曲がすべてある（js/data/discography.js の ALBUM_TRACK_LISTS）`);
  });
}

// ---- 3. 公式 MV のリンク（songs.js・MV の台帳・ボタンの名前） ----
function runMvLinkTests() {
  const ledger = new Map(SEICHI_MV_LEDGER.map((entry) => [entry.songId, entry]));
  assertEqual(RELEASED_SONGS.filter((song) => !ledger.has(song.id)).map((song) => song.id), [], "MV：発売済みの全曲が MV の台帳にある（新曲は js/data/seichiMvLedger.js に mv: \"unknown\" で1行足す。公式 MV を確かめたら official）");
  assertEqual(SEICHI_MV_LEDGER.filter((entry) => !SONG_BY_ID.has(entry.songId)).map((entry) => entry.songId), [], "MV：台帳の曲は songs.js の曲");
  assertEqual(
    SONGS.filter((song) => ledger.get(song.id)?.mv === "official" && youtubeIdOf(ledger.get(song.id).videoUrl) !== youtubeIdOf(song.youtubeUrl)).map((song) => song.id),
    [],
    "MV：台帳の公式 MV と、収録曲一覧の動画が同じ（seichiMvLedger.js の videoUrl と songs.js の youtubeUrl をそろえる）"
  );
  // 台帳で公式 MV でない曲は、songs.js にも MV でない動画の種類（youtubeKind）がある。その逆も
  assertEqual(
    SONGS.filter((song) => song.youtubeUrl && ledger.has(song.id) && (ledger.get(song.id).mv === "official") !== isOfficialMvLink(song)).map((song) => `${song.id}:${ledger.get(song.id)?.mv}/${songVideoKind(song)}`),
    [],
    "MV：「MVを見る」と出すのは、台帳で公式 MV がある曲だけ（MV でない公式動画なら songs.js に youtubeKind を書く。種類は js/songVideo.js）"
  );
  assertEqual(
    ["kioku-no-dokoka-de", "start", "kimi-dake-no-hanamichi", "866", "overture"].map((id) => songVideoButtonLabel(SONG_BY_ID.get(id))),
    ["振り付け動画", "振り付け動画", "音源を聴く", "ライブ映像", "音源を聴く"],
    "MV：公式 MV の無い5曲のボタンの名前（公式 YouTube の動画の題名で確かめた 2026-12-15。公式 MV が出たら songs.js の youtubeKind を消し、ここの一覧からも外す）"
  );
  assertEqual(songVideoButtonLabel(SONG_BY_ID.get("love")), "MVを見る", "MV：公式 MV のある曲は「MVを見る」");
  assertEqual(
    ["love", "kioku-no-dokoka-de", "866", "overture"].map((id) => songVideoLinkLabel(SONG_BY_ID.get(id))),
    ["MVを見る", "振り付け動画を見る", "ライブ映像を見る", "公式の音源を聴く"],
    "MV：リンクの文（全体検索・読み上げ）。音源は「見る」でなく「聴く」（js/songVideo.js の linkLabel）"
  );
  assertEqual([getSongReadiness(SONG_BY_ID.get("kioku-no-dokoka-de")).mvPublished, getSongReadiness(SONG_BY_ID.get("love")).mvPublished], [false, true], "MV：振り付け動画だけの曲を「MV 公開済み」にしない");
}

// ---- 4. センターの根拠・参加の例外 ----
function runCenterAndParticipationTests() {
  assertEqual(SONGS.filter((song) => song.center && !CENTER_SOURCES[song.id]).map((song) => song.id), [], "センター：センターのある曲には根拠（js/data/centerSources.js に出典を足す）がある");
  assertEqual(Object.keys(CENTER_SOURCES).filter((id) => !SONG_BY_ID.get(id)?.center), [], "センター：根拠だけがある曲は無い");
  const problems = [];
  SONG_PARTICIPATION_EXCEPTIONS.forEach((entry) => {
    const member = MEMBERS.find((candidate) => candidate.id === entry.memberId);
    if (!member) problems.push(`${entry.id}: memberId`);
    const hiatus = MEMBER_HIATUS.find((record) => record.id === entry.hiatusId);
    entry.songIds.filter((id) => SONG_BY_ID.has(id)).forEach((id) => {
      const song = SONG_BY_ID.get(id);
      if (song.workId !== entry.workId) problems.push(`${entry.id}: ${id} の作品`);
      if (entry.singing?.value === "absent" && song.members?.includes(member?.name)) problems.push(`${entry.id}: ${id} は歌唱メンバーなのに不参加`);
      if (hiatus && !(song.releaseDate >= hiatus.from && (!hiatus.resumedDate || song.releaseDate < hiatus.resumedDate))) problems.push(`${entry.id}: ${id} の発売日が休止の期間の外`);
    });
  });
  assertEqual(problems, [], "参加：休止中の参加の例外が、曲・作品・歌唱メンバー・休止の期間と食い違わない（js/data/groupHistory.js の SONG_PARTICIPATION_EXCEPTIONS）");
}

// ---- 5. ほかのデータからの曲の参照（曲 ID・曲名の書き方） ----
function collectSongRefs(value, where, out, seen = new WeakSet()) {
  if (!value || typeof value !== "object" || seen.has(value)) return out;
  seen.add(value);
  if (Array.isArray(value)) {
    value.forEach((item, index) => collectSongRefs(item, `${where}[${index}]`, out, seen));
    return out;
  }
  if (typeof value.songId === "string") out.push({ id: value.songId, title: value.instrumental || value.version || /\.videos\[/.test(where) ? null : value.title ?? null, where });
  if (Array.isArray(value.songIds)) value.songIds.filter((id) => typeof id === "string").forEach((id) => out.push({ id, title: null, where }));
  Object.entries(value).forEach(([key, child]) => collectSongRefs(child, `${where}.${key}`, out, seen));
  return out;
}
function runReferenceTests() {
  const refs = [
    ...collectSongRefs(CD_BONUS_WORKS, "cdBonus", []),
    ...collectSongRefs(SETLIST_PERFORMANCES, "setlists", []),
    ...collectSongRefs(MEMBER_SOLO_SETLISTS, "soloSetlists", []),
    ...collectSongRefs(SONG_RECORDS, "cdSales", []),
    ...collectSongRefs(SONG_CALL_CREDITS, "callCredits", []),
    ...collectSongRefs(SONG_PARTICIPATION_EXCEPTIONS, "participation", []),
    ...collectSongRefs(TV_APPEARANCE_RECORDS, "tv", []),
    ...collectSongRefs(ANNIVERSARY_EVENTS, "anniversary", []),
    ...collectSongRefs(SEICHI_APPEARANCES, "seichi", []),
  ];
  assertEqual(refs.length > 1000, true, `参照：曲の参照を集めた（${refs.length}件）`);
  assertEqual(refs.filter((ref) => !SONG_BY_ID.has(ref.id) && !/^collab-/.test(ref.id)).map((ref) => `${ref.where}:${ref.id}`), [], "参照：曲 ID はどれも songs.js の曲（合同曲 collab- を除く。出た場所＝where のデータの songId を直す）");
  assertEqual(
    refs.filter((ref) => ref.title && SONG_BY_ID.has(ref.id) && looseTitle(ref.title.replace(/（＝LOVE）$/, "")) !== looseTitle(SONG_BY_ID.get(ref.id).title)).map((ref) => `${ref.where}:「${ref.title}」≠「${SONG_BY_ID.get(ref.id).title}」`),
    [],
    "参照：曲名は songs.js と同じ曲（全角・半角などの書き方の差だけ。出た場所＝where のデータの曲名か songId を直す）"
  );
  const songIds = new Set(SONGS.map((song) => song.id));
  assertEqual(Object.keys(LYRICS_SUPERSEDED_CONTENT_HASHES).filter((id) => !songIds.has(id)), [], "参照：歌詞の古い版の一覧の曲は songs.js の曲");
  assertEqual(Object.keys(LYRICS_UNIQUENESS_MANUAL_EXCLUSIONS).filter((id) => !songIds.has(id)), [], "参照：歌詞クイズの手作業の除外の曲は songs.js の曲");
  const audioIds = Array.isArray(AUDIO_METADATA) ? AUDIO_METADATA.map((entry) => entry.id ?? entry.songId) : Object.keys(AUDIO_METADATA);
  assertEqual(audioIds.filter((id) => !songIds.has(id)), [], "参照：音源の情報の曲は songs.js の曲");
}

// ---- 6. 画面の計算（メンバーのページ・歴代センター・クイズの出題） ----
function runDerivedTests() {
  MEMBERS.forEach((member) => {
    const direct = SONGS.filter((song) => (song.center ?? []).includes(member.name));
    const summary = summarizeMemberCenters(member.name, SONGS);
    const first = [...direct].sort((a, b) => a.releaseDate.localeCompare(b.releaseDate))[0] ?? null;
    assertEqual(
      [getMemberCenterSongs(SONGS, MEMBERS, member.id).length, summary.total, getMemberFirstCenterSong(SONGS, MEMBERS, member.id)?.id ?? null],
      [direct.length, direct.length, first?.id ?? null],
      `画面：${member.name}のセンター曲の数と初センター（個人ページ・歴代センター・songs.js。違ったら js/centerChart.js・memberUtils.js の数え方）`
    );
  });
  assertEqual(RELEASED_SONGS.filter((song) => !song.center && !["solo", "duo"].includes(classifyCenter(song).state) && song.category !== CATEGORY.SPECIAL).map((song) => song.id), [], "画面：発売済みでセンターの無い曲は、ソロ曲・2人の曲・歌の無い曲だけ（センターが発表されたら songs.js の center・centerType と centerSources.js を足す。未発表のまま発売なら、その理由をここの条件に足す）");
  const ready = SONGS.filter(hasAudioSource);
  assertEqual(filterSongsByCategory(SONGS, "all").map((song) => song.id), ready.map((song) => song.id), "クイズ：全曲の出題は、音源の準備がある曲すべて");
  assertEqual(filterSongsByCategory(SONGS, "title-track").map((song) => song.id), ready.filter((song) => song.category === CATEGORY.TITLE_TRACK).map((song) => song.id), "クイズ：表題曲だけの出題は songs.js の表題曲");
  assertEqual(filterSongsByCategory(SONGS, "title-and-group").every((song) => [CATEGORY.TITLE_TRACK, CATEGORY.GROUP_SONG].includes(song.category)), true, "クイズ：表題曲＋全員曲にユニット曲・特別収録曲が入らない");
}

// ---- 7. 質問AI（画面と同じ事実を答える） ----
const japaneseDate = (iso) => {
  const [year, month, day] = iso.split("-").map(Number);
  return `${year}年${month}月${day}日`;
};
function runQaTests() {
  const ask = (question) => answerQuestion(question, { today: "2026-12-15" });
  const ledger = new Map(SEICHI_MV_LEDGER.map((entry) => [entry.songId, entry]));
  const wrong = { date: [], center: [], noCenter: [], mv: [] };
  RELEASED_SONGS.forEach((song) => {
    if (!ask(`${song.title}の発売日は？`).text.includes(japaneseDate(song.releaseDate))) wrong.date.push(song.id);
    const center = ask(`${song.title}のセンターは？`);
    if (song.center?.[0] === "全員") { if (!center.text.includes("全員")) wrong.center.push(song.id); }
    else if (song.center) { if (!song.center.every((name) => center.text.includes(name)) || MEMBERS.some((member) => !song.center.includes(member.name) && center.text.includes(member.name))) wrong.center.push(song.id); }
    else if (!/センターの区別はありません|センターはありません/.test(center.text)) wrong.noCenter.push(song.id);
    if (!ledger.has(song.id)) return;
    const mv = ask(`${song.title}のMVはある？`);
    const official = ledger.get(song.id)?.mv === "official";
    if (official !== /MV はあります|MV の公開日|MV は、公式 YouTube で見られます/.test(mv.text) || (!official && !/公式 YouTube (の MV はありません|にはありません)/.test(mv.text))) wrong.mv.push(song.id);
  });
  assertEqual(wrong.date, [], `質問AI：全${SONGS.length}曲の発売日が songs.js と同じ（「The 5th」を5thシングルと読まない）`);
  assertEqual(wrong.center, [], "質問AI：センターのある曲のセンターが songs.js と同じ（「＝LOVEのセンターは？」も曲として答える）");
  assertEqual(wrong.noCenter, [], "質問AI：ソロ曲・2人の曲・歌の無い曲は、歴代センターと同じく「センターの区別が無い」と答える");
  assertEqual(wrong.mv, [], "質問AI：MV の有無が MV の台帳・収録曲一覧のボタンと同じ（「ラブロケ」のロケを撮影地と読まない）");
  const choreo = ask("記憶のどこかでのMVは？");
  assertEqual([/MV はありません/.test(choreo.text), /振り付け動画/.test(choreo.text), choreo.links.some((link) => link.url === SONG_BY_ID.get("kioku-no-dokoka-de").youtubeUrl)], [true, true, true], "質問AI：MV の無い曲は、公式の振り付け動画へのリンクを「MV」と呼ばずに出す");
  ["866", "start"].forEach((id) => {
    const title = SONG_BY_ID.get(id).title;
    assertEqual([/公式 YouTube にはありません/.test(ask(`${title}のMVはいつ公開？`).text), /公式 YouTube にはありません/.test(ask(`${title}のMVはある？`).text)], [true, true], `質問AI：「${title}」の MV は、公開日を聞いても有無を聞いても同じ言い方（台帳の注記）`);
  });
  assertEqual(["MVはどこで見られる？", "MVを見たい"].map((question) => ask(question).intent), ["mvGuide", "mvGuide"], "質問AI：曲名の無い「MVはどこで見られる？」は、曲名の聞き直しと MV 図鑑へ案内する（特典映像の一覧にしない）");
  const link = ask("ズルいよ ズルいねのMVはどこで見られる？");
  assertEqual([link.intent, link.links[0]?.url], ["mvLink", SONG_BY_ID.get("zurui-yo-zurui-ne").youtubeUrl], "質問AI：「MVはどこで見られる？」に公式 MV のリンク（何枚目のシングルかを答えない）");
  MEMBERS.forEach((member) => {
    const count = SONGS.filter((song) => (song.center ?? []).includes(member.name)).length;
    assertEqual(ask(`${member.name}のセンター曲は何曲？`).text.includes(`${count}曲`), true, `質問AI：${member.name}のセンター曲の数（${count}曲）が個人ページと同じ（卒業コンサートの曲順で数えない）`);
  });
  assertEqual(/歌っている人はいません/.test(ask("Overtureを歌っているのは誰？").text), true, "質問AI：歌の無い曲（Overture）に歌っている人を作らない");
  // 「＝LOVE」を曲として読むのは短い聞き方だけ。グループのことを聞く言い方は、曲「＝LOVE」の答えにしない（js/qaEngine.js の LOVE_GROUP_QUESTION_WORDS）
  [
    "＝LOVEのセンターが一番多いのは誰？", "＝LOVEのセンターを一番やった人", "＝LOVEのセンター、誰が一番多い？", "＝LOVEのセンターランキング",
    "＝LOVEのセンター一覧", "＝LOVEのセンターは決まってる？", "＝LOVEのセンターは固定？", "＝LOVEのセンターはいつも同じ？",
    "＝LOVEのセンター経験者", "＝LOVEのセンターになったことがある人", "＝LOVEのセンターの曲数", "＝LOVEのセンターは誰が多い？",
    "＝LOVEのセンターは今誰", "＝LOVEのMV一覧", "＝LOVEのMVで一番再生された曲", "今の＝LOVEのセンターは誰？", "＝LOVEの今のセンターは誰？",
  ].forEach((question) => {
    const answer = ask(question);
    assertEqual([answer.intent === "centerOfSong" || answer.answerSongId === "love", /1stシングルの曲「＝LOVE」として/.test(answer.contextNote ?? "")], [false, false], `質問AI：「${question}」をグループの問いとして扱い、曲「＝LOVE」の答えにしない`);
  });
  ["＝LOVEのセンターが一番多いのは誰？", "＝LOVEのセンター、誰が一番多い？"].forEach((question) => {
    assertEqual(/髙松瞳（\d+曲）/.test(ask(question).text), true, `質問AI：「${question}」はセンターの曲数の一番多い人で答える`);
  });
  [["＝LOVEのセンターは誰？", "centerOfSong"], ["＝LOVEのMVは？", "mvLink"], ["＝LOVEのMVはいつ公開？", "mvPublished"]].forEach(([question, intent]) => {
    assertEqual(ask(question).intent, intent, `質問AI：「${question}」は曲「＝LOVE」として答える`);
  });
}

export async function runSongDataConsistencyTests() {
  console.log("\n--- 全楽曲・図鑑データの整合性（v450 data） ---");
  runSongsInternalTests();
  runCdTests();
  runMvLinkTests();
  runCenterAndParticipationTests();
  runReferenceTests();
  runDerivedTests();
  await loadSeedCalendarForQaTests();
  runQaTests();
}

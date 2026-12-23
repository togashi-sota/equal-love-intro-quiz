// 質問AI：v460 で増えた機能（MV・公式動画図鑑／MVメモリアル／今日はイコラブの何の日？／最近追加した聖地）に答える（2026-12-23 v460 qa9 新設）。DOM に触れない。
//
// 例：「とくべチュのMVって何万回再生？」「しゅきぴのライブ映像ある？」「絶アイのダンプラ見たい」「この曲の公式動画見せて」
//     「一番再生されてるMVは？」（順位は作らないと答える）「1000万回いったMVは？」（公式の発表だけ）
//     「今日はイコラブの何の日？」「去年の今日何があった？」「12月23日は何の日」「3年前の今日」「最近追加された聖地は？」
// 【決まり（本人の依頼 2026-12-23・保守の手引き 1-8）】
//   - 無料・端末の中だけ・質問を外に送らない。生成AI は使わない（データから決まった形で答える）。
//   - 再生回数は、自動で取得した数（取得した日時つき）だけを言う。取れていないときは「準備中」と言い、推定しない・0 と言わない。
//   - 公式が発表した節目は「発表した日」として言う（達成した日ではない）。
//   - 再生回数の順位・人気の比べはしない（数の多い順に並べない）。曲は発売の順。
//   - 何の日は日本時間の月日で引く。今年の予定（まだ行われていない・確かめていない）と、過去の出来事を分けて言う。
//   - 日付を過ぎただけで「発売された・開催された」と言わない（js/releaseStatus.js と同じ決まり）。
//   - 古い聖地の「足した日」は作らない（js/data/seichiRecentAdditions.js にある回の分だけ）。
// 答えの形は、ほかの層と同じ（status・intent・text・details・evidence・links）。答えないときは null（今までの答え方に任せる）。
import { SONGS } from "./data/songs.js";
import { OFFICIAL_VIDEOS_VERIFIED_ON } from "./data/officialVideos.js";
import { MV_MILESTONES_CHECKED_ON } from "./data/mvMilestones.js";
import { SEICHI_SEARCH_SPOTS } from "./data/seichiSearchSummary.js";
import { SEICHI_RECENT_ADDITIONS } from "./data/seichiRecentAdditions.js";
import { LIVE_EVENTS } from "./data/liveHistory.js";
import {
  OFFICIAL_VIDEO_KINDS,
  officialVideosForSong,
  officialVideosForLive,
  officialVideoChannel,
  describeOfficialVideo,
  mainMvVideoId,
  mvViewCount,
  milestonesForSong,
  listMilestoneSongs,
  formatMilestoneViews as formatViewsBase,
  formatFetchedAtJst,
  getOfficialVideoStatsState,
  loadOfficialVideoStats,
  isVideoReportedUnavailable,
  isViewCountStale,
  youtubeWatchUrl,
} from "./officialVideos.js";
import { getOtdIndex } from "./onThisDayData.js";
import { eventsOnDayFromIndex, formatOtdDate, OTD_KIND, OTD_STATUS } from "./onThisDay.js";
import { describeDateStatus, formatStatusDate } from "./releaseStatus.js";

const SONG_BY_ID = new Map(SONGS.map((song) => [song.id, song]));
const LIVE_TITLE = new Map(LIVE_EVENTS.map((event) => [event.id, event.title]));
const SPOT_ROW = new Map(SEICHI_SEARCH_SPOTS.map((row) => [row[0], row]));
const quote = (title) => (/^「.*」$/.test(String(title ?? "")) ? String(title) : `「${title ?? ""}」`);
const titleOf = (songId) => SONG_BY_ID.get(songId)?.title ?? "";

// ---- 行き先（全体検索と同じ形。main.js の openSearchTarget が開く） ----
// 図鑑は js/officialVideosEntry.js が "app-navigate" を受けて開く。main.js の openSearchFeatureAction の type "officialVideos" がそれを送る
export function officialVideosLink(songId = null, { tab = null, label = null } = {}) {
  const song = songId ? SONG_BY_ID.get(songId) : null;
  const text = label ?? (song ? `MV・公式動画図鑑で${quote(song.title)}を見る` : tab === "memorial" ? "MVメモリアルを見る" : "MV・公式動画図鑑を開く");
  return { label: text, target: { kind: "feature", action: { type: "officialVideos", songId: song ? song.id : null, tab } } };
}
const youtubeLink = (video, label) => ({ label: `YouTube で見る：${label}`, url: youtubeWatchUrl(video.id) });
const videoEvidence = () => ({ label: "MV・公式動画図鑑のデータ（公式チャンネルの動画を確かめたもの）", checkedAt: OFFICIAL_VIDEOS_VERIFIED_ON, urls: [] });
const milestoneEvidence = (entries = []) => ({ label: "公式の発表（＝LOVE 公式 X・レーベルのお知らせ）を記録した MVメモリアル", checkedAt: MV_MILESTONES_CHECKED_ON, urls: [...new Set(entries.map((entry) => entry.source?.url).filter(Boolean))].slice(0, 2) });

// ---- 質問の言い方 ----
const POINTS_SONG = /(この|その|さっきの|今の|あの)(曲|歌|MV|ミュージックビデオ|PV)/i;
const MV_WORD = /MV|ミュージックビデオ|PV|ＭＶ/i;
// 再生回数を聞く（「何万回再生」「再生回数」「再生数」「何回見られてる」「1000万回いった？」）
const VIEW_ASK = /再生(回数|数)|何(万|千|百|億)?回(再生|見られ|みられ|回っ|まわっ|いっ|行っ)|(何万|何億|何千万)回|再生され(て|た)|(万|億)回(再生|いっ|行っ|突破|超え|こえ|達成)|ミリオン再生|何再生/;
// 順位・比べ（再生回数・人気）
const RANK_ASK = /(一番|いちばん|最も|もっとも|1番|トップ|ナンバーワン|No\.?1)(再生|見られ|人気|伸び|多)|再生(回数|数)?(が|の)?(多い|少ない|一番|いちばん)|(多い|少ない)順|ランキング|順位|何位|上位|ベスト\s*\d|人気(の|な|が)?(ある)?(MV|動画)|(MV|動画)(の)?人気|どっち(が|の方が)?(再生|見られ|人気)|どちら(が|の方が)?(再生|見られ|人気)|伸びて(る|いる)(MV|動画|曲)/;
// 公式動画の種類の言い方（上から順に見る。「Dance Practice」を「ダンス映像」と読まない）
const KIND_WORDS = [
  ["dance-practice", /dance\s*practice|ダンス\s*プラクティス|ダンプラ|ダンス(の)?練習|練習(の)?(動画|映像)/i],
  ["singing", /the\s*first\s*take|ファースト\s*テイク|ファーステ|歌唱(映像|動画)|歌ってみた|それでは聴いてください/i],
  ["making", /メイキング|making|ビハインド|オフショット|舞台裏/i],
  ["acoustic", /アコースティック|acoustic|アコギ/i],
  ["live", /ライブ(の)?(映像|動画|版|クリップ|パフォーマンス)|live\s*(映像|動画|video|ver)|ステージ(の)?(映像|動画)|パフォーマンス(の)?(映像|動画)/i],
  ["concert", /(公演|コンサート)(の)?(映像|動画)/],
  ["dance", /ダンス(の)?(映像|動画|ver|バージョン|ヴァージョン|版)|dance\s*(ver|focus|version|&)|ダンスフォーカス|フォーカス|focus|fan\s*cam|ファンカム|推しカメ(ラ)?|ポジション\s*シャッフル|position\s*shuffle|振り?付け?(の)?(動画|映像)/i],
];
const GENERIC_VIDEO = /公式(の)?(動画|映像|YouTube)|YouTube(の|で)?(動画|映像|見)|動画(一覧|まとめ|って|は|が|を|ある|あり|見|全部)|映像(一覧|まとめ)|(MV|曲)の動画/i;
// 音楽配信（ストリーミング）の再生回数・認定は、MV の再生回数ではない（今までの答え方：ストリーミングの認定）
const STREAMING_WORD = /ストリーミング|サブスク|音楽配信|Spotify|Apple\s*Music|LINE\s*MUSIC|AWA|認定|ゴールド|プラチナ|ダイヤモンド|ビルボード|オリコン|チャート|売上|売り上げ|枚/i;
// 映像商品（Blu-ray・DVD）・特典映像の質問は、ここでは答えない（今までの答え方：ライブの映像商品・CD・特典映像図鑑）
const DISC_WORD = /Blu-?ray|ブルーレイ|DVD|円盤|BD|特典|映像商品|映像化|収録|TYPE\s*-?\s*[A-DＡ-Ｄ]|Type|初回|通常盤|限定盤|CD/i;
// MV のほかの話（撮影地・監督・公開日・衣装・場面）は、ここでは答えない
const MV_OTHER = /撮影|ロケ|聖地|監督|公開|何年|何月|何日|いつ|何秒|衣装|場面|シーン|どこで|出演者|振り?付け?(師|は|を考)/;
const WANTS_VIDEO = /ある|あり|見たい|みたい|見せて|観たい|教えて|どこ|ない|無い|リンク|知りたい|一覧|全部|は\?|は？|って\?|って？|[？?]$/;

function songsOf(parsed, raw, contextSongId) {
  const ids = parsed?.songIds ?? [];
  if (ids.length) return { ids, fromContext: false };
  if (contextSongId && SONG_BY_ID.has(contextSongId) && POINTS_SONG.test(raw)) return { ids: [contextSongId], fromContext: true };
  return { ids: [], fromContext: false, pointed: POINTS_SONG.test(raw) };
}

// 質問の数（「3000万回」「1,000万回」「一千万回」）。読めなければ null
const KANJI_DIGIT = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
function kanjiNumber(text) {
  let total = 0;
  let current = 0;
  for (const char of text) {
    if (KANJI_DIGIT[char]) current = KANJI_DIGIT[char];
    else if (char === "十") (total += (current || 1) * 10), (current = 0);
    else if (char === "百") (total += (current || 1) * 100), (current = 0);
    else if (char === "千") (total += (current || 1) * 1000), (current = 0);
    else return null;
  }
  return total + current;
}
export function readViewThreshold(raw) {
  const text = String(raw ?? "").normalize("NFKC");
  const m = /(\d[\d,]*|[一二三四五六七八九十百千]+)\s*(万|億)\s*回/.exec(text);
  if (!m) return null;
  const base = /^\d/.test(m[1]) ? Number(m[1].replace(/,/g, "")) : kanjiNumber(m[1]);
  if (!Number.isFinite(base) || base <= 0) return null;
  return base * (m[2] === "億" ? 100_000_000 : 10_000);
}

// ---- 1. 再生回数・節目・順位 ----
// 「1億回」は「10,000万回」ではなく「1億回」と書く（図鑑の書き方 formatMilestoneViews に、億の位だけ足す）
function formatMilestoneViews(views) {
  if (views >= 100_000_000 && views % 100_000_000 === 0) return `${(views / 100_000_000).toLocaleString("ja-JP")}億回`;
  return formatViewsBase(views);
}
function milestoneLine(entry, { withSong = false } = {}) {
  const what = entry.kind === "live" ? "ライブ映像の" : withSong ? "MV の" : "";
  const song = withSong ? `${quote(titleOf(entry.songId))}の` : "";
  return `${song}${what}${formatMilestoneViews(entry.views)}再生を公式が発表（${formatOtdDate(entry.announcedOn)}・${entry.source?.label ?? "公式の発表"}）`;
}
// today（日本時間の日付）の正午を「今」として、30日の期限を確かめる（テストで日付を決められるように。画面では今日の日付）
function statsSentence(songId, today) {
  const state = getOfficialVideoStatsState();
  const videoId = mainMvVideoId(songId);
  const at = today ? { now: new Date(`${today}T03:00:00Z`) } : {};
  const count = mvViewCount(songId, at);
  // 【v461 wf10】取得から3日を過ぎた数は、日時を添えて「最新の数ではありません」と言う（古い数を今の数として言わない）
  if (count && isViewCountStale(count, at)) return { text: `${quote(titleOf(songId))}の公式 MV の再生回数は、${formatFetchedAtJst(count.fetchedAt)} 時点で ${count.count.toLocaleString("ja-JP")}回でした（自動の取得が止まっているため、最新の数ではありません）。`, fetched: true };
  if (count) return { text: `${quote(titleOf(songId))}の公式 MV の再生回数は、${count.count.toLocaleString("ja-JP")}回です（YouTube から自動で取得した数：${formatFetchedAtJst(count.fetchedAt)} 時点。今はもっと増えているかもしれません）。`, fetched: true };
  if (state.state === "ready" && videoId && isVideoReportedUnavailable(videoId)) return { text: `${quote(titleOf(songId))}の公式 MV の再生回数は、取得できませんでした（前回の自動の取得で、動画の情報が返ってきませんでした）。`, fetched: false };
  if (state.state === "ready") return { text: `${quote(titleOf(songId))}の公式 MV の再生回数は、自動の取得の対象に入っていないため、答えられません（推定の数は答えません）。`, fetched: false };
  if (state.state === "expired") return { text: `${quote(titleOf(songId))}の公式 MV の再生回数は、自動の取得が止まっているため表示していません（古い数を今の数として言わないため）。`, fetched: false };
  if (state.state === "offline") return { text: `${quote(titleOf(songId))}の公式 MV の再生回数は、オフラインのため読み込めませんでした（電波のある所で、もう一度聞いてください）。`, fetched: false };
  if (state.state === "loading") return { text: `${quote(titleOf(songId))}の公式 MV の再生回数は、読み込み中です。少したってから、もう一度聞いてください。`, fetched: false };
  return { text: `${quote(titleOf(songId))}の公式 MV の再生回数は準備中です（自動で取得する仕組みの準備ができたら、取得した日時と一緒に答えます。推定の数は答えません）。`, fetched: false };
}
function answerViewsOfSong(songId, raw, today) {
  const song = SONG_BY_ID.get(songId);
  if (!mainMvVideoId(songId)) {
    return { status: "notFound", intent: "mvViewCount", reason: "noData", answerSongId: songId, text: `${quote(song.title)}の公式 MV は、アプリに登録されていません（再生回数も答えられません）。`, details: officialVideosForSong(songId).length ? [`ほかの公式動画は、MV・公式動画図鑑の曲のページで見られます。`] : [], evidence: [videoEvidence()], links: officialVideosForSong(songId).length ? [officialVideosLink(songId)] : [officialVideosLink()] };
  }
  const milestones = milestonesForSong(songId);
  const threshold = readViewThreshold(raw);
  const stats = statsSentence(songId, today);
  const details = [];
  let lead = stats.text;
  // 「3000万回いった？」：公式の発表があるかを先に言う（自動の数があれば、その数も）
  if (threshold && /いっ|行っ|超え|こえ|突破|達成|到達|届い|[？?]$|いく|行く/.test(raw)) {
    const hit = milestones.filter((entry) => entry.kind === "mv" && entry.views >= threshold);
    const at = hit[0];
    lead = at
      ? `${quote(song.title)}の公式 MV は、${formatMilestoneViews(at.views)}再生を公式が発表しています（${formatOtdDate(at.announcedOn)}・${at.source?.label ?? "公式の発表"}）。`
      : `${quote(song.title)}の公式 MV の${formatMilestoneViews(threshold)}再生の公式の発表は、アプリに登録されていません（まだ届いていない、という意味ではありません）。`;
    details.push(stats.text);
  }
  if (milestones.length) details.push(`公式が発表した節目：${milestones.slice().reverse().map((entry) => milestoneLine(entry)).join("／")}`, "日付は公式が発表した日です（達成した日時ではありません）。");
  else details.push("公式が発表した再生回数の節目は、アプリに登録されていません。");
  // 聞かれた数（今の再生回数）が無いときは「確かめられない」の答え（notFound）。公式の発表で答えられた節目の質問は answer
  const answered = stats.fetched || (threshold && lead !== stats.text && milestones.some((entry) => entry.kind === "mv" && entry.views >= threshold));
  return {
    status: answered ? "answer" : "notFound",
    reason: answered ? undefined : "noData",
    intent: "mvViewCount",
    answerSongId: songId,
    text: lead,
    details,
    evidence: [videoEvidence(), ...(milestones.length ? [milestoneEvidence(milestones)] : [])],
    links: [officialVideosLink(songId), ...(milestones.length ? [officialVideosLink(null, { tab: "memorial" })] : [])],
  };
}
function answerRanking() {
  return {
    status: "answer",
    intent: "mvViewRankingDeclined",
    text: "MV の再生回数の順位・ランキングは、アプリでは作っていません（どの曲も同じように楽しめるようにするため。再生回数の多い順にも並べません）。",
    details: ["曲ごとの再生回数（自動で取得できたとき）は、MV・公式動画図鑑の曲のページで見られます。", "公式が発表した再生回数の節目（100万回・1,000万回など）は、［MVメモリアル］で曲の発売の順に見られます。", "例：「とくべチュのMVって何回再生？」のように、曲の名前で聞いてください。"],
    evidence: [videoEvidence()],
    links: [officialVideosLink(null, { tab: "memorial" }), officialVideosLink()],
  };
}
// 「1000万回いったMVは？」：公式の発表がある曲だけを、曲の発売の順に（数の順にしない）
function answerMilestoneSongs(threshold, raw) {
  const liveOnly = /ライブ/.test(raw);
  const rows = listMilestoneSongs()
    .map(({ song, milestones }) => ({ song, hit: milestones.filter((entry) => entry.views >= threshold && (liveOnly ? entry.kind === "live" : entry.kind === "mv")) }))
    .filter((row) => row.hit.length);
  const label = `${formatMilestoneViews(threshold)}再生`;
  if (!rows.length) return { status: "notFound", intent: "mvMilestoneSongs", reason: "noData", text: `${liveOnly ? "ライブ映像" : "MV"}の${label}以上を公式が発表した記録は、アプリに登録されていません（公式の発表が見つからないものは載せていません）。`, details: [], evidence: [milestoneEvidence()], links: [officialVideosLink(null, { tab: "memorial" })] };
  return {
    status: "answer",
    intent: "mvMilestoneSongs",
    text: `公式が、${liveOnly ? "ライブ映像の" : "MV の"}${label}以上を発表した曲は、アプリの記録では${rows.length}曲です（曲の発売の順）：${rows.map((row) => quote(row.song.title)).join("・")}。`,
    details: [...rows.map((row) => `${quote(row.song.title)}：${row.hit.map((entry) => `${formatMilestoneViews(entry.views)}（${formatOtdDate(entry.announcedOn)}に発表）`).join("・")}`), "公式の発表を確かめられたものだけです（発表が無い曲が届いていない、という意味ではありません）。日付は発表した日です。"],
    evidence: [milestoneEvidence(rows.flatMap((row) => row.hit))],
    links: [officialVideosLink(null, { tab: "memorial" })],
  };
}

// ---- 2. 公式動画（曲・種類） ----
function readVideoKind(raw) {
  return KIND_WORDS.find(([, pattern]) => pattern.test(raw))?.[0] ?? null;
}
function videoLine(video, songId) {
  const kind = OFFICIAL_VIDEO_KINDS[video.kind]?.label ?? video.kind;
  const desc = describeOfficialVideo(video, { forSongId: songId });
  const channel = officialVideoChannel(video);
  const scope = video.scope === "multi" ? "・ほかの曲も入った映像" : video.scope === "medley" ? "・メドレーの映像" : "";
  const where = [desc, channel && video.channel !== "equallove" ? channel.name : ""].filter(Boolean).join("・");
  return `${kind}：${video.label}${where || scope ? `（${[where, scope.replace(/^・/, "")].filter(Boolean).join("・")}）` : ""}`;
}
function kindCounts(videos) {
  const counts = new Map();
  videos.forEach((video) => counts.set(video.kind, (counts.get(video.kind) ?? 0) + 1));
  return [...counts.entries()].sort((a, b) => (OFFICIAL_VIDEO_KINDS[a[0]]?.order ?? 99) - (OFFICIAL_VIDEO_KINDS[b[0]]?.order ?? 99)).map(([kind, n]) => `${OFFICIAL_VIDEO_KINDS[kind]?.label ?? kind} ${n}本`);
}
function answerSongVideos(songId, kind, { memberIds = [], performanceLine = null } = {}) {
  const song = SONG_BY_ID.get(songId);
  const all = officialVideosForSong(songId);
  const kindLabel = kind ? OFFICIAL_VIDEO_KINDS[kind]?.label ?? kind : "公式動画";
  let list = kind ? all.filter((video) => video.kind === kind) : all;
  // メンバーの名前があれば、その人に寄った映像（Dance Focus・FAN CAM など）を先に。無ければ全員の映像のまま
  const focused = memberIds.length ? list.filter((video) => (video.memberIds ?? []).some((id) => memberIds.includes(id))) : [];
  if (focused.length) list = focused;
  const base = { answerSongId: songId, evidence: [videoEvidence()] };
  const discNote = kind === "live" || kind === "concert" ? "Blu-ray・DVD の公演の映像（公演全体の収録）は、この一覧には入れていません（ライブ履歴・セトリ、CD・特典映像図鑑で見られます）。" : null;
  if (!list.length) {
    const others = kindCounts(all);
    return {
      ...base,
      status: "notFound",
      intent: "officialVideos",
      reason: "noData",
      text: `${quote(song.title)}の${kindLabel}は、MV・公式動画図鑑に登録されていません（公式チャンネルで確かめられた動画だけを載せています）。`,
      details: [others.length ? `この曲のほかの公式動画：${others.join("・")}` : "この曲の公式動画は、図鑑にまだありません。", performanceLine, discNote].filter(Boolean),
      links: [all.length ? officialVideosLink(songId) : officialVideosLink()],
    };
  }
  const shown = list.slice(0, 8);
  const head = kind
    ? `${quote(song.title)}の${kindLabel}は、MV・公式動画図鑑に${list.length}本あります${focused.length ? `（${focused.length === list.length ? "名前の出たメンバーの映像" : ""}）` : ""}。`
    : `${quote(song.title)}の公式動画は、MV・公式動画図鑑に${list.length}本あります（${kindCounts(list).join("・")}）。`;
  return {
    ...base,
    status: "answer",
    intent: "officialVideos",
    text: head.replace("（）", ""),
    details: [...shown.map((video) => videoLine(video, songId)), list.length > shown.length ? `ほか${list.length - shown.length}本は、図鑑の曲のページで見られます。` : null, kind === "live" ? "公演の名前ごとの映像です（その曲の部分だけの映像）。" : null, performanceLine, discNote].filter(Boolean),
    links: [officialVideosLink(songId), ...shown.slice(0, kind ? 2 : 1).map((video) => youtubeLink(video, video.label))],
  };
}

// 前の答え（セトリの「この曲を披露したライブは？」）に、公式の YouTube のライブ映像を足す
export function officialLiveVideoNote(songId) {
  const lives = officialVideosForSong(songId).filter((video) => video.kind === "live" || video.kind === "concert");
  if (!lives.length) return null;
  const names = [...new Set(lives.map((video) => describeOfficialVideo(video, { forSongId: songId }) || video.label))];
  return {
    detail: `公式 YouTube のライブ映像（${lives.length}本）：${names.slice(0, 4).join("／")}${names.length > 4 ? " ほか" : ""}`,
    link: officialVideosLink(songId, { label: `${quote(titleOf(songId))}のライブ映像を見る（MV・公式動画図鑑）` }),
  };
}

// ---- 3. 今日はイコラブの何の日？ ----
const OTD_ASK = /(今日|きょう|本日|クリスマス(イブ)?|元日|元旦|大晦日|大みそか|\d{1,2}\s*月\s*\d{1,2}\s*日|\d{1,2}\/\d{1,2})(って|は|に|には)?.{0,4}(何|なに)か?(が)?(あった|起きた|起こった)(日|の)?|何の日|なんの日|何があった日|なにがあった日|どんな日|(今日|きょう)(は|って)?.{0,6}記念日|記念日(は|って)?(今日|きょう)|(今日|きょう|本日|昨日|きのう|明日|あした|去年|昨年|一昨年|おととし|\d+\s*年前|[一二三四五六七八九十]+\s*年前)の(今日|きょう)?.{0,6}(何|なに)(が|か)?(あ|起き|や)|(去年|昨年|一昨年|おととし|\d+\s*年前|[一二三四五六七八九十]+\s*年前)の(今日|きょう)/;
const OTD_NOT = /誕生日|生まれ|予定(は|って|を|ある|教えて)|スケジュール|ライブ(は|って|ある)|出演|放送|番組|天気|何曜日|何時/;
const YEARS_AGO = /(去年|昨年)|(一昨年|おととし)|(\d+|[一二三四五六七八九十]+)\s*年前/;
export function readOtdQuestion(raw, today) {
  const text = String(raw ?? "").normalize("NFKC");
  if (!OTD_ASK.test(text)) return null;
  // 「今日の予定は？」「去年の今日のライブは？」のような、予定・出演そのものを聞く質問は、カレンダーの答え方に任せる
  if (OTD_NOT.test(text) && !/何の日|なんの日/.test(text)) return null;
  const [y, m, d] = String(today).split("-").map(Number);
  let month = m;
  let day = d;
  let offsetDays = 0;
  let label = "今日";
  const md = /(\d{1,2})\s*月\s*(\d{1,2})\s*日/.exec(text) ?? /(?:^|[^\d/])(\d{1,2})\/(\d{1,2})(?![\d/])/.exec(text);
  if (md) {
    month = Number(md[1]);
    day = Number(md[2]);
    label = `${month}月${day}日`;
  } else if (/クリスマス(イブ)?/.test(text)) {
    month = 12;
    day = /イブ/.test(text) ? 24 : 25;
    label = /イブ/.test(text) ? "クリスマスイブ（12月24日）" : "クリスマス（12月25日）";
  } else if (/元日|元旦|お正月/.test(text)) {
    month = 1;
    day = 1;
    label = "元日（1月1日）";
  } else if (/大晦日|大みそか|おおみそか/.test(text)) {
    month = 12;
    day = 31;
    label = "大みそか（12月31日）";
  } else if (/明日|あした/.test(text)) {
    offsetDays = 1;
    label = "明日";
  } else if (/昨日|きのう/.test(text) && !YEARS_AGO.test(text)) {
    offsetDays = -1;
    label = "昨日";
  }
  if (offsetDays) {
    const date = new Date(Date.UTC(y, m - 1, d + offsetDays));
    month = date.getUTCMonth() + 1;
    day = date.getUTCDate();
  }
  if (month < 1 || month > 12 || day < 1 || day > 31 || day > new Date(Date.UTC(2024, month, 0)).getUTCDate()) return { invalid: true, label };
  const ago = YEARS_AGO.exec(text);
  const yearsAgo = ago ? (ago[1] ? 1 : ago[2] ? 2 : /^\d/.test(ago[3]) ? Number(ago[3]) : kanjiNumber(ago[3])) : null;
  return { month, day, label, yearsAgo: Number.isInteger(yearsAgo) && yearsAgo > 0 ? yearsAgo : null, isToday: !md && !offsetDays && label === "今日" };
}
const OTD_TO_STATUS_KIND = { [OTD_KIND.RELEASE]: "release", [OTD_KIND.DIGITAL]: "stream", [OTD_KIND.PUBLISH]: "publish", [OTD_KIND.HELD]: "event", [OTD_KIND.BROADCAST]: "broadcast", [OTD_KIND.GRADUATION]: "event" };
function otdLine(event) {
  return `${formatOtdDate(event.date)}（${event.yearsAgoLabel && event.yearsAgo > 0 ? `${event.yearsAgo}年前・` : ""}${event.kindLabel}${event.detail ? `・${event.detail}` : ""}）：${event.title}`;
}
// 今年のその日の出来事（予定）：日付で言い方を変える（当日「本日発売」・前「発売予定」。過ぎても「発売済み」とは言わない）
function thisYearLine(event, today) {
  if (event.status === OTD_STATUS.CANCELLED || event.status === OTD_STATUS.POSTPONED) return `${formatOtdDate(event.date)}：${event.title}（${event.status === OTD_STATUS.CANCELLED ? "中止" : "延期"}）`;
  const kind = OTD_TO_STATUS_KIND[event.kind];
  if (!kind) return `${formatOtdDate(event.date)}（${event.kindLabel}）：${event.title}`;
  const status = describeDateStatus({ date: event.date, kind }, today);
  const tag = status.isToday ? status.label : status.isUpcoming ? status.label : event.status === OTD_STATUS.DONE ? event.kindLabel : `${event.kindLabel}（予定日を過ぎています・記録の確認待ち）`;
  return `${formatOtdDate(event.date)}（${tag}）：${event.title}`;
}
function answerOnThisDay(ask, today, base) {
  const thisYear = Number(String(today).slice(0, 4));
  const result = eventsOnDayFromIndex(getOtdIndex(today), ask.month, ask.day, { year: thisYear });
  const dayText = `${ask.month}月${ask.day}日`;
  const when = ask.isToday ? `今日（${formatStatusDate(today, { withWeekday: true })}）` : ask.label.includes(dayText) ? ask.label : `${ask.label}（${dayText}）`;
  const evidence = [{ label: "アプリのデータ（作品の発売日・ライブ履歴・MV の公開日・＝LOVEの歩み・年表）から、日本時間の月日で引いた出来事", checkedAt: null, urls: [] }];
  // 今までの答え（カレンダー）がその日の公式の予定を見つけていれば、過去の出来事とは分けて添える（一覧の形 resultSet もそのまま渡す）
  const calendarBase = base?.intent === "calendar" && base.status === "answer" && base.resultSet?.type === "event" && base.resultSet.items?.length ? base : null;
  const calendarRows = calendarBase ? calendarBase.resultSet.items : [];
  const calendarLines = calendarBase ? (calendarBase.details ?? []).filter((line) => /^\d{1,2}月\d{1,2}日/.test(line) && !/時点の予定/.test(line)).slice(0, 5).map((line) => `公式の予定（カレンダー）：${line}`) : [];
  const calendarNote = calendarBase ? (calendarBase.details ?? []).find((line) => /時点の予定です/.test(line)) ?? null : null;
  // ホームの「何の日」の一覧（今日の分だけを出すシート）。今日の出来事があるときだけ案内する（無い日はホームの行が隠れている）
  const links = ask.isToday && (result.past.length || result.today.length) ? [{ label: "ホームの「今日はイコラブの何の日？」を開く", target: { kind: "feature", action: { type: "click", selector: "#home-otd-line" } } }] : [];
  // 「去年の今日」「3年前の今日」：その年の出来事だけ
  if (ask.yearsAgo) {
    const year = thisYear - ask.yearsAgo;
    const hits = result.past.filter((event) => event.year === year);
    const dateLabel = `${year}年${dayText}`;
    const others = result.past.filter((event) => event.year !== year);
    if (!hits.length) {
      return {
        status: calendarRows.length ? "answer" : "notFound",
        intent: "onThisDay",
        reason: calendarRows.length ? undefined : "noData",
        text: `${ask.yearsAgo}年前の${ask.isToday ? "今日" : dayText}（${dateLabel}）の出来事は、アプリの「何の日」のデータにはありません。${calendarRows.length ? `公式の予定（カレンダー）には、この日の予定が${calendarRows.length}件あります。` : ""}`,
        details: [...calendarLines, calendarNote, ...(others.length ? [`ほかの年の${dayText}：${others.slice(0, 3).map((event) => `${event.year}年 ${event.title}`).join("／")}`] : [])].filter(Boolean),
        resultSet: calendarBase ? calendarBase.resultSet : undefined,
        evidence,
        links,
      };
    }
    return {
      status: "answer",
      intent: "onThisDay",
      text: `${ask.yearsAgo}年前の${ask.isToday ? "今日" : dayText}（${dateLabel}）は、${hits.map((event) => `${event.title}（${event.kindLabel}）`).join("・")}の日です。`,
      details: [...hits.map(otdLine), ...calendarLines, ...(others.length ? [`ほかの年の${dayText}：${others.slice(0, 3).map((event) => `${event.year}年 ${event.title}`).join("／")}`] : [])],
      evidence,
      links: [...linksOfEvents(hits), ...links].slice(0, 3),
    };
  }
  const todayLines = result.today.map((event) => thisYearLine(event, today));
  const past = result.past;
  if (!past.length && !result.today.length) {
    return {
      status: calendarRows.length ? "answer" : "notFound",
      intent: "onThisDay",
      reason: calendarRows.length ? undefined : "noData",
      text: `${when}は、アプリのデータに＝LOVE の過去の出来事がありません。${calendarRows.length ? `公式の予定（カレンダー）には、この日の予定が${calendarRows.length}件あります。` : ""}`,
      details: [...calendarLines, calendarNote].filter(Boolean),
      resultSet: calendarBase ? calendarBase.resultSet : undefined,
      evidence,
      links: [],
    };
  }
  const lead = [];
  if (result.today.length) lead.push(`${when}の出来事：${result.today.map((event) => `${event.title}（${thisYearLine(event, today).match(/（(.*?)）：/)?.[1] ?? event.kindLabel}）`).join("・")}。`);
  if (past.length) lead.push(`${result.today.length ? `過去の同じ日（${dayText}）には` : `${when}は、過去に`}${past.slice(0, 2).map((event) => `${event.year}年（${event.yearsAgo}年前）に${event.title}（${event.kindLabel}）`).join("、")}${past.length > 2 ? `など、${past.length}件の出来事` : ""}がありました。`);
  else lead.push(`過去の同じ日（${dayText}）の出来事は、アプリのデータにはありません。`);
  return {
    status: "answer",
    intent: "onThisDay",
    text: lead.join(""),
    details: [...(todayLines.length ? todayLines.map((line) => `今年：${line}`) : []), ...past.map(otdLine), ...calendarLines, calendarNote].filter(Boolean),
    resultSet: calendarBase ? calendarBase.resultSet : undefined,
    evidence,
    links: [...linksOfEvents([...result.today, ...past]), ...(ask.isToday ? links : [])].slice(0, 3),
  };
}
function linksOfEvents(events) {
  const seen = new Set();
  const out = [];
  events.forEach((event) => {
    const target = event.target;
    if (!target) return;
    const key = JSON.stringify(target);
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ label: `${event.title.length > 24 ? `${event.title.slice(0, 24)}…` : event.title}を見る`, target });
  });
  return out.slice(0, 2);
}

// ---- 4. 最近追加した聖地 ----
const SEICHI_RECENT_ASK = /(最近|新しく|あたらしく|新た(に)?|今回|直近|最新|この前|こないだ)(の|に)?.{0,8}(追加|足さ|足し|増え|加わ|登録|入っ)(.{0,8})(聖地|スポット|ロケ地|巡礼)|(聖地|スポット|ロケ地|巡礼)(.{0,8})(最近|新しく|新た(に)?|最新)(.{0,4})(追加|足|増え|加わ|登録|入)|(新しい|新着|最新)(の)?(聖地|巡礼スポット)/;
function spotName(spotId) {
  return SPOT_ROW.get(spotId)?.[1] ?? spotId;
}
function answerRecentSeichi() {
  const latest = SEICHI_RECENT_ADDITIONS[0];
  if (!latest) return null;
  const names = latest.spotIds.map(spotName);
  const appearanceLines = latest.appearances.map((entry) => `${spotName(entry.spotId)}：${entry.title}`);
  return {
    status: "answer",
    intent: "seichiRecentAdditions",
    text: `いちばん新しい追加は、アプリの ${latest.version}（${formatOtdDate(latest.addedOn)}にデータに追加）で、新しい場所が${names.length}か所です：${names.slice(0, 6).join("・")}${names.length > 6 ? " など" : ""}。`,
    details: [`新しい場所（${names.length}か所）：${names.join("・")}`, latest.note ? `内容：${latest.note}` : null, appearanceLines.length ? `すでにある場所に足した登場（${appearanceLines.length}件）：${appearanceLines.join("／")}` : null, "これより前に足した場所は、足した日を記録していないため、新しい順には並べられません（足した日を推測で答えません）。"].filter(Boolean),
    evidence: [{ label: "聖地巡礼の追加の記録（js/data/seichiRecentAdditions.js）と聖地の索引", checkedAt: latest.addedOn, urls: [] }],
    links: [{ label: "聖地巡礼を開く", target: { kind: "feature", action: { type: "click", selector: "#seichi-home-link" } } }],
    refs: latest.spotIds.slice(0, 6).map((id) => ({ type: "spot", id })),
  };
}

// ---- 入口 ----
// ctx：{ base（今までの答え）, today, parsed（質問の読み取り：songIds・memberIds）, contextSongId（前の答えの曲）, performanceLineOf(songId)（セトリの披露の記録の1行）, liveIdsOf(raw) }
export function answerV460Question(rawText, ctx = {}) {
  const raw = String(rawText ?? "").normalize("NFKC");
  const { base = null, today, parsed = null, contextSongId = null } = ctx;
  if (!raw.trim() || !today) return null;
  const songs = songsOf(parsed, raw, contextSongId);
  const memberIds = parsed?.memberIds ?? [];

  // 何の日（日付の言い方が先。「去年の今日のMV」などは下の動画の答えより先に何の日として読む）
  const otd = readOtdQuestion(raw, today);
  if (otd && !otd.invalid && !songs.ids.length) return answerOnThisDay(otd, today, base);
  if (otd?.invalid) return { status: "notFound", intent: "onThisDay", reason: "noData", text: `${otd.label}は、暦にない日付です。`, details: [], evidence: [], links: [] };

  // 最近追加した聖地
  if (SEICHI_RECENT_ASK.test(raw)) return answerRecentSeichi();

  if (STREAMING_WORD.test(raw)) return null;
  // 再生回数の順位・比べ：作らないと答える
  if (RANK_ASK.test(raw) && (VIEW_ASK.test(raw) || MV_WORD.test(raw) || /動画|再生/.test(raw)) && !DISC_WORD.test(raw)) return answerRanking();

  // 再生回数
  if (VIEW_ASK.test(raw) && !DISC_WORD.test(raw) && !/披露|歌った|やった|セトリ|プレイ|遊|クイズ|正解|対戦/.test(raw)) {
    if (songs.ids.length === 1) return answerViewsOfSong(songs.ids[0], raw, today);
    if (songs.ids.length > 1) return { ...answerRanking(), intent: "mvViewCompareDeclined", text: "曲どうしの再生回数の比べは、アプリではしていません（どの曲も同じように楽しめるようにするため）。曲ごとの再生回数は、1曲ずつ聞いてください（例：「とくべチュのMVって何回再生？」）。" };
    const threshold = readViewThreshold(raw);
    if (threshold && (MV_WORD.test(raw) || /曲|動画|ライブ映像/.test(raw))) return answerMilestoneSongs(threshold, raw);
    if (songs.pointed) return { status: "notFound", intent: "mvViewCount", reason: "needSong", text: "どの曲の MV のことか分かりませんでした。曲の名前を入れて聞いてください（例：「とくべチュのMVって何回再生？」）。", details: [], evidence: [], links: [officialVideosLink()] };
    return null;
  }

  // 公式動画（曲ごと・種類ごと）
  if (DISC_WORD.test(raw) || MV_OTHER.test(raw)) return null;
  const kind = readVideoKind(raw);
  const generic = GENERIC_VIDEO.test(raw);
  // 種類がはっきりした言い方（Dance Practice・FAN CAM・THE FIRST TAKE など）は、曲の名前と一緒なら「見たい」が無くても答える（「とくべチュのダンプラ」）
  const shortKindAsk = (kind || generic) && songs.ids.length === 1 && raw.length <= 30;
  if ((kind || generic) && (WANTS_VIDEO.test(raw) || shortKindAsk)) {
    if (songs.ids.length === 1) return answerSongVideos(songs.ids[0], kind, { memberIds, performanceLine: kind === "live" ? ctx.performanceLineOf?.(songs.ids[0]) ?? null : null });
    if (!songs.ids.length && songs.pointed) return { status: "notFound", intent: "officialVideos", reason: "needSong", text: "どの曲の公式動画か分かりませんでした。曲の名前を入れて聞いてください（例：「とくべチュのライブ映像ある？」「絶アイのDance Practice見たい」）。", details: ["曲の名前は、略した言い方（とくべチュ・絶アイ・しゅきぴ など）でも読めます。"], evidence: [], links: [officialVideosLink()] };
    // ライブ（公演）の公式 YouTube 映像（「9周年ライブの公式動画」）：公式の YouTube の言い方があるときだけ（Blu-ray の質問と分ける）
    const liveIds = /公式|YouTube/i.test(raw) ? ctx.liveIdsOf?.(raw) ?? [] : [];
    if (!songs.ids.length && liveIds.length === 1) {
      const videos = officialVideosForLive(liveIds[0]);
      if (videos.length) {
        return {
          status: "answer",
          intent: "officialVideosOfLive",
          text: `「${LIVE_TITLE.get(liveIds[0]) ?? "この公演"}」の公式 YouTube の映像は、MV・公式動画図鑑に${videos.length}本あります（Blu-ray・DVD の映像商品とは別です）。`,
          details: videos.slice(0, 8).map((video) => `${video.songIds.map((id) => quote(titleOf(id))).join("・")}：${video.label}（${OFFICIAL_VIDEO_KINDS[video.kind]?.label ?? video.kind}${video.scope === "digest" ? "・ダイジェスト" : ""}）`),
          evidence: [videoEvidence()],
          links: [officialVideosLink(null, { tab: "shows", label: "MV・公式動画図鑑の「公演の映像」を開く" })],
          selectedLiveId: liveIds[0],
        };
      }
    }
  }
  return null;
}

// 画面（js/qaScreen.js）から：再生回数を聞く質問のときだけ、自動の取得の数を読み終えるまで待つ（最大 3 秒。読めなくても答えは「準備中」で出る）
export async function prepareVideoStatsForQuestion(rawText, { timeoutMs = 3000 } = {}) {
  const raw = String(rawText ?? "").normalize("NFKC");
  if (!VIEW_ASK.test(raw)) return;
  try {
    await Promise.race([loadOfficialVideoStats(), new Promise((resolve) => setTimeout(resolve, timeoutMs))]);
  } catch {
    // 読めなくても、答えは「準備中」で出す
  }
}

// 質問AI：v460 で増えた機能（MV・公式動画図鑑／MVメモリアル／今日はイコラブの何の日？／最近追加した聖地）に答える（2026-12-23 v460 qa9 新設）。DOM に触れない。
//
// 例：「とくべチュのMVって何万回再生？」「しゅきぴのライブ映像ある？」「絶アイのダンプラ見たい」「この曲の公式動画見せて」
//     「一番再生されてるMVは？」（【v468】js/qaMvTop30.js が TOP30 で答える。曲どうしの比べは作らないと答える）「1000万回いったMVは？」（公式の発表だけ）
//     「今日はイコラブの何の日？」「去年の今日何があった？」「12月23日は何の日」「3年前の今日」「最近追加された聖地は？」
// 【決まり（本人の依頼 2026-12-23・保守の手引き 1-8）】
//   - 無料・端末の中だけ・質問を外に送らない。生成AI は使わない（データから決まった形で答える）。
//   - 再生回数は、自動で取得した数（取得した日時つき）だけを言う。取れていないときは「準備中」と言い、推定しない・0 と言わない。
//   - 公式が発表した節目は「発表した日」として言う（達成した日ではない）。
//   - 再生回数の順位・人気の比べはしない（数の多い順に並べない）。曲は発売の順。
//     【v468 q15】例外：公式 MV の再生回数 TOP30（本人の依頼 2026-12-27【3】。js/mvViewTop30.js で決め、js/qaMvTop30.js が答える）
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
import { eventsOnDayFromIndex, formatOtdDate, otdDateRange, isLeapYear, OTD_KIND, OTD_STATUS } from "./onThisDay.js";
import { describeDateStatus, formatStatusDate } from "./releaseStatus.js";
// 【v461 qa10】細かい形（FAN CAM など）の読み取り・公演の公式映像の答えは js/qaV461.js と同じものを使う
import { readVideoVariant, answerLiveOfficialVideos } from "./qaV461.js";
import * as officialVideoData from "./data/officialVideos.js";
// 【v466 pp13】YouTube の機能の同意の印（同意の前は、再生回数・公開日などの YouTube から取った情報を読まない・答えない）
import { hasYoutubeConsent } from "./youtubeConsentState.js";

const SONG_BY_ID = new Map(SONGS.map((song) => [song.id, song]));
const LIVE_TITLE = new Map(LIVE_EVENTS.map((event) => [event.id, event.title]));
const SPOT_ROW = new Map(SEICHI_SEARCH_SPOTS.map((row) => [row[0], row]));
const quote = (title) => (/^「.*」$/.test(String(title ?? "")) ? String(title) : `「${title ?? ""}」`);
const titleOf = (songId) => SONG_BY_ID.get(songId)?.title ?? "";

// ---- 行き先（全体検索と同じ形。main.js の openSearchTarget が開く） ----
// 図鑑は js/officialVideosEntry.js が "app-navigate" を受けて開く。main.js の openSearchFeatureAction の type "officialVideos" がそれを送る
// 【v463 qa11】MV メモリアルは「MV ギャラリー」になった（v463\mvg11\INTERFACE.md）。再生記念へは tab "gallery:milestones"（古い "memorial" も同じ所が開く）
const GALLERY_TAB_LABEL = { memorial: "MVギャラリーで再生記念を見る", "gallery:milestones": "MVギャラリーで再生記念を見る", "gallery:all": "MVギャラリーで、すべての MV を見る", "gallery:recent": "MVギャラリーで最近公開された公式動画を見る", gallery: "MVギャラリーを開く" };
export function officialVideosLink(songId = null, { tab = null, label = null } = {}) {
  const song = songId ? SONG_BY_ID.get(songId) : null;
  const text = label ?? (song ? `MV・公式動画図鑑で${quote(song.title)}を見る` : GALLERY_TAB_LABEL[tab] ?? "MV・公式動画図鑑を開く");
  return { label: text, target: { kind: "feature", action: { type: "officialVideos", songId: song ? song.id : null, tab } } };
}
const youtubeLink = (video, label) => ({ label: `YouTube で見る：${label}`, url: youtubeWatchUrl(video.id) });
const videoEvidence = () => ({ label: "MV・公式動画図鑑のデータ（公式チャンネルの動画を確かめたもの）", checkedAt: OFFICIAL_VIDEOS_VERIFIED_ON, urls: [] });
const milestoneEvidence = (entries = []) => ({ label: "公式の発表（＝LOVE 公式 X・レーベルのお知らせ）を記録した MV ギャラリーの再生記念", checkedAt: MV_MILESTONES_CHECKED_ON, urls: [...new Set(entries.map((entry) => entry.source?.url).filter(Boolean))].slice(0, 2) });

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
  // 【v465 info12】「それでは聴いてください」は歌の映像ではなくトークの回（種類 talk）。前は歌唱に読んでいて、v463 で種類を直してから
  //   「○○のそれでは聴いてください」が歌唱の絞り込みで 0本になっていた
  ["talk", /それでは(聴|聞)いてください|トーク(の)?(映像|動画|回)/],
  ["singing", /the\s*first\s*take|ファースト\s*テイク|ファーステ|歌唱(映像|動画)|歌ってみた/i],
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
  // 【v463 qa11】「1000万再生」のように「回」が無い言い方も読む
  const m = /(\d[\d,]*|[一二三四五六七八九十百千]+)\s*(万|億)\s*(回|再生)/.exec(text);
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
export const formatMilestoneViewsQa = formatMilestoneViews;

// ---- 再生回数の言い方【v463 qa11】（「約○万回（○月○日 ○時 時点・YouTube）」。js/qaV463.js も使う） ----
// today（日本時間の日付）の正午を「今」として、期限（30日）・古さ（3日）を確かめる（テストで日付を決められるように）
export function statsAtOf(today) {
  return today ? { now: new Date(`${today}T03:00:00Z`) } : {};
}
// 「約5,544万回」：万の位で切り捨て（多めに言わない）。1億以上は「約1億2,345万回」。1万未満はそのままの数
// （MV ギャラリーのカードの書き方 mvGalleryModel.js の formatApproxViewCount と同じ。tests/qaV463.test.js で確かめる）
export function approxViewCount(count) {
  const n = Math.floor(Number(count));
  if (!Number.isFinite(n) || n <= 0) return null;
  if (n < 10_000) return `${n.toLocaleString("ja-JP")}回`;
  const oku = Math.floor(n / 100_000_000);
  const man = Math.floor((n % 100_000_000) / 10_000);
  if (oku) return `約${oku.toLocaleString("ja-JP")}億${man ? `${man.toLocaleString("ja-JP")}万` : ""}回`;
  return `約${man.toLocaleString("ja-JP")}万回`;
}
// 取得の日時（日本時間）の短い言い方：「12月24日 12時」。聞いた日と年が違うときだけ年を付ける
export function fetchedAtShort(iso, today = null) {
  const time = Date.parse(iso ?? "");
  if (!Number.isFinite(time)) return "";
  const jst = new Date(time + 9 * 60 * 60 * 1000);
  const year = jst.getUTCFullYear();
  const head = today && Number(String(today).slice(0, 4)) === year ? "" : `${year}年`;
  return `${head}${jst.getUTCMonth() + 1}月${jst.getUTCDate()}日 ${jst.getUTCHours()}時`;
}
// result：{ count, fetchedAt }（js/officialVideos.js の videoViewCount）→ 答えの部品
export function viewCountPhrase(result, today = null) {
  const approx = approxViewCount(result.count);
  const when = fetchedAtShort(result.fetchedAt, today);
  return { approx, when, full: `${approx}（${when} 時点・YouTube）`, exact: `${Number(result.count).toLocaleString("ja-JP")}回（${formatFetchedAtJst(result.fetchedAt)} 時点）` };
}
// 【v466 pp13】同意の前の理由（再生回数のファイルを読んでいない。図鑑を開くと同意の確認が出る）
export const STATS_NO_CONSENT_REASON = "YouTube の機能に同意する前なので、YouTube から取った数は出していません。MV・公式動画図鑑を開くと、同意の確認が出ます";
// 今の再生回数が取れていない理由の短い言い方（読み込みの状態ごと。0回・推定の数は言わない）
// options.consented：同意しているか（テストで差し替える）。まだ読んでいない（idle）のは、同意の前なら同意の理由にする
export function statsUnavailableReason(state, { consented = hasYoutubeConsent() } = {}) {
  if ((state === "idle" || state == null) && !consented) return STATS_NO_CONSENT_REASON;
  switch (state) {
    case "expired":
      return "自動の取得が止まっているため。古い数を今の数として言いません";
    case "offline":
      return "オフラインのため読み込めませんでした。電波のある所で、もう一度聞いてください";
    case "loading":
      return "読み込み中です。少したってから、もう一度聞いてください";
    case "error":
    case "invalid":
      return "読み込めませんでした。あとで、もう一度聞いてください";
    case "ready":
      return "自動の取得の対象に入っていません。推定の数は答えません";
    default:
      return "自動の取得の準備ができていません。推定の数は答えません";
  }
}
function milestoneLine(entry, { withSong = false } = {}) {
  const what = entry.kind === "live" ? "ライブ映像の" : withSong ? "MV の" : "";
  const song = withSong ? `${quote(titleOf(entry.songId))}の` : "";
  return `${song}${what}${formatMilestoneViews(entry.views)}再生を公式が発表（${formatOtdDate(entry.announcedOn)}・${entry.source?.label ?? "公式の発表"}）`;
}
// 【v463 qa11】取れているときは「約○万回（○月○日 ○時 時点・YouTube）」、正確な数は details に。取れていないときは数を出さず「今は再生回数を取得できていません」
function statsSentence(songId, today) {
  const state = getOfficialVideoStatsState();
  const videoId = mainMvVideoId(songId);
  const at = statsAtOf(today);
  const count = mvViewCount(songId, at);
  const name = `${quote(titleOf(songId))}の公式 MV `; // 後ろの空白：「公式 MV の」「公式 MV は」
  if (count) {
    const phrase = viewCountPhrase(count, today);
    // 【v461 wf10】取得から3日を過ぎた数は、日時を添えて「最新の数ではありません」と言う（古い数を今の数として言わない）
    if (isViewCountStale(count, at)) return { text: `${name}の再生回数は、${phrase.full}でした（自動の取得が止まっているため、最新の数ではありません）。`, fetched: true, exact: `正確な数：${phrase.exact}` };
    return { text: `${name}の再生回数は、${phrase.full}です。`, fetched: true, exact: `正確な数：${phrase.exact}（YouTube から自動で取得した数。今はもっと増えているかもしれません）` };
  }
  const reason = state.state === "ready" && videoId && isVideoReportedUnavailable(videoId) ? "前回の自動の取得で、動画の情報が返ってきませんでした" : statsUnavailableReason(state.state);
  return { text: `${name}は、今は再生回数を取得できていません（${reason}）。`, fetched: false };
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
  if (stats.exact) details.push(stats.exact);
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
    // 【v461 qa10】公式 MV を YouTube で開くリンクも（数が取れていなくても、動画そのものは見られる）
    links: [officialVideosLink(songId), { label: `YouTube で見る：${song.title} の MV`, url: youtubeWatchUrl(mainMvVideoId(songId)) }, ...(milestones.length ? [officialVideosLink(null, { tab: "gallery:milestones" })] : [])],
  };
}
// 【v468 q15】MV ギャラリーの TOP30 への行き先（js/qaMvTop30.js の top30Link と同じ形：tab "gallery:top30" に section の印も）
function top30GalleryLink() {
  const link = officialVideosLink(null, { tab: "gallery:top30", label: "MVギャラリーで MV再生回数 TOP30 を見る" });
  link.target.action.section = "top30";
  return link;
}
export function answerRanking() {
  return {
    status: "answer",
    intent: "mvViewRankingDeclined",
    // 【v468 q15】本人の依頼（2026-12-27【3】【7】）で、公式 MV の再生回数 TOP30 だけは順位を出す（js/qaMvTop30.js が先に答える）。
    //   ここに来るのは、曲どうしの比べ・ライブ映像などほかの動画の順位・言い方が当てはまらない順位の質問。
    //   前の文（「順位・ランキングは作っていません」）は TOP30 ができて事実と合わなくなったので、TOP30 だけがあることを言う形に直した
    // 【v469】公開年・表題曲・カップリング曲の中で一番と、2〜5曲の今の数も答えるようになった（js/qaMvTop30.js）。言い方をそれに合わせた
    text: "再生回数の順位は、公式 MV の「MV再生回数 TOP30」（YouTube の再生回数の多い順の1〜30位）だけです。条件で絞った順位表・ほかの動画の順位は作っていません（公開年・表題曲・カップリング曲・センター曲の中で一番は答えます）。",
    // 【v463 qa11】曲ごとの数を見る入口も案内する
    details: ["例：「再生回数トップ10を教えて」「とくべチュは何位？」のように聞くと、TOP30 と同じ順位で答えます。", "今の再生回数は、MV ギャラリーの「すべての MV」で、どの MV も同じ形のカード（取得の日時つき・公開日の新しい順）で見られます。", "「1,000万回以上のMVは？」のように節目で聞くと、その数より多い MV を答えます（多い順には並べません）。", "公式が発表した再生回数の節目（100万回・1,000万回など）は、MV ギャラリーの「再生記念」で見られます。", "例：「とくべチュのMVって何回再生？」のように、曲の名前で聞いてください。"],
    evidence: [videoEvidence()],
    links: [top30GalleryLink(), officialVideosLink(null, { tab: "gallery:all" }), officialVideosLink(null, { tab: "gallery:milestones" })],
  };
}
// 「1000万回いったMVは？」：公式の発表がある曲だけを、曲の発売の順に（数の順にしない）
export function answerMilestoneSongs(threshold, raw) {
  const liveOnly = /ライブ/.test(raw);
  const rows = listMilestoneSongs()
    .map(({ song, milestones }) => ({ song, hit: milestones.filter((entry) => entry.views >= threshold && (liveOnly ? entry.kind === "live" : entry.kind === "mv")) }))
    .filter((row) => row.hit.length);
  const label = `${formatMilestoneViews(threshold)}再生`;
  if (!rows.length) return { status: "notFound", intent: "mvMilestoneSongs", reason: "noData", text: `${liveOnly ? "ライブ映像" : "MV"}の${label}以上を公式が発表した記録は、アプリに登録されていません（公式の発表が見つからないものは載せていません）。`, details: [], evidence: [milestoneEvidence()], links: [officialVideosLink(null, { tab: "gallery:milestones" })] };
  return {
    status: "answer",
    intent: "mvMilestoneSongs",
    text: `公式が、${liveOnly ? "ライブ映像の" : "MV の"}${label}以上を発表した曲は、アプリの記録では${rows.length}曲です（曲の発売の順）：${rows.map((row) => quote(row.song.title)).join("・")}。`,
    details: [...rows.map((row) => `${quote(row.song.title)}：${row.hit.map((entry) => `${formatMilestoneViews(entry.views)}（${formatOtdDate(entry.announcedOn)}に発表）`).join("・")}`), "公式の発表を確かめられたものだけです（発表が無い曲が届いていない、という意味ではありません）。日付は発表した日です。"],
    evidence: [milestoneEvidence(rows.flatMap((row) => row.hit))],
    links: [officialVideosLink(null, { tab: "gallery:milestones" })],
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
function answerSongVideos(songId, kind, { memberIds = [], performanceLine = null, variant = null } = {}) {
  const song = SONG_BY_ID.get(songId);
  const all = officialVideosForSong(songId);
  // 【v461 qa10】細かい形（FAN CAM・Dance Focus・THE FIRST TAKE など）を聞かれたら、その形だけ（「とくべチュのFAN CAM」）
  const variantLabel = variant ? officialVideoData.OFFICIAL_VIDEO_VARIANTS?.[variant]?.label ?? null : null;
  const kindLabel = variantLabel ?? (kind ? OFFICIAL_VIDEO_KINDS[kind]?.label ?? kind : "公式動画");
  let list = variantLabel ? all.filter((video) => video.variant === variant) : kind ? all.filter((video) => video.kind === kind) : all;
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
      text: `${quote(song.title)}の${kindLabel}は、MV・公式動画図鑑には登録がありません（調べた範囲。公式チャンネルで確かめられた動画だけを載せています）。`,
      details: [others.length ? `この曲のほかの公式動画：${others.join("・")}` : "この曲の公式動画は、図鑑にまだありません。", performanceLine, discNote].filter(Boolean),
      links: [all.length ? officialVideosLink(songId) : officialVideosLink()],
    };
  }
  const shown = list.slice(0, 8);
  const head = kind || variantLabel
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
  let iso = null;
  if (offsetDays) {
    const date = new Date(Date.UTC(y, m - 1, d + offsetDays));
    month = date.getUTCMonth() + 1;
    day = date.getUTCDate();
    iso = date.toISOString().slice(0, 10); // 【v461 qa10】年をまたぐ明日・昨日（12/31 の明日は来年の 1/1）
  }
  if (month < 1 || month > 12 || day < 1 || day > 31 || day > new Date(Date.UTC(2024, month, 0)).getUTCDate()) return { invalid: true, label };
  const ago = YEARS_AGO.exec(text);
  const yearsAgo = ago ? (ago[1] ? 1 : ago[2] ? 2 : /^\d/.test(ago[3]) ? Number(ago[3]) : kanjiNumber(ago[3])) : null;
  const validYearsAgo = Number.isInteger(yearsAgo) && yearsAgo > 0 ? yearsAgo : null;
  return { month, day, label, yearsAgo: validYearsAgo, isToday: !md && !offsetDays && label === "今日", iso: validYearsAgo ? null : iso ?? (!md && label === "今日" ? String(today) : null) };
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
  // 【v461 qa10】v461 otd10 で、公式が発表した MV 再生の節目（発表した日）・音楽番組の初出演・フェスの出演も同じ索引に入った
  const evidence = [{ label: "アプリのデータ（作品の発売日・ライブ履歴・MV の公開日・＝LOVEの歩み・年表・公式が発表した MV 再生の節目〈発表した日〉・音楽番組の初出演・フェスの出演）から、日本時間の月日で引いた出来事", checkedAt: null, urls: [] }];
  // 今までの答え（カレンダー）がその日の公式の予定を見つけていれば、過去の出来事とは分けて添える（一覧の形 resultSet もそのまま渡す）
  const calendarBase = base?.intent === "calendar" && base.status === "answer" && base.resultSet?.type === "event" && base.resultSet.items?.length ? base : null;
  const calendarRows = calendarBase ? calendarBase.resultSet.items : [];
  // 【v461 qa10】過ぎた日（「去年の今日」）のカレンダーは「予定として載っていたもの」と言う（行われたかの記録ではない）
  // 予定の日付はカレンダーの一覧（resultSet）の date で決める（「9月6日」は来年の予定のこともある）。全部が今日より前のときだけ「載っていたもの」
  const pastDay = calendarRows.length > 0 && calendarRows.every((item) => String(item.date ?? "9999") < String(today));
  const calendarLines = calendarBase ? (calendarBase.details ?? []).filter((line) => /^\d{1,2}月\d{1,2}日/.test(line) && !/時点の予定/.test(line)).slice(0, 5).map((line) => `${pastDay ? "公式のスケジュール（予定として載っていたもの）" : "公式の予定（カレンダー）"}：${line}`) : [];
  const calendarSentence = !calendarRows.length ? "" : pastDay ? `公式のスケジュール（カレンダー）には、この日の予定として載っていたものが${calendarRows.length}件あります（行われたかの記録ではありません）。` : `公式の予定（カレンダー）には、この日の予定が${calendarRows.length}件あります。`;
  const calendarNote = calendarBase ? (calendarBase.details ?? []).find((line) => /時点の予定です/.test(line)) ?? null : null;
  // ホームの「何の日」の一覧（今日の分だけを出すシート）。今日の出来事があるときだけ案内する（無い日はホームの行が隠れている）
  // 【v461 qa10】聞かれた日の「何の日」のシートを開く（js/onThisDayHome.js の openOnThisDaySheet({ date })。出来事の無い日も開ける）
  const links = [otdSheetLink(ask, today)];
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
        text: `${ask.yearsAgo}年前の${ask.isToday ? "今日" : dayText}（${dateLabel}）の出来事は、アプリの「何の日」のデータにはありません。${calendarSentence}`,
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
      text: `${when}は、アプリのデータに＝LOVE の過去の出来事がありません。${calendarSentence}`,
      details: [...calendarLines, calendarNote].filter(Boolean),
      resultSet: calendarBase ? calendarBase.resultSet : undefined,
      evidence,
      links,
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
    links: [...linksOfEvents([...result.today, ...past]), ...links].slice(0, 3),
  };
}
// 聞かれた日（"YYYY-MM-DD"）：「去年の今日」はその年、明日・昨日はその日（年をまたぐ）、ほかは今年の月日
function otdAskedIso(ask, today) {
  if (ask.iso) return ask.iso;
  const year = Number(String(today).slice(0, 4)) - (ask.yearsAgo ?? 0);
  return `${year}-${String(ask.month).padStart(2, "0")}-${String(ask.day).padStart(2, "0")}`;
}
// シートで開ける日は去年の1月1日〜来年の12月31日（js/onThisDay.js の otdDateRange）。
// 外れる日（3年前など）は今年のその日。2月29日は、範囲の中のうるう年（無ければ今日）
function otdSheetLink(ask, today) {
  const { min, max } = otdDateRange(today);
  const md = otdAskedIso(ask, today).slice(5);
  const thisYear = Number(String(today).slice(0, 4));
  const ok = (iso) => iso >= min && iso <= max && (md !== "02-29" || isLeapYear(Number(iso.slice(0, 4))));
  const date = [otdAskedIso(ask, today), `${thisYear}-${md}`, `${thisYear - 1}-${md}`, `${thisYear + 1}-${md}`].find(ok) ?? null;
  const label = !date || date === today ? "「今日はイコラブの何の日？」を開く" : `「何の日」で${Number(date.slice(0, 4))}年${Number(md.slice(0, 2))}月${Number(md.slice(3))}日を開く`;
  return { label, target: { kind: "feature", action: { type: "onThisDay", date } } };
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
// 【v470 係F】js/qaSeichiPlanner.js も使う（情報源・期間を言わない「最近追加された聖地」は、ここの答えにそろえるため）
export const SEICHI_RECENT_ASK = /(最近|新しく|あたらしく|新た(に)?|今回|直近|最新|この前|こないだ)(の|に)?.{0,8}(追加|足さ|足し|増え|加わ|登録|入っ)(.{0,8})(聖地|スポット|ロケ地|巡礼)|(聖地|スポット|ロケ地|巡礼)(.{0,8})(最近|新しく|新た(に)?|最新)(.{0,4})(追加|足|増え|加わ|登録|入)|(新しい|新着|最新)(の)?(聖地|巡礼スポット)/;
function spotName(spotId) {
  return SPOT_ROW.get(spotId)?.[1] ?? spotId;
}
// 【v461 qa10】v461 seichi10 で全部の場所・登場に「足した日」（addedOn）が入った。新しい回から順に答える。
//   placeTypes：collab（期間限定のコラボ・展示）・upcoming（足した時点で開催前の予定の会場）は「メンバーが訪れた聖地」と言わない
const PLACE_TYPE_NOTE = { collab: "期間限定のコラボ・展示", upcoming: "足した時点では開催前の予定の会場" };
function answerRecentSeichi() {
  const latest = SEICHI_RECENT_ADDITIONS[0];
  if (!latest) return null;
  const types = latest.placeTypes ?? {};
  const names = latest.spotIds.map(spotName);
  const tagged = latest.spotIds.map((id) => (PLACE_TYPE_NOTE[types[id]] ? `${spotName(id)}（${PLACE_TYPE_NOTE[types[id]]}）` : spotName(id)));
  const collab = latest.spotIds.filter((id) => types[id] === "collab");
  const upcoming = latest.spotIds.filter((id) => types[id] === "upcoming");
  const appearanceLines = latest.appearances.map((entry) => `${spotName(entry.spotId)}：${entry.title}`);
  const earlier = SEICHI_RECENT_ADDITIONS.slice(1, 4).map((entry) => `${entry.version}（${formatOtdDate(entry.addedOn)}）新しい場所 ${entry.spotIds.length}か所${entry.appearances.length ? `・登場 ${entry.appearances.length}件` : ""}`);
  // 行き先：コラボではない場所を先に（ロケ地・会場）、2か所まで
  const linkIds = [...latest.spotIds.filter((id) => !types[id] || types[id] === "other"), ...latest.spotIds.filter((id) => types[id] && types[id] !== "other")].slice(0, 2);
  return {
    status: "answer",
    intent: "seichiRecentAdditions",
    text: `いちばん新しい追加は、アプリの ${latest.version}（${formatOtdDate(latest.addedOn)}にデータに追加）で、新しい場所が${names.length}か所です：${names.slice(0, 6).join("・")}${names.length > 6 ? " など" : ""}。`,
    details: [
      `新しい場所（${names.length}か所${collab.length || upcoming.length ? `：期間限定のコラボ・展示 ${collab.length}・開催前の予定の会場 ${upcoming.length}・そのほか ${names.length - collab.length - upcoming.length}` : ""}）：${tagged.join("・")}`,
      collab.length ? `うち${collab.length}か所は期間限定のコラボ・展示の場所です（メンバーが訪れた場所ではありません）。` : null,
      upcoming.length ? `${upcoming.map(spotName).join("・")}は、足した時点では開催前の予定の会場です（メンバーが訪れたとは言えません。行われたかは聖地のページで確かめてください）。` : null,
      latest.note ? `内容：${latest.note}` : null,
      appearanceLines.length ? `すでにある場所に足した登場（${appearanceLines.length}件）：${appearanceLines.join("／")}` : null,
      earlier.length ? `その前の追加：${earlier.join("／")}` : null,
      "「追加」の日は、この聖地巡礼に場所を載せた日です（メンバーが訪れた日・公式の発表の日ではありません）。聖地巡礼の一覧の［並び］で「最近追加した順」を選ぶと、全部の場所を新しい順に見られます。",
    ].filter(Boolean),
    evidence: [{ label: "聖地巡礼の追加の記録（js/data/seichiRecentAdditions.js。場所・登場の addedOn から作ったもの）と聖地の索引", checkedAt: latest.addedOn, urls: [] }],
    links: [{ label: "聖地巡礼を開く", target: { kind: "feature", action: { type: "click", selector: "#seichi-home-link" } } }, ...linkIds.map((id) => ({ label: `聖地巡礼で「${spotName(id)}」を見る`, target: { kind: "seichi", spotId: id } }))],
    refs: latest.spotIds.slice(0, 6).map((id) => ({ type: "spot", id })),
    // 【v470 係F】新着聖地（アプリに登録した日の順・7日）を開くボタン（js/qaActions.js の seichiPlanner）
    actions: [{ type: "open", screen: "seichiPlanner", params: { view: "feed", feedBasis: "added", feedDays: 7 }, label: "新着聖地を開く" }],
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
  // 【v470 係F】情報源（X・Instagram など）を言った「最近追加された聖地」は、巡礼プランナーの新着聖地の答え（js/qaSeichiPlanner.js）がもう答えている
  if (SEICHI_RECENT_ASK.test(raw) && !(base?.intent === "seichiPlannerFeed")) return answerRecentSeichi();

  if (STREAMING_WORD.test(raw)) return null;
  // 再生回数の順位・比べ：作らないと答える
  if (RANK_ASK.test(raw) && (VIEW_ASK.test(raw) || MV_WORD.test(raw) || /動画|再生/.test(raw)) && !DISC_WORD.test(raw)) return answerRanking();

  // 再生回数
  if (VIEW_ASK.test(raw) && !DISC_WORD.test(raw) && !/披露|歌った|やった|セトリ|プレイ|遊|クイズ|正解|対戦/.test(raw)) {
    if (songs.ids.length === 1) return answerViewsOfSong(songs.ids[0], raw, today);
    if (songs.ids.length > 1) return { ...answerRanking(), intent: "mvViewCompareDeclined", text: "再生回数の合計・差・何倍などの数は作っていません（YouTube の数をそのまま出すため）。それぞれの今の再生回数なら、「とくべチュと絶アイの再生回数は？」のように聞くと答えます。" };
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
    if (songs.ids.length === 1) return answerSongVideos(songs.ids[0], kind, { memberIds, variant: readVideoVariant(raw), performanceLine: kind === "live" ? ctx.performanceLineOf?.(songs.ids[0]) ?? null : null });
    if (!songs.ids.length && songs.pointed) return { status: "notFound", intent: "officialVideos", reason: "needSong", text: "どの曲の公式動画か分かりませんでした。曲の名前を入れて聞いてください（例：「とくべチュのライブ映像ある？」「絶アイのDance Practice見たい」）。", details: ["曲の名前は、略した言い方（とくべチュ・絶アイ・しゅきぴ など）でも読めます。"], evidence: [], links: [officialVideosLink()] };
    // ライブ（公演）の公式 YouTube 映像（「9周年ライブの公式動画」）：公式の YouTube の言い方があるときだけ（Blu-ray の質問と分ける）
    // 【v461 qa10】図鑑に無い公演も「登録がありません（調べた範囲）」と答え、映像商品（Blu-ray・DVD）の答えがあれば一緒に出す（js/qaV461.js）
    const liveIds = /公式|YouTube/i.test(raw) ? ctx.liveIdsOf?.(raw) ?? [] : [];
    if (!songs.ids.length && liveIds.length === 1) {
      const live = answerLiveOfficialVideos(liveIds[0], { base });
      if (live) return live;
    }
  }
  // 【v461 qa10】公演の名前と「公式動画」だけの短い言い方（「9周年ライブの公式動画」）
  if (!songs.ids.length && generic && /公式|YouTube/i.test(raw) && raw.length <= 30) {
    const liveIds = ctx.liveIdsOf?.(raw) ?? [];
    if (liveIds.length === 1) {
      const live = answerLiveOfficialVideos(liveIds[0], { base });
      if (live) return live;
    }
  }
  return null;
}

// 画面（js/qaScreen.js）から：再生回数を聞く質問のときだけ、自動の取得の数を読み終えるまで待つ（最大 3 秒。読めなくても答えは「準備中」で出る）
// 【v463 qa11】always：再生回数の言葉が無くても読む（js/qaV463.js の needsGalleryStats が決める）
// 【v466 pp13】同意の前は読まない（YouTube API サービスから取った数を、同意の前に端末へ持ってこない。答えは同意の理由で出る）
export async function prepareVideoStatsForQuestion(rawText, { timeoutMs = 3000, always = false, consented = hasYoutubeConsent() } = {}) {
  if (!consented) return;
  const raw = String(rawText ?? "").normalize("NFKC");
  if (!always && !VIEW_ASK.test(raw)) return;
  try {
    await Promise.race([loadOfficialVideoStats(), new Promise((resolve) => setTimeout(resolve, timeoutMs))]);
  } catch {
    // 読めなくても、答えは「準備中」で出す
  }
}

// 質問AI：MV ギャラリー（v463 で MV メモリアルを作り直した画面）につながる質問に答える（2026-12-24 v463 qa11 新設）。DOM に触れない。
//
// 例：「最近公開されたMVは？」「最近追加されたライブ映像は？」「1,000万回以上再生されているMVは？」「最近MVの再生記念あった？」
//     「しゅきぴのMVを見たい」（曲の再生回数「とくべチュって何万回再生？」は js/qaV460.js。言い方の部品はここから渡す）
// 【決まり（本人の依頼 2026-12-24【8】・v463\mvg11\INTERFACE.md §3）】
//   - 無料・端末の中だけ・質問を外に送らない。生成AI は使わない（データから決まった形で答える）。
//   - 再生回数は、取れているときは「約○万回（○月○日 ○時 時点・YouTube）」の形で、取得の日時を必ず添える。
//     取れていないときは数を出さず「今は再生回数を取得できていません」。0回と言わない・推定しない。
//   - 「1,000万回以上」は取れている数で答える。取れていない MV は「再生回数を取得できていない N本は含めていません」と添える（未達成にしない）。
//   - 順位・人気順・不人気順・比べる答えはしない。並びは MV ギャラリーと同じ「公開日の新しい順」（発表は発表日の新しい順）だけ。
//   - 最近の再生記念は、公式の発表を記録したもの（js/data/mvMilestones.js）だけ。発表から60日まで（ギャラリーと同じ）。発表の日を添える。
//     無ければ「最近の発表はありません」と、過去の記念の入口を出す。古い発表を「最近」と言わない。
//   - 公式 MV が無い曲では、Topic の音源・振り付け動画・ライブ映像を MV と言わない。
//   - 「最近追加された（アプリに登録した）」日はデータに無い。「公開された日」として答え、そう添える（INTERFACE.md §2）。
//   - 【v465 gal12】種類を言わない「最近公開された公式動画は？」は、MV ギャラリーの最初の列と同じ決まり：音楽の動画（js/officialVideos.js の
//     isMusicOfficialVideo）を先に、同じ曲・同じ公演は2本まで紹介し、トーク（「そのほか」）・Topic の音源の本数を添える（記録：v465\gal12\NOTES.md）。
// 【ギャラリーのデータの関数との関係】
//   ギャラリーの画面は js/mvGalleryModel.js（mvg11）の関数で並べる。質問AI は起動を重くしないよう、同じ決まりを js/officialVideos.js の関数で組む
//   （期間・節目・数の書き方の値は下の定数。mvGalleryModel.js と同じ値であることを tests/qaV463.test.js が確かめる）。
// 答えの形は、ほかの層と同じ（status・intent・text・details・evidence・links）。答えないときは null（今までの答え方に任せる）。
import { SONGS } from "./data/songs.js";
import { MV_MILESTONES, MV_MILESTONES_CHECKED_ON } from "./data/mvMilestones.js";
import { OFFICIAL_VIDEOS_VERIFIED_ON } from "./data/officialVideos.js";
import {
  OFFICIAL_VIDEO_KINDS,
  listAllOfficialVideos,
  officialVideosForSong,
  officialVideoPublishedOn,
  officialVideoBadges,
  officialVideoFallbackTitle,
  officialVideoChannel,
  mainMvVideoId,
  videoViewCount,
  isViewCountStale,
  getOfficialVideoStatsState,
  youtubeWatchUrl,
  youtubeVideoIdFromUrl,
  isMusicOfficialVideo,
  officialVideoIsTopicAudio,
  pickOfficialVideosBySeries,
} from "./officialVideos.js";
import { SEICHI_MV_LEDGER } from "./data/seichiMvLedger.js";
import { officialVideosLink, readViewThreshold, formatMilestoneViewsQa, viewCountPhrase, statsAtOf, statsUnavailableReason, answerMilestoneSongs, answerRanking, prepareVideoStatsForQuestion } from "./qaV460.js";
import { officialVideoFocusLink } from "./qaV461.js";
// 【v468 q15】MV の再生回数 TOP30 の質問も、答える前に再生回数を読む
import { needsTop30Stats } from "./qaMvTop30.js";

// ---- ギャラリーと同じ値（v463\mvg11\INTERFACE.md） ----
export const QA_GALLERY_RECENT_MILESTONE_DAYS = 60; // = MV_GALLERY_RECENT_MILESTONE_DAYS（発表からこの日数までを「最近の再生記念」）
export const QA_GALLERY_RECENT_VIDEO_DAYS = 365; // = ギャラリーの絞り込み「最近公開されたMV」（filter type "recent"：公開から365日）・【v465】最初の列 MV_GALLERY_RECENT_VIDEO_DAYS
// 【v465 gal12】「最近公開された公式動画は？」（種類を言わない聞き方）で紹介するとき、同じ企画（同じ曲の一連の動画・同じ公演の映像）から出す本数
//   = ギャラリーの最初の列 MV_GALLERY_RECENT_PER_SERIES（tests/qaV463.test.js で同じ値か確かめる）
export const QA_GALLERY_RECENT_PER_SERIES = 2;
// 絞り込みの節目（= ギャラリーの MV_GALLERY_VIEW_STEPS。mvg11 が 2026-12-24 の公開データの分布から決めた値。
// 行き先の札に使うだけ。答えの数は聞かれた数のまま。節目に無い数（5,000万など）は「すべての MV」へ送る）
export const QA_GALLERY_VIEW_STEPS = Object.freeze([1_000_000, 5_000_000, 10_000_000, 20_000_000, 30_000_000]);

const SONG_BY_ID = new Map(SONGS.map((song) => [song.id, song]));
const DAY_MS = 24 * 60 * 60 * 1000;
const quote = (title) => (/^「.*」$/.test(String(title ?? "")) ? String(title) : `「${title ?? ""}」`);
// 英字で終わる言葉（「公式 MV」「FAN CAM」）の後ろに、日本語の助詞の前の空白を入れる
const padR = (word) => `${word}${/[A-Za-z.]$/.test(word) ? " " : ""}`;
// 英字で始まる言葉（「Dance Practice」）の前にも空白（「公開された Dance Practice は」）
const pad = (word) => `${/^[A-Za-z]/.test(word) ? " " : ""}${padR(word)}`;
const titleOf = (songId) => SONG_BY_ID.get(songId)?.title ?? "";

// "YYYY-MM-DD" → 「2026年8月25日」
function formatYmd(ymd) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd ?? ""));
  return m ? `${Number(m[1])}年${Number(m[2])}月${Number(m[3])}日` : "";
}
function daysBetween(fromYmd, toYmd) {
  return Math.round((Date.parse(`${toYmd}T00:00:00Z`) - Date.parse(`${fromYmd}T00:00:00Z`)) / DAY_MS);
}

// ---- 行き先（v463\mvg11\INTERFACE.md §1-2：tab の文字に section を入れた形。main.js・officialVideosEntry.js はそのまま） ----
export function galleryLink(section, label) {
  return { label, target: { kind: "feature", action: { type: "officialVideos", songId: null, tab: section ? `gallery:${section}` : "gallery" } } };
}
// 「1,000万回以上」の絞り込みの行き先。聞かれた数がギャラリーの節目のときだけ、その絞り込みへ。
// 節目に無い数（「3億回」）は、別の数の絞り込みを開かないよう「すべての MV」へ（ギャラリーは下の節目に丸めるため、聞いた数と違う一覧になる）
export function galleryViewsLink(threshold) {
  const step = QA_GALLERY_VIEW_STEPS.includes(threshold) ? threshold : null;
  if (!step) return galleryLink("all", "MVギャラリーで、すべての MV の再生回数を見る");
  return { label: `MVギャラリーで${formatMilestoneViewsQa(step)}以上の MV を見る`, target: { kind: "feature", action: { type: "officialVideos", songId: null, tab: `gallery:views-${step}` } } };
}
const youtubeLink = (videoId, label) => ({ label: `YouTube で見る：${label}`, url: youtubeWatchUrl(videoId) });
// 曲の無い動画（公演のダイジェスト）は「公演から探す」のその動画へ（INTERFACE.md §2 の RecentVideo.target と同じ）
function videoPlaceLink(video, label) {
  if (video.songIds.length) return officialVideoFocusLink(video, label);
  return { label, target: { kind: "feature", action: { type: "officialVideos", songId: null, tab: "shows", focusVideoId: video.id } } };
}

const videoEvidence = () => ({ label: "MV・公式動画図鑑のデータ（公式チャンネルの動画を確かめたもの）", checkedAt: OFFICIAL_VIDEOS_VERIFIED_ON, urls: [] });
const statsEvidence = () => ({ label: "再生回数・公開日：YouTube から自動で取得した数（取得の日時つき。30日を過ぎた数は使いません）", checkedAt: null, urls: [] });
const milestoneEvidence = (entries = []) => ({ label: "公式の発表（＝LOVE 公式 X・レーベルのお知らせ）を記録した MV ギャラリーの再生記念", checkedAt: MV_MILESTONES_CHECKED_ON, urls: [...new Set(entries.map((entry) => entry.source?.url).filter(Boolean))].slice(0, 2) });

// ---- 質問の言い方 ----
const MV_WORD = /MV|ＭＶ|ミュージックビデオ|PV|ピーブイ/i;
// 最近・新しい（「新しい順」は並べ方の言葉なので除く）
// 「最新」「新しい」はそれだけで公開の新しさを聞いている。「最近」「この前」は公開の言葉と一緒のときだけ
// （「この前TIF2024の映像見てたんだけど、最後に歌ってた曲は？」のような話の前置きを、動画の質問と読まない）
const RECENT_STRONG = /最新|新しい(?!順)|新しく|新た(に|な)|新着|最後に(公開|出|上が|アップ)/;
const RECENT_WEAK = /最近|さいきん|直近|この(前|間|あいだ)|こないだ/;
const PUBLISH_WORD = /公開|追加|アップ|上が(っ|る|り)|出た|出て(る|い)|出(まし)?た|投稿|配信され|登録|増え|入っ|加わ|来た|きた/;
// 【v463 統合】「最新シングルのMVは？」「最新曲のMV見たい」は、作品（最新のシングル・曲）を聞いている。今までの答え（latestSingle など）に任せる
const RECENT_NOT = /歌って|歌った|曲って|曲は|曲目|セトリ|アンコール|見てた|見返|みてた|観てた|何曲|披露|シングル|アルバム|最新曲|新曲/;
const readRecent = (raw) => (RECENT_STRONG.test(raw) || (RECENT_WEAK.test(raw) && PUBLISH_WORD.test(raw))) && !RECENT_NOT.test(raw);
// 公開・追加（言い方がなくても「最新のMVは？」は公開の新しさを聞いている）
const ADDED_WORD = /追加|登録|入っ|増え|加わ/;
const LIVE_VIDEO_WORD = /ライブ(の)?(映像|動画|クリップ)|live\s*(映像|動画|video)|公演(の)?(映像|動画)/i;
const ANY_VIDEO_WORD = /公式(の)?(動画|映像)|(動画|映像)/;
// 種類（ここは「最近公開された○○」の○○だけ。曲ごとの答えは js/qaV460.js・js/qaV461.js）
const RECENT_KIND_WORDS = [
  ["dance-practice", /dance\s*practice|ダンス\s*プラクティス|ダンプラ/i],
  ["fancam", /fan\s*-?\s*cam|ファン\s*カム|推し\s*カメ(ラ)?/i],
  ["singing", /歌唱(映像|動画)|the\s*first\s*take|ファースト\s*テイク/i],
  ["making", /メイキング|making|オフショット|舞台裏/i],
  ["dance", /ダンス(の)?(映像|動画|ver|バージョン|版)/i],
];
// ここでは答えない：映像商品・発売・YouTube 出演図鑑（「YouTube動画」「出演」）・撮影・監督・ショート
// 【v463 統合】CD の TYPE（「最新シングルで、映像がついてないCDだけのタイプは？」）も、ここでは答えない（今までの TYPE の答え）
const NOT_GALLERY = /Blu-?ray|ブルーレイ|DVD|円盤|BD|映像商品|映像化|特典|発売|収録|出演|出て(い|る|た)|登場|ショート|Shorts|撮影|ロケ|聖地|監督|衣装|場面|シーン|ストリーミング|サブスク|音楽配信|認定|チャート|CD|TYPE|タイプ|通常盤|限定盤|初回盤|(映像|動画)(が|の)?(つい|付い)て|付属/i;
// 再生記念（公式の発表）を聞いている言い方
const MILESTONE_ASK = /再生(回数)?(の)?(記念|お祝い|祝い|節目|突破|達成)|(万|億)\s*回\s*(再生)?\s*(突破|達成)\s*(の)?(お祝い|記念|発表|お知らせ)|再生突破|再生記念|(お祝い|記念)(の)?(発表|お知らせ|投稿).{0,6}(再生|MV)|MV(の)?(お祝い|記念)/i;
// 何万回以上（「1000万再生」のように「回」が無い言い方も）
const AT_LEAST_WORD = /以上|超え|こえ|超(し|す|して)|突破|いっ|行っ|いく|行く|達成|到達|届い|され|再生/;
const BELOW_WORD = /未満|以下|いって(ない|いない)|行って(ない|いない)|届いて(ない|いない)|(超え|こえ)て(ない|いない)|足りない|少ない/;
// 曲の MV を見たい（「しゅきぴのMVを見たい」）。公開日・撮影地・再生回数などを聞く質問は今までの答え
// 「行ってみたい」の「みたい」は見る話ではない（確かめる前に「〜てみたい」「〜てみる」を除く。後読みの正規表現は古い Safari で読めないので使わない）
const WATCH_WORD = /見たい|みたい|観たい|見せて|みせて|見る|みる|見れる|見られる|見よう|観る|再生して|流して|開いて/;
const dropTryWords = (text) => text.replace(/てみ(たい|る|よう)/g, "");
const WATCH_NOT = /撮影|撮っ|撮った|ロケ|聖地|監督|公開|何年|何月|何日|いつ|衣装|場面|シーン|出演者|振り?付け?|ダンス|ライブ|練習|プラクティス|ダンプラ|メイキング|歌唱|FAN\s*CAM|ファンカム|再生(回数|数)|何(万|億)?回|順位|ランキング|一番|いちばん|比べ|Blu-?ray|DVD|円盤|特典|歌詞|クイズ|コール|どこ|場所|行っ|行き|行け|学校|大学|式場|建物|住所|使われ/i;

// ---- 再生回数の言い方（数・取得の日時） ----
// 今の再生回数の1つ分：{ count, fetchedAt, stale } か null（取れていない。0 にしない）
function countOf(videoId, at) {
  const result = videoViewCount(videoId, at);
  return result ? { ...result, stale: isViewCountStale(result, at) } : null;
}
// 一覧の取得の日時の言い方（動画ごとに日時が違えば「○○〜○○」）
function fetchedRangePhrase(counts, today) {
  const times = counts.map((entry) => Date.parse(entry.fetchedAt)).filter(Number.isFinite).sort((a, b) => a - b);
  if (!times.length) return "";
  const first = viewCountPhrase({ count: 1, fetchedAt: new Date(times[0]).toISOString() }, today).when;
  const last = viewCountPhrase({ count: 1, fetchedAt: new Date(times[times.length - 1]).toISOString() }, today).when;
  return first === last ? `${last} 時点・YouTube` : `${first}〜${last} 時点・YouTube`;
}

// ---- 1. 最近公開された公式動画（「最近公開されたMVは？」「最近追加されたライブ映像は？」） ----
// 公開日（js/officialVideos.js の officialVideoPublishedOn：自動の取得の publishedOn、MV 本編は台帳の日も）の新しい順
function datedVideos(filter, at) {
  return listAllOfficialVideos()
    .filter(filter)
    .map((video) => ({ video, published: officialVideoPublishedOn(video, at) }))
    .filter((entry) => entry.published);
}
// 動画の名前：曲名（数曲なら「A ほか」）は「」で囲む。曲の無い動画（公演のダイジェスト）は公演名をそのまま（公演名に「」が入っている）
const recentVideoName = (video) => (video.songIds.length ? quote(officialVideoFallbackTitle(video)) : officialVideoFallbackTitle(video));
const recentVideoTitle = (video) => officialVideoFallbackTitle(video);
function readRecentTarget(raw) {
  if (MV_WORD.test(raw) && !LIVE_VIDEO_WORD.test(raw)) return { key: "mv", label: "公式 MV", filter: (video) => video.isMainMv };
  if (LIVE_VIDEO_WORD.test(raw)) return { key: "live", label: "ライブ映像", filter: (video) => video.kind === "live" || video.kind === "concert" };
  const kind = RECENT_KIND_WORDS.find(([, pattern]) => pattern.test(raw))?.[0] ?? null;
  if (kind === "fancam") return { key: kind, label: "FAN CAM", filter: (video) => video.variant === "fancam" };
  if (kind) return { key: kind, label: OFFICIAL_VIDEO_KINDS[kind]?.label ?? kind, filter: (video) => video.kind === kind };
  // 【v465 gal12】種類を言わない聞き方は、ギャラリーの最初の列と同じく「音楽の動画」を先に答え、トーク・Topic の音源もあると添える
  //   （前は全部の種類の新しい順で、「それでは聴いてください」のトークの動画ばかりになっていた）
  if (ANY_VIDEO_WORD.test(raw)) return { key: "all", label: "音楽の公式動画", filter: isMusicOfficialVideo, musicFirst: true };
  return null;
}

// 【v465 gal12】音楽の動画の答えに添える「ほかの種類」の1行（公開日の分かる、この1年の動画だけ数える）
function otherKindsLine(at, today) {
  const rows = datedVideos((video) => !isMusicOfficialVideo(video), at).filter((entry) => entry.published.date <= today && daysBetween(entry.published.date, today) <= QA_GALLERY_RECENT_VIDEO_DAYS);
  const audio = rows.filter((entry) => officialVideoIsTopicAudio(entry.video)).length;
  const other = rows.length - audio;
  if (!rows.length) return null;
  const parts = [other ? `トーク（それでは聴いてください など）・MV 解説などの「そのほか」の動画が${other}本` : null, audio ? `Topic の音源が${audio}本` : null].filter(Boolean);
  return `ほかに、${parts.join("、")}、この1年に公開されています（MV ギャラリーの［すべて見る］で、種類を「すべての種類」にすると見られます）。`;
}
export function answerRecentVideos(raw, { today } = {}) {
  const target = readRecentTarget(raw);
  if (!target) return null;
  const at = statsAtOf(today);
  const stats = getOfficialVideoStatsState();
  const datesFromStats = stats.state === "ready";
  const candidates = listAllOfficialVideos().filter(target.filter);
  const dated = datedVideos(target.filter, at).filter((entry) => entry.published.date <= today).sort((a, b) => b.published.date.localeCompare(a.published.date));
  const addedNote = ADDED_WORD.test(raw) ? "アプリに動画を追加した日は記録していないため、YouTube で公開された日の新しい順で答えています。" : null;
  const addedNoteNoDate = ADDED_WORD.test(raw) ? "アプリに動画を追加した日は記録していません（答えるときは、YouTube で公開された日の新しい順です）。" : null;
  const links = [galleryLink("recent", "MVギャラリーで最近公開された公式動画を見る")];
  const evidence = [videoEvidence(), ...(datesFromStats ? [statsEvidence()] : [])];
  const base = { intent: "mvRecentVideos", evidence };
  // 公開日が読めない（MV 本編のほかは、公開日を自動の取得からしか読めない）
  if (!dated.length) {
    return {
      ...base,
      status: "notFound",
      reason: "noData",
      text: `${pad(target.label).trimStart()}の公開日は、再生回数と一緒に YouTube から自動で取得しています。今は取得できていないため、新しい順を答えられません（${statsUnavailableReason(stats.state).replace(/。推定の数は答えません$/, "")}）。`,
      details: [addedNoteNoDate, `MV・公式動画図鑑に登録されている${target.label}は${candidates.length}本です。`, "MV ギャラリーの「最近公開された公式動画」は、公開日を取得できたときに新しい順で並びます。"].filter(Boolean),
      links: [...links, officialVideosLink()],
    };
  }
  const recent = dated.filter((entry) => daysBetween(entry.published.date, today) <= QA_GALLERY_RECENT_VIDEO_DAYS);
  // 【v465】種類を言わない聞き方では、ギャラリーの最初の列と同じく、同じ企画（同じ曲の一連の動画・同じ公演の映像）は2本までにして紹介する
  //   【v465 取りまとめ】企画が違っても同じ曲は2本まで（ギャラリーの最初の列と同じ）
  const shown = target.musicFirst && recent.length ? pickOfficialVideosBySeries(recent, { perSeries: QA_GALLERY_RECENT_PER_SERIES, perSong: QA_GALLERY_RECENT_PER_SERIES, limit: 5 }) : (recent.length ? recent : dated).slice(0, 5);
  const line = (entry) => {
    const video = entry.video;
    const kind = target.key === "mv" ? "" : `［${officialVideoBadges(video).join("・")}］`;
    const count = countOf(video.id, at);
    // 取得の日時は、一覧の下に1回だけ書く（同じ日時を行ごとにくり返さない）
    const views = count ? `・再生回数 ${viewCountPhrase(count, today).approx}` : datesFromStats ? "・再生回数は取得できていません" : "";
    const channel = video.channel && video.channel !== "equallove" ? `・${officialVideoChannel(video)?.name ?? ""}` : "";
    return `${recentVideoName(video)}${kind}：${formatYmd(entry.published.date)}公開${views}${channel}`;
  };
  const fromLedger = shown.some((entry) => entry.published.source === "ledger");
  const shownCounts = shown.map((entry) => countOf(entry.video.id, at)).filter(Boolean);
  const countsWhen = shownCounts.length ? `再生回数は${fetchedRangePhrase(shownCounts, today)}の数です（自動で取得した数。今はもっと増えているかもしれません）。` : null;
  const head = recent.length
    ? `最近（この1年）に公開された${pad(target.label)}${target.musicFirst ? "（MV・ライブ・ダンスなど）" : ""}は${recent.length}本です（公開日の新しい順）：${shown.slice(0, 3).map((entry) => `${recentVideoName(entry.video)}（${target.key === "mv" ? "" : `${officialVideoBadges(entry.video).slice(-1)[0]}・`}${formatYmd(entry.published.date)}）`).join("・")}${recent.length > 3 ? "など" : ""}。`
    : `最近（この1年）に公開された${pad(target.label)}は、アプリの記録にはありません。いちばん新しいのは${recentVideoName(shown[0].video)}（${formatYmd(shown[0].published.date)}公開）です。`;
  const undated = candidates.length - dated.length;
  // 【v465】音楽の動画を先に答えたときは、同じ企画を2本までにしたことと、ほかの種類（トーク・音源）があることを添える
  const musicNotes = target.musicFirst
    ? [shown.some((entry, index) => entry !== recent[index]) ? `同じ曲・同じ公演の動画は、ここでは${QA_GALLERY_RECENT_PER_SERIES}本までにしています（MV ギャラリーの最初の列と同じ決まり）。` : null, datesFromStats ? otherKindsLine(at, today) : null]
    : [];
  return {
    ...base,
    status: "answer",
    text: head,
    details: [
      ...shown.map(line),
      recent.length > shown.length ? `ほか${recent.length - shown.length}本は、MV ギャラリーの「最近公開された公式動画」の［すべて見る］で見られます。` : null,
      ...musicNotes,
      countsWhen,
      addedNote,
      datesFromStats
        ? `公開日は YouTube から自動で取得した日です（日本時間）${fromLedger ? "。取得できていない MV は、アプリの MV の台帳の日です" : ""}。`
        : target.key === "mv"
          ? "公開日はアプリの MV の台帳の日です（今は YouTube から公開日を取得できていません）。"
          : target.musicFirst
            ? "今は YouTube から公開日を取得できていないため、公式 MV だけを、アプリの MV の台帳の日で答えています（MV ギャラリーの最初の列と同じ）。"
            : null,
      undated > 0 && target.key !== "mv" ? `公開日を取得できていない${undated}本は含めていません。` : null,
      target.key === "live" ? "Blu-ray・DVD の映像商品は、「ライブの映像商品は？」と聞くと答えます（ライブ履歴の［ライブ映像］でも見られます）。" : null,
    ].filter(Boolean),
    links: [...links, videoPlaceLink(shown[0].video, `図鑑で${recentVideoName(shown[0].video)}の${target.key === "mv" ? " MV " : "動画"}を見る`.replace("の MV を", "の MV を")), youtubeLink(shown[0].video.id, recentVideoTitle(shown[0].video))],
  };
}

// ---- 2. 最近の再生記念（「最近MVの再生記念あった？」） ----
function milestoneSentence(entry) {
  const what = entry.kind === "live" ? "ライブ映像の" : " MV の";
  return `${quote(titleOf(entry.songId))}の${what}${formatMilestoneViewsQa(entry.views)}再生（${formatYmd(entry.announcedOn)}に公式が発表）`;
}
export function answerRecentMilestones(raw, { today } = {}) {
  const sorted = MV_MILESTONES.filter((entry) => SONG_BY_ID.has(entry.songId) && entry.announcedOn <= today).slice().sort((a, b) => b.announcedOn.localeCompare(a.announcedOn));
  const recent = sorted.filter((entry) => daysBetween(entry.announcedOn, today) <= QA_GALLERY_RECENT_MILESTONE_DAYS);
  const past = sorted.filter((entry) => !recent.includes(entry));
  const checked = `アプリの記録は ${formatYmd(MV_MILESTONES_CHECKED_ON)} に公式の発表を確かめたものです（そのあとの発表は、まだ載っていないことがあります）。`;
  const note = "日付は公式が発表した日です（達成した日時ではありません）。";
  if (!recent.length) {
    const latest = sorted[0];
    return {
      status: "answer",
      intent: "mvRecentMilestones",
      text: `最近${QA_GALLERY_RECENT_MILESTONE_DAYS}日の公式の再生記念の発表はありません。`,
      details: [
        latest ? `過去の再生記念は${sorted.length}件あります。いちばん新しい発表：${milestoneSentence(latest)}・${latest.source?.label ?? "公式の発表"}。` : null,
        note,
        checked,
      ].filter(Boolean),
      evidence: [milestoneEvidence(latest ? [latest] : [])],
      links: [galleryLink("milestones", "MVギャラリーで過去の再生記念を見る"), ...(latest ? [officialVideosLink(latest.songId, { label: `MV・公式動画図鑑で${quote(titleOf(latest.songId))}を見る` })] : [])],
    };
  }
  const first = recent[0];
  const mvId = mainMvVideoId(first.songId);
  return {
    status: "answer",
    intent: "mvRecentMilestones",
    text: `最近${QA_GALLERY_RECENT_MILESTONE_DAYS}日の公式の再生記念は${recent.length}件です（発表の新しい順）：${recent.slice(0, 3).map(milestoneSentence).join("・")}${recent.length > 3 ? "など" : ""}。`,
    details: [...recent.slice(0, 6).map((entry) => `${milestoneSentence(entry)}・${entry.source?.label ?? "公式の発表"}`), past.length ? `それより前の再生記念は${past.length}件（MV ギャラリーの「再生記念」で見られます）。` : null, note, checked].filter(Boolean),
    evidence: [milestoneEvidence(recent)],
    links: [galleryLink("milestones", "MVギャラリーで再生記念を見る"), ...(first.source?.url ? [{ label: `公式の発表を見る（${first.source.label ?? "公式"}）`, url: first.source.url }] : []), ...(mvId ? [youtubeLink(mvId, `${titleOf(first.songId)} の MV`)] : [])],
  };
}

// 曲の再生記念（「とくべチュの再生記念は？」）：その曲の公式の発表を、発表の新しい順に（最近のものには印）
export function answerSongMilestones(songId, { today } = {}) {
  const song = SONG_BY_ID.get(songId);
  if (!song) return null;
  const list = MV_MILESTONES.filter((entry) => entry.songId === songId && entry.announcedOn <= today).slice().sort((a, b) => b.announcedOn.localeCompare(a.announcedOn));
  const mvId = mainMvVideoId(songId);
  if (!list.length) {
    return {
      status: "notFound",
      reason: "noData",
      intent: "mvSongMilestones",
      answerSongId: songId,
      text: `${quote(song.title)}の公式の再生記念（再生回数の節目の発表）は、アプリに登録されていません（公式の発表が見つからないものは載せていません。届いていない、という意味ではありません）。`,
      details: [],
      evidence: [milestoneEvidence()],
      links: [officialVideosLink(songId), galleryLink("milestones", "MVギャラリーで再生記念を見る")],
    };
  }
  const isRecent = (entry) => daysBetween(entry.announcedOn, today) <= QA_GALLERY_RECENT_MILESTONE_DAYS;
  return {
    status: "answer",
    intent: "mvSongMilestones",
    answerSongId: songId,
    text: `${quote(song.title)}の公式の再生記念は${list.length}件です（発表の新しい順）：${list.slice(0, 3).map((entry) => `${entry.kind === "live" ? "ライブ映像の" : ""}${formatMilestoneViewsQa(entry.views)}再生（${formatYmd(entry.announcedOn)}に発表）`).join("・")}${list.length > 3 ? "など" : ""}。`,
    details: [...list.map((entry) => `${isRecent(entry) ? "【最近】" : ""}${entry.kind === "live" ? "ライブ映像の" : "MV の"}${formatMilestoneViewsQa(entry.views)}再生：${formatYmd(entry.announcedOn)}に公式が発表（${entry.source?.label ?? "公式の発表"}）`), "日付は公式が発表した日です（達成した日時ではありません）。"],
    evidence: [milestoneEvidence(list)],
    links: [officialVideosLink(songId), ...(list[0].source?.url ? [{ label: `公式の発表を見る（${list[0].source.label ?? "公式"}）`, url: list[0].source.url }] : []), ...(mvId ? [youtubeLink(mvId, `${song.title} の MV`)] : [])],
  };
}

// ---- 3. 何万回以上の MV（「1,000万回以上再生されているMVは？」） ----
// 取れている数で答える。取れていない MV は「含めていません」（未達成にしない）。並びはギャラリーと同じ公開日の新しい順
export function answerViewsAtLeast(raw, threshold, { today, milestoneFallback = null } = {}) {
  const at = statsAtOf(today);
  const stats = getOfficialVideoStatsState();
  const liveOnly = LIVE_VIDEO_WORD.test(raw) && !MV_WORD.test(raw);
  const label = liveOnly ? "ライブ映像" : "公式 MV";
  const videos = listAllOfficialVideos().filter((video) => (liveOnly ? video.kind === "live" || video.kind === "concert" : video.isMainMv));
  const rows = videos.map((video) => ({ video, count: countOf(video.id, at), published: officialVideoPublishedOn(video, at) }));
  const withCount = rows.filter((row) => row.count);
  const noCount = rows.length - withCount.length;
  const thresholdText = formatMilestoneViewsQa(threshold);
  // ギャラリーの絞り込みは公式 MV だけ。ライブ映像は図鑑（曲から探す・公演から探す）で見る
  const links = liveOnly ? [officialVideosLink(), galleryLink("milestones", "MVギャラリーで再生記念を見る")] : [galleryViewsLink(threshold), galleryLink("milestones", "MVギャラリーで再生記念を見る")];
  if (!withCount.length) {
    // 今の数が無い：数は答えない。公式が発表した節目（再生記念）があれば、それを「公式の発表」として添える（js/qaV460.js の答え）
    const fallback = milestoneFallback?.status === "answer" ? milestoneFallback : null;
    return {
      status: fallback ? "answer" : "notFound",
      reason: fallback ? undefined : "noData",
      intent: "mvViewsAtLeast",
      text: `今は再生回数を取得できていないため、今の数で${thresholdText}以上の${padR(label)}は選べません（${statsUnavailableReason(stats.state)}）。${fallback ? `代わりに、公式の再生記念の記録で答えます：${fallback.text}` : ""}`,
      details: [...(fallback?.details ?? []), "再生回数を取得できたら、MV ギャラリーの絞り込みで、今の数で見られます。"],
      evidence: [videoEvidence(), ...(fallback?.evidence ?? [])],
      links,
    };
  }
  const hits = withCount.filter((row) => row.count.count >= threshold).sort((a, b) => String(b.published?.date ?? "").localeCompare(String(a.published?.date ?? "")));
  const when = fetchedRangePhrase(withCount.map((row) => row.count), today);
  const stale = withCount.some((row) => row.count.stale);
  const noCountNote = noCount > 0 ? `再生回数を取得できていない${noCount}本は含めていません（数を取得できていないだけで、${thresholdText}に届いていない、という意味ではありません）。` : null;
  const name = (row) => (liveOnly ? `${quote(officialVideoFallbackTitle(row.video))}（${officialVideoBadges(row.video).join("・")}）` : quote(titleOf(row.video.songIds[0])));
  if (!hits.length) {
    return {
      status: "answer",
      intent: "mvViewsAtLeast",
      text: `再生回数が${thresholdText}以上の${padR(label)}は、今の数（${when}）ではありません。${noCount ? `再生回数を取得できていない${noCount}本は含めていません。` : ""}`,
      details: [stale ? "自動の取得が止まっているため、最新の数ではありません。" : null, "数は YouTube から自動で取得したものです（今はもっと増えているかもしれません）。"].filter(Boolean),
      evidence: [videoEvidence(), statsEvidence()],
      links,
    };
  }
  return {
    status: "answer",
    intent: "mvViewsAtLeast",
    text: `再生回数が${thresholdText}以上の${padR(label)}は${hits.length}本です（${when}。公開日の新しい順）：${hits.slice(0, 4).map((row) => `${name(row)}${viewCountPhrase(row.count, today).approx}`).join("・")}${hits.length > 4 ? "など" : ""}。${noCount ? `再生回数を取得できていない${noCount}本は含めていません。` : ""}`,
    details: [
      ...hits.slice(0, 12).map((row) => `${name(row)}：${viewCountPhrase(row.count, today).approx}${row.published ? `（${formatYmd(row.published.date)}公開）` : ""}`),
      hits.length > 12 ? `ほか${hits.length - 12}本は、MV ギャラリーの絞り込みで見られます。` : null,
      noCountNote,
      stale ? "自動の取得が止まっているため、最新の数ではありません。" : "数は YouTube から自動で取得したものです（今はもっと増えているかもしれません）。",
      "再生回数の順位・多い順の並びは作っていません（並びは公開日の新しい順です）。",
    ].filter(Boolean),
    evidence: [videoEvidence(), statsEvidence()],
    links: [...links.slice(0, 1), ...(hits[0].video.songIds[0] ? [officialVideosLink(hits[0].video.songIds[0])] : []), links[1]],
  };
}
// 「1000万回いってないMVは？」：少ない方を選ぶ答えは作らない（不人気順・比べをしない）
function answerViewsBelowDeclined() {
  return {
    status: "answer",
    intent: "mvViewsBelowDeclined",
    text: "再生回数が少ない MV を選ぶ答えは、アプリでは作っていません（どの曲も同じように楽しめるようにするため。少ない順・不人気順にも並べません）。",
    details: ["曲ごとの今の再生回数は、MV ギャラリーの「すべての MV」で、どの MV も同じ形のカード（取得の日時つき）で見られます。", "「1,000万回以上のMVは？」のように、節目より多い MV は答えます。"],
    evidence: [videoEvidence()],
    links: [galleryLink("all", "MVギャラリーで、すべての MV を見る")],
  };
}

// ---- 4. 曲の MV を見たい（「しゅきぴのMVを見たい」） ----
const NO_MV_NOTE = {
  audio: "公式の音源（＝LOVE - Topic）の動画はありますが、MV ではありません。",
  choreography: "公式の振り付け動画はありますが、MV ではありません。",
  live: "公式のライブ映像はありますが、MV ではありません。",
};
export function answerSongMv(songId, { today, base = null } = {}) {
  const song = SONG_BY_ID.get(songId);
  if (!song) return null;
  const mvId = mainMvVideoId(songId);
  const others = officialVideosForSong(songId).filter((video) => !video.isMainMv);
  const evidence = [videoEvidence()];
  if (!mvId) {
    const linkKind = song.youtubeKind ?? null;
    const subId = linkKind ? youtubeVideoIdFromUrl(song.youtubeUrl) : null;
    const sub = subId ? officialVideosForSong(songId).find((video) => video.id === subId) ?? null : null;
    // MV の台帳の注記（「MV は映像商品・配信だけとされます（公式 YouTube にはありません）。」）の最初の文
    const ledgerNote = String(SEICHI_MV_LEDGER.find((entry) => entry.songId === songId && entry.mv !== "official")?.note ?? "").split("。")[0];
    return {
      status: "notFound",
      reason: "noData",
      intent: "mvWatchSong",
      answerSongId: songId,
      text: `${quote(song.title)}の公式 MV は、アプリに登録されていません（調べた範囲）。`,
      details: [ledgerNote ? `アプリの MV の台帳：${ledgerNote}。` : null, NO_MV_NOTE[linkKind] ?? null, others.length ? `この曲の公式動画（MV ではないもの）は、MV・公式動画図鑑の曲のページで${others.length}本見られます。` : null].filter(Boolean),
      evidence,
      links: [...(others.length ? [officialVideosLink(songId)] : []), ...(sub ? [{ label: `YouTube で見る：${song.title}（${NO_MV_NOTE[linkKind] ? { audio: "公式の音源", choreography: "振り付け動画", live: "ライブ映像" }[linkKind] : "公式動画"}）`, url: youtubeWatchUrl(sub.id) }] : [])],
    };
  }
  const at = statsAtOf(today);
  const mv = listAllOfficialVideos().find((video) => video.id === mvId);
  const published = mv ? officialVideoPublishedOn(mv, at) : null;
  const count = countOf(mvId, at);
  const stats = getOfficialVideoStatsState();
  const views = count ? `再生回数：${viewCountPhrase(count, today).full}` : `今は再生回数を取得できていません（${statsUnavailableReason(stats.state)}）。`;
  const kindCount = new Map();
  others.forEach((video) => kindCount.set(video.kind, (kindCount.get(video.kind) ?? 0) + 1));
  const otherLine = others.length ? `この曲のほかの公式動画：${[...kindCount.entries()].sort((a, b) => (OFFICIAL_VIDEO_KINDS[a[0]]?.order ?? 99) - (OFFICIAL_VIDEO_KINDS[b[0]]?.order ?? 99)).map(([kind, n]) => `${OFFICIAL_VIDEO_KINDS[kind]?.label ?? kind} ${n}本`).join("・")}（図鑑の曲のページ）` : null;
  const milestones = MV_MILESTONES.filter((entry) => entry.songId === songId);
  // 聖地巡礼の［MV図鑑］（場面と撮影地）への行き先が今までの答えにあれば残す
  const seichiLinks = base?.intent === "appNavigation" ? (base.links ?? []).slice(0, 1) : [];
  return {
    status: "answer",
    intent: "mvWatchSong",
    answerSongId: songId,
    text: `${quote(song.title)}の公式 MV は、YouTube で見られます${published ? `（${formatYmd(published.date)}公開）` : ""}。`,
    details: [
      views,
      song.single ? `収録：${song.single}` : null,
      milestones.length ? `公式の再生記念：${milestones.length}件（図鑑の曲のページ・MV ギャラリーの「再生記念」で見られます）` : null,
      otherLine,
      "MV の場面と撮影地は、聖地巡礼の［MV図鑑］でも見られます。",
    ].filter(Boolean),
    evidence: [...evidence, ...(count ? [statsEvidence()] : [])],
    links: [youtubeLink(mvId, `${song.title} の MV`), officialVideosLink(songId), ...seichiLinks].slice(0, 3),
  };
}

// ---- 入口 ----
// ctx：{ base（今までの答え）, today, parsed（質問の読み取り：songIds・memberIds） }
export function answerV463Question(rawText, ctx = {}) {
  const raw = String(rawText ?? "").normalize("NFKC");
  const { base = null, today, parsed = null } = ctx;
  if (!raw.trim() || !today) return null;
  const songIds = parsed?.songIds ?? [];
  const memberIds = parsed?.memberIds ?? [];
  if (NOT_GALLERY.test(raw)) return null;

  // 再生記念：曲の名前があればその曲の記念。「1000万回再生のお祝い」（数があって「最近」が無い）は公式の節目の一覧。ほかは最近の再生記念
  if (MILESTONE_ASK.test(raw) && !memberIds.length) {
    if (songIds.length === 1) return answerSongMilestones(songIds[0], { today });
    if (!songIds.length) {
      const milestoneThreshold = readViewThreshold(raw);
      if (milestoneThreshold && !RECENT_STRONG.test(raw) && !RECENT_WEAK.test(raw)) return answerMilestoneSongs(milestoneThreshold, raw);
      return answerRecentMilestones(raw, { today });
    }
  }
  // 再生回数を比べる質問：順位・比べは作らない（js/qaV460.js の答え。曲の名前の2つ以上の比べは js/qaV460.js がする）
  if (/比べ|比較|くらべ/.test(raw) && /再生|MV/i.test(raw) && songIds.length < 2) return answerRanking();

  // 何万回以上の MV（曲の名前が無いとき）
  const threshold = readViewThreshold(raw);
  if (threshold && !songIds.length && !memberIds.length && (MV_WORD.test(raw) || /曲|動画|映像/.test(raw))) {
    if (BELOW_WORD.test(raw)) return answerViewsBelowDeclined();
    if (AT_LEAST_WORD.test(raw)) return answerViewsAtLeast(raw, threshold, { today, milestoneFallback: answerMilestoneSongs(threshold, raw) });
  }

  // 最近公開された公式動画（曲・メンバーの名前が無いとき。「YouTube動画」は出演図鑑の質問）
  if (readRecent(raw) && !songIds.length && !memberIds.length && !/YouTube|ユーチューブ/i.test(raw.replace(/公式\s*YouTube/i, "")) && !/再生(回数|数)|何(万|億)?回/.test(raw)) {
    const recent = answerRecentVideos(raw, { today });
    if (recent) return recent;
  }

  // 曲の MV を見たい
  // 曲名の中の言葉（「記憶のどこかで」の「どこ」）で外さないよう、曲名を除いて確かめる
  const withoutTitle = dropTryWords(songIds.length === 1 ? raw.replace(titleOf(songIds[0]), "") : raw);
  if (songIds.length === 1 && !memberIds.length && MV_WORD.test(raw) && WATCH_WORD.test(withoutTitle) && !WATCH_NOT.test(withoutTitle)) return answerSongMv(songIds[0], { today, base });
  return null;
}

// 自動の取得の数・公開日を使う質問か（最近公開・何万回以上・MV を見たい）。再生記念だけの質問は読まなくてよい
export function needsGalleryStats(rawText) {
  const raw = String(rawText ?? "").normalize("NFKC");
  if (NOT_GALLERY.test(raw)) return false;
  return Boolean(readViewThreshold(raw)) || (readRecent(raw) && (MV_WORD.test(raw) || ANY_VIDEO_WORD.test(raw))) || (MV_WORD.test(raw) && WATCH_WORD.test(dropTryWords(raw)));
}
// 画面（js/qaScreen.js）から：答える前に、自動の取得の数を読み終えるまで待つ（最大 3 秒。読めなくても答えは「取得できていません」で出る）
// 読むのは自分のサイトの JSON だけ（質問の文は外に送らない）
export function prepareVideoStatsForQa(rawText, options = {}) {
  return prepareVideoStatsForQuestion(rawText, { ...options, always: needsGalleryStats(rawText) || needsTop30Stats(rawText) });
}

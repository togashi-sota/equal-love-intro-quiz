// 質問AI：MV の再生回数 TOP30 の質問に答える（2026-12-27 v468 q15 新設・本人の追加の依頼【6】）。DOM に触れない。
//
// 例：「イコラブで一番再生されているMVは？」「再生回数トップ10を教えて」「MVの再生回数ランキングは？」「とくべチュは何位？」
//     「衣織のセンター曲で一番再生されているMVは？」「TOP3のMVは？」「再生数上位のMVは？」「3番目に再生されているMVは？」
// 【決まり（本人の依頼 2026-12-27【3】【6】・v468 の決まり）】
//   - 順位は js/mvViewTop30.js の mvViewTop30() だけで決める（ここで並べ直さない。MV ギャラリーの TOP30 の画面と同じ答えにする）。
//   - 数は YouTube から自動で取った数そのまま（「12,345,678回」の形）。最後の取得の日時と「YouTube の再生回数の多い順」を必ず添える。
//   - 31位より下の順位は言わない（「TOP30 には入っていません」）。数が取れていない曲は「再生回数が取れていません」（0回と言わない）。
//   - 同意の前・読めていない・期限切れ・古い（stale）ときは、推測で答えず、ほかの YouTube の質問と同じ理由の言い方で答える。
//   - 「衣織のセンター曲で一番」は、センターの答え（js/qaCenterFacts.js）と同じ数え方で曲を絞り、TOP30 の中でいちばん上の曲を答える。
//     独自の点数は作らない。メンバー別の順位表は作らない（いちばん上の1曲と、その曲の TOP30 の順位だけ）。
//   - 「人気の MV」は、再生回数の言葉があるときだけ再生回数の順として読む（言葉が無いときは、人気の比べはしないと答えて TOP30 を案内する）。
//   - 少ない順・ライブ映像などほかの動画の順位は、ここでは答えない（今までの答え）。
// 【v469 の追加（本人の依頼 2026-12-27【4】）】
//   - 条件つきの「一番」：公開年（「2025年に公開されたMV」「2025年のMV」「今年」「去年」）・表題曲・カップリング曲（両方の組み合わせも）。
//     条件に合う公式 MV の中で、TOP30 と同じ並び（mvViewTop30 の答え）のいちばん上の1曲だけを答える。条件の中の順位表は作らない。
//     その曲が TOP30 の中なら順位も添え、31位より下なら全体の順位は言わない（「TOP30 には入っていません」）。
//     公開年は MV ギャラリーのカードと同じ日付（YouTube から取った公開日 → 台帳の公開日）。公開日の無い MV はどの年にも入れない（推測しない）。
//     表題曲・カップリング曲は MV ギャラリーの絞り込み（mvGalleryModel.js の gallerySongRole）と同じ分け方（tests/qaMvTop30V469.test.js で確かめる）。
//     ほかの条件（ユニット曲・季節・作詞など）や、条件つきの TOP N・何位は、今まで通り答えない。
//   - 2〜5曲の再生回数（「とくべチュと絶対アイドル辞めないでの再生回数は？」「どっちが再生されてる？」）：それぞれの今の数を並べるだけ。
//     どちらが上かの判定・差・合計・何倍などの新しい数は作らない（YouTube の規約 III.E.4.h）。TOP30 の中なら順位も添える。
// 答えの形は、ほかの層と同じ（status・intent・text・details・evidence・links）。答えないときは null（今までの答え方に任せる）。
import { SONGS } from "./data/songs.js";
import { MEMBERS } from "./data/members.js";
import { OFFICIAL_VIDEOS_VERIFIED_ON } from "./data/officialVideos.js";
import { mvViewTop30, MV_VIEW_TOP_LIMIT, top30BasisText } from "./mvViewTop30.js";
import { formatFetchedAtJst, OFFICIAL_VIDEO_STATS_STALE_DAYS, youtubeWatchUrl, youtubeVideoIdFromUrl, officialVideoPublishedOn } from "./officialVideos.js";
import { CATEGORY } from "./data/songs.js";
import { officialVideosLink, statsAtOf, statsUnavailableReason, STATS_NO_CONSENT_REASON } from "./qaV460.js";
import { centerSongsForQuestion } from "./qaCenterFacts.js";
import { SEICHI_MV_LEDGER } from "./data/seichiMvLedger.js";

const SONG_BY_ID = new Map(SONGS.map((song) => [song.id, song]));
const MEMBER_BY_ID = new Map(MEMBERS.map((member) => [member.id, member]));
const quote = (title) => (/^「.*」$/.test(String(title ?? "")) ? String(title) : `「${title ?? ""}」`);
const titleOf = (songId) => SONG_BY_ID.get(songId)?.title ?? "";
const exactCount = (count) => `${Number(count).toLocaleString("ja-JP")}回`;
// 公式 MV が台帳にある曲（TOP30 の対象になりうる曲）
const OFFICIAL_MV_SONGS = new Set(SEICHI_MV_LEDGER.filter((entry) => entry.mv === "official" && youtubeVideoIdFromUrl(entry.videoUrl ?? "")).map((entry) => entry.songId));

// ---- 行き先 ----
// MV ギャラリーの TOP30（画面は g15 の係が作っている）。形は既存のギャラリーの行き先（tab "gallery:<section>"。v463\mvg11\INTERFACE.md）に、
// section の印も足したもの（main.js の openSearchFeatureAction は今は tab だけを渡す。つなぎは取りまとめ役：v468\q15\NOTES.md）
export const TOP30_SECTION = "top30";
export function top30Link(label = "MVギャラリーで MV再生回数 TOP30 を見る") {
  const link = officialVideosLink(null, { tab: `gallery:${TOP30_SECTION}`, label });
  link.target.action.section = TOP30_SECTION;
  return link;
}
const songLinks = (songId) => [officialVideosLink(songId), { label: `YouTube で見る：${titleOf(songId)} の MV`, url: youtubeWatchUrl(videoIdOf(songId)) }];
function videoIdOf(songId) {
  const entry = SEICHI_MV_LEDGER.find((row) => row.songId === songId && row.mv === "official");
  return entry ? youtubeVideoIdFromUrl(entry.videoUrl ?? "") : null;
}
const evidence = (fetchedAt) => [
  { label: "YouTube から自動で取った公式 MV の再生回数（MV ギャラリーの「MV再生回数 TOP30」と同じ数）", checkedAt: fetchedAt ? String(fetchedAt).slice(0, 10) : null, urls: [] },
  { label: "MV・公式動画図鑑のデータ（公式チャンネルの動画を確かめたもの）", checkedAt: OFFICIAL_VIDEOS_VERIFIED_ON, urls: [] },
];

// ---- 質問の読み取り ----
const MV_WORD = /MV|ミュージックビデオ|PV/i;
const VIEW_WORD = /再生|見られ|みられ|視聴|回って|まわって/;
// はっきり順位を聞く言葉（「ランキング」「何位」「TOP10」「上位」「ベスト3」「何番目」）
const STRONG_RANK = /ランキング|ランク(イン)?|順位|何位|何番目|TOP\s*\d*|トップ\s*\d*|上位|ベスト\s*\d|多い順|\d+\s*(位|番目)|[一二三四五六七八九十]+(位|番目)/i;
// 再生回数の言葉と一緒のときだけ順位と読む言葉（「一番再生されている」「最も見られている」「再生回数が多いMV」）
const WEAK_RANK = /一番|いちばん|最も|もっとも|1番|ナンバー\s*(ワン|1)|No\.?\s*1|多い|人気/i;
// ほかの順位（売上・チャート・配信・総選挙・ゲームの記録）・ほかの動画・少ない順・公開や発売の順は、ここでは答えない
const OTHER_RANK = /オリコン|ビルボード|Billboard|チャート|売上|売り上げ|枚数|週間|月間|年間|デイリー|初週|総選挙|投票|カラオケ|DAM|JOY|配信|ストリーミング|サブスク|Spotify|Apple\s*Music|LINE\s*MUSIC|AWA|レコチョク|認定|曲順|セトリ|何曲目|クイズ|タイムアタック|対戦|自己ベスト|称号|フォロワー|登録者|いいね|TikTok|インスタ|Instagram|X\s*の|ツイート/i;
const OTHER_VIDEO = /ライブ(の)?(映像|動画|版|クリップ)|ダンス|プラクティス|ダンプラ|FAN\s*CAM|ファンカム|メイキング|ショート|Shorts|トーク|FIRST\s*TAKE|ファーストテイク|出演|テレビ|番組|公演|コンサート/i;
const LOW_WORD = /少ない|少な目|低い|最下位|ワースト|下位|最低|伸びてない|再生されてない|見られてない/;
const ORDER_OTHER = /公開|発売|リリース|新しい|古い|早い|遅い|最近|最新|撮影|何年|いつ/;
const COMPARE_WORD = /比べ|比較|くらべ|どっち|どちら/;
// まだ答えられない条件（表題曲だけ・年ごと・ユニット曲だけ など）。全体の1位を答えると違う答えになるので、ここでは答えない（今までの答え）。
// センターの数え方の言葉（表題曲・単独・W）は、センターの質問のときだけ js/qaCenterFacts.js の数え方で読む
const CONDITION_WORD = /表題|タイトル曲|カップリング|シングル|アルバム|リード曲|ユニット|ソロ曲|個人曲|\d{4}\s*年|年代|去年|今年|季節|夏|冬|春|秋|クリスマス|バラード|ラブソング|卒業|期生|デュエット|作詞|作曲|振り?付け|枚目|作目|曲目|単独|ダブル|W\s*センター/i;
const CENTER_FILTER_WORDS = /表題曲|表題|タイトル曲|シングル曲|単独|ひとりで|一人で|1人で|ソロセンター|Wセンター|W|ダブル|ふたりで|二人で|2人で|複数|共同/g;
const POINTS_SONG = /(この|その|さっきの|今の|あの)(曲|歌|MV|ミュージックビデオ|PV)/i;
const KANJI_NUM = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10, 二十: 20, 三十: 30 };
const numberOf = (text) => (/^\d+$/.test(text) ? Number(text) : KANJI_NUM[text] ?? null);

// 【v469】合計・差・何倍・平均など、YouTube の数から新しい数を作る言い方（答えない）
const DERIVED_WORD = /合わせ|合計|足す|足し|たす|差|何倍|倍|割合|平均|引く|ひく/;
const YEAR_PHRASE = /(\d{4})\s*年\s*(?:に|の)?\s*(?:(?:公開|アップ|投稿)(?:された|した|の)?)?/;
const RELATIVE_YEAR = /(今年|去年|昨年)\s*(?:に|の)?\s*(?:(?:公開|アップ|投稿)(?:された|した|の)?)?/;
const ROLE_PHRASE = [
  { re: /表題曲|タイトル曲/, role: "title" },
  { re: /カップリング(曲)?/, role: "coupling" },
];
// 条件（公開年・表題曲・カップリング曲）を読む。{ filter: { year?, role? } | null, rest（条件の言葉を外した残り） }
//   「発売」「リリース」の年は曲の発売の年と読める（MV の公開の年と違うことがある）ので、年の条件にしない（今まで通り答えない）
function readCondition(raw, today) {
  let rest = raw;
  const filter = {};
  const absolute = YEAR_PHRASE.exec(rest);
  if (absolute && !/^\s*(発売|リリース)/.test(rest.slice(absolute.index + absolute[0].length))) {
    filter.year = Number(absolute[1]);
    rest = rest.replace(absolute[0], " ");
  } else if (!absolute) {
    const relative = RELATIVE_YEAR.exec(rest);
    // today が無いとき（画面の「読む前に数を読むか」の確かめ）は、日本時間の今年
    const thisYear = /^\d{4}/.test(String(today ?? "")) ? Number(String(today).slice(0, 4)) : new Date(Date.now() + 9 * 3600 * 1000).getUTCFullYear();
    if (relative && thisYear && !/^\s*(発売|リリース)/.test(rest.slice(relative.index + relative[0].length))) {
      filter.year = relative[1] === "今年" ? thisYear : thisYear - 1;
      rest = rest.replace(relative[0], " ");
    }
  }
  const roles = ROLE_PHRASE.filter((entry) => entry.re.test(rest));
  if (roles.length > 1) return { filter: null, rest: raw }; // 表題曲とカップリング曲の両方：読まない
  if (roles.length === 1) {
    filter.role = roles[0].role;
    rest = rest.replace(roles[0].re, " ");
  }
  return { filter: Object.keys(filter).length ? filter : null, rest };
}

// 何曲まで（「TOP10」「上位5」「ベスト3」「10位まで」）。読めなければ null
function readTopCount(raw) {
  const m = /(?:TOP|トップ|上位|ベスト)\s*(\d+|三十|二十|[一二三四五六七八九十])/i.exec(raw) ?? /(\d+|三十|二十|[一二三四五六七八九十])\s*位\s*まで/.exec(raw);
  return m ? numberOf(m[1]) : null;
}
// ある順位だけ（「3位のMVは？」「2番目に再生されている」）。読めなければ null
function readSpecificRank(raw) {
  if (/まで/.test(raw)) return null;
  const m = /(\d+|三十|二十|[一二三四五六七八九十])\s*(位|番目)/.exec(raw);
  return m ? numberOf(m[1]) : null;
}

// TOP30 の質問か。{ kind: "list" | "rank" | "song" | "center" | "popularity", ... } か null
export function readTop30Question(rawText, { songIds = [], memberIds = [], contextSongId = null, today = null } = {}) {
  const raw = String(rawText ?? "").normalize("NFKC");
  if (!raw.trim() || OTHER_RANK.test(raw) || OTHER_VIDEO.test(raw) || LOW_WORD.test(raw)) return null;
  const strong = STRONG_RANK.test(raw);
  const weak = WEAK_RANK.test(raw);
  const views = VIEW_WORD.test(raw);
  const mv = MV_WORD.test(raw);
  // 【v469】2〜5曲の再生回数（それぞれの数を並べるだけ）。再生回数の言葉が要る（「どっちが人気？」は人気の比べなので答えない）。
  //   合計・差・何倍などの新しい数は作らない（今まで通りの答え）
  //   順位を聞く言い方（「再生回数の順位は？」「何位？」）は、今まで通り曲ごとの順位の答え（下の kind: "song"）
  const asksRank = strong && !COMPARE_WORD.test(raw) && !/再生回数は|再生数は|何回/.test(raw);
  if (songIds.length >= 2 && songIds.length <= 5 && !memberIds.length && views && !DERIVED_WORD.test(raw) && !asksRank) return { kind: "compare", songIds: [...songIds] };
  if (COMPARE_WORD.test(raw)) return null;
  if (!strong && !weak) return null;
  const condition = songIds.length || memberIds.length ? null : readCondition(raw, today);
  if (ORDER_OTHER.test((condition ? condition.rest : raw).replace(/再生/g, ""))) return null;
  // 曲の名前（1〜5曲）：「とくべチュは何位？」「とくべチュのMVはTOP30に入ってる？」
  const ids = songIds.length ? songIds : contextSongId && POINTS_SONG.test(raw) ? [contextSongId] : [];
  if (ids.length && ids.length <= 5 && !memberIds.length) {
    // 曲の名前だけの短い「何位？」は再生回数の順位と読む（本人の例）。ほかは再生回数・MV の言葉が要る
    // 「何番目」は作品の番号（「何番目のシングル」）にも使うので、曲の名前だけの短い言い方には数えない
    const shortAsk = /何位|順位|TOP\s*\d*|トップ\s*\d*|ランクイン|ランキング/i.test(raw) && raw.length <= 24 && !/シングル|アルバム|枚目|作目|曲目|番目/.test(raw);
    if ((strong && (views || mv || shortAsk)) || (weak && views && /何位|何番目|順位/.test(raw))) return { kind: "song", songIds: ids, fromContext: !songIds.length };
    return null;
  }
  if (ids.length) return null;
  // 「人気の MV」：再生回数の言葉が無ければ、人気の比べはしないと答える
  if (/人気/.test(raw) && !views && (mv || /動画/.test(raw)) && !/TOP|トップ|ランキング|順位|何位|上位|ベスト/i.test(raw)) return memberIds.length ? null : { kind: "popularity" };
  if (!(views || mv)) return null;
  if (!(strong || (weak && views) || (/多い/.test(raw) && mv))) return null;
  // センター曲の中で一番（人が1人で「センター」があるとき）
  if (memberIds.length === 1 && /センター/.test(raw)) return CONDITION_WORD.test(raw.replace(CENTER_FILTER_WORDS, "")) ? null : { kind: "center", memberId: memberIds[0] };
  // 【v469】公開年・表題曲・カップリング曲の中で一番（ほかの条件が残っているとき・TOP N や何位のときは答えない）
  if (condition && condition.filter && !CONDITION_WORD.test(condition.rest)) {
    const onlyFirst = weak && !STRONG_RANK.test(condition.rest);
    return onlyFirst ? { kind: "filtered", filter: condition.filter } : null;
  }
  if (CONDITION_WORD.test(raw)) return null;
  if (memberIds.length) return null; // メンバー別の順位は作らない（今までの答え）
  const specific = readSpecificRank(raw);
  if (specific && !/TOP|トップ|上位|ベスト/i.test(raw)) return { kind: "rank", rank: specific };
  const count = readTopCount(raw);
  if (count) return { kind: "list", count };
  // 「一番」「1番」だけなら1曲。「ランキング」「上位」「順位」などは10曲（30曲すべては画面で）
  const onlyFirst = weak && !/ランキング|ランク|順位|上位|多い順|TOP|トップ/i.test(raw);
  return { kind: "list", count: onlyFirst ? 1 : 10 };
}

// ---- 答えられないとき（同意の前・読めていない・期限切れ・古い・数が1本も無い） ----
function unavailable(top, intent) {
  let reason;
  switch (top.status) {
    case "noConsent":
      reason = STATS_NO_CONSENT_REASON;
      break;
    case "stale":
      reason = `最後の自動の取得（${formatFetchedAtJst(top.fetchedAt) ?? "日時不明"} 時点）から${OFFICIAL_VIDEO_STATS_STALE_DAYS}日以上たっていて、自動の取得が止まっているため。古い順位を今の順位として言いません`;
      break;
    case "empty":
      reason = "公式 MV の再生回数が1本も取れていないため。推定の数や 0回では並べません";
      break;
    case "pending":
      reason = statsUnavailableReason("missing");
      break;
    default:
      reason = statsUnavailableReason(top.status);
  }
  return {
    status: "notFound",
    reason: "noData",
    intent,
    text: `MV の再生回数の順位（TOP30）は、今は答えられません（${reason}）。`,
    details: [
      top.status === "noConsent" ? "YouTube の機能に同意すると答えられます（MVギャラリーの「MV再生回数 TOP30」も同じです）。" : "再生回数が取れると、MVギャラリーの「MV再生回数 TOP30」と同じ順位で答えます。",
      "順位は、YouTube から自動で取った公式 MV の再生回数の多い順です（推定の数・0回では並べません）。",
    ],
    evidence: [],
    links: [top30Link()],
  };
}

// 【v469】数が取れていない MV があるときは「78本の取得データに基づく」も添える（TOP30 の画面と同じ言葉。全部取れているときは出さない）
const stamp = (top) => `${formatFetchedAtJst(top.fetchedAt)} 時点・YouTube の再生回数の多い順${top30BasisText(top) ? `・${top30BasisText(top)}` : ""}`;
const rankLine = (item) => `${item.rank}位 ${quote(titleOf(item.songId))} ${exactCount(item.viewCount)}`;
function commonDetails(top) {
  return [
    `順位は、アプリに登録した公式 MV（${top.total}本）を、YouTube から自動で取った再生回数の多い順に並べたものです（曲の人気や優劣ではありません。同じ数のときは登録の順）。`,
    ...(top.excluded ? [`再生回数が取れていない ${top.excluded}本は、順位に入れていません（0回とは数えていません）。`] : []),
    "MVギャラリーの「MV再生回数 TOP30」で、30位までをサムネイルつきで見られます。",
  ];
}

// ---- 答え ----
function answerList(top, count) {
  const shown = Math.min(count, MV_VIEW_TOP_LIMIT);
  const items = top.items.slice(0, shown);
  const first = items[0];
  if (shown === 1) {
    return {
      status: "answer",
      intent: "mvViewTop30",
      answerSongId: first.songId,
      text: `いちばん再生されている公式 MV は${quote(titleOf(first.songId))}で、${exactCount(first.viewCount)}です（${stamp(top)}）。`,
      details: [...top.items.slice(1, 3).map(rankLine), ...commonDetails(top)],
      evidence: evidence(top.fetchedAt),
      links: [top30Link(), ...songLinks(first.songId)].slice(0, 3),
      refs: items.map((item) => ({ type: "song", id: item.songId })),
    };
  }
  const fewer = items.length < shown ? `（再生回数が取れた公式 MV が${items.length}本のため）` : "";
  return {
    status: "answer",
    intent: "mvViewTop30",
    text: `公式 MV の再生回数の上位${items.length}曲です${fewer}（${stamp(top)}）。1位は${quote(titleOf(first.songId))}（${exactCount(first.viewCount)}）です。`,
    details: [...items.map(rankLine), ...(count > MV_VIEW_TOP_LIMIT ? [`順位は${MV_VIEW_TOP_LIMIT}位までです（31位より下は出していません）。`] : []), ...commonDetails(top)],
    evidence: evidence(top.fetchedAt),
    links: [top30Link(), ...songLinks(first.songId).slice(0, 1)],
    refs: items.map((item) => ({ type: "song", id: item.songId })),
  };
}

function answerSpecificRank(top, rank) {
  if (rank < 1 || rank > MV_VIEW_TOP_LIMIT) {
    return { status: "notFound", reason: "noData", intent: "mvViewTop30", text: `順位は${MV_VIEW_TOP_LIMIT}位までです（31位より下の順位は出していません）。`, details: commonDetails(top), evidence: evidence(top.fetchedAt), links: [top30Link()] };
  }
  const item = top.items[rank - 1];
  if (!item) return { status: "notFound", reason: "noData", intent: "mvViewTop30", text: `今は再生回数が取れた公式 MV が${top.items.length}本なので、${rank}位はありません（${stamp(top)}）。`, details: commonDetails(top), evidence: evidence(top.fetchedAt), links: [top30Link()] };
  return {
    status: "answer",
    intent: "mvViewTop30",
    answerSongId: item.songId,
    text: `再生回数が${rank}番目に多い公式 MV は${quote(titleOf(item.songId))}で、${exactCount(item.viewCount)}です（${stamp(top)}）。`,
    details: commonDetails(top),
    evidence: evidence(top.fetchedAt),
    links: [top30Link(), ...songLinks(item.songId)].slice(0, 3),
    refs: [{ type: "song", id: item.songId }],
  };
}

// 曲の順位。31位より下と、数が取れていない曲を分けるため、同じ関数で30位より下まで並べた結果（全体）も見る。
// 31位より下の順位の数字は、答えにもデータにも出さない（「TOP30 には入っていません」だけ）
function songLine(songId, top, whole) {
  const name = `${quote(titleOf(songId))}の公式 MV `;
  if (!OFFICIAL_MV_SONGS.has(songId)) return { text: `${quote(titleOf(songId))}は、公式 MV がアプリに登録されていないので、TOP30 の対象ではありません。`, ranked: false };
  const item = top.items.find((row) => row.songId === songId);
  if (item) return { text: `${name}は、再生回数 TOP30 の${item.rank}位です`, count: item.viewCount, ranked: true };
  const counted = whole.items.find((row) => row.songId === songId);
  if (counted) return { text: `${name}は、再生回数 TOP30 には入っていません`, count: counted.viewCount, ranked: true };
  return { text: `${name}は、今は再生回数が取れていないので、順位に入れていません（0回とは数えていません）。`, ranked: false };
}
// 1曲のとき：「…の5位です（12,345,678回・○時点・YouTube の再生回数の多い順）。」。複数のとき：1行ずつ（取得の日時は文の頭に1回）
const songSentence = (line, top) => (line.count == null ? line.text : `${line.text}（${exactCount(line.count)}・${stamp(top)}）。`);
const songRow = (line) => (line.count == null ? line.text : `${line.text}（${exactCount(line.count)}）。`);
function answerSongs(top, whole, songIds) {
  const lines = songIds.map((songId) => songLine(songId, top, whole));
  const single = songIds.length === 1;
  return {
    status: lines.some((line) => line.ranked) ? "answer" : "notFound",
    reason: lines.some((line) => line.ranked) ? undefined : "noData",
    intent: "mvViewRankOfSong",
    answerSongId: single ? songIds[0] : undefined,
    text: single ? songSentence(lines[0], top) : `再生回数 TOP30 での順位です（${stamp(top)}）。`,
    details: [...(single ? [] : lines.map(songRow)), ...commonDetails(top)],
    evidence: evidence(top.fetchedAt),
    links: [top30Link(), ...(single && OFFICIAL_MV_SONGS.has(songIds[0]) ? songLinks(songIds[0]) : [])].slice(0, 3),
    refs: songIds.map((id) => ({ type: "song", id })),
  };
}

function answerCenter(top, memberId, raw) {
  const member = MEMBER_BY_ID.get(memberId);
  const centers = centerSongsForQuestion(memberId, raw);
  if (!member || !centers) return null;
  const name = member.name;
  if (!centers.songIds.length) {
    return { status: "notFound", reason: "noData", intent: "mvViewTop30Center", text: `${name}さんの${centers.label}は、アプリの記録にありません（${centers.rule}）。`, details: [], evidence: evidence(top.fetchedAt), links: [top30Link()] };
  }
  const wanted = new Set(centers.songIds);
  const best = top.items.find((item) => wanted.has(item.songId)); // TOP30 の並びのいちばん上（並べ直さない）
  if (!best) {
    return {
      status: "answer",
      intent: "mvViewTop30Center",
      text: `${name}さんの${centers.label}の公式 MV は、今の再生回数 TOP30 には入っていません（${stamp(top)}）。`,
      details: [centers.rule, ...commonDetails(top)],
      evidence: evidence(top.fetchedAt),
      links: [top30Link()],
    };
  }
  return {
    status: "answer",
    intent: "mvViewTop30Center",
    answerSongId: best.songId,
    answerMemberIds: [memberId],
    text: `${name}さんの${centers.label}で、いちばん再生されている公式 MV は${quote(titleOf(best.songId))}です（TOP30 の${best.rank}位・${exactCount(best.viewCount)}・${stamp(top)}）。`,
    details: [centers.rule, "メンバーごとの順位は作っていません（全体の TOP30 の中で、いちばん上にある曲です）。", ...commonDetails(top)],
    evidence: evidence(top.fetchedAt),
    links: [top30Link(), ...songLinks(best.songId)].slice(0, 3),
    refs: [{ type: "song", id: best.songId }],
  };
}

// ---- 【v469】条件つきの一番・2〜5曲の数 ----
// 曲の種類：MV ギャラリーの gallerySongRole（js/mvGalleryModel.js）と同じ分け方。
//   title（表題曲・アルバムのリード曲）／coupling（シングルの表題曲以外）／それ以外は null
export function top30SongRole(songId) {
  const song = SONG_BY_ID.get(songId);
  if (!song) return null;
  if (song.category === CATEGORY.TITLE_TRACK) return "title";
  return String(song.workId ?? "").split("-")[0] === "single" ? "coupling" : null;
}
// 公開年：MV ギャラリーのカードの公開日（officialVideoPublishedOn：YouTube から取った公開日 → 台帳の公開日）の年。無ければ null（推測しない）
export function top30PublishedYear(videoId, { now = new Date() } = {}) {
  const picked = videoId ? officialVideoPublishedOn({ id: videoId, isMainMv: true }, { now }) : null;
  const match = /^(\d{4})-\d{2}-\d{2}$/.exec(String(picked?.date ?? ""));
  return match ? Number(match[1]) : null;
}
const ROLE_LABEL = { title: "表題曲", coupling: "カップリング曲" };
function conditionLabel(filter) {
  const parts = [];
  if (filter.year) parts.push(`${filter.year}年に公開された`);
  if (filter.role) parts.push(ROLE_LABEL[filter.role]);
  return `${parts.join("")}${filter.role ? "の" : ""}公式 MV `;
}
const ROLE_RULE = {
  title: "表題曲は、シングルの表題曲とアルバムのリード曲です（MV ギャラリーの絞り込み「表題曲」と同じ分け方）。",
  coupling: "カップリング曲は、シングルの表題曲以外の曲です（MV ギャラリーの絞り込み「カップリング曲」と同じ分け方）。",
};

function answerFiltered(top, whole, filter, now) {
  const label = conditionLabel(filter);
  const matches = (songId, videoId) => (!filter.role || top30SongRole(songId) === filter.role) && (!filter.year || top30PublishedYear(videoId, { now }) === filter.year);
  // 条件に合う公式 MV（台帳にある・数が取れたかどうかを分けるため、対象の全部から数える）
  const pool = [...OFFICIAL_MV_SONGS].filter((songId) => matches(songId, videoIdOf(songId)));
  const rules = [
    ...(filter.role ? [ROLE_RULE[filter.role]] : []),
    ...(filter.year ? ["公開年は、MV ギャラリーのカードと同じ公開日で数えています（公開日が分からない MV は、どの年にも入れていません）。"] : []),
  ];
  if (!pool.length) {
    return { status: "notFound", reason: "noData", intent: "mvViewTop30Filtered", text: `${label}は、アプリの記録にありません。`, details: rules, evidence: evidence(top.fetchedAt), links: [top30Link()] };
  }
  const best = whole.items.find((item) => matches(item.songId, item.videoId)); // 並べ直さない（TOP30 と同じ並びのいちばん上）
  const missing = pool.length - whole.items.filter((item) => matches(item.songId, item.videoId)).length;
  const missingLine = missing > 0 ? [`条件に合う ${pool.length}本のうち ${missing}本は再生回数が取れていないため、比べていません（0回とは数えていません）。`] : [];
  if (!best) {
    return { status: "notFound", reason: "noData", intent: "mvViewTop30Filtered", text: `${label}は、今は再生回数が取れていないため答えられません（${stamp(top)}）。`, details: [...rules, ...missingLine], evidence: evidence(top.fetchedAt), links: [top30Link()] };
  }
  const inTop = best.rank <= MV_VIEW_TOP_LIMIT;
  const place = inTop ? `TOP30 の${best.rank}位・` : "";
  return {
    status: "answer",
    intent: "mvViewTop30Filtered",
    answerSongId: best.songId,
    text: `${label}で、いちばん再生されているのは${quote(titleOf(best.songId))}です（${place}${exactCount(best.viewCount)}・${stamp(top)}）。`,
    details: [
      ...rules,
      ...missingLine,
      inTop ? "条件の中での順位表は作っていません（全体の TOP30 の中で、条件に合ういちばん上の曲です）。" : "この曲は全体の TOP30 には入っていません（31位より下の順位は出していません）。条件の中での順位表は作っていません。",
      ...commonDetails(top),
    ],
    evidence: evidence(top.fetchedAt),
    links: [top30Link(), ...songLinks(best.songId)].slice(0, 3),
    refs: [{ type: "song", id: best.songId }],
  };
}

// 2〜5曲：それぞれの今の数（どちらが上かは言わない・差や合計も作らない）
function answerCompare(top, whole, songIds) {
  const rows = songIds.map((songId) => {
    const name = quote(titleOf(songId));
    if (!OFFICIAL_MV_SONGS.has(songId)) return { text: `${name}：公式 MV がアプリに登録されていません。`, counted: false };
    const counted = whole.items.find((item) => item.songId === songId);
    if (!counted) return { text: `${name}：今は再生回数が取れていません（0回とは数えていません）。`, counted: false };
    const rank = counted.rank <= MV_VIEW_TOP_LIMIT ? `（TOP30 の${counted.rank}位）` : "";
    return { text: `${name}：${exactCount(counted.viewCount)}${rank}`, counted: true };
  });
  const any = rows.some((row) => row.counted);
  return {
    status: any ? "answer" : "notFound",
    reason: any ? undefined : "noData",
    intent: "mvViewCompare",
    text: `公式 MV の今の再生回数です（${formatFetchedAtJst(top.fetchedAt)} 時点・YouTube）。${rows.map((row) => row.text).join("／")}`,
    details: ["それぞれの数を並べています（どちらが上か・差・合計などの数は作っていません）。", ...commonDetails(top)],
    evidence: evidence(top.fetchedAt),
    links: [top30Link(), ...songIds.filter((id) => OFFICIAL_MV_SONGS.has(id)).slice(0, 2).map((id) => officialVideosLink(id))],
    refs: songIds.map((id) => ({ type: "song", id })),
  };
}

function answerPopularity() {
  return {
    status: "answer",
    intent: "mvViewPopularityDeclined",
    text: "曲の人気の比べはしていません。YouTube の再生回数の多い順なら、MVギャラリーの「MV再生回数 TOP30」で見られます。",
    details: ["例：「再生回数トップ10を教えて」「イコラブで一番再生されているMVは？」のように聞くと、TOP30 と同じ順位で答えます。"],
    evidence: [],
    links: [top30Link(), officialVideosLink(null, { tab: "gallery:all" })],
  };
}

// ---- 入口 ----
// ctx：{ today, parsed（質問の読み取り：songIds・memberIds）, contextSongId（前の答えの曲）, consent（テスト用の差し替え） }
export function answerMvTop30Question(rawText, ctx = {}) {
  const raw = String(rawText ?? "").normalize("NFKC");
  const { today, parsed = null, contextSongId = null } = ctx;
  if (!raw.trim() || !today) return null;
  const ask = readTop30Question(raw, { songIds: parsed?.songIds ?? [], memberIds: parsed?.memberIds ?? [], contextSongId, today });
  if (!ask) return null;
  if (ask.kind === "popularity") return answerPopularity();
  const options = { now: statsAtOf(today).now ?? new Date(), ...(ctx.consent ? { consent: ctx.consent } : {}) };
  const top = mvViewTop30(options);
  const intent = { song: "mvViewRankOfSong", center: "mvViewTop30Center", filtered: "mvViewTop30Filtered", compare: "mvViewCompare" }[ask.kind] ?? "mvViewTop30";
  if (top.status !== "ok") return unavailable(top, intent);
  if (ask.kind === "list") return answerList(top, ask.count);
  if (ask.kind === "rank") return answerSpecificRank(top, ask.rank);
  if (ask.kind === "center") return answerCenter(top, ask.memberId, raw);
  // 曲の順位：31位より下と数が無い曲を分けるためだけに、同じ関数で全部を並べた結果も使う（順位の数字は出さない）
  const whole = mvViewTop30({ ...options, limit: Number.MAX_SAFE_INTEGER });
  if (ask.kind === "filtered") return answerFiltered(top, whole, ask.filter, options.now);
  if (ask.kind === "compare") return answerCompare(top, whole, ask.songIds);
  return answerSongs(top, whole, ask.songIds);
}

// 画面（js/qaScreen.js → js/qaV463.js の prepareVideoStatsForQa）から：TOP30 の質問なら、答える前に再生回数を読む
// 画面からは質問の読み取り（曲の名前）が無いので、「曲の名前がある」と仮定した読み方でも確かめる（「とくべチュは何位？」も読む）。
// 読むのは自分のサイトの JSON だけ（質問の文は外に送らない）。同意の前は読まない（prepareVideoStatsForQuestion が止める）
export function needsTop30Stats(rawText, parsed = null) {
  const songIds = parsed?.songIds ?? [];
  const memberIds = parsed?.memberIds ?? [];
  return Boolean(readTop30Question(rawText, { songIds, memberIds }) || (!parsed && readTop30Question(rawText, { songIds: ["?"], memberIds })));
}

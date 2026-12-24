// 質問AI：v461 で増えたつなぎ（メンバーが中心の公式動画・センター曲の公式動画・公演の公式映像）に答える（2026-12-23 v461 qa10 新設）。DOM に触れない。
//
// 例：「衣織のFAN CAMある？」「えみりのダンスフォーカス見たい」「さなつんのソロ歌唱ある？」「はなちゃんのセンター曲のMV見たい」
//     「この公演の公式映像ある？」（前の答えの公演）「6th ANNIVERSARYの公式映像ある？」
// 【決まり（本人の依頼 2026-12-23・保守の手引き 1-8）】
//   - 無料・端末の中だけ・質問を外に送らない。生成AI は使わない（データから決まった形で答える）。
//   - 図鑑に無い動画は「登録がありません（調べた範囲）」と言う。無い映像を推測で作らない。
//   - 「その人が中心の動画」は、図鑑のデータの memberIds にその人がいる動画だけ（全員の映像には memberIds を付けない決まり：v461\mvdata10\SCHEMA.md）。
//   - センター曲は歴代センターと同じ数え方（js/centerChart.js の summarizeMemberCenters：発売当時のセンター・ソロ曲と「全員」は数えない）。
//   - 人ごとの本数を比べない・順位を作らない。並びは曲の発売順と種類の順（js/officialVideoLinks.js のまま）。
// 計算は js/officialVideoLinks.js（link10）の memberOfficialVideoGuide・liveOfficialVideoSummary を使う（同じ数え方を2か所に書かない）。
// 答えの形は、ほかの層と同じ（status・intent・text・details・evidence・links）。答えないときは null（今までの答え方に任せる）。
import { SONGS } from "./data/songs.js";
import { MEMBERS } from "./data/members.js";
import { MEMBER_PROFILES } from "./data/memberProfiles.js";
import { LIVE_EVENTS } from "./data/liveHistory.js";
import { OFFICIAL_VIDEOS_VERIFIED_ON } from "./data/officialVideos.js";
import { OFFICIAL_VIDEO_KINDS, youtubeWatchUrl, officialVideoBadges, officialVideoShowDateText } from "./officialVideos.js";
import { memberOfficialVideoGuide, liveOfficialVideoSummary, videoTagLabel } from "./officialVideoLinks.js";
import { summarizeMemberCenters, CENTER_SHAPE_LABELS } from "./centerChart.js";
import { describeStatusForQa, describeLiveVideoStatus } from "./releaseStatus.js";

const SONG_BY_ID = new Map(SONGS.map((song) => [song.id, song]));
const MEMBER_BY_ID = new Map(MEMBERS.map((member) => [member.id, member]));
const LIVE_BY_ID = new Map(LIVE_EVENTS.map((event) => [event.id, event]));
const quote = (title) => (/^「.*」$/.test(String(title ?? "")) ? String(title) : `「${title ?? ""}」`);
const evidenceOfVideos = () => ({ label: "MV・公式動画図鑑のデータ（公式チャンネルの動画を確かめたもの）", checkedAt: OFFICIAL_VIDEOS_VERIFIED_ON, urls: [] });

// ---- 行き先（main.js の openSearchFeatureAction の type "officialVideos" が "app-navigate" で図鑑へ送る） ----
// focusVideoId：曲のページでその動画の所へ送る／liveId：「公演から探す」でその公演の所へ送る（js/officialVideosEntry.js）
export function officialVideoFocusLink(video, label) {
  const songId = video.songIds.find((id) => SONG_BY_ID.has(id)) ?? null;
  return { label, target: { kind: "feature", action: { type: "officialVideos", songId, tab: null, focusVideoId: video.id } } };
}
export function officialVideoLiveLink(liveId, label) {
  return { label, target: { kind: "feature", action: { type: "officialVideos", songId: null, tab: "shows", liveId } } };
}
const songVideosLink = (songId, label) => ({ label, target: { kind: "feature", action: { type: "officialVideos", songId, tab: null } } });
const youtubeLink = (video, label) => ({ label: `YouTube で見る：${label}`, url: youtubeWatchUrl(video.id) });
const memberPageLink = (member) => ({ label: `${member.name}の個人ページ（公式動画の欄）`, target: { kind: "member", memberId: member.id, focusSelector: '[data-member-section="songs"]' } });

// ---- 質問の言い方 ----
// 細かい形（variant。js/data/officialVideos.js の OFFICIAL_VIDEO_VARIANTS のキー）。上から順に見る
const VARIANT_WORDS = [
  ["fancam", /fan\s*-?\s*cam|ファン\s*カム|推し\s*カメ(ラ)?|個人\s*(カメラ|カム)|メンバー別(の)?(カメラ|映像|動画)/i],
  ["dance-focus", /dance\s*focus|ダンス\s*フォーカス|フォーカス|focus/i],
  ["close-up", /close\s*-?\s*up|クローズ\s*アップ/i],
  ["position-shuffle", /position\s*shuffle|ポジション\s*シャッフル/i],
  ["first-take", /the\s*first\s*take|first\s*take|ファースト\s*テイク|ファーステ/i],
  ["one-take", /one\s*-?\s*take|ワン\s*テイク/i],
  ["soredewa", /それでは聴いてください|それでは聞いてください/],
  ["solo", /ソロ\s*(ver|バージョン|ヴァージョン|版|MV|ＭＶ)/i],
];
// ソロ歌唱（「ソロ歌唱」「1人で歌ってる動画」）：その人が中心の歌唱映像（歌唱・ソロ Ver.）
const SOLO_SINGING = /ソロ(歌唱|で歌|の歌唱)|(一人|ひとり|1人)で歌(って|う|った)/;
// 種類（OFFICIAL_VIDEO_KINDS のキー）
const KIND_WORDS = [
  ["dance-practice", /dance\s*practice|ダンス\s*プラクティス|ダンプラ|ダンス(の)?練習|練習(の)?(動画|映像)/i],
  ["singing", /歌唱(映像|動画)|歌ってる(動画|映像)/],
  ["making", /メイキング|making|ビハインド|オフショット|舞台裏/i],
  ["live", /ライブ(の)?(映像|動画|版|クリップ)|live\s*(映像|動画|video|ver)/i],
  ["dance", /ダンス(の)?(映像|動画|ver|バージョン|版)|踊って(る|いる)(動画|映像)/i],
  ["mv", /MV|ＭＶ|ミュージックビデオ|PV/i],
];
// 公式の動画を聞いている言い方（YouTube 出演図鑑・Blu-ray の質問と分ける）
const OFFICIAL_VIDEO_WORD = /公式(の)?(動画|映像|YouTube)|YouTube(の)?公式/i;
const WANTS = /ある|あり|見たい|みたい|観たい|見せて|教えて|どこ|ない|無い|知りたい|一覧|全部|リンク|は\?|は？|って\?|って？|[？?]$/;
// ここでは答えない：映像商品（Blu-ray・DVD）・YouTube 出演・番組・撮影の話
// 「公式YouTubeで○○が出ている動画」は YouTube 出演図鑑の質問（今までの答え）。本数・題名を数える質問も
const NOT_OURS = /Blu-?ray|ブルーレイ|DVD|円盤|特典|映像商品|収録|出演|出て(い|る|た)|登場|番組|チャンネル(に|で)|撮影|ロケ|聖地|衣装|監督|再生(回数|数)|何(万|億)?回|本数|タイトル|題名/i;
const CENTER_ASK = /センター/;
// 数・比べ・日付・条件つきのセンターの質問（「最後に表題曲のセンターをした曲のMVはいつ公開？」）は今までの答え
const CENTER_NOT = /歴代|何人|誰|だれ|初めて|初センター|はじめて|回数|何曲|一番|いちばん|多い|少ない|W\s*センター|Ｗ\s*センター|ダブル\s*センター|いつ|公開|発売|表題|カップリング|最後|最初|以上|以下|以前|以降|前に|後に|どれ|どの曲/i;
// 前の答えの公演を指す言い方（「この公演」「そのライブ」）
const POINTS_LIVE = /(この|その|あの|同じ|さっきの|今の)(公演|ライブ|コンサート|ステージ|ツアー)/;

export function readVideoVariant(raw) {
  return VARIANT_WORDS.find(([, pattern]) => pattern.test(raw))?.[0] ?? null;
}
function readKind(raw) {
  return KIND_WORDS.find(([, pattern]) => pattern.test(raw))?.[0] ?? null;
}

// ---- 1. メンバーが中心の動画（FAN CAM・Dance Focus・ソロ Ver.・歌唱映像） ----
// 英字の言葉（Dance Focus・FAN CAM・MV）を日本語の文に入れるときは前後に空白（「中心の Dance Focus は」）
const padL = (word) => `${/^[A-Za-z]/.test(word) ? " " : ""}${word}`;
const pad = (word) => `${/^[A-Za-z]/.test(word) ? " " : ""}${word}${/[A-Za-z.]$/.test(word) ? " " : ""}`;
// 答えの文の中の札（「それでは聴いてください」は企画の名前なので鉤括弧に入れる）
function tagOf(video) {
  const tag = videoTagLabel(video);
  return video.variant === "soredewa" ? `「${tag}」` : tag;
}
function focusLine(entry) {
  const tags = officialVideoBadges(entry.video).join("・");
  // 短い名前に一緒に映る人の名前が書いてあれば、「一緒に」は重ねない（js/officialVideoLinksView.js と同じ）
  const named = entry.otherMembers.every((name) => entry.video.label.includes(name));
  const with_ = entry.otherMembers.length && !named ? `（一緒に：${entry.otherMembers.join("・")}）` : "";
  const when = entry.video.kind === "live" || entry.video.kind === "concert" ? `・${officialVideoShowDateText(entry.video)}` : "";
  return `${entry.songTitles.map(quote).join("・")}［${tags}］：${entry.video.label}${with_}${when}`;
}
function variantName(variant, kind, soloSinging) {
  if (soloSinging) return "ソロの映像";
  if (variant) return { fancam: "FAN CAM", "dance-focus": "Dance Focus", "close-up": "Close-up", "position-shuffle": "Position Shuffle", "first-take": "THE FIRST TAKE", "one-take": "One-Take", soredewa: "「それでは聴いてください」", solo: "ソロ Ver. の MV" }[variant] ?? variant;
  if (kind) return OFFICIAL_VIDEO_KINDS[kind]?.label ?? kind;
  return "公式動画";
}
export function answerMemberVideos(memberId, { variant = null, kind = null, soloSinging = false } = {}) {
  const member = MEMBER_BY_ID.get(memberId);
  if (!member) return null;
  const guide = memberOfficialVideoGuide(memberId);
  const all = guide?.focusVideos ?? [];
  const what = variantName(variant, kind, soloSinging);
  const list = all.filter((entry) => {
    const video = entry.video;
    if (soloSinging) return video.kind === "singing" || video.variant === "solo";
    if (variant) return video.variant === variant;
    if (kind) return video.kind === kind;
    return true;
  });
  const base = { answerMemberId: memberId, evidence: [evidenceOfVideos()] };
  if (!list.length) {
    const others = all.slice(0, 6).map((entry) => focusLine(entry));
    return {
      ...base,
      status: "notFound",
      intent: "memberOfficialVideos",
      reason: "noData",
      text: `${member.name}が中心の${pad(what)}は、MV・公式動画図鑑には登録がありません（調べた範囲。公式チャンネルで確かめられた動画だけを載せています）。`,
      details: [
        others.length ? `${member.name}が中心のほかの公式動画：` : `${member.name}が中心の公式動画は、図鑑にまだありません（全員で映っている MV・ダンス映像は、曲のページで見られます）。`,
        ...others,
        kind === "live" || kind === "concert" ? "グループのライブ映像は、曲や公演の名前で聞いてください（例：「しゅきぴのライブ映像ある？」「この公演の公式映像ある？」）。" : null,
      ].filter(Boolean),
      links: [...(all[0] ? [officialVideoFocusLink(all[0].video, `MV・公式動画図鑑で${quote(all[0].song.title)}の${videoTagLabel(all[0].video)}を見る`)] : []), memberPageLink(member)],
    };
  }
  // ソロ歌唱：1人だけの映像（ソロ Ver. など）と、少人数で歌う映像を分けて言う（少人数の映像を「ソロ」と言わない）
  if (soloSinging) {
    const solo = list.filter((entry) => !entry.otherMembers.length);
    const group = list.filter((entry) => entry.otherMembers.length);
    const head = solo.length
      ? `${member.name}が1人で映るソロの映像は、MV・公式動画図鑑に${solo.length}本あります：${solo.slice(0, 3).map((entry) => `${quote(entry.song.title)}の${padL(tagOf(entry.video))}`).join("・")}。`
      : `${member.name}が1人で歌うソロの映像は、MV・公式動画図鑑には登録がありません（調べた範囲）。`;
    const tail = group.length ? `少人数で歌う歌唱映像も${group.length}本あります。` : "";
    const ordered = [...solo, ...group].slice(0, 8);
    return {
      ...base,
      status: "answer",
      intent: "memberOfficialVideos",
      text: `${head}${tail}`,
      details: [...ordered.map((entry) => focusLine(entry)), "ソロ曲（1人で歌う曲）は「〇〇のソロ曲は？」と聞くと答えます。"],
      links: [...ordered.slice(0, 2).map((entry) => officialVideoFocusLink(entry.video, `図鑑で${quote(entry.song.title)}の${tagOf(entry.video)}を見る`)), youtubeLink(ordered[0].video, `${ordered[0].song.title}（${videoTagLabel(ordered[0].video)}）`), memberPageLink(member)],
    };
  }
  const shown = list.slice(0, 8);
  const few = list.filter((entry) => entry.otherMembers.length).length;
  return {
    ...base,
    status: "answer",
    intent: "memberOfficialVideos",
    text: `${member.name}が中心の${pad(what)}は、MV・公式動画図鑑に${list.length}本あります：${shown.slice(0, 3).map((entry) => `${quote(entry.song.title)}の${padL(tagOf(entry.video))}`).join("・")}${list.length > 3 ? " など" : ""}。`,
    details: [
      ...shown.map((entry) => focusLine(entry)),
      list.length > shown.length ? `ほか${list.length - shown.length}本は、メンバーのページの「公式動画」の欄で見られます。` : null,
      few ? "ほかのメンバーの名前もある動画は、少人数で映っている映像です。" : null,
      "その人が中心の映像（FAN CAM・Dance Focus・ソロ Ver.・少人数の歌唱など）だけです。全員で映っている MV・ダンス映像は、曲のページで見られます。",
    ].filter(Boolean),
    links: [...shown.slice(0, 2).map((entry) => officialVideoFocusLink(entry.video, `図鑑で${quote(entry.song.title)}の${tagOf(entry.video)}を見る`)), youtubeLink(shown[0].video, `${shown[0].song.title}（${videoTagLabel(shown[0].video)}）`), memberPageLink(member)],
  };
}

// ---- 2. センター曲の公式動画（「はなちゃんのセンター曲のMV見たい」） ----
export function answerCenterSongVideos(memberId, { kind = null } = {}) {
  const member = MEMBER_BY_ID.get(memberId);
  if (!member) return null;
  const rows = summarizeMemberCenters(member.name, SONGS).rows;
  const kindLabel = kind ? (kind === "mv" ? "公式 MV" : OFFICIAL_VIDEO_KINDS[kind]?.label ?? kind) : "公式動画";
  const guide = memberOfficialVideoGuide(memberId);
  const byId = new Map((guide?.centerSongs ?? []).map((entry) => [entry.song.id, entry]));
  const withVideos = rows
    .map((row) => {
      const entry = byId.get(row.song.id);
      const videos = (entry?.videos ?? []).filter((video) => (kind === "mv" ? video.isMainMv : kind ? video.kind === kind : true));
      return { row, entry, videos };
    })
    .filter((item) => item.videos.length);
  const without = rows.filter((row) => !withVideos.some((item) => item.row.song.id === row.song.id));
  const note = "センター曲は歴代センターと同じ数え方です（発売当時のセンター。ソロ曲・全員の曲は数えません）。";
  const base = { answerMemberId: memberId, evidence: [evidenceOfVideos(), { label: "歴代センターのデータ（js/data/songs.js の center と出典）", checkedAt: null, urls: [] }] };
  if (!rows.length) {
    return { ...base, status: "notFound", intent: "centerSongOfficialVideos", reason: "noData", text: `${member.name}がセンターの曲は、アプリの歴代センターのデータにありません（ソロ曲・全員の曲は数えていません）。`, details: [note], links: [memberPageLink(member)] };
  }
  const shape = (row) => `${CENTER_SHAPE_LABELS[row.shape] ?? ""}${row.status && row.status !== "confirmed" ? "・推定" : ""}`;
  if (!withVideos.length) {
    return {
      ...base,
      status: "notFound",
      intent: "centerSongOfficialVideos",
      reason: "noData",
      text: `${member.name}のセンター曲（${rows.length}曲）の${pad(kindLabel)}は、MV・公式動画図鑑には登録がありません（調べた範囲）。`,
      details: [`センター曲：${rows.map((row) => `${quote(row.song.title)}（${shape(row)}）`).join("・")}`, note],
      links: [memberPageLink(member)],
    };
  }
  const shown = withVideos.slice(0, 8);
  return {
    ...base,
    status: "answer",
    intent: "centerSongOfficialVideos",
    text: `${member.name}のセンター曲で${pad(kindLabel)}があるのは、${withVideos.length}曲です（発売の順）：${shown.slice(0, 4).map((item) => quote(item.row.song.title)).join("・")}${withVideos.length > 4 ? " など" : ""}。`,
    details: [
      ...shown.map((item) => `${quote(item.row.song.title)}（${shape(item.row)}）：${kind ? `${kindLabel} ${item.videos.length}本` : [...new Set(item.videos.map((video) => OFFICIAL_VIDEO_KINDS[video.kind]?.label ?? video.kind))].join("・")}`),
      withVideos.length > shown.length ? `ほか${withVideos.length - shown.length}曲は、メンバーのページの［センター曲の公式動画を見る］で見られます。` : null,
      without.length ? `${kindLabel}の登録が無いセンター曲（調べた範囲）：${without.map((row) => quote(row.song.title)).join("・")}` : null,
      note,
    ].filter(Boolean),
    links: [
      ...shown.slice(0, 2).map((item) => (kind === "mv" && item.videos[0] ? youtubeLink(item.videos[0], `${item.row.song.title} の MV`) : songVideosLink(item.row.song.id, `MV・公式動画図鑑で${quote(item.row.song.title)}を見る`))),
      ...(kind === "mv" && shown[0] ? [songVideosLink(shown[0].row.song.id, `MV・公式動画図鑑で${quote(shown[0].row.song.title)}を見る`)] : []),
      memberPageLink(member),
    ].slice(0, 4),
  };
}

// ---- 3. 公演の公式映像（「この公演の公式映像ある？」） ----
// base：今までの答え（映像商品〈Blu-ray・DVD〉の答え liveVideos・showVideo なら、その文を一緒に出す）
export function answerLiveOfficialVideos(liveId, { base = null, fromContext = false } = {}) {
  const event = LIVE_BY_ID.get(liveId);
  if (!event) return null;
  const summary = liveOfficialVideoSummary(liveId);
  const disc = base && base.status === "answer" && ["liveVideos", "showVideo"].includes(base.intent) ? base.text : null;
  const discNote = disc ? `映像商品（Blu-ray・DVD）：${disc}` : "映像商品（Blu-ray・DVD）は、「この公演の Blu-ray は？」と聞くと答えます（ライブ履歴の［ライブ映像］でも見られます）。";
  const name = `「${event.title}」`;
  const historyLink = { label: "ライブ履歴でこの公演を見る", target: { kind: "liveHub", view: "history", liveId } };
  const common = { evidence: [evidenceOfVideos()], selectedLiveId: undefined, contextNote: fromContext ? `前の答えの公演${name}について答えています。` : undefined };
  if (!summary) {
    return {
      ...common,
      status: disc ? "answer" : "notFound",
      intent: "officialVideosOfLive",
      reason: disc ? undefined : "noData",
      text: `${name}の公式 YouTube の映像は、MV・公式動画図鑑には登録がありません（調べた範囲）。${disc ? "映像商品（Blu-ray・DVD）はあります。" : ""}`,
      details: [discNote, "図鑑には、公式チャンネルで公演名を確かめられた映像だけを載せています。"],
      links: [historyLink],
    };
  }
  const parts = [summary.digestCount ? `公演のダイジェスト ${summary.digestCount}本` : null, summary.songClipCount ? `曲ごとのライブ映像 ${summary.songClipCount}本` : null].filter(Boolean);
  // 1行に1本：曲名（種類）。ダイジェストは公演全体の映像。会場・日が題名にある映像は添える
  const lines = summary.videos.slice(0, 8).map((video) => {
    const songs = video.songIds.map((id) => SONG_BY_ID.get(id)?.title).filter(Boolean).map(quote).join("・");
    const extra = [video.venue, video.performedOn ? officialVideoShowDateText(video) : null].filter(Boolean).join("・");
    return `${video.scope === "digest" ? "公演のダイジェスト" : songs}（${officialVideoBadges(video).join("・")}${extra ? `・${extra}` : ""}）`;
  });
  const dates = officialVideoShowDateText(summary.videos.find((video) => !video.performedOn) ?? summary.videos[0]);
  return {
    ...common,
    status: "answer",
    intent: "officialVideosOfLive",
    text: `${name}（${dates}）の公式 YouTube の映像は、MV・公式動画図鑑に${summary.total}本あります（${parts.join("・")}）。`,
    details: [...lines, summary.total > lines.length ? `ほか${summary.total - lines.length}本は、図鑑の「公演から探す」で見られます。` : null, discNote].filter(Boolean),
    links: [officialVideoLiveLink(liveId, "MV・公式動画図鑑でこの公演の映像を見る"), youtubeLink(summary.videos[0], summary.videos[0].scope === "digest" ? "公演のダイジェスト" : `${SONG_BY_ID.get(summary.videos[0].songIds[0])?.title ?? ""}（ライブ映像）`), historyLink],
  };
}

// ---- 4. 今日発売されたもの（「今日発売されたものは？」） ----
// 今までの答え（カレンダーの公式予定）に、アプリの作品の記録（楽曲の発売日・ライブの映像商品の発売日）を足す。
// 言い方は js/releaseStatus.js の describeStatusForQa（日付だけで「発売された」と言わない。当日は「今日が発売日です」）
const TODAY_RELEASE_ASK = /(今日|本日|きょう)(に|は)?.{0,3}(発売|リリース|出た|出る|発売日)|(発売|リリース)(日)?(が|は)?(今日|本日|きょう)/;
export function todayReleaseExtras(rawText, base, today) {
  const raw = String(rawText ?? "").normalize("NFKC");
  if (!TODAY_RELEASE_ASK.test(raw) || base?.intent !== "calendar" || base.status === "refuse") return null;
  const songs = SONGS.filter((song) => song.releaseDate === today);
  const lives = LIVE_EVENTS.filter((event) => event.videoReleaseDate === today);
  if (!songs.length && !lives.length) return null;
  const lines = [
    ...songs.map((song) => `アプリの楽曲の記録：${describeStatusForQa(quote(song.title), { date: song.releaseDate, kind: "release" }, today).answer}`),
    ...lives.map((event) => {
      const status = describeLiveVideoStatus(event, today);
      // 公演名はそのまま（題に「」が入っているので、もう一度かっこで包まない）
      return `アプリのライブ履歴：${event.title}の映像商品（Blu-ray・DVD）は、${status ? status.sentence : "発売日が登録されています。"}${event.blurayReleased ? "" : "（発売を確かめた記録はまだありません）"}`;
    }),
  ];
  const links = [...lives.map((event) => ({ label: `ライブ履歴で${event.title}を見る`, target: { kind: "liveHub", view: "history", liveId: event.id } })), ...songs.map((song) => ({ label: `楽曲一覧で${quote(song.title)}を見る`, target: { kind: "song", songId: song.id } }))];
  // カレンダーで見つからなかった（読めない・載っていない）ときの答えの文：アプリの記録の1行目
  const lead = `${lines[0].replace(/^アプリの(楽曲の記録|ライブ履歴)：/, "")}${lines.length > 1 ? `（ほか${lines.length - 1}件）` : ""}`;
  return { details: lines, links, lead };
}

// ---- 愛称の読み取りの注記【v463 qa11】 ----
// 質問の「はなちゃん」「いおり」を、どのメンバーとして読んだかを答えに添える（推測で決めない：読み取りは質問の解析〈愛称の辞書
// js/data/memberProfiles.js の nicknames と名前の読み〉が決めたもの。ここは、その人の愛称・読みが質問の中に実際にあるときだけ書く）
const NICKNAMES_BY_MEMBER = new Map(MEMBER_PROFILES.map((profile) => [profile.memberId, (profile.nicknames ?? []).map((entry) => entry.text)]));
export function nicknameReadNote(raw, memberId) {
  const member = MEMBER_BY_ID.get(memberId);
  if (!member || raw.includes(member.name)) return null;
  const given = member.familyName && member.name.startsWith(member.familyName) ? member.name.slice(member.familyName.length) : null;
  if (given && raw.includes(given)) return null; // 下の名前（漢字）は、そのまま名前
  const words = [...(NICKNAMES_BY_MEMBER.get(memberId) ?? []), member.reading].filter(Boolean).sort((a, b) => b.length - a.length);
  const hit = words.find((word) => raw.includes(word));
  return hit ? `質問の「${hit}」は、${member.name}として読みました（アプリの愛称・名前の読みの辞書）。` : null;
}
function withNicknameNote(answer, raw, memberId) {
  const note = answer ? nicknameReadNote(raw, memberId) : null;
  return note ? { ...answer, details: [note, ...(answer.details ?? [])] } : answer;
}

// ---- 入口 ----
// ctx：{ base（今までの答え）, parsed（質問の読み取り：songIds・memberIds）, contextLiveId（前の答えの公演の liveHistory の id）, liveIdsOf(raw) }
export function answerV461Question(rawText, ctx = {}) {
  const raw = String(rawText ?? "").normalize("NFKC");
  if (!raw.trim()) return null;
  const { base = null, parsed = null, contextLiveId = null } = ctx;
  const songIds = parsed?.songIds ?? [];
  const memberIds = parsed?.memberIds ?? [];

  // 公演の公式映像：前の答えの公演（「この公演の公式映像ある？」）
  if (POINTS_LIVE.test(raw) && (OFFICIAL_VIDEO_WORD.test(raw) || /YouTube/i.test(raw)) && !songIds.length && !memberIds.length && !/Blu-?ray|ブルーレイ|DVD|円盤|特典|収録/i.test(raw)) {
    if (contextLiveId) return answerLiveOfficialVideos(contextLiveId, { base, fromContext: true });
    return null;
  }

  if (NOT_OURS.test(raw) || songIds.length || memberIds.length !== 1) return null;
  const memberId = memberIds[0];
  const variant = readVideoVariant(raw);
  // 「1人で歌ってる曲」はソロ曲の質問（今までの答え）。動画・映像を聞いているときだけ
  const soloSinging = SOLO_SINGING.test(raw) && /動画|映像|歌唱/.test(raw) && !/曲/.test(raw);
  const kind = readKind(raw);
  // センター曲の公式動画（「はなちゃんのセンター曲のMV見たい」）。「歴代センター」「何曲」などの数・比べの質問は今までの答え
  if (CENTER_ASK.test(raw) && !CENTER_NOT.test(raw) && (kind || OFFICIAL_VIDEO_WORD.test(raw) || /動画|映像/.test(raw)) && (WANTS.test(raw) || raw.length <= 24)) {
    return withNicknameNote(answerCenterSongVideos(memberId, { kind }), raw, memberId);
  }
  if (CENTER_ASK.test(raw)) return null;
  // その人が中心の動画（FAN CAM・Dance Focus・ソロ Ver.・ソロ歌唱）。種類だけ（「衣織のライブ映像」）や「公式動画」も、その人が中心の映像として答える
  if (variant || soloSinging) return withNicknameNote(answerMemberVideos(memberId, { variant, soloSinging }), raw, memberId);
  if ((OFFICIAL_VIDEO_WORD.test(raw) || (kind && kind !== "mv")) && WANTS.test(raw)) return withNicknameNote(answerMemberVideos(memberId, { kind: kind && kind !== "mv" ? kind : null }), raw, memberId);
  return null;
}

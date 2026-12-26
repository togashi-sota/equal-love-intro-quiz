// 公式動画図鑑と MV メモリアルの「確認候補」を作る部品（2026-12-23 v461 mvdata10 新設）。DOM・通信に触れない（テストと毎日の手順から呼ぶ）。
//
// 【何をするか】すでに取ってある公開のデータ（YouTube の公式チャンネルの最新の動画の題・公式サイトの最新情報の題）から、
//   1) 図鑑にまだ無い「曲の公式動画」（Dance Practice・FAN CAM・LIVE ver.・歌唱映像・メイキングなど）
//   2) MV メモリアルにまだ無い「再生回数の節目の公式の発表」
//   を「確認候補」として並べる。**確定はしない**（js/data/officialVideos.js・js/data/mvMilestones.js には書かない。人が確かめて足す）。
// 【既存の仕組みとの分け方】本編の MV（新しい MV）は js/autoLiveMv.js の isMvTitle／findNewMvVideos が持ち主。ここでは本編の MV を候補にしない（同じ動画を2か所に出さない）。
// 【しないこと】X（Twitter）のページは読まない（ログインが要る・規約）。YouTube の題・公開日は取得から30日を超えて持たない（呼ぶ側の data の期限に従う）。
//   再生回数の数字（統計）は使わない。順位・人気の比べは作らない。
import { isMvTitle } from "../../js/autoLiveMv.js";

// ---- 文字の正規化（全角・半角・記号の揺れをそろえる） ----
export function normalizeTitleText(text) {
  return String(text ?? "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/ぺ/g, "ペ") // 公式の題は「ナツマトぺ」（ひらがなのぺ）と書くことがある
    .replace(/[\s・、。!！?？「」『』【】()（）\[\]〜~ー\-–—_.,'"“”‘’♡♥☆★/／:：&＆|｜#＃]/g, "");
}

// グループ名（＝LOVE・イコールラブ・イコラブ）を除く（曲「＝LOVE」の誤検出を防ぐため。曲「＝LOVE」は『』の中にあるときだけ拾う）
function stripGroupName(title) {
  return String(title ?? "")
    .normalize("NFKC")
    .replace(/=LOVE\s*\(イコールラブ\)|=LOVE|イコールラブ|イコラブ/gi, " ");
}

// 題の『』「」の中（公式の題は曲名をここに書く）
function bracketedParts(title) {
  return [...String(title ?? "").normalize("NFKC").matchAll(/[『「"“]([^』」"”]{1,40})[』」"”]/g)].map((match) => match[1]);
}

// 公式の題の「＝LOVE（イコールラブ）/ 祝祭（from …）」「/ ＝LOVE - from …」の形の、/ の後ろの曲名の部分
function slashSongPart(title) {
  const match = /\/\s*([^/]+?)\s*(?:[（(]\s*from|-\s*from|from\s|【|$)/i.exec(String(title ?? "").normalize("NFKC"));
  return match ? match[1] : null;
}

// 曲を題から決める。曲が1つも決まらなければ空（＝人が確かめる）。数曲の題（メイキング・メドレー）は数曲が入る
export function detectSongIds(title, songs) {
  const keyOf = (song) => normalizeTitleText(song.title);
  const slash = normalizeTitleText(slashSongPart(title));
  if (slash) {
    const exact = songs.filter((song) => keyOf(song) === slash);
    if (exact.length) return exact.map((song) => song.id);
  }
  const brackets = bracketedParts(title).map(normalizeTitleText);
  const inBracket = songs.filter((song) => keyOf(song).length >= 2 && brackets.some((part) => part === keyOf(song) || part.includes(keyOf(song))));
  if (inBracket.length) return longestOnly(inBracket, keyOf);
  const body = normalizeTitleText(stripGroupName(title));
  // 括弧の外で探すのは5文字以上の曲名だけ（「スタート」「12」などの短い名前が普通の言葉に入る誤検出を防ぐ）
  const found = songs.filter((song) => keyOf(song).length >= 5 && body.includes(keyOf(song)));
  return longestOnly(found, keyOf);
}

// 「ナツマトペ」と「夏祭り」のように片方が片方を含むときは長い方だけ残す
function longestOnly(list, keyOf) {
  const keys = list.map(keyOf);
  return [...new Set(list.filter((song, index) => !keys.some((other, j) => j !== index && other !== keys[index] && other.includes(keys[index]))).map((song) => song.id))];
}

export function detectMemberIds(title, members) {
  const body = normalizeTitleText(title);
  return members.filter((member) => member.name && body.includes(normalizeTitleText(member.name))).map((member) => member.id);
}

// 題から種類を決める（公式の題の付け方に合わせた。決まらなければ null＝候補にしない）
//   順番に意味がある：メイキング（「THE FIRST TAKE 収録の裏側」など）を歌唱映像より先に見る
const KIND_RULES = [
  { test: /dance\s*practice|ダンスプラクティス/i, kind: "dance-practice" },
  // 【v466 info13】MV 解説（メンバーが MV について話す回）はトーク（図鑑の2本と同じ）
  { test: /解説/, kind: "talk", variant: "commentary" },
  { test: /リハーサル/, kind: "other", variant: "rehearsal" },
  { test: /making|メイキング|behind\s*the\s*scenes|off-?shot|オフショット|密着|裏側/i, kind: "making" },
  { test: /fan\s*cam/i, kind: "dance", variant: "fancam" },
  { test: /focus/i, kind: "dance", variant: "dance-focus" },
  { test: /position\s*shuffle/i, kind: "dance", variant: "position-shuffle" },
  { test: /one-?take/i, kind: "dance", variant: "one-take" },
  { test: /close-?up/i, kind: "dance", variant: "close-up" },
  { test: /relay\s*dance/i, kind: "dance", variant: "relay" },
  { test: /dance\s*&\s*lip|ダンス\s*&\s*リップ/i, kind: "dance", variant: "dance-lip" },
  { test: /dance\s*(ver|version)/i, kind: "dance", variant: "dance-version" },
  { test: /performance\s*video/i, kind: "dance", variant: "performance" },
  { test: /振り付け|振付/, kind: "dance" },
  // 「踊ってみた」はほかの歌手の曲が多いので、＝LOVE の曲が題から決まったときだけ候補にする（requireSong）
  { test: /踊ってみた|special\s*movie/i, kind: "dance", variant: "special-movie", requireSong: true },
  { test: /(korean|english|chinese)\s*version/i, kind: "mv", variant: "alt-language" },
  { test: /360°?\s*video/i, kind: "mv", variant: "vr360" },
  // 【v463 info11】「それでは聴いてください」は歌詞についてのトークの回（公式の説明に「前口上 mini podcast」）。図鑑のデータと同じ「そのほか」
  // 【v465 info12】種類「トーク」（talk）を足したので、図鑑のデータと同じ「トーク」に
  { test: /それでは聴いてください/, kind: "talk", variant: "soredewa" },
  { test: /the\s*first\s*take/i, kind: "singing", variant: "first-take" },
  { test: /live\s*(ver\.?|version)?\s*full|live\s*ver\.|\blive\s*at\b|from\s+.*(tour|ツアー|anniversary|concert|コンサート|フェス|festival)/i, kind: "live" },
];

export function classifyOfficialVideoTitle(title, { songs = [], members = [] } = {}) {
  const text = String(title ?? "").normalize("NFKC");
  if (!text.trim()) return { skip: "題が無い" };
  // 「#01」のような回の番号は除く（「それでは聴いてください #01」）。「#イコラブ」のようなハッシュタグはショート・告知
  if (/[#＃](?!\d)/.test(text)) return { skip: "ショート・告知（題にハッシュタグ）" };
  if (/≠ME|≒JOY|ノイミー|ニアジョイ|ノットイコールミー|ニアリーイコールジョイ/i.test(text) && !/=LOVE|イコラブ|イコールラブ/i.test(text)) return { skip: "別のグループの動画" };
  if (/teaser|ティザー|予告|告知|trailer|spot\b|お知らせ|開催決定|生配信|youtube\s*live|documentary/i.test(text)) return { skip: "予告・告知・配信・ドキュメンタリー" };
  const rule = KIND_RULES.find((entry) => entry.test.test(text));
  if (!rule && isMvTitle(text)) return { skip: "本編の MV（新しい MV の仕組みが持ち主）" };
  // 「○○ Ver.【MV full】」はメンバーのソロ Ver.（公式の題の形）
  const memberIds = detectMemberIds(text, members);
  const soloMv = !rule && /ver\.?\s*【\s*mv/i.test(text) && memberIds.length === 1;
  if (!rule && !soloMv) return { skip: "曲の映像の種類が題から決まらない" };
  const songIds = detectSongIds(text, songs);
  // 曲が決まらない密着・メイキング・解説は候補にしない（バラエティ・お仕事の密着が多く、曲の映像ではないことが多い）
  // 【v465 info12】トーク（talk）は前の「そのほか」と同じ扱い（曲が題から決まらなければ候補にしない）
  if (!songIds.length && rule && (["making", "other", "talk"].includes(rule.kind) || rule.requireSong)) return { skip: "曲が題から決まらない密着・メイキング・踊ってみた・トーク" };
  const kind = soloMv ? "mv" : rule.kind;
  const variant = soloMv ? "solo" : rule.variant ?? null;
  return {
    kind,
    variant,
    songIds,
    memberIds,
    // 確かめやすさ（人が見る順番のため）。どちらでも自動では登録しない
    confidence: songIds.length === 1 ? "曲と種類が題から決まった" : "曲を人が確かめる",
  };
}

// 【毎日の手順から呼ぶ】公式チャンネルの動画（{ id, title, publishedAt, channel }）から、図鑑に無い曲の公式動画の候補
export function findOfficialVideoCandidates({ videos = [], knownIds = new Set(), songs = [], members = [] }) {
  const seen = new Set();
  return videos
    .filter((video) => video && /^[\w-]{11}$/.test(String(video.id)) && !knownIds.has(video.id) && !seen.has(video.id) && seen.add(video.id))
    .map((video) => ({ video, result: classifyOfficialVideoTitle(video.title, { songs, members }) }))
    .filter(({ result }) => !result.skip)
    .map(({ video, result }) => ({
      id: video.id,
      channel: video.channel ?? "equallove",
      title: String(video.title).slice(0, 200),
      publishedAt: video.publishedAt ?? null,
      url: `https://www.youtube.com/watch?v=${video.id}`,
      ...result,
      status: "確認候補",
    }))
    .sort((a, b) => String(b.publishedAt ?? "").localeCompare(String(a.publishedAt ?? "")));
}

// ---- MV メモリアルの節目の発表の候補 ----

// 題・本文から「○万回」「○億回」を読む（再生の話でなければ null）
export function readAnnouncedViews(text) {
  const value = String(text ?? "").normalize("NFKC").replace(/,/g, "");
  if (!/再生|views/i.test(value)) return null;
  const oku = /(\d+(?:\.\d+)?)\s*億\s*回/.exec(value);
  if (oku) return Math.round(Number(oku[1]) * 100_000_000);
  const man = /(\d+(?:\.\d+)?)\s*万\s*回/.exec(value);
  if (man) return Math.round(Number(man[1]) * 10_000);
  return null;
}

// MV（Music Video）の再生回数の話か。ストリーミング・TikTok の再生回数は MV の節目ではない
export function isMvViewAnnouncement(text) {
  const value = String(text ?? "").normalize("NFKC");
  if (!/(\bMV\b|music\s*video|ミュージックビデオ|live\s*ver)/i.test(value)) return false;
  if (/ストリーミング|tiktok|配信.*再生|再生.*配信/i.test(value) && !/(\bMV\b|music\s*video)[^。]{0,20}(再生|突破)/i.test(value)) return false;
  return readAnnouncedViews(value) != null && /突破|達成|到達/.test(value);
}

// 【毎日の手順から呼ぶ】公式サイトの最新情報（{ title, publishedOn, url }）・公式チャンネルの動画の題（{ id, title, publishedAt }）から、
//   メモリアルに無い節目の発表の候補。曲が決まらないものも「曲を人が確かめる」で出す（発表を見落とさないため）
export function findMilestoneAnnouncementCandidates({ newsItems = [], videos = [], milestones = [], songs = [] }) {
  const recorded = new Set(milestones.map((entry) => `${entry.songId}:${entry.views}`));
  const sources = [
    ...newsItems.map((item) => ({ text: item.title, date: item.publishedOn ?? null, url: item.url ?? null, from: "公式サイトの最新情報" })),
    ...videos.map((video) => ({ text: video.title, date: String(video.publishedAt ?? "").slice(0, 10) || null, url: /^[\w-]{11}$/.test(String(video.id)) ? `https://www.youtube.com/watch?v=${video.id}` : null, from: "公式 YouTube の動画の題" })),
  ];
  const seen = new Set();
  return sources
    .filter((source) => isMvViewAnnouncement(source.text))
    .map((source) => {
      const views = readAnnouncedViews(source.text);
      const songIds = detectSongIds(source.text, songs);
      return {
        songId: songIds.length === 1 ? songIds[0] : null,
        views,
        announcedOn: /^\d{4}-\d{2}-\d{2}$/.test(String(source.date ?? "")) ? source.date : null,
        sourceUrl: source.url,
        sourceFrom: source.from,
        title: String(source.text).slice(0, 200),
        // 達成の日は候補では決めない（公式の文に書いてあるときだけ人が書く）
        achievedOn: null,
        status: "確認候補",
      };
    })
    .filter((candidate) => !(candidate.songId && recorded.has(`${candidate.songId}:${candidate.views}`)))
    .filter((candidate) => {
      const key = `${candidate.songId}:${candidate.views}:${candidate.sourceUrl}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

// 確認候補の一覧を、人が読む文（Issue・手元の確認用の Markdown）にする。題は公式の題（30日の期限の中でだけ使う）
export function describeOfficialVideoCandidates({ videoCandidates = [], milestoneCandidates = [], songs = [], kindLabels = {} }) {
  const songTitle = (id) => songs.find((song) => song.id === id)?.title ?? id;
  const lines = ["## 公式動画図鑑・MV メモリアルの確認候補（自動では登録しません）", ""];
  if (!videoCandidates.length && !milestoneCandidates.length) return null;
  if (videoCandidates.length) {
    lines.push(`### 図鑑に無い公式動画 ${videoCandidates.length}件`, "");
    videoCandidates.forEach((candidate) => {
      const song = candidate.songIds.length === 1 ? `曲：${songTitle(candidate.songIds[0])}` : "曲：人が確かめる";
      lines.push(`- [ ] ${candidate.title}（${kindLabels[candidate.kind] ?? candidate.kind}・${song}・${candidate.confidence}） ${candidate.url}`);
    });
    lines.push("", "確かめること：投稿したチャンネルが公式か・曲・公演名・メンバー（題と説明）。よければ js/data/officialVideos.js に足す。", "");
  }
  if (milestoneCandidates.length) {
    lines.push(`### MV メモリアルに無い節目の発表 ${milestoneCandidates.length}件`, "");
    milestoneCandidates.forEach((candidate) => {
      lines.push(`- [ ] ${candidate.songId ? songTitle(candidate.songId) : "曲：人が確かめる"} ${candidate.views.toLocaleString("ja-JP")}回（${candidate.sourceFrom}・${candidate.announcedOn ?? "日付：人が確かめる"}） ${candidate.sourceUrl ?? ""}`);
    });
    lines.push("", "確かめること：MV（本編）の再生回数の発表か（ストリーミング・TikTok ではないか）・発表の日・達成の日の記載の有無。よければ js/data/mvMilestones.js に足す。");
  }
  return `${lines.join("\n")}\n`;
}

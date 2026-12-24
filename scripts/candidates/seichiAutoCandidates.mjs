// 【2026-12-23 v460 seichi9】聖地巡礼の「確認待ちの候補」をまとめて見つける手順（候補を出すだけ。聖地のデータには絶対に書かない）。
//
// なぜ要るか：
//   聖地の自動化は、今まで「公式の最新情報の題から場所の決まった出来事を拾う」（snsPlaceCandidates.mjs）と
//   「公式 YouTube の新しい MV を自動取得の索引に出す」（js/autoFeedCore.js の buildMvItems）の2つだけだった。
//   新しいライブの会場・公式 YouTube のロケ・登録済みの場所の見直し（閉店・移転）は、毎回人が思い出して調べていた。
//   この手順は、毎日の自動取得ですでに手に入っているデータ（公開物の data/*.json）と、アプリの固定データだけを読み、
//   「人が確かめるべきもの」を根拠のリンクつきで1つの一覧にする。
//
// 守ること：
//   ・候補は review: "pending"（未確認）。js/data の聖地のデータには書かない。人が公式・施設の発表で確かめ、
//     tools/seichi/apply-edits.mjs の判断の表で足す（候補の発見と公開の承認を分ける。いつもの手順）
//   ・外へは行かない（関数はすべて純粋。テストのページ〈ブラウザ〉からも Node からも同じように使う）。
//     施設の公式ページが生きているかの確認（--check-links）だけは、手元で人が明示したときに Node で行う
//   ・X・Instagram・TikTok は読まない（規約・有料 API のため）
//   ・私生活の場所（自宅・宿泊先・行きつけ・現在地）を探す仕組みは作らない。言葉の表にも入れない
//
// 候補の種類（kind）：
//   mv           … 公式チャンネルの、曲の MV（本編）と見える動画で、曲・MV の台帳・聖地の登場のどれにも無いもの → 撮影地を調べるか決める
//   live-venue   … ライブ履歴（liveHistory.js）・セットリスト（setlists.js）の会場で、聖地の場所の名前に見当たらないもの
//   live-schedule… 公式 SCHEDULE のライブ・イベントで、聖地の登場にまだつながっていないもの（会場は詳細のページで人が確かめる）
//   youtube      … 公式 YouTube・出演図鑑の動画で、題にロケ・旅などの言葉があり、聖地の登場にまだつながっていないもの
//   news-place   … 公式の最新情報の題に、場所の決まった公開の出来事の言葉があるもの（snsPlaceCandidates.mjs と同じ決まり）
//   recheck      … 登録済みの場所で、閉館・移転の印がある・最後に確かめてから日がたった、など見直しが要るもの
//   past-schedule… 【v461】題に「予定」とある登場で、その日（期間のあるものは終わりの日）を過ぎたもの → 開催の記録・中止・延期を人が確かめ、題を直す
//                  （画面は js/releaseStatus.js の決まりで「日程を過ぎました」と出し、開催済みとは言わない。データの題だけが古くなる）
//   watch        … 【v461】人が「この日を過ぎたら見直す」と書いた控え（tools/seichi/candidate-watch.json）。詳細が後日公開のコラボ・放送のあとに店を調べる回など
//   data         … 【v461】データの点検：場所・登場に addedOn（アプリのデータに入った日）・addedIn（版）が無いもの（足すときの書き忘れ）
//
// 【v461 seichi10】毎日の自動更新（.github/workflows の聖地の候補の手順。組み込みは wf10）から呼ぶときの決まり：
//   ・入力：同じ実行ですでに取った data/official-news.json・data/official-schedule.json・data/youtube-appearances.json（無ければ渡さない）
//     と、リポジトリの固定データだけ。外へは行かない（--check-links は付けない）
//   ・出力：--out（JSON・schema 2）と --markdown（人が読む一覧・Summary 用。種類ごとに --max-per-kind 件まで）。どちらも $RUNNER_TEMP などの js/ の外へ
//   ・終了コード：入力の JSON が壊れていても 0（その入力を「読めない」として inputs.missing に書く）。手順の書き間違いだけ 1
//   ・聖地のデータ・Pages・Issue には書かない（候補は review: "pending" のまま。確定と公開は人が判断の表でする）
//
// 使い方（リポジトリの一番上で）：
//   node scripts/candidates/seichiAutoCandidates.mjs --news-file <official-news.json> --calendar-file <official-schedule.json>
//        --youtube-file <youtube-appearances.json> [--decisions data/review/decisions.json] [--today YYYY-MM-DD]
//        [--recheck-days 180] [--out <候補.json>] [--markdown <候補.md>] [--max-per-kind 30] [--watch tools/seichi/candidate-watch.json]
//        [--check-links <最大件数>]（手元だけ）

import { buildSnsPlaceCandidates } from "./snsPlaceCandidates.mjs";

// 【v461】2：past-schedule・watch・data の種類、inputs.missing、recent（最近の追加の数）、リンクの見直しの signal を足した
export const SEICHI_AUTO_CANDIDATES_SCHEMA = 2;
export const SEICHI_AUTO_CANDIDATE_NOTE = "聖地の確認待ちの候補（自動で見つけたもの。未確認・聖地のデータには入れていない）";

export const SEICHI_AUTO_KIND_LABELS = Object.freeze({
  mv: "新しい MV（撮影地は未調査）",
  "live-venue": "ライブの会場（聖地に無い）",
  "live-schedule": "公式 SCHEDULE のライブ・イベント（聖地に未登録）",
  youtube: "公式 YouTube のロケらしい動画",
  "news-place": "公式の最新情報（場所の決まった出来事）",
  recheck: "登録済みの場所の見直し",
  "past-schedule": "予定だった登場の日を過ぎたもの",
  watch: "見直しの控え（日付を過ぎたもの）",
  data: "データの点検（追加日の書き忘れ）",
});

// 人がすること（候補の種類ごと）。Issue・まとめにそのまま出せる短い文
export const SEICHI_AUTO_TODO = Object.freeze({
  mv: "MV の説明欄・公式の発表・施設のロケ協力の発表で撮影地を確かめる。根拠が無ければ seichiMvLedger.js に not-found と書くだけにする（推定で場所を足さない）",
  "live-venue": "公式の発表で会場の正式名を確かめ、聖地に足す（同じ会場の別名なら aliases の扱いを人が決める）",
  "live-schedule": "公式 SCHEDULE の詳細で会場を確かめる（「都内某所」・テレビのスタジオ・配信だけなら足さない）",
  youtube: "動画の説明欄・公式の発表・お店の公式の発表で場所の名前を確かめる（支店まで決まらない・私的な場所なら足さない）",
  "news-place": "お知らせの本文で会場・期間を確かめ、施設の公式ページと照合してから足す",
  recheck: "施設の公式ページで営業・名前・場所を確かめ、closed・facilityState・lastChecked を人が直す（リンク切れだけで閉店と決めない）",
  "past-schedule": "公式の発表・ライブ履歴で開催・中止・延期を確かめ、題の「予定」を直す（開催の記録が無ければ「開催済み」と書かない）",
  watch: "控えに書いた URL を開いて確かめる。足すなら判断の表で、足さないなら candidate-decisions.json に理由を書く",
  data: "その回の日付（addedOn）と版（addedIn）を判断の表で足す（古い場所の日付は git の履歴で分かるときだけ。tools/seichi/added-dates-from-git.mjs）",
});

const normalize = (text) =>
  String(text ?? "")
    .normalize("NFKC")
    .replace(/[\s　・･「」『』（）()【】［］\[\]〈〉<>"'“”’!！?？~〜ー\-–—_.,、。:：/／&＆]/g, "")
    .toLowerCase();

// 会場名の後ろの説明（「（初日）」「（昼・夜2公演）」など）を外した比べ方の鍵
export function venueKey(name) {
  const text = String(name ?? "").replace(/（[^）]*）|\([^)]*\)/g, "");
  return normalize(text);
}

// 比べ方の鍵の組：括弧の外と、括弧の中（「国立競技場（MUFGスタジアム）」と「MUFGスタジアム（国立競技場）」を同じに見る）
export function venueKeys(name) {
  const text = String(name ?? "");
  const inner = [...text.matchAll(/（([^）]*)）|\(([^)]*)\)/g)].map((match) => normalize(match[1] ?? match[2]));
  return [venueKey(text), ...inner].filter((key) => key.length >= 2);
}

const daysBetween = (fromDate, toDate) => Math.round((Date.parse(`${toDate}T00:00:00Z`) - Date.parse(`${fromDate}T00:00:00Z`)) / 86400000);
const shiftDate = (date, days) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);
const youtubeIdOf = (url) => /(?:v=|youtu\.be\/|shorts\/)([\w-]{11})/.exec(String(url ?? ""))?.[1] ?? null;
const scheduleIdOf = (url) => /equal-love\.jp\/schedule\/detail\/(\d+)/.exec(String(url ?? ""))?.[1] ?? null;
const urlsOfAppearance = (item) => [item?.url, ...(item?.sources ?? []).map((source) => source?.url), ...(item?.posts ?? []).map((post) => post?.url), item?.post?.url];

// 聖地の登場からすでにつながっている YouTube の動画・公式 SCHEDULE の番号
export function linkedSeichiRefs(appearances = []) {
  const videoIds = new Set();
  const scheduleIds = new Set();
  appearances.forEach((item) =>
    urlsOfAppearance(item).forEach((url) => {
      const videoId = youtubeIdOf(url);
      if (videoId) videoIds.add(videoId);
      const scheduleId = scheduleIdOf(url);
      if (scheduleId) scheduleIds.add(scheduleId);
    }),
  );
  return { videoIds, scheduleIds };
}

// 1) 新しい MV。ショート動画（題に # が並ぶ告知）・メンバー紹介・踊ってみた系の版は MV の本編と見なさない
const MV_TITLE = /(?:【\s*MV|[』」]\s*MV\b|\bMV\s*(?:full|フル)\b|MUSIC\s*VIDEO|ミュージックビデオ)/i; // 【v460 統合】「』MV」の形も本編の印（autoLiveMv.js とそろえた）
const MV_NOT_MAIN = /#|ver\.|version|メンバー紹介|dance|practice|making|360|position|one-take|teaser|ティザー|予告|short/i;

// 【v460 統合】公式 MV の「【YouTube ver.】」は本編なので、別の版（ver.）の判定の前に外して見る（js/autoLiveMv.js の isMvTitle とそろえた）
export function isMainMvTitle(title) {
  const text = String(title ?? "").normalize("NFKC");
  return MV_TITLE.test(text) && !MV_NOT_MAIN.test(text.replace(/YouTube\s*ver\.?/gi, ""));
}

export function findMvCandidates({ videos = [], songs = [], mvLedger = [], appearances = [] }) {
  const known = new Set([
    ...songs.map((song) => youtubeIdOf(song.youtubeUrl)),
    ...mvLedger.map((row) => youtubeIdOf(row.videoUrl)),
    ...linkedSeichiRefs(appearances).videoIds,
  ]);
  return videos
    .filter((video) => video?.id && isMainMvTitle(video.title) && !known.has(video.id))
    .map((video) => ({
      id: `seichi-auto-mv-${video.id}`,
      kind: "mv",
      title: video.title,
      date: String(video.publishedAt ?? "").slice(0, 10) || null,
      evidence: [{ label: "＝LOVE 公式 YouTube", url: `https://www.youtube.com/watch?v=${video.id}` }],
    }));
}

// 2) ライブの会場（固定データ）。聖地の場所の名前・現地の名前（localName）のどちらかに含まれていれば登録済みとみなす
export function findVenueCandidates({ liveEvents = [], setlistPerformances = [], spots = [], appearances = [] }) {
  // 聖地の登場がライブ履歴の公演（liveId）につながっていれば、その会場は別の名前で登録済み
  const linkedLiveIds = new Set(appearances.map((item) => item?.liveId).filter(Boolean));
  // 「（初日）」「（全3公演）」のような括弧の中は会場名ではないので、括弧の中の鍵は3文字以上の名前らしいものだけ使う
  const spotKeys = spots.flatMap((spot) => [...venueKeys(spot.name), ...venueKeys(spot.localName)]).filter((key) => key.length >= 3);
  const known = (name) => {
    const keys = venueKeys(name).filter((key, index) => index === 0 || (key.length >= 3 && !/公演|初日|ファイナル|昼|夜|日目|day/i.test(key)));
    if (keys.length === 0) return true;
    return keys.some((key) => spotKeys.some((spotKey) => spotKey.includes(key) || key.includes(spotKey)));
  };
  const found = new Map();
  const add = (name, date, title, urls) => {
    if (!name || known(name)) return;
    const key = venueKey(name);
    const row = found.get(key) ?? { id: `seichi-auto-venue-${key}`, kind: "live-venue", title: name, date, events: [], evidence: [] };
    row.events.push(title);
    urls.filter(Boolean).forEach((url) => row.evidence.length < 3 && !row.evidence.some((item) => item.url === url) && row.evidence.push({ label: title, url }));
    if (date && (!row.date || date < row.date)) row.date = date;
    found.set(key, row);
  };
  liveEvents.filter((event) => !linkedLiveIds.has(event.id)).forEach((event) => (event.venues ?? []).forEach((venue) => add(venue?.name, venue?.date ?? event.startDate, event.title, event.sourceUrls ?? [])));
  setlistPerformances.forEach((show) => add(show.venue, show.date, show.title, (show.sources ?? []).map((source) => source.url)));
  return [...found.values()];
}

// 3) 公式 SCHEDULE のライブ・イベント（カレンダーのデータ）。テレビの音楽番組・配信・バーチャルは除く
const SCHEDULE_NOT_PLACE = /TBS|テレビ|TV|NHK|系「|放送|配信|オンライン|Virtual|バーチャル|ラジオ|生放送|特番/i;

export function findScheduleCandidates({ calendarData, appearances = [], liveEvents = [], spots = [], today, pastDays = 60, futureDays = 400 }) {
  // 同じ日の登場があり、その場所の名前が題に入っていれば登録済み（題の書き方が違っても重ねない）
  const spotNameById = new Map(spots.map((spot) => [spot.spotId, venueKeys(spot.name).filter((key) => key.length >= 4)]));
  const registeredOnDate = (event) =>
    appearances.some((item) => event.d.includes(item?.date) && (spotNameById.get(item.spotId) ?? []).some((key) => normalize(event.t).includes(key)));
  const events = Array.isArray(calendarData?.events) ? calendarData.events : [];
  const { scheduleIds } = linkedSeichiRefs(appearances);
  liveEvents.forEach((event) => (event.sourceUrls ?? []).forEach((url) => scheduleIdOf(url) && scheduleIds.add(scheduleIdOf(url))));
  const appearanceTitles = appearances.map((item) => normalize(item.title)).filter(Boolean);
  const from = shiftDate(today, -pastDays);
  const to = shiftDate(today, futureDays);
  return events
    .filter((event) => event && (event.k === "live" || event.k === "meet") && Array.isArray(event.d) && event.d.length)
    .filter((event) => event.d[event.d.length - 1] >= from && event.d[0] <= to)
    .filter((event) => !SCHEDULE_NOT_PLACE.test(String(event.t ?? "")) && !scheduleIds.has(String(event.s)) && !registeredOnDate(event))
    .filter((event) => {
      // 題の「」の中（公演名）が聖地の登場の題に入っていれば登録済み
      const name = normalize(/「([^」]+)」/.exec(String(event.t ?? ""))?.[1] ?? event.t);
      return !(name.length >= 4 && appearanceTitles.some((title) => title.includes(name)));
    })
    .map((event) => ({
      id: `seichi-auto-schedule-${event.s}`,
      kind: "live-schedule",
      title: String(event.t ?? ""),
      date: event.d[0],
      memberIds: Array.isArray(event.m) ? event.m : [],
      evidence: [{ label: "＝LOVE 公式 SCHEDULE", url: `https://equal-love.jp/schedule/detail/${event.s}` }],
    }));
}

// 4) 公式 YouTube のロケらしい動画。言葉は「出かけた先」を表すものだけ（自宅・楽屋の言葉は入れない）
export const SEICHI_YOUTUBE_PLACE_WORDS = Object.freeze([
  "ロケ", "旅", "散歩", "巡り", "めぐり", "遠足", "観光", "聖地", "行ってみた", "行ってきた", "行きました", "訪問",
  "体験", "食べ歩き", "VLOG", "Vlog", "ドライブ", "遊園地", "水族館", "動物園", "温泉", "キャンプ", "アウトレット",
  "東京プレミアムツアー", "in 台湾", "in 韓国",
]);
// 出かけた先ではないもの（ライブの映像・告知・スタジオの企画）
const YOUTUBE_NOT_PLACE = /LIVE\s*full|ライブ映像|from\s|Dance|MV|ツアー\s*@|ツアーファイナル|映像商品|スタジオ|ゲーム実況|開封/i;

export function youtubePlaceWordsOf(title) {
  const text = String(title ?? "").normalize("NFKC");
  if (YOUTUBE_NOT_PLACE.test(text)) return [];
  return SEICHI_YOUTUBE_PLACE_WORDS.filter((word) => text.toLowerCase().includes(word.normalize("NFKC").toLowerCase()));
}

export function findYoutubeCandidates({ videos = [], appearances = [] }) {
  const { videoIds } = linkedSeichiRefs(appearances);
  const seen = new Set();
  return videos
    .filter((video) => video?.id && !videoIds.has(video.id) && !seen.has(video.id) && seen.add(video.id))
    .map((video) => ({ video, words: youtubePlaceWordsOf(video.title) }))
    .filter(({ words }) => words.length > 0)
    .map(({ video, words }) => ({
      id: `seichi-auto-youtube-${video.id}`,
      kind: "youtube",
      title: video.title,
      date: String(video.publishedAt ?? "").slice(0, 10) || null,
      words,
      memberIds: Array.isArray(video.memberIds) ? video.memberIds : [],
      evidence: [{ label: "公式 YouTube の動画", url: `https://www.youtube.com/watch?v=${video.id}` }],
    }));
}

// 5) 登録済みの場所の見直し：閉館・移転・名前が変わった印がある／最後に確かめてから recheckDays 日より前
// 【v461】閉館などの印のある場所は、確かめてから stateRecheckDays 日（既定 90 日）を過ぎたときだけ出す
//   （前は毎日 14 件が並び、本当に見直しが要るものが埋もれた。休館中・名前の変更は変わりうるので、数か月ごとに見れば足りる）
export function findRecheckCandidates({ spots = [], today, recheckDays = 180, stateRecheckDays = 90 }) {
  return spots
    .map((spot) => {
      const reasons = [];
      const age = spot.lastChecked ? daysBetween(spot.lastChecked, today) : null;
      const stateDue = age === null || age > stateRecheckDays;
      if (spot.closed && stateDue) reasons.push(`閉館・移転などの印（closed: ${spot.closed}）`);
      if (spot.facilityState && stateDue) reasons.push(`施設の今の状態の印（facilityState）`);
      if (age === null) reasons.push("最後に確かめた日が無い");
      else if (age > recheckDays) reasons.push(`最後に確かめてから ${age} 日`);
      return { spot, reasons };
    })
    .filter(({ reasons }) => reasons.length > 0)
    .map(({ spot, reasons }) => ({
      id: `seichi-auto-recheck-${spot.spotId}`,
      kind: "recheck",
      title: spot.name,
      date: spot.lastChecked ?? null,
      spotId: spot.spotId,
      reasons,
      evidence: (spot.sources ?? []).filter((source) => source?.url).slice(0, 2).map((source) => ({ label: source.label ?? "情報源", url: source.url })),
    }));
}

// 6)【v461】題に「（…予定）」とある登場で、その日（終わりの日）を過ぎたもの。日の分かる登場だけ（年・月だけのものは見ない）
//   括弧の中の「予定」だけを見る（動画の題の「爆買い予定」などはデータの書き方ではないので見ない）。種類は予定を書く登場だけ
const PLANNED_TITLE = /[（(][^）)]*予定[^）)]*[）)]/;
const PLANNED_KINDS = new Set(["live", "event", "collab", "exhibition", "tv", "radio"]);
export function findPastScheduleCandidates({ appearances = [], spots = [], liveEvents = [], today }) {
  const nameById = new Map(spots.map((spot) => [spot.spotId, spot.name]));
  // 最終日は、登場の endDate か、つながるライブ（liveId）の endDate（画面の js/seichiScreen.js と同じ考え方。2日公演の1日目で出さない）
  const liveEndById = new Map(liveEvents.map((event) => [event.id, event.endDate ?? null]));
  return appearances
    .filter((item) => PLANNED_KINDS.has(item?.kind) && PLANNED_TITLE.test(String(item?.title ?? "")) && (item.datePrecision ?? "day") === "day")
    .map((item) => ({ item, last: [item.endDate, liveEndById.get(item.liveId), item.date].find((value) => /^\d{4}-\d{2}-\d{2}$/.test(value ?? "")) ?? null }))
    .filter(({ last }) => typeof last === "string" && /^\d{4}-\d{2}-\d{2}$/.test(last) && last < today)
    .map(({ item, last }) => ({
      id: `seichi-auto-past-${item.appearanceId}`,
      kind: "past-schedule",
      title: `${nameById.get(item.spotId) ?? item.spotId}：${item.title}`,
      date: last,
      spotId: item.spotId,
      appearanceId: item.appearanceId,
      reasons: [`${last} を過ぎた（題に「予定」がある）`],
      evidence: [item.url, ...(item.sources ?? []).map((source) => source?.url)].filter(Boolean).filter((url, index, list) => list.indexOf(url) === index).slice(0, 2).map((url) => ({ label: "登場の情報源", url })),
    }));
}

// 7)【v461】人が書いた見直しの控え：{ id, title, from（この日から出す）, url, note }。from の日を過ぎたものだけ出す
// 【v463 seichi11】words（省略可）：公式の最新情報・公式 SCHEDULE の題にこの言葉があれば、from の日より前でも出す（「発表されたら候補に出す」）。
//   例：カラフルタウン岐阜のコラボの詳細（12/25 以降に発表の予定）。同じ実行ですでに取ったデータの題を見るだけ（外へは行かない）。
//   見つかったお知らせ・予定は根拠のリンクに足し、announced: true にする（Summary の見出しで分かるように）
const watchNormalize = (text) => String(text ?? "").normalize("NFKC").replace(/[\s　]/g, "").toLowerCase();
export function watchAnnouncementsOf(words, { newsData = null, calendarData = null } = {}) {
  const keys = (Array.isArray(words) ? words : []).filter((word) => typeof word === "string" && word.trim().length >= 2).map(watchNormalize);
  if (keys.length === 0) return [];
  const hit = (title) => keys.some((key) => watchNormalize(title).includes(key));
  const news = (Array.isArray(newsData?.items) ? newsData.items : [])
    .filter((item) => typeof item?.title === "string" && typeof item?.url === "string" && hit(item.title))
    .map((item) => ({ label: `＝LOVE 公式 NEWS（${item.publishedOn ?? "日付なし"}）`, title: item.title, url: item.url }));
  const schedule = (Array.isArray(calendarData?.events) ? calendarData.events : [])
    .filter((event) => event && typeof event.t === "string" && event.s !== undefined && hit(event.t))
    .map((event) => ({ label: `＝LOVE 公式 SCHEDULE（${Array.isArray(event.d) ? event.d[0] : "日付なし"}）`, title: event.t, url: `https://equal-love.jp/schedule/detail/${event.s}` }));
  // 同じ URL は1回だけ
  return [...news, ...schedule].filter((item, index, list) => /^https:\/\//.test(item.url) && list.findIndex((other) => other.url === item.url) === index);
}
export function findWatchCandidates({ watch = null, today, newsData = null, calendarData = null }) {
  const rows = Array.isArray(watch?.items) ? watch.items : Array.isArray(watch) ? watch : [];
  return rows
    .filter((row) => typeof row?.id === "string" && row.id.startsWith("seichi-watch-") && typeof row.from === "string")
    .flatMap((row) => {
      const announced = watchAnnouncementsOf(row.words, { newsData, calendarData });
      if (row.from > today && announced.length === 0) return [];
      return [{
        id: row.id,
        kind: "watch",
        title: String(row.title ?? row.id),
        date: row.from,
        announced: announced.length > 0,
        reasons: [
          ...(announced.length ? [`発表らしいお知らせ・予定が見つかった（${announced.length}件。題に「${row.words.join("」「")}」）`] : []),
          ...(row.note ? [String(row.note)] : []),
        ],
        evidence: [
          ...announced.slice(0, 3).map((item) => ({ label: item.label, url: item.url })),
          ...(Array.isArray(row.urls) ? row.urls : [row.url]).filter((url) => typeof url === "string" && /^https:\/\//.test(url)).map((url) => ({ label: "見直す先", url })),
        ],
      }];
    });
}

// 8)【v461】データの点検：addedOn・addedIn の無い場所・登場（1件の候補にまとめる。古いデータは git の履歴で全部埋めてある）
export function findDataCandidates({ spots = [], appearances = [] }) {
  const missingSpots = spots.filter((spot) => !spot.addedOn || !spot.addedIn).map((spot) => spot.spotId);
  const missingAppearances = appearances.filter((item) => !item.addedOn || !item.addedIn).map((item) => item.appearanceId);
  if (missingSpots.length + missingAppearances.length === 0) return [];
  return [{
    id: `seichi-auto-data-added-${missingSpots.length}-${missingAppearances.length}`,
    kind: "data",
    title: `追加日（addedOn・addedIn）の無い場所 ${missingSpots.length} か所・登場 ${missingAppearances.length} 件`,
    date: null,
    reasons: [...missingSpots.slice(0, 5), ...missingAppearances.slice(0, 5)],
    evidence: [],
  }];
}

// 最近の追加（候補ではなく、まとめの1行に出す数）：いちばん新しい addedIn の版と、その版の場所・登場の数
export function recentAdditionsInfo({ spots = [], appearances = [] }) {
  const number = (version) => Number(String(version ?? "").replace(/^v/, "")) || 0;
  const latest = [...spots, ...appearances].map((item) => item.addedIn).filter(Boolean).sort((a, b) => number(b) - number(a))[0] ?? null;
  if (!latest) return null;
  const inLatest = (item) => item.addedIn === latest;
  const dates = [...spots, ...appearances].filter(inLatest).map((item) => item.addedOn).filter(Boolean).sort();
  return { version: latest, addedOn: dates.at(-1) ?? null, spots: spots.filter(inLatest).length, appearances: appearances.filter(inLatest).length };
}

// 施設のリンクの見直しの結果の強さ（v461：前回の 18 件は、ほとんどが取得の拒否・一時的な失敗・ドメインの設定の壊れで、閉店は 0 件だった）
//   strong … 404・410（ページが無い）・ドメインが無い（ENOTFOUND）→ 人が施設・地図で営業を確かめる
//   weak   … 403・429（機械の取得を拒否）・5xx・通信エラー → ブラウザで開けることが多い。閉店の印にしない
export function linkSignalOf(status) {
  if (status === 404 || status === 410 || status === "ENOTFOUND") return "strong";
  return "weak";
}

// 施設のリンクの見直しに使う URL（施設・公式の情報源だけ。SNS・動画・＝LOVE 公式・百科事典は除く）
// 【v460 の初回の結果から】ファンのブログ・報道・カード会社の紹介ページも施設のページではないので外す（種類の無い古い情報源に混ざっていた）
const LINK_CHECK_SKIP = /equal-love\.jp|youtube\.com|youtu\.be|x\.com|twitter\.com|instagram\.com|tiktok\.com|wikipedia\.org|wikimedia\.org|datazoo\.jp|archive\.org|blog\.jp|ameblo\.jp|hatenablog|livedoor|mantan-web\.jp|natalie\.mu|oricon\.co\.jp|news\.yahoo|eposcard/i;
export function facilityLinksOf(spots = []) {
  return spots.flatMap((spot) =>
    (spot.sources ?? [])
      .filter((source) => source?.url && /^https?:\/\//.test(source.url) && !LINK_CHECK_SKIP.test(source.url) && (source.kind === "facility" || source.kind === "official" || !source.kind))
      .slice(0, 1)
      .map((source) => ({ spotId: spot.spotId, name: spot.name, url: source.url, label: source.label ?? "" })),
  );
}

// 人の判断（data/review/decisions.json の形でも、{ id, decision } の配列でもよい）で外す候補の id
// 聖地の判断は tools/seichi/candidate-decisions.json に書く（確認待ちの管理の decisions.json とは分ける。配列で複数を渡せる）
function decidedIds(decisions) {
  const list = Array.isArray(decisions) && decisions.some((item) => item && Array.isArray(item.decisions)) ? decisions : [decisions];
  const rows = list.flatMap((item) => (Array.isArray(item) ? item : Array.isArray(item?.decisions) ? item.decisions : []));
  return new Set(rows.map((row) => row?.id ?? row?.key).filter((id) => typeof id === "string" && id.startsWith("seichi-")));
}

// まとめて作る。fixed：{ songs, mvLedger, liveEvents, setlistPerformances, spots, appearances }（アプリの固定データ。読むだけ）
export function buildSeichiAutoCandidates({ newsData = null, calendarData = null, youtubeData = null, fixed = {}, decisions = null, watch = null, today, recheckDays = 180, missingInputs = [] }) {
  const { songs = [], mvLedger = [], liveEvents = [], setlistPerformances = [], spots = [], appearances = [] } = fixed;
  const officialVideos = Array.isArray(youtubeData?.officialChannel?.videos) ? youtubeData.officialChannel.videos : [];
  const allVideos = [...officialVideos, ...(Array.isArray(youtubeData?.videos) ? youtubeData.videos : [])];
  const groups = {
    mv: findMvCandidates({ videos: officialVideos, songs, mvLedger, appearances }),
    "live-venue": findVenueCandidates({ liveEvents, setlistPerformances, spots, appearances }),
    "live-schedule": calendarData ? findScheduleCandidates({ calendarData, appearances, liveEvents, spots, today }) : [],
    youtube: youtubeData ? findYoutubeCandidates({ videos: allVideos, appearances }) : [],
    "news-place": newsData
      ? buildSnsPlaceCandidates({ newsData, appearances, decisions, today }).candidates.map((item) => ({
          id: item.id,
          kind: "news-place",
          title: item.title,
          date: item.publishedOn,
          words: item.words,
          memberIds: item.memberIds,
          evidence: [{ label: "＝LOVE 公式 NEWS", url: item.url }],
        }))
      : [],
    recheck: findRecheckCandidates({ spots, today, recheckDays }),
    "past-schedule": findPastScheduleCandidates({ appearances, spots, liveEvents, today }),
    watch: findWatchCandidates({ watch, today, newsData, calendarData }),
    data: findDataCandidates({ spots, appearances }),
  };
  const decided = decidedIds(decisions);
  const candidates = Object.entries(groups).flatMap(([kind, rows]) =>
    rows
      .filter((row) => !decided.has(row.id))
      .map((row) => ({ ...row, label: SEICHI_AUTO_KIND_LABELS[kind], review: "pending", todo: SEICHI_AUTO_TODO[kind] })),
  );
  const counts = Object.fromEntries(Object.keys(groups).map((kind) => [kind, candidates.filter((row) => row.kind === kind).length]));
  return {
    schema: SEICHI_AUTO_CANDIDATES_SCHEMA,
    generatedOn: today,
    note: SEICHI_AUTO_CANDIDATE_NOTE,
    inputs: {
      newsFetchedAt: newsData?.fetchedAt ?? null,
      calendarFetchedAt: calendarData?.fetchedAt ?? null,
      youtubeFetchedAt: youtubeData?.fetchedAt ?? null,
      spots: spots.length,
      appearances: appearances.length,
      // 【v461】渡されなかった・読めなかった入力（0件と取り違えないため。まとめに「入力なし」と出す）
      missing: [...missingInputs],
    },
    recent: recentAdditionsInfo({ spots, appearances }),
    counts,
    skippedByDecision: Object.values(groups).flat().filter((row) => decided.has(row.id)).length,
    candidates,
  };
}

// 人が読む一覧（Markdown）。recheck は件数が多いので先頭の数件だけ
export function describeSeichiAutoCandidates(result, { recheckLimit = 15, maxPerKind = 30 } = {}) {
  const lines = [`## 聖地の確認待ちの候補（${result.generatedOn}・未確認・聖地のデータには入れていない）`, ""];
  lines.push(`入力：最新情報 ${result.inputs.newsFetchedAt ?? "なし"}／SCHEDULE ${result.inputs.calendarFetchedAt ?? "なし"}／YouTube ${result.inputs.youtubeFetchedAt ?? "なし"}／聖地 ${result.inputs.spots} か所・登場 ${result.inputs.appearances} 件`, "");
  // 【v461】入力が無いときは「0件」ではなく「調べていない」と分かるように
  if ((result.inputs.missing ?? []).length > 0) lines.push(`読めなかった入力（その種類の候補は調べていない）：${result.inputs.missing.join("・")}`, "");
  if (result.recent) lines.push(`最近の追加（データ）：${result.recent.version}（${result.recent.addedOn ?? "日付なし"}）場所 ${result.recent.spots} か所・登場 ${result.recent.appearances} 件`, "");
  for (const [kind, label] of Object.entries(SEICHI_AUTO_KIND_LABELS)) {
    const rows = result.candidates.filter((row) => row.kind === kind);
    lines.push(`### ${label}：${rows.length}件`, `人がすること：${SEICHI_AUTO_TODO[kind]}`, "");
    const limit = kind === "recheck" ? Math.min(recheckLimit, maxPerKind) : maxPerKind;
    rows.slice(0, limit).forEach((row) => {
      const extra = row.reasons ? `（${row.reasons.join("・")}）` : row.words ? `［${row.words.join("・")}］` : "";
      lines.push(`- ${row.date ?? "日付なし"} ${row.title}${extra}`);
      row.evidence.forEach((item) => lines.push(`  - 根拠：${item.label} ${item.url}`));
    });
    if (rows.length > limit) lines.push(`- …ほか ${rows.length - limit} 件（JSON に全部）`);
    lines.push("");
  }
  return `${lines.join("\n")}\n`;
}

// 手元で動かすとき（Node だけ）
const isNode = typeof process !== "undefined" && Boolean(process.versions?.node);
const isMain = isNode && (await import("node:url")).pathToFileURL(process.argv[1] ?? "").href === import.meta.url;
if (isMain) {
  const { readFile, writeFile } = await import("node:fs/promises");
  const { existsSync } = await import("node:fs");
  const path = await import("node:path");
  const { fileURLToPath } = await import("node:url");
  const repoRoot = fileURLToPath(new URL("../../", import.meta.url));
  const arg = (name) => {
    const index = process.argv.indexOf(name);
    return index >= 0 ? process.argv[index + 1] : null;
  };
  // 【v461】読めない入力（無い・壊れた JSON）は null にして、名前を missing に残す（手順を止めない）
  const missingInputs = [];
  const readJson = async (file, name = null) => {
    if (!file) {
      if (name) missingInputs.push(`${name}（渡されていない）`);
      return null;
    }
    if (!existsSync(file)) {
      if (name) missingInputs.push(`${name}（ファイルが無い）`);
      return null;
    }
    try {
      return JSON.parse(await readFile(file, "utf8"));
    } catch {
      if (name) missingInputs.push(`${name}（JSON が読めない）`);
      return null;
    }
  };
  const repo = (relative) => new URL(`../../${relative}`, import.meta.url).href;
  const [{ SONGS }, { SEICHI_MV_LEDGER }, { LIVE_EVENTS }, { SETLIST_PERFORMANCES }, { SEICHI_SPOTS }, { SEICHI_APPEARANCES }] = await Promise.all([
    import(repo("js/data/songs.js")),
    import(repo("js/data/seichiMvLedger.js")),
    import(repo("js/data/liveHistory.js")),
    import(repo("js/data/setlists.js")),
    import(repo("js/data/seichiSpots.js")),
    import(repo("js/data/seichiAppearances.js")),
  ]);
  const today = arg("--today") ?? new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const result = buildSeichiAutoCandidates({
    newsData: await readJson(arg("--news-file"), "最新情報"),
    calendarData: await readJson(arg("--calendar-file"), "SCHEDULE"),
    youtubeData: await readJson(arg("--youtube-file"), "YouTube"),
    watch: await readJson(arg("--watch") ?? path.join(repoRoot, "tools", "seichi", "candidate-watch.json")),
    missingInputs,
    decisions: [await readJson(arg("--decisions")), await readJson(arg("--seichi-decisions") ?? path.join(repoRoot, "tools", "seichi", "candidate-decisions.json"))].filter(Boolean),
    fixed: { songs: SONGS, mvLedger: SEICHI_MV_LEDGER, liveEvents: LIVE_EVENTS, setlistPerformances: SETLIST_PERFORMANCES, spots: SEICHI_SPOTS, appearances: SEICHI_APPEARANCES },
    today,
    recheckDays: Number(arg("--recheck-days") ?? 180),
  });

  // 施設のリンクの見直し（明示したときだけ・1件ずつ間をあけて・結果は「疑い」として足すだけ）
  const linkLimit = Number(arg("--check-links") ?? 0);
  if (linkLimit > 0) {
    const links = facilityLinksOf(SEICHI_SPOTS).slice(0, linkLimit);
    for (const link of links) {
      let status = null;
      // 【v461】通信エラーは 5 秒あけて1回だけ取り直す（前回、一時的な失敗が多かった）。名乗り（User-Agent）は変えない（取得の拒否を回り込まない）
      for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
          const response = await fetch(link.url, { method: "GET", redirect: "follow", headers: { "User-Agent": "seichi-link-check (manual)" }, signal: AbortSignal.timeout(15000) });
          status = response.status;
          break;
        } catch (error) {
          // Node の取得は、証明書の形などで普通のブラウザ・curl なら開けるページでも失敗することがある（v460 の初回：15 件中 6 件は curl で開けた）
          const code = error?.cause?.code ?? error?.code ?? "";
          status = code === "ENOTFOUND" ? "ENOTFOUND" : `通信エラー（${code || error?.name || "error"}。ブラウザで開けることもある）`;
          if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 5000));
        }
      }
      if (typeof status !== "number" || status >= 400) {
        const signal = linkSignalOf(status);
        result.candidates.push({
          id: `seichi-auto-link-${link.spotId}`,
          kind: "recheck",
          label: SEICHI_AUTO_KIND_LABELS.recheck,
          title: link.name,
          date: null,
          spotId: link.spotId,
          reasons: [`施設のページが開けない（${status === "ENOTFOUND" ? "ドメインが引けない" : status}）。${signal === "strong" ? "ページが無い：営業を施設・地図で確かめる" : "取得の拒否・一時的な失敗のことが多い"}。閉店・移転とは限らない`],
          signal,
          evidence: [{ label: link.label || "施設のページ", url: link.url }],
          review: "pending",
          todo: SEICHI_AUTO_TODO.recheck,
        });
      }
      await new Promise((resolve) => setTimeout(resolve, 1500));
    }
    result.linkCheck = { checked: links.length, checkedOn: today };
    result.counts.recheck = result.candidates.filter((row) => row.kind === "recheck").length;
  }

  // 書き出し先は js/ の外だけ（聖地のデータに混ざらないように）
  const guard = (file) => {
    const relative = file ? path.relative(repoRoot, path.resolve(file)) : "";
    if (file && /^js([\\/]|$)/.test(relative)) throw new Error("候補を js/ の下に書き出さない");
    return file;
  };
  const out = guard(arg("--out"));
  const markdown = guard(arg("--markdown"));
  if (out) await writeFile(out, `${JSON.stringify(result, null, 2)}\n`, "utf8");
  const maxPerKind = Number(arg("--max-per-kind") ?? 30);
  if (markdown) await writeFile(markdown, describeSeichiAutoCandidates(result, { maxPerKind }), "utf8");
  console.log(`聖地の確認待ちの候補 ${result.candidates.length}件：` + Object.entries(result.counts).map(([kind, count]) => `${SEICHI_AUTO_KIND_LABELS[kind]} ${count}`).join("／"));
  if (!out && !markdown) process.stdout.write(describeSeichiAutoCandidates(result, { maxPerKind }));
}

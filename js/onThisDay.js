// 「今日はイコラブの何の日？」の中心の計算（2026-12-23 v460 otd9・本人の依頼 4）。
//
// 【このファイルの役目】画面（DOM）とデータの読み込みを持たない、ただの計算だけ。テストと質問AI から同じ関数を使う。
//   データ（曲・作品・ライブ・MV・周年ヒストリー・年表・メンバー）から「出来事」を1件ずつ作るのは js/onThisDayData.js。
//   ここは、その出来事を「日付の種類」で分けて、同じ出来事をまとめ、月日で引けるようにする。
//
// 【決まり（本人の依頼 4 の「重視してください」を、そのまま形にした）】
// - 年・月・日がそろった日付（YYYY-MM-DD）だけを使う。月までの日付・仮の日付は使わない（作る側で外す）。
// - 日付の種類を分ける：発売日・配信開始日・公開日・開催日・発表日・放送日・記録の日・受賞日・卒業の日・出来事。
//   同じ日・同じ作品でも、種類が違えば別の出来事（例：MV の公開日と CD の発売日）。
// - 「予定」（まだ行われていない・行われたかをデータで確かめていない）は、過去の出来事に入れない。
//   今年の今日の予定としてだけ出す（「予定日を過ぎた」だけで、行われたと決めない）。
// - 延期・中止の印（status: postponed / cancelled）が付いたものは、過去の出来事に入れない。今日の予定では札を付ける。
// - 同じ出来事が別のデータにもあるときは1件にまとめる（まとめる鍵は「日付＋同じもの（作品・ライブ・メンバー）＋種類のまとまり」）。
// - 日本時間の月日で引く（端末の時計の地域には頼らない）。

// 日付の種類（画面の小さな札に出す名前）。key は質問AI・テストが使う（名前を変えても key は変えない）
export const OTD_KIND = {
  RELEASE: "release", // CD・映像作品の発売日
  DIGITAL: "digital", // 配信限定の曲の配信開始日
  PUBLISH: "publish", // MV・映画などの公開日
  HELD: "held", // ライブ・公演・イベントの開催日
  ANNOUNCE: "announce", // 発表日（開催の発表・決定・卒業の発表など）
  BROADCAST: "broadcast", // テレビ・ラジオ・配信番組の放送日・開始日
  RECORD: "record", // 再生回数・売上などの記録の日（公式・報道でその日と分かるもの）
  AWARD: "award", // 受賞の日
  GRADUATION: "graduation", // メンバーの卒業の日
  OTHER: "other", // そのほかの出来事（チャンネル開設など）
};

export const OTD_KIND_LABELS = {
  [OTD_KIND.RELEASE]: "発売日",
  [OTD_KIND.DIGITAL]: "配信開始日",
  [OTD_KIND.PUBLISH]: "公開日",
  [OTD_KIND.HELD]: "開催日",
  [OTD_KIND.ANNOUNCE]: "発表日",
  [OTD_KIND.BROADCAST]: "放送日",
  [OTD_KIND.RECORD]: "記録の日",
  [OTD_KIND.AWARD]: "受賞の日",
  [OTD_KIND.GRADUATION]: "卒業の日",
  [OTD_KIND.OTHER]: "出来事",
};

// 同じ出来事かを見るときの「種類のまとまり」。発売と配信、開催と卒業（卒業コンサート）は同じまとまりにする。
// 発表と開催は混ぜない（例：公演の最終日に次の公演の開催を発表した日は、別々の2件）。
const KIND_GROUP = {
  [OTD_KIND.RELEASE]: "release",
  [OTD_KIND.DIGITAL]: "release",
  [OTD_KIND.PUBLISH]: "publish",
  [OTD_KIND.HELD]: "held",
  [OTD_KIND.GRADUATION]: "held",
  [OTD_KIND.ANNOUNCE]: "announce",
  [OTD_KIND.BROADCAST]: "broadcast",
  [OTD_KIND.RECORD]: "record",
  [OTD_KIND.AWARD]: "award",
  [OTD_KIND.OTHER]: "other",
};

// 出来事の状態。done＝行われた（データで確かめた）／planned＝予定（まだ・または確かめていない）／postponed・cancelled
export const OTD_STATUS = {
  DONE: "done",
  PLANNED: "planned",
  POSTPONED: "postponed",
  CANCELLED: "cancelled",
};

// どの元データから来たか（数えるとき・まとめたときの出典の名前）
export const OTD_SOURCE_LABELS = {
  songs: "曲・作品（songs.js）",
  cdBonus: "映像作品（cdBonus.js）",
  liveHistory: "ライブ履歴（liveHistory.js）",
  liveVideo: "ライブの映像作品（liveHistory.js の videoReleaseDate）",
  mvLedger: "MV の公開日（seichiMvLedger.js）",
  anniversary: "＝LOVEの歩み（anniversaryHistory.js）",
  historyEvents: "年表（historyEvents.js）",
  members: "メンバーの卒業（members.js）",
  soloConcerts: "メンバーのソロ公演（memberActivities.js）",
  mvMilestones: "MV 再生の節目の公式発表（mvMilestones.js）",
  tvMilestones: "音楽番組の初出演（tvAppearances.js の milestone）",
  setlists: "フェス・公演の出演（setlists.js。ライブ履歴に無い公演）",
};

// まとめたときに、題をどのデータから採るか（小さいほど優先）。周年ヒストリーの題は、出来事の意味が分かる言い方なので先に採る。
// 【v461 otd10】MV 再生の節目は「公式が発表した日」なので、周年ヒストリーの「突破」と同じ日にまとまったときも、発表の言い方（題・発表日）を先に採る
const TITLE_PRIORITY = ["mvMilestones", "anniversary", "liveHistory", "soloConcerts", "setlists", "songs", "cdBonus", "liveVideo", "mvLedger", "tvMilestones", "members", "historyEvents"];
// 日付の種類は、形の決まったデータ（曲・ライブ・MV・メンバー）から採る（周年ヒストリーの種類は題からの推定なので後）
const KIND_PRIORITY = ["mvMilestones", "songs", "cdBonus", "liveVideo", "mvLedger", "liveHistory", "soloConcerts", "setlists", "tvMilestones", "members", "anniversary", "historyEvents"];

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

// 年・月・日がそろった、暦にある日付か（"2023-02-29" のような無い日は false）
export function isExactDate(value) {
  const match = ISO_DATE.exec(String(value ?? ""));
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  if (month < 1 || month > 12 || day < 1) return false;
  return day <= daysInMonth(year, month);
}

export function isLeapYear(year) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function daysInMonth(year, month) {
  return [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
}

const pad2 = (value) => String(value).padStart(2, "0");

// 日本時間の年・月・日（端末の地域の設定に関係なく、UTC に9時間足して読む。日本は夏時間が無いので常に +9）
export function jstDateParts(now = new Date()) {
  const shifted = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth() + 1;
  const day = shifted.getUTCDate();
  return { year, month, day, iso: `${year}-${pad2(month)}-${pad2(day)}`, md: `${pad2(month)}-${pad2(day)}` };
}

// 出来事の状態を、元データの書き方から決める（小さな手元の判定。auto9 係の js/releaseStatus.js には頼らない。
// 同じ考え方の共通部品ができたら、取りまとめ役がそちらへ寄せる：NOTES「ほかの係へ」）。
//   status の値：held・done → 行われた／announced・scheduled・upcoming → 予定／postponed・延期 → 延期／cancelled・中止 → 中止
export function normalizeOtdStatus(rawStatus, { planned = false } = {}) {
  const value = String(rawStatus ?? "").toLowerCase();
  if (value === "cancelled" || value === "canceled" || value === "中止") return OTD_STATUS.CANCELLED;
  if (value === "postponed" || value === "延期") return OTD_STATUS.POSTPONED;
  if (planned || value === "announced" || value === "scheduled" || value === "upcoming" || value === "planned") return OTD_STATUS.PLANNED;
  return OTD_STATUS.DONE;
}

// 出来事を1件作る（作る側の書き方をそろえる）。日付が年月日そろっていないものは null（使わない）
// refs（v461 otd10）：関係する曲・ライブ（{ songIds: [...], liveIds: [...] }）。シートの小さな入口（曲・公式動画・ライブの記録）に使う
// videoId（v466 mvx13）：MV の公開日の出来事だけ、その公式 MV の動画 ID（シートのサムネイルと、図鑑のその MV への入口に使う）
export function makeOtdEvent({ source, sourceId, date, kind, title, detail = null, status = OTD_STATUS.DONE, target = null, keys = [], highlight = false, note = null, refs = null, videoId = null }) {
  if (!isExactDate(date) || !OTD_KIND_LABELS[kind] || !title) return null;
  return {
    id: `${source}:${sourceId}:${date}:${kind}`,
    date,
    year: Number(date.slice(0, 4)),
    md: date.slice(5),
    kind,
    kindLabel: OTD_KIND_LABELS[kind],
    detail, // 種類の後ろに添える短い言葉（例：「ツアー初日」）
    title: String(title),
    status,
    target, // 押したときの行き先（main.js の openSearchTarget の形）
    highlight: Boolean(highlight),
    note, // まとめた別のデータの言い方（題と違うときだけ）
    refs: normalizeRefs(refs),
    videoId: typeof videoId === "string" && videoId ? videoId : null,
    sources: [source],
    sourceIds: [`${source}:${sourceId}`],
    // まとめる鍵：「日付｜種類のまとまり｜同じもの」。"any:" で始まる鍵は種類を問わない
    // （周年ヒストリーが「年表のこの出来事と同じ」と名指ししているときだけ使う）
    mergeKeys: keys.filter(Boolean).map((key) => (key.startsWith("any:") ? `${date}|${key}` : `${date}|${KIND_GROUP[kind]}|${key}`)),
  };
}

// 関係する曲・ライブの id（重なりを除き、空の値を外す）
function normalizeRefs(refs) {
  const uniq = (list) => [...new Set((list ?? []).filter((value) => typeof value === "string" && value))];
  return { songIds: uniq(refs?.songIds), liveIds: uniq(refs?.liveIds) };
}

// 同じ出来事をまとめる。鍵が1つでも同じなら同じ出来事（つながりをたどって、3つ以上のデータでも1件に）。
// 題・種類は優先の順に採り、出典はすべて残す。行き先は、優先の高いデータのものが無ければ次のデータのもの。
export function dedupeOtdEvents(events) {
  const list = events.filter(Boolean);
  const parent = list.map((_, index) => index);
  const find = (index) => {
    while (parent[index] !== index) {
      parent[index] = parent[parent[index]];
      index = parent[index];
    }
    return index;
  };
  const owner = new Map();
  list.forEach((event, index) => {
    event.mergeKeys.forEach((key) => {
      if (owner.has(key)) parent[find(index)] = find(owner.get(key));
      else owner.set(key, index);
    });
  });
  const groups = new Map();
  list.forEach((event, index) => {
    const root = find(index);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root).push(event);
  });
  const rank = (order, event) => {
    const position = order.indexOf(event.sources[0]);
    return position < 0 ? order.length : position;
  };
  return [...groups.values()].map((group) => {
    if (group.length === 1) return group[0];
    const byTitle = [...group].sort((a, b) => rank(TITLE_PRIORITY, a) - rank(TITLE_PRIORITY, b));
    const byKind = [...group].sort((a, b) => rank(KIND_PRIORITY, a) - rank(KIND_PRIORITY, b));
    const kindFrom = byKind[0];
    // 発売・配信は、作品の正しい名前（「17thシングル「…」発売」）を題にし、周年ヒストリーの言い方（売上の記録など）は添え書きへ
    const head = KIND_GROUP[kindFrom.kind] === "release" ? kindFrom : byTitle[0];
    const otherTitle = byKind.find((event) => event.title !== head.title)?.title ?? null;
    // 状態：どれか1つでも「行われた」と確かめていれば行われた。延期・中止はそのまま（混ぜない）
    const statuses = new Set(group.map((event) => event.status));
    const status = statuses.has(OTD_STATUS.CANCELLED) ? OTD_STATUS.CANCELLED : statuses.has(OTD_STATUS.POSTPONED) ? OTD_STATUS.POSTPONED : statuses.has(OTD_STATUS.DONE) ? OTD_STATUS.DONE : OTD_STATUS.PLANNED;
    return {
      ...head,
      kind: kindFrom.kind,
      kindLabel: kindFrom.kindLabel,
      detail: kindFrom.detail ?? head.detail,
      status,
      target: byKind.find((event) => event.target)?.target ?? head.target,
      highlight: group.some((event) => event.highlight),
      note: head.note ?? otherTitle,
      refs: normalizeRefs({ songIds: group.flatMap((event) => event.refs?.songIds ?? []), liveIds: group.flatMap((event) => event.refs?.liveIds ?? []) }),
      videoId: group.find((event) => event.videoId)?.videoId ?? null, // 【v466】まとめても MV の動画 ID は残す
      sources: [...new Set(group.flatMap((event) => event.sources))],
      sourceIds: group.flatMap((event) => event.sourceIds),
      mergeKeys: [...new Set(group.flatMap((event) => event.mergeKeys))],
    };
  });
}

// 月日（"MM-DD"）ごとの索引を作る。日付の古い順に並べる
export function buildOtdIndex(events) {
  const merged = dedupeOtdEvents(events);
  const byMonthDay = new Map();
  merged.forEach((event) => {
    if (!byMonthDay.has(event.md)) byMonthDay.set(event.md, []);
    byMonthDay.get(event.md).push(event);
  });
  byMonthDay.forEach((list) => list.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title)));
  return { events: merged, byMonthDay };
}

// 「N年前の今日」の言い方。2月29日の出来事を、うるう年でない年の2月28日に出すときは「N年前の2月29日」
// 【v460 otd9 レビュー #3】今日ではない日を見ているとき（dateLabel：「12月25日」）は「N年前の12月25日」（「今日」と言わない）
export function yearsAgoLabel(event, year, { leapShift = false, dateLabel = null } = {}) {
  const years = year - event.year;
  if (years <= 0) return dateLabel ? `今年の${dateLabel}` : "今日";
  if (leapShift) return `${years}年前の2月29日`;
  return dateLabel ? `${years}年前の${dateLabel}` : `${years}年前の今日`;
}

// その月日の出来事を引く。year（今の年。日本時間）より前の年の「行われた」出来事が past、今年の分が today。
//   today：今年のその日の出来事（予定・延期・中止も札つきで）。カレンダーの予定とは別に、アプリのデータにある分だけ。
//   past：去年まで（予定・延期・中止は入れない）。新しい年から順（「1年前」が先頭）。
//   うるう年でない年の2月28日は、2月29日の出来事も past に足す（印 leapShift）。2月29日そのものを引いたときは2月29日だけ。
//   todayMd（"MM-DD"。日本時間の今日）を渡すと、それと違う日を引いたときの言い方は「N年前の12月25日」になる（省略＝今日として言う）
//   【v461 otd10】todayYear（日本時間の今の年）を渡し、year がそれより前の年のとき（シートで去年の日を選んだとき）は、
//   year より後で今年までの「行われた」出来事を later に入れる（新しい年の出来事が、どこにも出なくなるのを防ぐ）
export function eventsOnDayFromIndex(index, month, day, { year, todayMd = null, todayYear = null } = {}) {
  const m = Number(month);
  const d = Number(day);
  if (!index || !Number.isInteger(m) || !Number.isInteger(d) || m < 1 || m > 12 || d < 1 || d > 31) return { month: m, day: d, year, today: [], past: [], later: [] };
  const md = `${pad2(m)}-${pad2(d)}`;
  const thisYear = Number.isInteger(year) ? year : jstDateParts().year;
  const dateLabel = todayMd && todayMd !== md ? `${m}月${d}日` : null;
  const pick = (key, leapShift) => (index.byMonthDay.get(key) ?? []).map((event) => ({ event, leapShift }));
  const rows = [...pick(md, false)];
  if (md === "02-28" && !isLeapYear(thisYear)) rows.push(...pick("02-29", true));
  const past = rows
    .filter(({ event }) => event.year < thisYear && event.status === OTD_STATUS.DONE)
    .map(({ event, leapShift }) => ({ ...event, yearsAgo: thisYear - event.year, yearsAgoLabel: yearsAgoLabel(event, thisYear, { leapShift, dateLabel }), leapShift }))
    .sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
  const today = rows
    .filter(({ event, leapShift }) => !leapShift && event.year === thisYear)
    .map(({ event }) => ({ ...event, yearsAgo: 0, yearsAgoLabel: dateLabel ? `今年の${dateLabel}` : "今日" }));
  const laterUntil = Number.isInteger(todayYear) ? todayYear : thisYear;
  const later = rows
    .filter(({ event }) => event.year > thisYear && event.year <= laterUntil && event.status === OTD_STATUS.DONE)
    .map(({ event, leapShift }) => {
      const years = event.year - thisYear;
      const when = leapShift ? "2月29日" : dateLabel ?? "今日";
      return { ...event, yearsAgo: -years, yearsAgoLabel: `${years}年後の${when}`, leapShift };
    })
    .sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
  return { month: m, day: d, year: thisYear, isToday: !dateLabel, today, past, later };
}

// ---- 【v461 otd10】シートで日付を選ぶ（年・月・日のそろった本当の日付で動かす） ----

// 日付を delta 日動かす（"2026-12-31" + 1 → "2027-01-01"。2月29日はうるう年にだけある）
export function shiftOtdDate(iso, delta) {
  if (!isExactDate(iso)) return null;
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + delta);
  return date.toISOString().slice(0, 10);
}

// 選べる日付の範囲：去年の1月1日〜来年の12月31日（日本時間の今年が基準）。
// 何の日は「月日」で引くので、3年分あれば、どの月日もうるう年の2月29日（範囲にうるう年があるとき）も選べる
export function otdDateRange(todayIso) {
  const year = Number(String(todayIso).slice(0, 4));
  return { min: `${year - 1}-01-01`, max: `${year + 1}-12-31` };
}

// 選んだ日付を範囲に収める（範囲の外・暦に無い日は null）
export function clampOtdDate(iso, todayIso) {
  if (!isExactDate(iso)) return null;
  const { min, max } = otdDateRange(todayIso);
  if (iso < min || iso > max) return null;
  return iso;
}

// 選んでいる日と今日の関係（「今日の予定」の見出し・札の言い方を、選んでいる日に合わせるため）
//   relation："today"｜"past"（今日より前）｜"future"（今日より後）
export function describeSelectedOtdDate(selectedIso, todayIso) {
  const [year, month, day] = String(selectedIso).split("-").map(Number);
  const relation = selectedIso === todayIso ? "today" : selectedIso < todayIso ? "past" : "future";
  const todayYear = Number(String(todayIso).slice(0, 4));
  const yearWord = year === todayYear ? "今年" : year === todayYear - 1 ? "去年" : year === todayYear + 1 ? "来年" : `${year}年`;
  const dateText = `${year}年${month}月${day}日`;
  const sectionTitle = relation === "today" ? "今日の予定" : relation === "future" ? `${dateText}（${yearWord}）の予定` : `${dateText}（${yearWord}）の出来事`;
  return { year, month, day, relation, yearWord, dateText, sectionTitle };
}

// 【v460 otd9 追加】今日の分（今年のその日の発売・公演・公開・放送）を、まだ行われたと言わない言い方にする。
// 「21stシングル「…」発売」→「21stシングル「…」の発売日」、「…の映像作品が発売」→「…の映像作品の発売日」、
// 題の終わりの「（開催予定）」などは外して「…の開催日」。放送は「…（放送日）」
const TODAY_HOME_KINDS = [OTD_KIND.RELEASE, OTD_KIND.DIGITAL, OTD_KIND.HELD, OTD_KIND.PUBLISH, OTD_KIND.BROADCAST];
export function todayTitleOf(event) {
  const base = String(event?.title ?? "")
    .replace(/（[^（）]*予定[^（）]*）$/, "")
    .replace(/\s*(が|を)?(発売|配信開始|公開|開催)$/, "")
    .trim();
  if (event?.kind === OTD_KIND.BROADCAST) return `${base}（${event.kindLabel}）`;
  const joiner = /[A-Za-z0-9]$/.test(base) ? " の" : "の"; // 「MV の公開日」（英字のあとは字を空ける）
  return `${base}${joiner}${event?.kindLabel ?? "日"}`;
}

// ホームに出す「今日」の1件：今年の今日の発売・公演・公開・放送で、延期・中止でないもの（予定でもよい：その日が来たことだけを言う）
export function pickTodayEvent(today) {
  return (today ?? []).find((event) => TODAY_HOME_KINDS.includes(event.kind) && (event.status === OTD_STATUS.PLANNED || event.status === OTD_STATUS.DONE)) ?? null;
}

// ホームに出す代表の1件。周年ヒストリーで大きな出来事の印（highlight）→ 種類（発売・開催・受賞を先に、発表は後）→
// 5年・10年などの区切りの年 → 古い出来事、の順で選ぶ（人気や数では選ばない）
const KIND_ORDER_FOR_HOME = [OTD_KIND.RELEASE, OTD_KIND.HELD, OTD_KIND.GRADUATION, OTD_KIND.AWARD, OTD_KIND.DIGITAL, OTD_KIND.PUBLISH, OTD_KIND.RECORD, OTD_KIND.BROADCAST, OTD_KIND.OTHER, OTD_KIND.ANNOUNCE];
export function pickRepresentativeEvent(past) {
  if (!past?.length) return null;
  const score = (event) => [event.highlight ? 0 : 1, KIND_ORDER_FOR_HOME.indexOf(event.kind), event.yearsAgo % 5 === 0 ? 0 : 1, event.year];
  return [...past].sort((a, b) => {
    const sa = score(a);
    const sb = score(b);
    for (let i = 0; i < sa.length; i += 1) if (sa[i] !== sb[i]) return sa[i] - sb[i];
    return a.title.localeCompare(b.title);
  })[0];
}

// 開発用の点検：366日のうち、過去の出来事（行われたもの）がある日の数と、元データごとの数
export function otdCoverage(index) {
  const days = new Set();
  const bySource = {};
  const byKind = {};
  index.events.forEach((event) => {
    if (event.status !== OTD_STATUS.DONE) return;
    days.add(event.md);
    event.sources.forEach((source) => {
      bySource[source] = (bySource[source] ?? 0) + 1;
    });
    byKind[event.kind] = (byKind[event.kind] ?? 0) + 1;
  });
  return { daysWithEvents: days.size, totalDays: 366, events: index.events.filter((event) => event.status === OTD_STATUS.DONE).length, bySource, byKind };
}

// 日付の表示（"2019-02-16" → "2019年2月16日"）
export function formatOtdDate(date) {
  const match = ISO_DATE.exec(String(date ?? ""));
  if (!match) return "";
  return `${Number(match[1])}年${Number(match[2])}月${Number(match[3])}日`;
}

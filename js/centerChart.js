// 歴代センター一覧（js/centersScreen.js）のための、画面に依存しない計算だけを集めたファイル（2026-10-27新設）。
// DOM を触らないので、tests.html から直接テストできる（tests/centersAndSetlists.test.js）。
//
// 役割は3つ：
//  1. 曲ごとの「センターの状態」と「根拠の強さ」を判定する（classifyCenter）
//  2. メンバーカラーを背景にしたとき、文字を黒と白のどちらにすると読みやすいかを計算する（pickReadableTextColor）
//  3. 曲を発売順に並べ、作品の種類（シングル・アルバム・配信）と曲の役割（表題曲・カップリング等）を付ける（buildCenterRows）
import { CATEGORY } from "./data/songs.js";
import { CENTER_SOURCES, CENTER_SELF_COUNT_NOTES } from "./data/centerSources.js";

// 根拠の種類の表示名。並び順は「強い順」（凡例の表示順にも使う）。
export const CENTER_EVIDENCE_LABELS = {
  official: "公式",
  press: "報道",
  member: "メンバー発言",
  fan: "ファン資料のみ",
  // 【2026-10-28改称】「本人指定」はメンバー本人が決めたように読めるため、アプリの設定であることが分かる名前にした
  user: "アプリ内設定・公式未確認",
  unknown: "根拠未確認",
};

// 公式・報道・メンバー本人の発言だけを「確認済み」とみなす。
// ファンのまとめと一致していても、それは公式の確認にはならない（本人方針）。
const CONFIRMED_EVIDENCE_KINDS = new Set(["official", "press", "member"]);

// 凡例に出す短い説明（画面下部の「根拠ラベルについて」）
export const CENTER_EVIDENCE_DESCRIPTIONS = {
  official: "公式YouTubeのMV説明欄・公式X などにセンターの記載がある",
  press: "音楽ナタリー・Real Sound などの記事・インタビューに記載がある",
  member: "報道に載ったメンバー本人の発言で確認できる",
  fan: "ファンのまとめにしか記載が無い（公式の情報としては扱っていません）",
  user: "このアプリの作成者が指定したもの（公式の記載はありません）",
  unknown: "センターの有無を書いた資料が見つかっていない",
};

// センターの状態（state）
//   single / double / all / none … songs.js の centerType そのもの（double は2人以上も含む）
//   solo / duo                    … ソロ曲・2人の曲（センターの区別が無い）
//   unconfirmed                   … 3人以上の曲だが、センターが未入力
export function classifyCenter(song, sources = CENTER_SOURCES) {
  const centerNames = Array.isArray(song.center) ? song.center.filter((name) => name !== "全員") : [];
  const source = sources[song.id] ?? null;

  let state;
  if (song.centerType === "all") state = "all";
  else if (song.centerType === "none") state = "none";
  else if (song.centerType === "double" || centerNames.length >= 2) state = "double";
  else if (song.centerType === "single" && centerNames.length === 1) state = "single";
  else if (Array.isArray(song.members) && song.members.length === 1) state = "solo";
  else if (Array.isArray(song.members) && song.members.length === 2) state = "duo";
  else state = "unconfirmed";

  const hasCenterConcept = !["solo", "duo"].includes(state);
  // センター情報があるのに根拠データが無い曲は「根拠未確認」として扱う（推測で公式扱いしない）
  const evidenceKind = hasCenterConcept ? source?.kind ?? "unknown" : null;

  return {
    state,
    centerNames,
    evidenceKind,
    evidenceLabel: evidenceKind ? CENTER_EVIDENCE_LABELS[evidenceKind] : null,
    isConfirmed: evidenceKind ? CONFIRMED_EVIDENCE_KINDS.has(evidenceKind) : false,
    sourceUrl: source?.url ?? null,
    sourceNote: source?.note ?? null,
    // 本人のアプリ内ルールで「全員」にした曲（公式の「全員センター」発表とは区別する。2026-10-28）
    appRule: state === "all" && source?.appRule === "all" ? "all" : null,
  };
}

// ---- 【v450 decide・本人の判断】「全員」の曲の数え方（全員参加と全員センターを混同しない） ----
// 本人の判断（2026-12-15）：全員参加と全員センターは別の概念。アプリ独自の判断で「全員」としている曲は、
// 公式と混同しないよう数え方と根拠を説明する。公式で確かめられる曲に不要な［推定］は付けない。
//  ・全員参加（全員曲）：曲の種類（songs.js の category「全員曲」）。センターとは関係ない
//  ・「全員」（centerType "all"）：特定の1人をセンターに数えない曲を、このアプリでは「全員」と表示する（2026-10-28 本人のアプリ内ルール）。
//    今の4曲（恋、はじめました。・夢の続き・866・どこが好きか言って）はどれも、公式・報道に「全員センター」と書かれた資料は無い。
//    恋、はじめました。だけは報道（音楽ナタリー）で「特定のセンターを置かない構成」と確かめられている。
//  ・どのメンバーのセンター曲にも数えない（個人ページ・歴代センター・質問AIの数え方）
//
// 【v451 report・本人の指示 §11】「全員が歌っている」ことと「固定センターがない」ことは別。根拠の無いものは断定しない。
//  ・公式・報道で「特定のセンターを置かない」と確かめられた曲（今は 恋、はじめました。だけ）：「全員（固定センターなし）」
//  ・センターの公式発表が見つからず、アプリの分類で「全員」にしている曲（866・夢の続き・どこが好きか言って）：
//    「固定センターなし」とは言い切らず「全員（アプリの分類）」。センターがいないと確かめたわけではないことを根拠の文に書く
export const CENTER_ALL_SHORT_LABEL = "固定センターなし";
export const CENTER_ALL_APP_RULE_LABEL = "アプリの分類";
export const CENTER_ALL_RULE_TEXT =
  "「全員」：特定の1人をセンターに数えない曲の、このアプリでの表示です。報道で「特定のセンターを置かない構成」と確かめられた曲は「全員（固定センターなし）」、センターの公式発表が見つからずアプリの分類で「全員」にしている曲は「全員（アプリの分類）」と書き分けています（どちらも公式の「全員センター」の発表ではありません）。どのメンバーのセンター曲にも数えません。全員で歌う「全員曲」とは別の分け方です。";
// 「全員」の曲が、公式・報道で「特定のセンターを置かない」と確かめられているか（「全員」以外の曲は false）
export function isCenterAllConfirmed(song, sources = CENTER_SOURCES) {
  return song?.centerType === "all" && classifyCenter(song, sources).isConfirmed === true;
}
// 「全員」の曲の短い言い直し（曲の行・歴代センターの見出し）。曲が分からないときは前と同じ「固定センターなし」
export function centerAllShortLabel(song = null, sources = CENTER_SOURCES) {
  if (!song || isCenterAllConfirmed(song, sources)) return CENTER_ALL_SHORT_LABEL;
  return CENTER_ALL_APP_RULE_LABEL;
}
// 1曲ぶんの根拠の説明（「全員」の曲だけ。ほかは null）。報道・公式で確かめられた曲と、アプリの数え方だけの曲を分ける
export function centerAllBasisNote(song, sources = CENTER_SOURCES) {
  if (song?.centerType !== "all") return null;
  const center = classifyCenter(song, sources);
  // ユニット曲の「全員」は、グループ全員ではなく歌う人全員（どこが好きか言って＝4人）
  const singers = Array.isArray(song.members) && song.members.length > 0 ? `「全員」は歌う${song.members.length}人全員のことです。` : "";
  if (center.isConfirmed) {
    return `${CENTER_EVIDENCE_LABELS[center.evidenceKind] ?? "公式・報道"}の資料で「特定のセンターを置かない」構成と確かめられた曲です（資料の言い方は「全員センター」ではありません）。${singers}`;
  }
  return `公式・報道でセンターの記載が見つかっていない曲です。固定センターがないと確かめられたわけではなく、このアプリの数え方（分類）で「全員」（特定の1人をセンターに数えない）としています。公式の「全員センター」の発表ではありません。${singers}`;
}

// センター欄の文字列を組み立てる。単独／Wセンター／全員センター／センターなしの4パターン。
// 収録曲一覧（js/songlist.js）の曲の行で使う。centerTypeが省略されている曲（未確認、またはソロ・デュオ曲）では呼び出さない。
// 【v451 report】song を渡すと、「全員」の曲を根拠で書き分ける（固定センターなし／アプリの分類）
export function formatCenterLine(center, centerType, song = null) {
  if (centerType === "none") {
    return "センター：なし";
  }
  // 【2026-10-27追加】全員センター（songs.js の centerType "all"）
  // 【v450 decide・本人の判断】「全員」は決まったセンターがいない曲のアプリでの表示（公式の「全員センター」の発表とは限らない）。
  // 「全員センター」と読まれないよう、短い言い直しを添える（数え方の説明は CENTER_ALL_RULE_TEXT）
  if (centerType === "all") {
    return `センター：全員（${centerAllShortLabel(song)}）`;
  }
  // 【v448 center】3人以上は「Wセンター」と書かない（参加人数ではなく、センターの人数で呼ぶ）
  if (centerType === "double" && center.length >= 3) {
    return `${center.length}人センター：${center.join("・")}`;
  }
  if (centerType === "double") {
    return `Wセンター：${center.join("・")}`;
  }
  return `センター：${center[0]}`;
}

// センター欄の見出し（「センター」「Wセンター」「3人センター」など）
export function describeCenterState(classification) {
  const count = classification.centerNames.length;
  switch (classification.state) {
    case "single":
      return "センター";
    case "double":
      return count === 2 ? "Wセンター" : `${count}人センター`;
    case "all":
      // 【v450 decide】「全員センター」と書かない（公式に「全員センター」と発表された曲は登録されていない。どれも決まったセンターがいない曲）
      // 【v451 report】確かめられていない曲は「全員（アプリの分類）」（固定センターなしと言い切らない）
      return classification.isConfirmed ? CENTER_ALL_SHORT_LABEL : `全員（${CENTER_ALL_APP_RULE_LABEL}）`;
    case "none":
      // 「センターなし」と書かれた資料が見つかっていない曲は断定しない（2026-10-28）
      return classification.isConfirmed === false && classification.evidenceKind === "unknown" ? "センター未確認" : "センターなし";
    case "solo":
      return "ソロ曲";
    case "duo":
      return "2人の曲";
    default:
      return "センター未確認";
  }
}

// ---- 文字色の自動選択（WCAG の相対輝度とコントラスト比） ----

const DARK_TEXT = "#24151f";
const LIGHT_TEXT = "#ffffff";

// "#rrggbb"（または "#rgb"）を 0〜1 の RGB へ。読めない値は null。
function parseHexColor(hex) {
  const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(hex ?? "").trim());
  if (!match) return null;
  const body = match[1].length === 3 ? [...match[1]].map((c) => c + c).join("") : match[1];
  return [0, 2, 4].map((i) => parseInt(body.slice(i, i + 2), 16) / 255);
}

// 相対輝度（0＝黒〜1＝白）
export function relativeLuminance(hex) {
  const rgb = parseHexColor(hex);
  if (!rgb) return null;
  const [r, g, b] = rgb.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// 2色のコントラスト比（1〜21）
export function contrastRatio(hexA, hexB) {
  const a = relativeLuminance(hexA);
  const b = relativeLuminance(hexB);
  if (a === null || b === null) return null;
  const [light, dark] = a > b ? [a, b] : [b, a];
  return (light + 0.05) / (dark + 0.05);
}

// 背景色に対して、黒っぽい文字と白い文字のうちコントラストが高いほうを選ぶ。
// どちらを選んでも 4.5（通常の文字の推奨値）に届かないときは needsOutline を true にし、
// 画面側で文字に縁取りを付けて読みやすさを補う。背景色が読めないときは黒文字にする。
export function pickReadableTextColor(backgroundHex) {
  const onDark = contrastRatio(backgroundHex, DARK_TEXT);
  const onLight = contrastRatio(backgroundHex, LIGHT_TEXT);
  if (onDark === null || onLight === null) return { color: DARK_TEXT, ratio: null, needsOutline: false };
  const useDark = onDark >= onLight;
  const ratio = useDark ? onDark : onLight;
  return { color: useDark ? DARK_TEXT : LIGHT_TEXT, ratio: Math.round(ratio * 100) / 100, needsOutline: ratio < 4.5 };
}

// ---- 発売順の並びと、作品・曲の種類 ----

const WORK_KIND_BY_PREFIX = { single: "single", album: "album", digital: "digital", special: "special" };

function toOrdinal(number) {
  const remainder100 = number % 100;
  if (remainder100 >= 11 && remainder100 <= 13) return `${number}th`;
  return `${number}${{ 1: "st", 2: "nd", 3: "rd" }[number % 10] ?? "th"}`;
}

// workId（"single-06" 等）から作品の種類と表示名を求める
export function describeWork(workId) {
  const [prefix, numberText] = String(workId ?? "").split("-");
  const kind = WORK_KIND_BY_PREFIX[prefix] ?? "other";
  const number = Number(numberText);
  if (kind === "single" && Number.isFinite(number)) return { kind, label: `${toOrdinal(number)}シングル` };
  if (kind === "album" && Number.isFinite(number)) return { kind, label: `${toOrdinal(number)}アルバム` };
  if (kind === "digital") return { kind, label: "配信限定" };
  if (kind === "special") return { kind, label: "特別曲" };
  return { kind, label: "その他" };
}

// 曲の役割（表題曲／カップリング／全員曲／ユニット曲）
export function describeSongRole(song, workKind) {
  if (song.category === CATEGORY.TITLE_TRACK) return { kind: "title", label: "表題曲" };
  if (song.category === CATEGORY.UNIT_SONG) return { kind: "unit", label: "ユニット曲" };
  if (song.category === CATEGORY.GROUP_SONG && workKind === "single") return { kind: "coupling", label: "カップリング" };
  if (song.category === CATEGORY.GROUP_SONG) return { kind: "group", label: "全員曲" };
  return { kind: "other", label: song.category ?? "その他" };
}

// 一覧の行を発売順に組み立てる。
// 並び：作品の発売日（作品内で最も早い曲の発売日）→ 同じ日なら作品ID → 作品内は表題曲を先頭、あとは songs.js の並び。
// Overture のような特別収録曲（センターと関係の無い曲）は除く。
export function buildCenterRows(songs, sources = CENTER_SOURCES) {
  const workDates = new Map();
  songs.forEach((song) => {
    const current = workDates.get(song.workId);
    if (!current || (song.releaseDate ?? "") < current) workDates.set(song.workId, song.releaseDate ?? "");
  });
  return songs
    .map((song, index) => ({ song, index }))
    .filter(({ song }) => song.category !== CATEGORY.SPECIAL)
    .sort((a, b) => {
      const dateA = workDates.get(a.song.workId) ?? "";
      const dateB = workDates.get(b.song.workId) ?? "";
      if (dateA !== dateB) return dateA.localeCompare(dateB);
      if (a.song.workId !== b.song.workId) return String(a.song.workId).localeCompare(String(b.song.workId));
      const titleA = a.song.category === CATEGORY.TITLE_TRACK ? 0 : 1;
      const titleB = b.song.category === CATEGORY.TITLE_TRACK ? 0 : 1;
      if (titleA !== titleB) return titleA - titleB;
      return a.index - b.index;
    })
    .map(({ song }) => {
      const work = describeWork(song.workId);
      return {
        song,
        work,
        role: describeSongRole(song, work.kind),
        center: classifyCenter(song, sources),
      };
    });
}

// 絞り込み：memberName（センターに含むメンバー）・query（曲名の一部）・includeNoCenterSongs（ソロ・2人の曲も出すか）
export function filterCenterRows(rows, { memberName = null, query = "", includeNoCenterSongs = false, normalize = (text) => text } = {}) {
  const normalizedQuery = normalize(String(query ?? "").trim());
  return rows.filter((row) => {
    if (!includeNoCenterSongs && ["solo", "duo"].includes(row.center.state)) return false;
    if (memberName && !row.center.centerNames.includes(memberName)) return false;
    if (normalizedQuery) {
      const haystacks = [row.song.title, row.song.searchReading ?? ""].map((text) => normalize(text));
      if (!haystacks.some((text) => text.includes(normalizedQuery))) return false;
    }
    return true;
  });
}

// 根拠の種類ごとの件数（画面上部のまとめと、テストに使う）
export function countEvidenceKinds(rows) {
  const counts = {};
  rows.forEach((row) => {
    if (!row.center.evidenceKind) return;
    counts[row.center.evidenceKind] = (counts[row.center.evidenceKind] ?? 0) + 1;
  });
  return counts;
}

// ---- 【2026-12-14 v448 center】センターの種類・確認の状態・メンバーごとのセンターの歴史 ----
// 画面（個人ページ・曲の詳しく・CD 図鑑・歴代センター）と質問AI（js/qaCenterFacts.js）が同じ計算を使う（手で別に書かない）。
// 決まり（本人の指示 B-5・B-6・B-8）：
//   ・「発売当時」のセンター（songs.js の center）だけを数える。ライブで後から変わった立ち位置では書き換えない
//   ・単独センター＝センターが1人。Wセンター＝2人。3人以上は「複数センター」。参加人数ではなく、誰がセンターかで決める
//   ・ソロ曲（1人で歌う曲）・2人の曲はセンターに数えない（ソロ曲と単独センター曲は別）。ユニットに参加しただけではセンターにしない
//   ・「全員」（固定センターなし・アプリ内ルール）は、どのメンバーのセンター曲にも数えない
//   ・同じ曲は1回だけ数える（曲 id で重複を除く）

// 曲の種類（作品の中での位置）。kind：title（シングルの表題曲）／albumLead（アルバムのリード曲）／coupling（シングルのカップリング）／
//   album（アルバム曲）／digital（配信曲）／unit（ユニット曲）／solo（ソロ曲）／special（特別曲）
export function describeCenterSongKind(song) {
  const work = describeWork(song.workId);
  const members = Array.isArray(song.members) ? song.members : [];
  if (song.category === CATEGORY.UNIT_SONG && members.length === 1) return { kind: "solo", label: "ソロ曲" };
  if (song.category === CATEGORY.UNIT_SONG) return { kind: "unit", label: "ユニット曲" };
  if (work.kind === "digital") return { kind: "digital", label: "配信曲" };
  if (work.kind === "special") return { kind: "special", label: "特別曲" };
  if (song.category === CATEGORY.TITLE_TRACK && work.kind === "album") return { kind: "albumLead", label: "リード曲" };
  if (song.category === CATEGORY.TITLE_TRACK) return { kind: "title", label: "表題曲" };
  if (work.kind === "album") return { kind: "album", label: "アルバム曲" };
  if (work.kind === "single") return { kind: "coupling", label: "カップリング" };
  return { kind: "other", label: song.category ?? "その他" };
}

// 作品の短い名前（「1st」「1stアルバム」「配信」）。曲の種類と合わせて「1st・カップリング」のように出す
export function shortWorkLabel(workId) {
  const work = describeWork(workId);
  const ordinal = /^(\d+(?:st|nd|rd|th))/.exec(work.label)?.[1] ?? null;
  if (work.kind === "single" && ordinal) return ordinal;
  if (work.kind === "album" && ordinal) return `${ordinal}アルバム`;
  if (work.kind === "digital") return "配信";
  if (work.kind === "special") return "特別曲";
  return "";
}

// 「1st・カップリング」「1stアルバム・ユニット曲」「配信曲」
export function describeCenterSongPlace(song) {
  const kind = describeCenterSongKind(song);
  const work = shortWorkLabel(song.workId);
  if (kind.kind === "digital" || !work) return kind.label;
  return `${work}・${kind.label}`;
}

// センターの確認の状態：confirmed（公式・報道・本人の発言で確認）／estimated（ファンのまとめ・アプリ内の設定だけ、または一部の人が未確認）／
//   unknown（根拠が見つかっていない）。センターの区別が無い曲（ソロ・2人の曲）は null
export const CENTER_CHECK_LABELS = { confirmed: "確認済み", estimated: "推定", unknown: "確認できない" };
export function centerCheckStatus(song, sources = CENTER_SOURCES) {
  const center = classifyCenter(song, sources);
  if (!center.evidenceKind) return null;
  if (center.evidenceKind === "unknown") return "unknown";
  if (!center.isConfirmed) return "estimated";
  return (sources[song.id]?.unconfirmedNames ?? []).length ? "estimated" : "confirmed";
}

// センターの形：single（単独）／double（W）／multi（3人以上）。センター曲でなければ null
export function centerShape(song) {
  const names = Array.isArray(song.center) ? song.center.filter((name) => name !== "全員") : [];
  if (song.centerType === "all" || song.centerType === "none" || !names.length) return null;
  if (names.length === 1) return "single";
  return names.length === 2 ? "double" : "multi";
}
export const CENTER_SHAPE_LABELS = { single: "単独センター", double: "Wセンター", multi: "複数センター" };

// 発売順（作品の発売日 → 作品 → 作品の中は表題曲が先 → songs.js の順）に並べた、センターが決まっている曲の一覧
function centerSongsInReleaseOrder(songs, sources) {
  const seen = new Set();
  return buildCenterRows(songs, sources)
    .filter((row) => centerShape(row.song) && !seen.has(row.song.id) && seen.add(row.song.id));
}

// 1人のセンターの歴史。name：メンバーの名前（songs.js の center と同じ書き方）
// 戻り値：{ name, rows: [{ song, shape, place, kindKey, partners, status, isFirst, isFirstSingle, isFirstTitle }],
//          total, singleCount, multiCount, titleCount, firstCenter, firstSingleCenter, firstTitleCenter（row か null）, partners: [{ name, rows }] }
//   titleCount・firstTitleCenter はシングルの表題曲だけ（アルバムのリード曲は含めない。含める数は titleOrLeadCount）
export function summarizeMemberCenters(name, songs, sources = CENTER_SOURCES) {
  const rows = centerSongsInReleaseOrder(songs, sources)
    .filter((row) => row.song.center.includes(name))
    .map((row) => {
      const shape = centerShape(row.song);
      const kind = describeCenterSongKind(row.song);
      return {
        song: row.song,
        shape,
        kindKey: kind.kind,
        place: describeCenterSongPlace(row.song),
        partners: row.song.center.filter((other) => other !== name && other !== "全員"),
        status: centerCheckStatus(row.song, sources),
      };
    });
  const firstCenter = rows[0] ?? null;
  const firstSingleCenter = rows.find((row) => row.shape === "single") ?? null;
  const firstTitleCenter = rows.find((row) => row.kindKey === "title") ?? null;
  rows.forEach((row) => {
    row.isFirst = row === firstCenter;
    row.isFirstSingle = row === firstSingleCenter;
    row.isFirstTitle = row === firstTitleCenter;
  });
  const partnerMap = new Map();
  rows.forEach((row) => row.partners.forEach((partner) => {
    if (!partnerMap.has(partner)) partnerMap.set(partner, []);
    partnerMap.get(partner).push(row);
  }));
  return {
    name,
    rows,
    total: rows.length,
    singleCount: rows.filter((row) => row.shape === "single").length,
    multiCount: rows.filter((row) => row.shape !== "single").length,
    titleCount: rows.filter((row) => row.kindKey === "title").length,
    titleOrLeadCount: rows.filter((row) => row.kindKey === "title" || row.kindKey === "albumLead").length,
    estimatedCount: rows.filter((row) => row.status !== "confirmed").length,
    firstCenter,
    firstSingleCenter,
    firstTitleCenter,
    partners: [...partnerMap.entries()].map(([partner, partnerRows]) => ({ name: partner, rows: partnerRows })),
  };
}

// 曲1つの小さな札（［Wセンター］［初センター］［初単独センター］［初表題曲センター］［推定］）。summary は summarizeMemberCenters の結果
export function centerRowTags(row) {
  const tags = [];
  // 【v447 統合】本人の例（［単独センター］［初単独センター］）のとおり、単独センターの札も付ける
  tags.push(CENTER_SHAPE_LABELS[row.shape]);
  if (row.isFirst) tags.push("初センター");
  if (row.isFirstSingle) tags.push("初単独センター");
  if (row.isFirstTitle) tags.push("初表題曲センター");
  // 【v449 center2】確かめられていないセンターは、どの画面でも同じ［推定］（centerEstimateMark）
  if (row.status && row.status !== "confirmed") tags.push(CENTER_ESTIMATE_MARK);
  return tags;
}

// ---- 【v449 center2】推定のセンターの［推定］（全部の画面で共通。画面ごとに手で書かない） ----
// 本人の指示（2026-12-14 夜）：収録曲一覧・歴代センター・個人ページ・質問AI・CD 図鑑で、推定のセンターには小さく［推定］。
// 2026-10-28 の「ふだんの画面に根拠の種類（公式・報道・ファン資料のみ…）を出さない」は続ける（出すのは［推定］だけ）。
// 対象：センターの名前が入っている曲（単独・W・複数）で、centerCheckStatus が confirmed でないもの。
// 「全員」はアプリ内のルール（本人の判断）で決めた表示なので［推定］を付けない（appRule の説明は歴代センターの凡例のまま）。
export const CENTER_ESTIMATE_MARK = "推定";
export const CENTER_ESTIMATE_HINT = "公式・報道でセンターを確かめられていない曲です（ファンのまとめなどによる推定）";
export function centerEstimateMark(song, sources = CENTER_SOURCES) {
  if (!song || !centerShape(song)) return null;
  const status = centerCheckStatus(song, sources);
  return status && status !== "confirmed" ? CENTER_ESTIMATE_MARK : null;
}
// 曲の札（人を決めない一覧用）：［単独センター］／［Wセンター］／［複数センター］＋［推定］
export function centerSongTags(song, sources = CENTER_SOURCES) {
  const shape = centerShape(song);
  if (!shape) return [];
  return [CENTER_SHAPE_LABELS[shape], ...(centerEstimateMark(song, sources) ? [CENTER_ESTIMATE_MARK] : [])];
}
// 「センター：野口衣織・諸橋沙夏」（単独でも名前を出す。W・複数は全員）
export function centerNamesLine(song) {
  const names = Array.isArray(song?.center) ? song.center.filter((name) => name !== "全員") : [];
  return names.length ? `センター：${names.join("・")}` : "";
}
// 小さな［推定］の札（DOM）。推定でない曲は null。doc は試験のために差し替えられる
export function createCenterEstimateBadge(song, { doc = globalThis.document, sources = CENTER_SOURCES, className = "" } = {}) {
  if (!doc || !centerEstimateMark(song, sources)) return null;
  const badge = doc.createElement("span");
  badge.className = `center-estimate-mark${className ? ` ${className}` : ""}`;
  badge.textContent = `［${CENTER_ESTIMATE_MARK}］`;
  badge.title = CENTER_ESTIMATE_HINT;
  badge.setAttribute("aria-label", `推定：${CENTER_ESTIMATE_HINT}`);
  return badge;
}

// ---- 【v449 center2】本人の数え方とアプリの数え方の違い（ソロ曲） ----
// アプリはソロ曲を「単独センター」に数えない（ソロ曲は別の区分）。本人がソロ曲もセンター曲と書いている人だけ、短い補足を出す。
// 出典は js/data/centerSources.js の CENTER_SELF_COUNT_NOTES
export function memberCenterCountingNote(name, notes = CENTER_SELF_COUNT_NOTES) {
  const entry = notes?.[name];
  if (!entry) return null;
  const titles = entry.songTitles.map((title) => `「${title}」`).join("・");
  return {
    text: `${name}本人は${entry.when}、ソロ曲${titles}もセンター曲と書いています。アプリではソロ曲をセンター曲とは別に数えています。`,
    url: entry.url,
    label: entry.label,
  };
}

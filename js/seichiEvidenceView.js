// 聖地の「確かさ」と「時期」の札の文字（2026-12-05 v438 新設。約束は C:\EqualLove-ai-lab\v438\CONTRACTS.md の E1〜E4）。DOM に触れない。
// データの形と検証はデータの担当（seichiSchema.js など）。このファイルは画面に出す言い方だけ（同じ名前の関数を作らない）。
// どの項目も省略できる（無ければ今までどおりの表示＝空の文字を返す）。
//   E1 登場の根拠の種類 evidenceKind：撮影協力の欄に名前があるだけ・取材記事で訪れた場所を「MV撮影地」と断定しない
//   E2 日付の精度 datePrecision（day ／ month ／ year）・推定 dateEstimated
//   E3 場所の今の状態 facilityState（閉館・改名・建て替え・取り壊し・移転・今は同じ構図で撮れない）
//   E4 場所の写真の時期 era（then ／ now）・takenYear

// E1：長い札（詳細・MV 図鑑の場面）と短い札（カード）
const EVIDENCE_LABELS = {
  "on-screen": { long: "公式の映像・写真で確認", short: "" },
  "official-statement": { long: "公式の発表に場所の名前あり", short: "" },
  "credit-only": { long: "撮影協力に名前あり（撮影場所かは未確認）", short: "撮影協力に名前あり" },
  interview: { long: "取材記事で訪問", short: "取材記事で訪問" },
  "member-post": { long: "メンバー本人の投稿", short: "" },
  "fan-research": { long: "ファンの調査（推定）", short: "" },
};

export function evidenceLabel(appearance, { short = false } = {}) {
  const item = EVIDENCE_LABELS[appearance?.evidenceKind];
  if (!item) return "";
  return short ? item.short : item.long;
}

// 撮影地と断定しない登場か（credit-only・interview）
export function isUncertainFilming(appearance) {
  return appearance?.evidenceKind === "credit-only" || appearance?.evidenceKind === "interview";
}

// E2：日付の言い方。"2018-07-15" → 2018年7月15日 ／ month："2018-07" → 2018年7月 ／ year："2018" → 2018年。推定は「ごろ（推定）」
export function appearanceDateText(appearance) {
  const date = String(appearance?.date ?? "");
  if (!date) return "";
  const [y, m, d] = date.split("-").map(Number);
  if (!Number.isFinite(y)) return "";
  const precision = appearance?.datePrecision ?? (d ? "day" : m ? "month" : "year");
  let text = `${y}年`;
  if ((precision === "month" || precision === "day") && Number.isFinite(m)) text += `${m}月`;
  if (precision === "day" && Number.isFinite(d)) text += `${d}日`;
  return appearance?.dateEstimated ? `${text}ごろ（推定）` : text;
}

// E3：場所の今の状態
const FACILITY_LABELS = {
  renamed: "今は名前が変わっています",
  closed: "閉館・閉店しています",
  rebuilt: "建て替えられています",
  demolished: "取り壊されています",
  moved: "移転しています",
  "temporarily-closed": "休館中です",
};
const FACILITY_SHORT = { renamed: "名前が変わった", closed: "閉館", rebuilt: "建て替え済み", demolished: "取り壊し済み", moved: "移転", "temporarily-closed": "休館中" };

function yearText(since) {
  const match = /^(\d{4})(?:-(\d{2}))?/.exec(String(since ?? ""));
  if (!match) return "";
  return match[2] ? `${Number(match[1])}年${Number(match[2])}月` : `${Number(match[1])}年`;
}

// カードの短い札（無ければ空）
export function facilityBadgeText(spot) {
  const state = spot?.facilityState;
  if (!state || typeof state !== "object") return "";
  const parts = [];
  if (FACILITY_SHORT[state.status]) parts.push(FACILITY_SHORT[state.status]);
  if (state.sameViewPossible === false) parts.push("同じ構図は撮れない");
  return parts.join("・");
}

// 詳細の注意の行：{ title, lines: [文], sources: [{ label, url }] }（無ければ null）
export function facilityStateInfo(spot) {
  const state = spot?.facilityState;
  if (!state || typeof state !== "object") return null;
  const title = FACILITY_LABELS[state.status] ?? (state.sameViewPossible === false ? "今は当時と様子が違います" : "");
  if (!title) return null;
  const lines = [];
  const since = yearText(state.since);
  if (since && state.status !== "open") lines.push(`${since}から`);
  if (state.currentName) lines.push(`今の名前：${state.currentName}`);
  if (state.sameViewPossible === false) lines.push("今は当時と同じ構図では撮影できません。");
  if (typeof state.note === "string" && state.note.trim()) lines.push(state.note.trim());
  const sources = Array.isArray(state.sources) ? state.sources.filter((source) => source && /^https:\/\//.test(String(source.url ?? "")) && source.label) : [];
  return { title, lines, sources };
}

// E4：場所の写真の時期の札（then：「2018年ごろの写真」／ takenYear が無ければ「当時の姿」。now：「今の姿」。無ければ空）
export function photoEraBadge(photo) {
  if (photo?.era === "then") return Number.isInteger(photo.takenYear) ? `${photo.takenYear}年ごろの写真` : "当時の姿";
  if (photo?.era === "now") return "今の姿";
  return "";
}

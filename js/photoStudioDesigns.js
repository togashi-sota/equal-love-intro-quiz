// 推しフォトスタジオの「デザインの選び方」（2026-12-04 v437 新設）。
// ・写真を選んだら、すぐに「おすすめのデザイン」で完成イメージを出す（選ぶ・入力するものを減らす）
// ・おすすめの決め方：①呼んだ所が決めたデザイン（聖地巡礼から → 聖地巡礼の記念 など）②前回使ったデザイン ③写真の明るさ・枚数
// ・推しメンの設定（最推し・推しメン）を推しカラー・名前の初めの値にする（利用者が変えられる・消せる）
// ・前回のデザイン：この端末の localStorage に「デザイン・比率・色」だけを覚える（写真・文字は覚えない）。［前回を使わない］で忘れる
// ・【v437 仕上げ】前回のデザインで「始める」のは、同じ用途（呼んだ画面・テンプレート）のときだけ。用途が違うときは写真に合う
//   おすすめで始め、前回のデザインは一覧の2番目に「前回」の印で出す（ライブ参戦記念で保存したあと、景色の写真までチケットで始めない）
// DOM は使わない（写真の明るさを測る所だけ canvas を使う）。テストで決まりだけを確かめられる。
import { FRAMES, PURPOSE_FRAME_IDS, CLASSIC_FRAME_IDS, frameById, defaultFrameSettings, defaultCollageSettings, sanitizeFrameSettings, switchFrame, RATIO_IDS } from "./photoFrameModel.js";

// CONTRACTS A の template の名前 → デザイン（フレーム）の id
export const TEMPLATE_TO_FRAME = Object.freeze({
  "live-card": "live",
  "oshi-card": "oshicard",
  "seichi-card": "seichi",
  "goods-card": "goods",
  matome: "matome",
});
export const LAST_DESIGN_KEY = "equalLovePhotoStudio.lastDesign.v1";
export const RECOMMEND_COUNT = 3;

export function frameIdForTemplate(template) {
  return TEMPLATE_TO_FRAME[template] ?? (FRAMES.some((frame) => frame.id === template) ? template : "");
}

// 【v437 仕上げ】用途（どこから・どの形で作り始めたか）：テンプレートのデザイン（ライブ参戦記念・聖地巡礼の記念・推し活まとめ など）、
// 無ければ写真が来た場面（聖地巡礼・ライブ）、それも無ければ "free"（トップの［写真を選ぶ］など、決まった形の無い飾り方）
export function designUseOf(template = "", source = "") {
  return frameIdForTemplate(template) || (source === "seichi" ? "seichi" : source === "live" ? "live" : "free");
}

// ---- 前回のデザイン（この端末だけ） ----
// use：そのデザインで保存したときの用途（designUseOf）。【v437 仕上げ】で足した。前の形（use の無い記録）も読める（use は ""）
export function loadLastDesign(storage = globalThis.localStorage) {
  try {
    const raw = JSON.parse(storage?.getItem(LAST_DESIGN_KEY) ?? "null");
    if (!raw || !FRAMES.some((frame) => frame.id === raw.frameId)) return null;
    return {
      frameId: raw.frameId,
      ratio: RATIO_IDS.includes(raw.ratio) ? raw.ratio : "original",
      color: /^#[0-9a-f]{6}$/.test(raw.color ?? "") ? raw.color : "",
      use: typeof raw.use === "string" && /^[a-z0-9-]{1,40}$/.test(raw.use) ? raw.use : "",
    };
  } catch {
    return null;
  }
}

export function saveLastDesign(settings, storage = globalThis.localStorage, use = "") {
  try {
    const s = sanitizeFrameSettings(settings);
    // 色は「デザインの決まりの色から変えたとき」だけ覚える（推しの色は推しメンの設定から毎回入れる）
    const color = s.color !== frameById(s.frameId).color && !s.memberId ? s.color : "";
    const record = { frameId: s.frameId, ratio: s.ratio, color };
    if (typeof use === "string" && /^[a-z0-9-]{1,40}$/.test(use)) record.use = use;
    storage?.setItem(LAST_DESIGN_KEY, JSON.stringify(record));
  } catch {
    // 覚えられなくても困らない（プライベートブラウズなど）
  }
}

export function clearLastDesign(storage = globalThis.localStorage) {
  try {
    storage?.removeItem(LAST_DESIGN_KEY);
  } catch {
    // そのまま
  }
}

// ---- 写真の明るさ（小さく描いて平均をとる）。dark：ライブ会場の写真らしい暗さ ----
export function analyzePhotoTone(image, { size = 24 } = {}) {
  try {
    if (!image?.source || typeof document === "undefined") return null;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(image.source, 0, 0, size, size);
    const data = ctx.getImageData(0, 0, size, size).data;
    let light = 0;
    let saturation = 0;
    for (let i = 0; i < data.length; i += 4) {
      const max = Math.max(data[i], data[i + 1], data[i + 2]);
      const min = Math.min(data[i], data[i + 1], data[i + 2]);
      light += (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
      saturation += max === 0 ? 0 : (max - min) / max;
    }
    const count = data.length / 4;
    canvas.width = 0;
    canvas.height = 0;
    const brightness = light / count;
    // 【v437 仕上げ】暗いの境を 0.32 → 0.36 に。手元の写真（images\commons の10枚）で、ライブ会場の写真は 0.15〜0.33、
    // 昼の景色・会場の外観は 0.43〜0.67 だった（0.33 の客席の写真が「暗い」に入らず、景色と同じ扱いになっていた）
    return { brightness, saturation: saturation / count, dark: brightness < 0.36, bright: brightness > 0.62 };
  } catch {
    return null;
  }
}

// ---- おすすめの並び ----
// 戻り値：[{ frameId, badge }]（badge："前回" ／ "おすすめ" ／ ""）。デザインの一覧の並び（全部のデザインを1回ずつ）
// context：{ template（呼んだ所が決めたデザイン）, source（seichi ／ live ／ qa ／ album ／ home ／ device）, collage（2枚以上）,
//            tone（analyzePhotoTone の結果）, last（loadLastDesign の結果）, hasOshi（推しメンを登録している） }
export function recommendDesigns({ template = "", source = "", collage = false, tone = null, last = null, hasOshi = false } = {}) {
  const available = FRAMES.map((frame) => frame.id).filter((id) => collage || id !== "matome");
  const order = [];
  const badges = new Map();
  const add = (id, badge = "") => {
    if (!id || !available.includes(id) || order.includes(id)) return;
    order.push(id);
    if (badge) badges.set(id, badge);
  };
  // ①呼んだ所が決めたデザイン ②写真が来た場面（聖地巡礼の写真 → 聖地巡礼の記念 など）は、前回のデザインより先
  const fixed = frameIdForTemplate(template) || (source === "seichi" ? "seichi" : source === "live" ? "live" : "");
  add(fixed, "おすすめ");
  // 前回のデザイン（毎日使う人が、同じデザインをすぐ使える）。【v437 仕上げ】同じ用途のときだけ先頭（そのデザインで始める）。
  // 用途が違うとき（前の記録に用途が無いときも）は、写真に合うおすすめを先にして、前回は2番目（下で入れる）
  const sameUse = Boolean(last?.frameId) && last.use === designUseOf(template, source);
  if (sameUse && last.frameId !== fixed) add(last.frameId, "前回");
  // 写真の枚数・明るさから
  const context = [];
  if (collage) context.push("matome");
  // 写真の明るさから：暗い（ライブ会場）→ ライブ参戦記念・ステージライト。明るい → 推しメンカード・ピンク
  // 【v437 仕上げ】中くらい（昼の景色・会場の外観に多い）は、チケットの形（ライブ参戦記念）で始めず、推しメンカードを先に（ライブ参戦記念は2番目のおすすめ）。
  // 明るさを測れなかったときだけ、今までどおりライブ参戦記念から
  if (tone?.dark) context.push("live", "stage");
  else if (tone?.bright) context.push("oshicard", "pink");
  else if (tone) context.push("oshicard", "live");
  else context.push("live", "oshicard");
  if (hasOshi) context.push("oshicard");
  context.push("pink", "film");
  let recommended = order.filter((id) => badges.get(id) === "おすすめ").length;
  context.forEach((id) => {
    if (order.includes(id) || !available.includes(id)) return;
    add(id, recommended < RECOMMEND_COUNT ? "おすすめ" : "");
    recommended += 1;
  });
  // 用途が違う前回のデザイン：最初のおすすめのすぐ後ろ（1回押せば使える。おすすめの印を「前回」に変える）
  if (!sameUse && last?.frameId && last.frameId !== fixed && available.includes(last.frameId) && order[0] !== last.frameId) {
    const at = order.indexOf(last.frameId);
    if (at >= 0) order.splice(at, 1);
    order.splice(Math.min(1, order.length), 0, last.frameId);
    badges.set(last.frameId, "前回");
  }
  // のこり：用途のデザイン → ふつうのフレーム（決まった順）
  [...PURPOSE_FRAME_IDS, ...CLASSIC_FRAME_IDS].forEach((id) => add(id));
  return order.map((frameId) => ({ frameId, badge: badges.get(frameId) ?? "" }));
}

// ---- 推しメンの設定（この端末のプレイヤーの最推し・推しメン） ----
// 戻り値：{ memberId, name, color, favorites: [{ id, name, color }] } ／ 登録が無ければ null。読めなくても null（止めない）
export async function loadOshiProfile({ loadOshi = () => import("./oshiMembers.js"), loadMembers = () => import("./data/members.js") } = {}) {
  try {
    const [oshi, data] = await Promise.all([loadOshi(), loadMembers()]);
    const ids = [oshi.getMostOshiMemberId?.(), ...(oshi.getFavoriteMemberIds?.() ?? [])].filter(Boolean);
    const unique = [...new Set(ids)];
    const members = unique.map((id) => data.MEMBERS.find((member) => member.id === id)).filter((member) => member?.memberColor?.hex);
    if (members.length === 0) return null;
    const toInfo = (member) => ({ id: member.id, name: member.name, color: member.memberColor.hex.toLowerCase() });
    return { ...toInfo(members[0]), memberId: members[0].id, favorites: members.map(toInfo) };
  } catch {
    return null;
  }
}

// ---- 最初の設定（デザイン＋推しの色・名前＋呼んだ所から渡された文字） ----
// fields（CONTRACTS A）：{ title, placeName, spotId, workTitle, songTitle, date, liveId, liveTitle, venue, memberIds }
// members：memberIds を名前・色にするための一覧（[{ id, name, color }]。無ければ使わない）
export function initialDesignSettings(frameId, { date = "", oshi = null, fields = {}, last = null, collageCount = 0, members = [] } = {}) {
  const id = FRAMES.some((frame) => frame.id === frameId) ? frameId : "simple";
  const base = collageCount >= 2 ? defaultCollageSettings(collageCount, id, { date }) : defaultFrameSettings(id, { date });
  const s = sanitizeFrameSettings(base);
  if (collageCount >= 2) s.collage = base.collage;
  // 前回と同じデザインなら、比率・色も前回と同じにする
  if (last?.frameId === id) {
    s.ratio = last.ratio;
    if (last.color) s.color = last.color;
  }
  // 推しの色と名前（推しの色を使うデザインだけ）
  const picked = Array.isArray(fields.memberIds) ? fields.memberIds.map((memberId) => members.find((member) => member.id === memberId)).filter(Boolean) : [];
  const oshiMembers = picked.length > 0 ? picked : oshi ? [oshi] : [];
  if (oshiMembers.length > 0 && ["oshicard", "live", "oshi"].includes(id)) {
    s.memberId = oshiMembers[0].id;
    s.memberIds = oshiMembers.map((member) => member.id);
    s.color = oshiMembers[0].color;
    s.palette = oshiMembers.length >= 2 ? oshiMembers.map((member) => member.color) : [];
    if (id !== "oshi") s.text.member = oshiMembers.map((member) => member.name).join("・").slice(0, 30);
  }
  applyFields(s, fields);
  return sanitizeFrameSettings(s);
}

// 呼んだ所から渡された文字を、デザインごとの欄に入れる（空のものは入れない）
export function applyFields(settings, fields = {}) {
  const s = settings;
  const clean = (value) => (typeof value === "string" ? value.trim() : "");
  const date = clean(fields.date);
  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) s.text.date = date;
  const work = clean(fields.workTitle) || clean(fields.songTitle);
  switch (s.frameId) {
    case "live":
      if (clean(fields.liveTitle) || clean(fields.title)) s.text.title = clean(fields.liveTitle) || clean(fields.title);
      if (clean(fields.venue) || clean(fields.placeName)) s.text.place = clean(fields.venue) || clean(fields.placeName);
      break;
    case "seichi":
      if (clean(fields.placeName) || clean(fields.title)) s.text.title = clean(fields.placeName) || clean(fields.title);
      if (work) s.text.sub = work;
      break;
    case "goods":
      if (clean(fields.title)) s.text.title = clean(fields.title);
      if (clean(fields.liveTitle)) s.text.sub = clean(fields.liveTitle);
      break;
    default:
      if (clean(fields.title) || clean(fields.liveTitle) || clean(fields.placeName)) {
        s.text.title = clean(fields.title) || clean(fields.liveTitle) || clean(fields.placeName);
        s.text.show = true;
      }
      if (clean(fields.venue) || work) {
        s.text.sub = clean(fields.venue) || work;
        s.text.show = true;
      }
  }
  if (/^[a-z0-9-]{1,80}$/.test(clean(fields.liveId))) s.ref = { ...(s.ref ?? {}), liveId: clean(fields.liveId) };
  if (/^[a-z0-9-]{1,80}$/.test(clean(fields.spotId))) s.ref = { ...(s.ref ?? {}), spotId: clean(fields.spotId) };
  return s;
}

// 作品を保存するときの初めのアルバム（デザインで決まる。決まらなければ聖地巡礼の写真は「聖地巡礼」、ほかは fallback）
export function albumForSettings(settings, { source = "", fallback = "live" } = {}) {
  const frame = frameById(settings?.frameId);
  if (frame.album) return frame.album;
  if (source === "seichi") return "seichi";
  return fallback;
}

// 作品の情報（あとで探せるように）：デザインの文字から、公演名・場所・日付を写す（利用者が入れたものだけ）
export function workFieldsFromSettings(settings) {
  const s = sanitizeFrameSettings(settings);
  const t = s.text;
  const fields = { date: t.date };
  if (s.frameId === "live") Object.assign(fields, { eventName: t.title, placeName: t.place, liveId: s.ref.liveId });
  else if (s.frameId === "seichi") Object.assign(fields, { placeName: t.title, title: t.title, seichiSpotId: s.ref.spotId });
  else if (s.frameId === "goods") Object.assign(fields, { title: t.title, eventName: t.sub });
  else Object.assign(fields, { title: t.show ? t.title : "", liveId: s.ref.liveId, seichiSpotId: s.ref.spotId });
  if (s.memberIds.length > 0) fields.memberIds = [...s.memberIds];
  return fields;
}

// デザインを変えたときに引き継ぐ（テスト用に公開）
export { switchFrame };

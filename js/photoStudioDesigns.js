// 推しフォトスタジオの「デザインの選び方」（2026-12-04 v437 新設）。
// ・写真を選んだら、すぐに「おすすめのデザイン」で完成イメージを出す（選ぶ・入力するものを減らす）
// ・おすすめの決め方：①呼んだ所が決めたデザイン（聖地巡礼から → 聖地巡礼の記念 など）②前回使ったデザイン ③写真の明るさ・枚数
// ・推しメンの設定（最推し・推しメン）を推しカラー・名前の初めの値にする（利用者が変えられる・消せる）
// ・前回のデザイン：この端末の localStorage に「デザイン・比率・色」だけを覚える（写真・文字は覚えない）。［前回を使わない］で忘れる
// ・【v437 仕上げ】前回のデザインで「始める」のは、同じ用途（呼んだ画面・テンプレート）のときだけ。用途が違うときは写真に合う
//   おすすめで始め、前回のデザインは一覧の2番目に「前回」の印で出す（ライブ参戦記念で保存したあと、景色の写真までチケットで始めない）
// ・【v438 ⑧】始まりのデザインは「開いた場所・用途」で決める（写真の中身では決めない）：
//   聖地巡礼から → 聖地巡礼の記念／ライブの情報から → ライブ参戦記念／グッズ図鑑から → グッズの記録／推しメンから → 推しメンカード／
//   2〜4枚 → 推し活まとめ／ふつうの写真（トップの［写真・動画を選んで作る］など）→ 汎用のかわいいデザイン「ピンク」。
//   v437 は写真の明るさで「推しメンカード」「ライブ参戦記念（チケット）」に寄せていたので、景色の写真まで推しメンカードから始まっていた。
//   明るさは、おすすめの2・3番目（汎用のデザインどうし）の並びにだけ使う（暗い写真 → ステージライト）。測れなければ汎用のまま
// ・【v438 ⑧】利用者が選んだデザイン・比率・色は「用途ごと」に覚える（ふつうの写真で選んだデザインがライブ・聖地巡礼に効かない。
//   逆も同じ）。用途のデザイン（ライブ参戦記念など）を選んだときは、そのデザインの用途の記録に入れる（ふつうの写真の始まりは変えない）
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
// 【v438 ⑧】用途ごとの記録（v437 の LAST_DESIGN_KEY は読むだけ・消さない。新しい記録が無いときに一度だけ写す）
export const DESIGN_MEMORY_KEY = "equalLovePhotoStudio.designMemory.v2";
export const DESIGN_USES = Object.freeze(["free", "matome", "live", "seichi", "goods", "oshi"]);
export const USE_LABELS = Object.freeze({ free: "ふつうの写真", matome: "複数の写真（まとめ）", live: "ライブ", seichi: "聖地巡礼", goods: "グッズ", oshi: "推しメン" });
// 用途ごとの始まりのデザイン（記録が無いとき）
export const USE_START_FRAME = Object.freeze({ free: "pink", matome: "matome", live: "live", seichi: "seichi", goods: "goods", oshi: "oshicard" });
// 用途ごとの初めのアルバム（デザインでアルバムが決まらないとき）
export const USE_ALBUM = Object.freeze({ free: "other", matome: "event", live: "live", seichi: "seichi", goods: "goods", oshi: "other" });
// 用途ごとの、始まりの次に出す汎用のおすすめ（2・3番目）
const USE_SUGGEST = Object.freeze({ free: ["card", "film"], matome: ["pink", "film"], live: ["stage", "film"], seichi: ["card", "film"], goods: ["pink", "card"], oshi: ["oshi", "pink"] });
// 用途のデザイン → その用途
const FRAME_USE = Object.freeze({ live: "live", oshicard: "oshi", seichi: "seichi", goods: "goods", matome: "matome" });
export function useOfFrame(frameId) {
  return FRAME_USE[frameId] ?? "";
}
// CONTRACTS A の source のうち、それだけで用途が決まるもの（template が無いとき）
const SOURCE_USE = Object.freeze({ seichi: "seichi", live: "live", goods: "goods", member: "oshi" });

export function frameIdForTemplate(template) {
  return TEMPLATE_TO_FRAME[template] ?? (FRAMES.some((frame) => frame.id === template) ? template : "");
}

// 用途（どこから・どの形で作り始めたか）。【v438 ⑧】戻り値は DESIGN_USES のどれか：
// ①テンプレートが用途のデザイン（ライブ参戦記念・聖地巡礼の記念 など）ならその用途 ②呼んだ場所（聖地巡礼・ライブ・グッズ・推しメン）
// ③2〜4枚なら「まとめ」 ④それ以外は「ふつうの写真」（トップの［写真・動画を選んで作る］・［写真を撮る］・アルバムの写真を飾る など）
export function designUseOf(template = "", source = "", { collage = false } = {}) {
  const frameUse = useOfFrame(frameIdForTemplate(template));
  if (frameUse === "matome") return collage ? "matome" : "free";
  if (frameUse) return frameUse;
  if (SOURCE_USE[source]) return SOURCE_USE[source];
  return collage ? "matome" : "free";
}

// ---- 【v438 ⑧】用途ごとのデザインの記録（この端末だけ。写真・文字は覚えない） ----
function cleanMemoryEntry(raw) {
  if (!raw || typeof raw !== "object" || !FRAMES.some((frame) => frame.id === raw.frameId)) return null;
  return {
    frameId: raw.frameId,
    ratio: RATIO_IDS.includes(raw.ratio) ? raw.ratio : "original",
    color: /^#[0-9a-f]{6}$/.test(raw.color ?? "") ? raw.color : "",
    savedAt: Number.isFinite(raw.savedAt) && raw.savedAt > 0 ? raw.savedAt : 0,
  };
}
// v437 の記録（1つだけ・use つき）を、用途ごとの形に写す（読むだけ。元の記録は消さない）
const OLD_USE = Object.freeze({ oshicard: "oshi", live: "live", seichi: "seichi", goods: "goods", matome: "matome", free: "free" });
function migrateLastDesign(storage) {
  const last = loadLastDesign(storage);
  if (!last) return {};
  // 用途の無い前の形の記録（汎用のデザイン）は、どの用途のものか分からないので使わない（意図せず効かないように）
  const use = useOfFrame(last.frameId) || OLD_USE[last.use] || "";
  if (!use) return {};
  const entry = cleanMemoryEntry(last);
  return entry ? { [use]: entry } : {};
}
export function loadDesignMemory(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(DESIGN_MEMORY_KEY);
    if (raw === null || raw === undefined) return migrateLastDesign(storage);
    const parsed = JSON.parse(raw);
    const memory = {};
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      DESIGN_USES.forEach((use) => {
        const entry = cleanMemoryEntry(parsed[use]);
        if (entry) memory[use] = entry;
      });
    }
    return memory;
  } catch {
    return {};
  }
}
function writeDesignMemory(memory, storage) {
  try {
    storage?.setItem(DESIGN_MEMORY_KEY, JSON.stringify(memory));
  } catch {
    // 覚えられなくても困らない（プライベートブラウズなど）
  }
}
// 保存・書き出しのときに覚える。用途のデザインはそのデザインの用途へ、汎用のデザインはいまの用途へ。戻り値：覚えた用途
export function rememberDesign(settings, use = "free", storage = globalThis.localStorage, now = Date.now()) {
  const s = sanitizeFrameSettings(settings);
  const target = useOfFrame(s.frameId) || (DESIGN_USES.includes(use) ? use : "free");
  // 色は「デザインの決まりの色から変えたとき」だけ覚える（推しの色は推しメンの設定から毎回入れる）
  const color = s.color !== frameById(s.frameId).color && !s.memberId ? s.color : "";
  const memory = loadDesignMemory(storage);
  memory[target] = { frameId: s.frameId, ratio: s.ratio, color, savedAt: now };
  writeDesignMemory(memory, storage);
  return target;
}
// 1つの用途の記録を忘れる（次からその用途はおすすめで始まる）。use を省くと全部
export function forgetDesign(use = "", storage = globalThis.localStorage) {
  const memory = use ? loadDesignMemory(storage) : {};
  if (use) delete memory[use];
  writeDesignMemory(memory, storage);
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
// context：{ template（呼んだ所・完成例が決めたデザイン）, source（seichi ／ live ／ goods ／ member ／ qa ／ album ／ home ／ device）,
//            collage（2枚以上）, tone（analyzePhotoTone の結果）, memory（loadDesignMemory の結果）,
//            explicit（利用者が完成例の［この形で作る］でデザインそのものを選んだ）, last（v437 の形。memory が無いときだけ使う） }
// 【v438 ⑧】始まり：explicit ならそのデザイン → その用途の記録（「前回」）→ 用途の始まりのデザイン。写真の中身では決めない
export function recommendDesigns({ template = "", source = "", collage = false, tone = null, memory = null, explicit = false, last = null } = {}) {
  const available = FRAMES.map((frame) => frame.id).filter((id) => collage || id !== "matome");
  const order = [];
  const badges = new Map();
  const add = (id, badge = "") => {
    if (!id || !available.includes(id) || order.includes(id)) return;
    order.push(id);
    if (badge) badges.set(id, badge);
  };
  const use = designUseOf(template, source, { collage });
  const lastUse = last ? useOfFrame(last.frameId) || OLD_USE[last.use] || "" : "";
  const mem = memory ?? (lastUse ? { [lastUse]: last } : {});
  const explicitFrame = explicit ? frameIdForTemplate(template) : "";
  const remembered = mem[use]?.frameId && available.includes(mem[use].frameId) ? mem[use].frameId : "";
  const useStart = available.includes(USE_START_FRAME[use]) ? USE_START_FRAME[use] : "pink";
  if (explicitFrame) add(explicitFrame, "おすすめ");
  else if (remembered) add(remembered, "前回");
  add(useStart, "おすすめ");
  // 汎用のおすすめ（2・3番目）。ふつうの写真で暗い写真のときだけ、ステージライトを先に（チケット・推しメンカードには寄せない）
  const suggest = use === "free" && tone?.dark ? ["stage", "film"] : USE_SUGGEST[use] ?? ["card", "film"];
  let recommended = order.filter((id) => badges.get(id) === "おすすめ").length;
  [...suggest, "pink", "card", "film"].forEach((id) => {
    if (order.includes(id) || !available.includes(id) || recommended >= RECOMMEND_COUNT) return;
    add(id, "おすすめ");
    recommended += 1;
  });
  // 前回の記録があって始まりにしなかったとき（完成例で別の形を選んだとき）は、すぐ後ろに「前回」の印で
  if (explicitFrame && remembered && remembered !== explicitFrame) {
    const at = order.indexOf(remembered);
    if (at >= 0) order.splice(at, 1);
    order.splice(Math.min(1, order.length), 0, remembered);
    badges.set(remembered, "前回");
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
// 【v438 ⑧】use を渡したときは、汎用のデザインでも用途のアルバムへ（ふつうの写真 → その他。v437 は「ライブ」だった）
export function albumForSettings(settings, { source = "", fallback = "live", use = "" } = {}) {
  const frame = frameById(settings?.frameId);
  if (frame.album) return frame.album;
  if (source === "seichi") return "seichi";
  if (USE_ALBUM[use]) return USE_ALBUM[use];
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

// 【v441】写真のホーム（推しフォトスタジオのいちばん上）を「イコラブとの思い出を、残して・飾って・楽しむ」で作り直した（2026-12-07）。
// 本人の iPhone のスクショ（v439）：大きなライブ記念カードの見本が上にあり、何をする場所か（保存？加工？アルバム？動画？）が初見で分からなかった。
// ・ホーム：写真・動画を「残す（思い出アルバム）」「飾る」「楽しむ（再生）」の3つを、初めの画面の中で見せる。
// ・大きな完成例の見本は「飾る」の画面（decorateHome）へ移した。再生の入口は「楽しむ」（play）にまとめた。
// ・ホームの構成は案 A・B・C を試作して比べた（C:\EqualLove-ai-lab\v441\photo-ux\NOTES.md）。採用しなかった案のコードは残さない（比べ用の写しは proto\）。
// 中身は開いたときだけ読む（js/photoStudioScreen.js の render から呼ぶ）。DOM の部品は js/photoDom.js。
import { h, put, setChildren, lineIcon, ICONS } from "./photoDom.js";

// 線の絵（ホームの3つの入口）。ICONS にない形だけここで持つ
const PLAY_ICON = "M8 5.5v13l10.5-6.5Z";
const SPARKLE_ICON = "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8ZM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8Z";

// 再生の種類（memoryPlayer の mode）と、ボタンの名前
export const PLAY_MODES = Object.freeze([
  { mode: "slideshow", label: "スライドショー", unit: "写真", sub: "写真を順番に大きく" },
  { mode: "videos", label: "動画を続けて再生", unit: "動画", sub: "動画だけを1本ずつ続けて" },
  { mode: "mixed", label: "写真と動画をまぜて再生", unit: "写真・動画", sub: "撮った順に、写真も動画も" },
]);

// その一覧で使える再生の種類（写真が無ければスライドショーは出さない など）
export function playableModes(works, { videoEnabled = true } = {}) {
  const photos = works.filter((work) => work.kind !== "video").length;
  const videos = videoEnabled ? works.filter((work) => work.kind === "video").length : 0;
  return PLAY_MODES.filter((item) => (item.mode === "slideshow" ? photos > 0 : item.mode === "videos" ? videos > 0 : photos > 0 && videos > 0)).map((item) => ({
    ...item,
    count: item.mode === "slideshow" ? photos : item.mode === "videos" ? videos : photos + videos,
  }));
}

// その種類で再生する並び：写真だけ／動画だけ／両方（撮った順＝古い順。一覧は新しい順なので逆にする）
export function worksForMode(works, mode) {
  if (mode === "slideshow") return works.filter((work) => work.kind !== "video");
  if (mode === "videos") return works.filter((work) => work.kind === "video");
  return [...works].reverse();
}

// 【v442】過去の今ごろ：前の年の「今日の前後 days 日」に撮った（または自分で日付を入れた）写真・動画か。
// 撮影日が分からない（保存した日しか無い）写真は入れない。年をまたぐ（12/30 と 1/2 など）も見る。思い出アルバムの「過去の今ごろ」と同じ決まり
export function isOnThisDay(work, { now = new Date(), days = 7 } = {}) {
  const day = /^\d{4}-\d{2}-\d{2}$/.test(work?.date ?? "") ? work.date : /^\d{4}-\d{2}-\d{2}/.test(work?.takenAt ?? "") ? work.takenAt.slice(0, 10) : "";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!match) return false;
  const year = Number(match[1]);
  const taken = Date.UTC(year, Number(match[2]) - 1, Number(match[3]));
  return [year - 1, year, year + 1].some((y) => y < now.getFullYear() && Math.abs(taken - Date.UTC(y, now.getMonth(), now.getDate())) / 86400000 <= days);
}

// 【v442】容量が足りなくなる前の案内の目安：このアプリが使える残りが 500MB 未満、または 9割以上を使っている。測れなければ null
export const STORAGE_LOW_BYTES = 500 * 1048576;
export async function storageLow(nav = globalThis.navigator) {
  try {
    const estimate = await nav?.storage?.estimate?.();
    if (!estimate || !Number.isFinite(estimate.quota) || !Number.isFinite(estimate.usage) || estimate.quota <= 0) return null;
    const free = Math.max(0, estimate.quota - estimate.usage);
    return free < STORAGE_LOW_BYTES || estimate.usage / estimate.quota >= 0.9 ? { free, usage: estimate.usage, quota: estimate.quota } : null;
  } catch {
    return null;
  }
}

// 【v442】ランダム再生：並びを混ぜた写し（元の並びは変えない）と、中身に合う再生の種類
export function shuffled(works, random = Math.random) {
  const list = [...works];
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
export function randomMode(works) {
  const videos = works.filter((work) => work.kind === "video").length;
  return videos === 0 ? "slideshow" : videos === works.length ? "videos" : "mixed";
}

function countText(works, videoEnabled) {
  const videos = works.filter((work) => work.kind === "video").length;
  return `写真 ${works.length - videos}${videoEnabled ? `・動画 ${videos}` : ""}`;
}

// ---- ホーム（【v444 photo】写真が主役） ----
// 前（v441〜v443）：開くと「残す・飾る・楽しむ」のメニューが並び、写真は最近の4枚の小さな帯だけだった（写真を見る前に機能を選ぶ）。
// 後：開いた瞬間に「最近の思い出」（大きく）と写真・動画の一覧（3列）。［＋ 追加］は右上にいつも。
//   加工（推しフォトスタジオ）・再生・ストーリー・撮る・バックアップは、一覧の下の小さな行にまとめる（必要なときに）。
//   同じ日に公式の公演がある写真には「この公演の思い出にする？」を1つだけ出す（行ったとは決めない。押したときだけまとめる）。
// api：{ push(mode, args), pickInput(text, opts), startFromFiles(files, opts), objectUrl(blob), isCurrent(), loadAllWorks() → Promise<works（新しい順）>,
//        updateWorks(ids, fields), videoEnabled, storyEnabled, openPlayer(works, mode, title), openViewer(list, index), aboutStudio() }
export const HOME_GRID_MAX = 60; // ホームの一覧に並べる数（それより多いときは［すべて（N件）を見る］で思い出アルバムへ）
export const HOME_MEMORY_CARDS = 8; // 「思い出」の横の列に並べる数
// 【v457 photo7】写真・動画が多いときは、新しく追加した分（最大 HOME_PREVIEW_LIMIT 件）で先に一覧を描き、全部を読み終えたら描き直す。
// 測った結果（C:\EqualLove-ai-lab\v457\photo7\NOTES.md）：作品 10,000件の WebKit で、全部を読むのに 40〜60秒、新しい 120件だけなら 0.7〜1.5秒。
// 先に描く分では、全部が要るもの（件数ごとの切り替え・思い出の列・公演の候補・再生のボタン）は描かない（全部を読んだあとに描く）。
// 少ないとき（HOME_PREVIEW_FROM 件より少ない）は全部を読んでも速いので、今までどおり1回だけ描く。
export const HOME_PREVIEW_LIMIT = 120;
export const HOME_PREVIEW_FROM = 500;
// 【v447 photo3】ホームの一覧のまとめ方（日・月・年・公演・追加した順）。選んだものはこの端末に覚える（無くても「日ごと」で動く）
export const HOME_GROUP_KEY = "equalLovePhoto.homeGroup.v1";
export const HOME_GROUPS = Object.freeze([
  { id: "day", label: "日ごと" },
  { id: "month", label: "月ごと" },
  { id: "year", label: "年ごと" },
  { id: "live", label: "公演ごと" },
  { id: "recent", label: "追加した順" },
]);
export function readHomeGroup(storage = globalThis.localStorage) {
  try {
    const value = storage?.getItem(HOME_GROUP_KEY);
    return HOME_GROUPS.some((item) => item.id === value) ? value : "day";
  } catch {
    return "day";
  }
}
function writeHomeGroup(value, storage = globalThis.localStorage) {
  try {
    storage?.setItem(HOME_GROUP_KEY, value);
  } catch {
    // 覚えられなくても、今の画面ではそのまま使える
  }
}
// 一覧の見出しとまとまり（計算だけ）。groups：memoryGroups の結果（日ごと）、works：すべて。
// 戻り値：[{ key, title, works, open（押すと開く日・公演のまとまり。無ければ null） }]（新しいものから）
export function homeSections(mode, groups, works) {
  const byNewest = [...groups].sort((a, b) => b.newest - a.newest || (a.day < b.day ? 1 : -1));
  if (mode === "recent") {
    return [{ key: "recent", title: "最近追加した順", works: [...works].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)), open: null }];
  }
  if (mode === "month" || mode === "year") {
    const size = mode === "month" ? 7 : 4;
    const map = new Map();
    for (const group of [...groups].sort((a, b) => (a.day < b.day ? 1 : -1))) {
      const key = group.day.slice(0, size);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(...group.works);
    }
    return [...map.entries()].map(([key, list]) => ({ key, title: mode === "month" ? `${Number(key.slice(0, 4))}年${Number(key.slice(5, 7))}月` : `${Number(key)}年`, works: list, open: null }));
  }
  if (mode === "live") {
    const lives = groups.filter((group) => group.live).sort((a, b) => (a.day < b.day ? 1 : -1));
    const rest = groups.filter((group) => !group.live).sort((a, b) => (a.day < b.day ? 1 : -1)).flatMap((group) => group.works);
    return [
      ...lives.map((group) => ({ key: `live:${group.day}`, title: `${memoryTitle({ day: group.day })}・${group.live.title}`, works: group.works, open: group })),
      ...(rest.length > 0 ? [{ key: "nolive", title: "公演が付いていない写真・動画", works: rest, open: null }] : []),
    ];
  }
  // 【v451 photo】撮影日の分からない写真・動画だけの日は「・追加した日」（保存した日を撮影した日に見せない。日付は切らずに、後ろに出す）
  return byNewest.map((group) => ({ key: `d:${group.day}`, title: `${memoryTitle({ day: group.day })}${group.live ? `・${group.live.title}` : group.dated === 0 ? `・${SAVED_DAY_NOTE}` : ""}`, works: group.works, open: group }));
}

// 【v451 photo】撮影日の分からない写真・動画だけのまとまり（日付は保存した日）に添える言葉
export const SAVED_DAY_NOTE = "追加した日"; // SE の幅でも切れない短さ（「撮影日不明」まで書くと SE で切れた）

// まとまりの名前（公演が入っていれば公演名。無ければ日付）
export function memoryTitle(group) {
  if (group?.live?.title) return group.live.title;
  const [y, m, d] = String(group?.day ?? "").split("-").map(Number);
  if (!y) return "思い出";
  const week = "日月火水木金土"[new Date(y, m - 1, d).getDay()];
  return `${y === new Date().getFullYear() ? "" : `${y}年`}${m}月${d}日（${week}）`;
}
// 【2026-12-19 v458 ui8】日付だけの題（「2025年12月24日（水）」）を、言葉の境目に <wbr> を入れた形にする（字は同じ）。
// 文字を大きくした SE で、思い出の小さなカードが「2025年／12月24／日（水）」と数字の途中で折れて「…」で切れていた。
// 境目は「年」の後と「（曜日）」の前だけ（css/photoStudio.css の keep-all で、ほかの所では折らない）。
// 「（水）」は <wbr> ではなく、ひとかたまりの span（.ps-date-week。iPhone の WebKit は「（」の前の <wbr> で折らないため）
function dateTitleNodes(text) {
  const match = /^(\d{4}年)?(\d{1,2}月\d{1,2}日)(（.）)$/.exec(text);
  if (!match) return [text];
  return [match[1], match[1] ? h("wbr") : null, match[2], h("span", { class: "ps-date-week", text: match[3] })].filter(Boolean);
}
// 【v449 photo5】一覧の見出し：日付は切らずに、公演名は2行まで（前：1行で「…」。SE で「10月15日（…」と日付まで切れた）
function sectionTitle(section) {
  const match = /^((?:\d{4}年)?\d{1,2}月\d{1,2}日（.）)・(.+)$/.exec(section.title);
  if (!match) return h("span", { class: "ps-home-day-text" }, ...dateTitleNodes(section.title)); // 【v458 ui8】折るなら「12月13日／（日）」
  // 公演名の後ろの部（昼公演・1部 など。photoMemories.js の splitLivePart と同じ形）は、日付のすぐ後ろに出す（長い公演名で切れないように）
  const part = HOME_PART_SUFFIX.exec(match[2]);
  return h("span", { class: "ps-home-day-text is-live" }, h("span", { class: "ps-home-day-date", text: match[1] }), part ? h("span", { class: "ps-home-day-part", text: part[2] }) : null, `・${part ? part[1] : match[2]}`);
}
// 【v449 photo5】思い出の小さなカードの2行目：ライブは日付と部（昼公演・1部 など）を先に（公演名は2行で切れることがあるため。前：「ライブ・6件」で日付が無かった）
function memoryTileSub(group) {
  if (!group?.live?.title) return group?.dated === 0 ? `追加した日・${group.works.length}件` : `${group.works.length}件`; // 【v451 photo】
  const part = HOME_PART_SUFFIX.exec(group.live.title);
  return `${memoryTitle({ day: group.day })}${part ? ` ${part[2]}` : ""}・${group.works.length}件`;
}
const HOME_PART_SUFFIX = /^(.*\S)\s+(昼公演|夜公演|昼の部|夜の部|第?[1-9１-９]部(?:（[^）]{1,6}）)?)$/;
export function memoryOpenArgs(group) {
  if (group?.live) return { live: { liveId: group.live.liveId, title: group.live.title, date: group.day, venue: group.live.venue }, memory: true };
  return { day: group.day, memory: true };
}

// 【2026-12-19 v458 ui8】［＋ 写真・動画を選んで追加］の字の所に、折ってよい境目（<wbr>）を入れる（読み上げの名前・字は同じ）。
// 文字を大きくした SE でボタンの右が切れていた（「…を選んで追加」が見えない）→ 2行で「写真・動画を／選んで追加」
function withLabelBreaks(label, parts) {
  const text = label.querySelector(":scope > span:not(.ps-hub-plus)");
  if (text && text.textContent === parts.join("")) text.replaceChildren(...parts.flatMap((part, index) => (index > 0 ? [h("wbr"), part] : [part])));
  return label;
}

export function renderPhotoHome(content, api) {
  const accept = api.videoEnabled ? "image/*,video/*" : "image/*";
  const addButton = (id, label, className) => api.pickInput(label, { id, className, accept, multiple: true, icon: h("span", { class: "ps-hub-plus", "aria-hidden": "true", text: "＋" }), onFiles: (files) => api.push("album", { openAdd: true, files }) });
  // 【2026-12-19 v458 ui8】文字を大きくした SE で「写真・動画を保存して見…」と切れていた → 言葉の境目（<wbr>）で2行に（css の keep-all）
  const keepCount = h("small", { class: "ps-hub-count", id: "ps-home-album-count" }, "写真・動画を", h("wbr"), "保存して", h("wbr"), "見る場所");
  const hero = h("div", { class: "ps-home-hero-slot", id: "ps-home-hero" });
  const suggest = h("div", { class: "ps-home-suggest-slot", id: "ps-home-suggest" });
  const memories = h("div", { class: "ps-home-memories", id: "ps-home-memories", hidden: true });
  // 【v447 photo3】写真／動画の切り替え（両方あるときだけ）と、まとめ方の選ぶ欄の1行
  const kinds = h("div", { class: "ps-home-viewrow ps-home-kinds", id: "ps-home-kinds", hidden: true });
  const strip = h("div", { class: "ps-home-grid", id: "ps-hub-strip", hidden: true });
  const more = h("div", { class: "ps-home-more-slot", id: "ps-home-more-slot" });
  // 空のとき：何ができる場所か（見本の写真は使わない＝利用者の写真に見せない）と、追加したくなる一言
  const keepEmpty = h(
    "div",
    { class: "ps-home-empty", id: "ps-hub-keep-empty" },
    h("p", { class: "ps-lead ps-concept ps-home-lead", id: "ps-concept" }, "イコラブとの思い出を、", h("b", { text: "残して・飾って・楽しむ" })),
    h("p", { class: "ps-home-empty-title", text: "ライブや聖地の写真・動画を、選ぶだけで保存" }),
    withLabelBreaks(addButton("ps-home-add-files", "写真・動画を選んで追加", "ps-hub-button ps-hub-button--primary ps-home-empty-add"), ["写真・動画を", "選んで追加"]),
    h(
      "ul",
      { class: "ps-home-empty-list" },
      // 【v446 photo2】小さく短く。2つ目が「普通の写真アプリではなく、ここに残す理由」（公演・セトリ・曲とつながる）
      h("li", { text: "撮った日ごとに自動でまとまる（名前・アルバムは決めなくてOK）" }),
      h("li", {}, "その日に公演があれば、", h("b", { text: "セトリ・曲と一緒に" }), "ふり返れる"),
      h("li", { text: "再生・加工は、したいときに" }),
    ),
    h("p", { class: "ps-note ps-home-empty-note", text: "写真はこの端末のこのアプリの中にだけ保存します（外へ送りません。元の写真は写真アプリにそのまま）。" }),
  );
  const keep = h(
    "section",
    { class: "ps-hub ps-hub--keep ps-home-photos", id: "ps-hub-keep", "aria-labelledby": "ps-hub-keep-title" },
    h(
      "div",
      { class: "ps-home-top" },
      h("button", { type: "button", class: "ps-home-titlebtn", id: "ps-home-album-open", onclick: () => api.push("album", {}) }, h("b", { id: "ps-hub-keep-title" }, "思い出", h("wbr"), "アルバム"), keepCount),
      // 【v445 photo】加工（推しフォトスタジオ）の入口を［＋ 追加］の隣にも（v444 で一覧の下へ移り、写真が多いと何回もスクロールしないと見つからなかった）
      h("button", { type: "button", class: "ps-home-decorate", id: "ps-home-decorate", "aria-label": "推しフォトスタジオ（写真をかわいく加工）", title: "推しフォトスタジオ（写真をかわいく加工）", onclick: () => api.push("decorateHome", {}) }, lineIcon(ICONS.heart), h("span", { text: "加工" })),
      h("span", { class: "ps-home-top-add", id: "ps-home-top-add", hidden: true }),
    ),
    hero,
    suggest,
    kinds,
    strip,
    more,
    memories, // ほかの思い出（日・公演）の横の列は一覧の下（開いてすぐ写真が見えるように）
    keepEmpty,
  );
  // 飾る・楽しむ・そのほか：一覧の下に小さく（写真を見る前には出さない）
  const decorate = h(
    "button",
    { type: "button", class: "ps-home-tool ps-hub-decorate", id: "ps-hub-decorate", onclick: () => api.push("decorateHome", {}) },
    lineIcon(ICONS.heart),
    h("span", { class: "ps-main-texts" }, h("b", { id: "ps-hub-decorate-title", text: "推しフォトスタジオ" }), h("small", { text: "写真をかわいく加工" })),
  );
  const playButtons = h("div", { class: "ps-hub-actions ps-hub-actions--play", id: "ps-hub-play-buttons" });
  const playNote = h("small", { class: "ps-hub-count", id: "ps-hub-play-note", text: "スライドショー・動画の連続再生" });
  const play = h(
    "section",
    { class: "ps-hub ps-hub--play ps-home-play", id: "ps-hub-play", "aria-labelledby": "ps-hub-play-title" },
    h(
      "button",
      { type: "button", class: "ps-hub-head", id: "ps-hub-play-open", onclick: () => api.push("play", {}) },
      h("span", { class: "ps-hub-icon ps-hub-icon--play" }, lineIcon(PLAY_ICON)),
      h("span", { class: "ps-hub-titles" }, h("b", { id: "ps-hub-play-title", text: "思い出を再生する" }), playNote),
      h("span", { class: "ps-hub-go", text: "›" }),
    ),
    playButtons,
  );
  const tools = h(
    "section",
    { class: "ps-home-extra", id: "ps-top-more", "aria-label": "加工・再生・そのほか" },
    h("p", { class: "ps-home-extra-title", text: "飾る・楽しむ・そのほか" }),
    h(
      "div",
      { class: "ps-home-tools" },
      decorate,
      api.pickInput("写真を撮る", { id: "ps-take-photo", className: "ps-home-tool", capture: "environment", icon: lineIcon(ICONS.photo), sub: "撮ってすぐ飾る", onFiles: (files) => api.startFromFiles(files) }),
      api.storyEnabled ? h("button", { type: "button", class: "ps-home-tool", id: "ps-open-stories", "aria-label": "推し活ストーリー（写真を並べて、1日の思い出をふり返る）", onclick: () => api.push("stories", {}) }, lineIcon(ICONS.star), h("span", { class: "ps-main-texts" }, h("b", { text: "ストーリー" }), h("small", { text: "1日をふり返る" }))) : null,
      h("button", { type: "button", class: "ps-home-tool", id: "ps-open-backup", onclick: () => api.push("backup", {}) }, lineIcon(ICONS.download), h("span", { class: "ps-main-texts" }, h("b", { text: "バックアップ" }), h("small", { text: "機種変更の備え" }))),
    ),
    play,
  );
  put(content, keep, tools, api.aboutStudio());

  // 【v457 photo7】先に描く分の読み込み（多いときだけ）。全部の読み込みは、先に描く分を描いて最初の縮小画像が出てから頼む（下の previewShown）。
  // 測った結果：同じ入れ物の読み込みを同時に頼むと、あとから頼んだ少しの読み込み（新しい 120件）が全部の読み込みの後ろで待たされた（Chromium）。
  // WebKit では、全部の読み込みの間は部品（photoMemories.js）の読み込みや縮小画像の表示も待たされた（推定：どれも同じ裏の処理を通るため）。
  const previewRequest = api.loadPreviewWorks ? api.loadPreviewWorks().catch(() => null) : Promise.resolve(null);
  let previewShown = previewRequest;
  const loadAllWorks = () => previewShown.then(() => api.loadAllWorks());
  // 縮小画像の URL：同じ作品（同じ id・直した時刻・大きさ）なら、先に描いた分の URL を使い回す（描き直しで画像を読み直さない・ちらつかない）
  const thumbUrls = new Map();
  const thumbUrl = (work) => {
    const key = `${work.workId}:${work.updatedAt ?? ""}:${work.thumb?.size ?? ""}`;
    if (!thumbUrls.has(key)) thumbUrls.set(key, api.objectUrl(work.thumb));
    return thumbUrls.get(key);
  };

  import("./photoStudioImport.js")
    // 【v452 photo2】保存した数は保存先の作品で確かめ直す（途中で閉じたとき、記録が1件少ないことがあった）
    .then(async (module) => [module, await module.readUnfinishedImportChecked({ listWorks: loadAllWorks })])
    .then(([module, info]) => {
      if (!info || !api.isCurrent()) return;
      const notice = h(
        "div",
        { class: "ps-notice ps-hub-unfinished", id: "ps-hub-unfinished", role: "status" },
        h("p", { text: `前回のまとめて追加は、途中で終わっています（${info.total}件のうち ${info.saved}件を保存しました。保存できた分はアルバムに入っています）。同じ写真・動画を［＋ 追加］でもう一度選ぶと、まだ入っていない分だけを追加します（重複しません）。` }),
        h("button", { type: "button", class: "ps-text-button", id: "ps-hub-unfinished-close", text: "閉じる", onclick: () => { module.clearUnfinishedImport(); notice.remove(); } }),
      );
      hero.before(notice);
    })
    .catch(() => {});
  storageLow(api.nav)
    .then((low) => {
      if (!low || !api.isCurrent()) return;
      keep.append(
        h(
          "p",
          { class: "ps-notice ps-notice--warn ps-hub-space", id: "ps-hub-space-low" },
          `端末の空きが少なくなっています（このアプリが使える残り：約 ${Math.max(0, Math.floor(low.free / 1048576))}MB）。写真・動画をたくさん入れる前に、`,
          h("button", { type: "button", class: "ps-text-button", id: "ps-hub-space-backup", text: "バックアップ", onclick: () => api.push("backup", {}) }),
          "でファイルに残すと安心です。",
        ),
      );
    })
    .catch(() => {});
  // preview：先に描く分のとき { total（全部の数）, seichiLater（聖地巡礼の写真がまだ数に入っていない） }。全部を読んだあとは null
  const fill = (works, memoriesModule, preview = null) => {
      if (!api.isCurrent()) return;
      if (works.length === 0) {
        // 先に描いた分があるのに、全部を読んだら0件（その間にほかの画面で全部消した）：空のホームを描き直す
        if (!preview && keep.dataset.preview) {
          setChildren(content);
          renderPhotoHome(content, api);
          return;
        }
        setChildren(playButtons, h("p", { class: "ps-hub-empty", id: "ps-hub-play-empty", text: "写真・動画を入れると、ここからすぐ再生できます。" }));
        return;
      }
      keepEmpty.hidden = true;
      keepEmpty.querySelector("#ps-home-add-files")?.closest("label")?.remove();
      keep.querySelector("#ps-home-top-add")?.replaceWith(addButton("ps-home-add-files", "追加", "ps-button ps-button--small ps-home-add"));
      // SE の幅でも切れない短さ（「（読み込み中…）」は SE で切れた）。
      // 【v458 photo8】聖地巡礼の写真は全部の数にまだ入っていないので、そのときは数を出さない（途中の数を最後の数に見せない）
      // 【v458 統合】「写真 12・動画 0」を「・」の所でだけ折る（文字を大きくした SE で「動画／0」と数字だけ次の行に落ちた）。読み上げる文字は変えない
      const countLine = preview ? (preview.seichiLater ? "読み込み中" : `${preview.total}件・読み込み中`) : countText(works, api.videoEnabled);
      keepCount.replaceChildren(...countLine.split("・").flatMap((part, index) => [...(index > 0 ? ["・", h("wbr")] : []), h("span", { class: "ps-nowrap" }, part)]));
      // 先に描いた分か（全部を読んだら外す）。読み上げにも「まだ途中」と伝える
      if (preview) keep.dataset.preview = "1";
      else delete keep.dataset.preview;
      strip.setAttribute("aria-busy", preview ? "true" : "false");
      const groups = memoriesModule.memoryGroups(works);
      const openGroup = (group) => api.push("album", memoryOpenArgs(group));
      // 最近の思い出（いちばん新しく追加したまとまり）を大きく
      const latest = memoriesModule.latestMemory(groups);
      const cover = latest.works.find((work) => work.kind !== "video") ?? latest.works[0];
      setChildren(
        hero,
        h(
          "div",
          // 【v447 photo3】最近の思い出は小さく1行（写真の一覧を最初の画面に。前：画面の高さの 26% の大きな写真）
          { class: "ps-home-hero ps-home-hero--compact", id: "ps-home-hero-card" },
          h(
            "button",
            { type: "button", class: "ps-home-hero-open", id: "ps-home-hero-open", "aria-label": `最近の思い出「${memoryTitle(latest)}」を開く`, onclick: () => openGroup(latest) },
            h("img", { src: thumbUrl(cover), alt: "", decoding: "async" }),
            h(
              "span",
              { class: "ps-home-hero-text" },
              // 【v449 photo5】短く（前：「最近の思い出・ライブ」が SE で2行に折れた）。【v451 photo】撮影日の分からないものだけなら、日付は追加した日と分かるように
              h("small", { text: latest.live ? "最近のライブ" : latest.dated === 0 ? SAVED_DAY_NOTE : "最近の思い出" }),
              h("b", { id: "ps-home-hero-title", text: memoryTitle(latest) }),
              // 【v449 photo5】日付・枚数を先に、長い会場は最後（切れるのは会場だけ。前：日付・会場・枚数の順で、SE では枚数が見えなかった）
              h("span", { text: [latest.live?.title ? memoryTitle({ day: latest.day }) : "", countText(latest.works, api.videoEnabled && latest.videos > 0), latest.live?.venue || ""].filter(Boolean).join("・") }),
            ),
          ),
          h("button", { type: "button", class: "ps-home-hero-play", id: "ps-home-hero-play", "aria-label": "この思い出を再生する", onclick: () => api.openPlayer(latest.photos > 0 ? latest.works.filter((work) => work.kind !== "video") : latest.works, latest.photos > 0 ? "slideshow" : "videos", memoryTitle(latest)) }, lineIcon(PLAY_ICON), h("span", { text: "再生" })),
        ),
      );
      // 写真・動画の一覧（3列）。思い出の新しい順・日ごとの見出し。多いときは最初の60件だけ（残りは思い出アルバムで）
      // 【v447 photo3】まとめ方（日・月・年・公演・追加した順）を小さな選ぶ欄で。日ごと・公演ごとの見出しは押すとその思い出へ
      let kind = "all";
      let groupMode = readHomeGroup();
      const groupSelect = h(
        "select",
        { class: "pfe-select ps-round-select ps-home-groupsel", id: "ps-home-group", "aria-label": "一覧のまとめ方" },
        HOME_GROUPS.map((item) => h("option", { value: item.id, text: item.label, selected: item.id === groupMode })),
      );
      groupSelect.addEventListener("change", () => {
        groupMode = groupSelect.value;
        writeHomeGroup(groupMode);
        drawGrid();
      });
      const ordered = [...groups].sort((a, b) => b.newest - a.newest || (a.day < b.day ? 1 : -1));
      const drawKinds = () => {
        const counts = { all: works.length, photo: works.filter((work) => work.kind !== "video").length, video: works.filter((work) => work.kind === "video").length };
        const both = api.videoEnabled && counts.video > 0 && counts.photo > 0;
        kinds.hidden = !both;
        setChildren(
          kinds,
          both
            ? h(
                "div",
                { class: "ps-album-kinds", role: "radiogroup", "aria-label": "見るもの" },
                [["all", "すべて"], ["photo", "写真"], ["video", "動画"]].map(([id, label]) =>
                  h("button", { type: "button", class: "ps-kind-button", role: "radio", "aria-checked": kind === id ? "true" : "false", dataset: { kind: id }, text: preview ? label : `${label} ${counts[id]}`, disabled: Boolean(preview), onclick: () => { kind = id; drawKinds(); drawGrid(); } }),
                ),
              )
            : null,
        );
      };
      const drawGrid = () => {
        const test = (work) => kind === "all" || (kind === "video" ? work.kind === "video" : work.kind !== "video");
        const total = preview ? preview.total : works.filter(test).length;
        const sections = homeSections(groupMode, ordered, works);
        const all = sections.flatMap((section) => section.works.filter(test));
        const nodes = [];
        let shown = 0;
        for (const section of sections) {
          const list = section.works.filter(test);
          if (list.length === 0 || shown >= HOME_GRID_MAX) continue;
          const take = list.slice(0, HOME_GRID_MAX - shown);
          nodes.push(
            section.open
              ? h("button", { type: "button", class: "ps-home-day ps-home-day--open", dataset: { day: section.open.day }, "aria-label": `${section.title}の思い出を開く`, onclick: () => openGroup(section.open) }, sectionTitle(section), h("small", { text: `${section.works.length}件 ›` }))
              : h("p", { class: "ps-home-day" }, sectionTitle(section), h("small", { text: `${section.works.length}件` })),
          );
          nodes.push(
            h(
              "div",
              { class: "ps-home-grid-row" },
              take.map((work) =>
                h(
                  "button",
                  { type: "button", class: "ps-hub-thumb", dataset: { workId: work.workId }, "aria-label": `${work.kind === "video" ? "動画" : "写真"}を大きく見る`, onclick: () => api.openViewer(all, all.indexOf(work)) },
                  h("img", { src: thumbUrl(work), alt: "", decoding: "async", loading: "lazy" }),
                  work.kind === "video" ? h("span", { class: "ps-hub-thumb-video", "aria-hidden": "true", text: "▶" }) : null,
                ),
              ),
            ),
          );
          shown += take.length;
        }
        // まとめ方の選ぶ欄は、最初の見出しと同じ行の右に（1行ぶん増やさない）
        if (works.length >= 2 && nodes.length > 0) nodes[0] = h("div", { class: "ps-home-gridhead" }, nodes[0], groupSelect);
        strip.hidden = false;
        setChildren(strip, nodes);
        // 【v458 photo8】先に描く分で聖地巡礼の写真の数が分からないときは、数を出さない（全部を読んだら数つきに）
        const allLabel = preview?.seichiLater ? "すべてを見る" : `すべて（${total}件）を見る`;
        setChildren(more, total > shown ? h("button", { type: "button", class: "ps-button ps-button--ghost ps-home-all", id: "ps-hub-more", onclick: () => api.push("album", {}) }, h("b", { text: allLabel }), h("small", { text: "アルバム・探す・選ぶ" })) : h("button", { type: "button", class: "ps-text-button ps-home-all-link", id: "ps-home-all-link", onclick: () => api.push("album", {}) }, "アルバム・探す・選ぶ ›"));
      };
      // 【v457 photo7】先に描く分では、ここまで（写真の一覧）と［すべて（N件）を見る］だけ。
      // 写真／動画の切り替えは、数を出さずに押せない形で場所だけ取る（全部を読んだあとに一覧が下へずれないように）
      if (preview) {
        drawKinds();
        drawGrid();
        return;
      }
      drawKinds();
      drawGrid();
      // 公演の候補（公演がまだ入っていない日のうち、新しい1日だけ）。データは使うときだけ読む
      // 【v445】ライブ履歴・セトリの公演が無いときは、カレンダー（公式の予定）のライブ・お話し会なども候補に（firstLiveSuggestion）
      memoriesModule
        .firstLiveSuggestion(groups, { loadCalendar: api.loadCalendar })
        .then((need) => {
          if (!api.isCurrent()) return;
          if (!need || !api.updateWorks) return;
          const card = liveSuggestCard(need, { api, memoriesModule, after: () => renderPhotoHome(content, api) });
          if (!card) return;
          card.classList.add("is-thin"); // 【v447 photo3】ホームでは1〜2行の細い帯（あとからでも、日の思い出・選ぶ帯の［公演を選ぶ］で付けられる）
          setChildren(suggest, card);
        })
        .catch(() => {});
      // 思い出（ほかの日・公演）の横の列＋過去の今ごろ
      const others = groups.filter((group) => group !== latest).slice(0, HOME_MEMORY_CARDS);
      const past = works.filter((work) => isOnThisDay(work));
      // 【v445 photo】1年のふり返りの入口（控えめ：思い出の列の最初に、ほかの思い出と同じ大きさで1つ）
      const reviewYear = memoriesModule.defaultReviewYear(works);
      const yearCard = reviewYear ? yearEntryCard(works, reviewYear, api, memoriesModule) : null;
      if (others.length > 0 || past.length > 0 || yearCard) {
        memories.hidden = false;
        setChildren(
          memories,
          h("p", { class: "ps-home-section-title", text: "思い出" }),
          h(
            "div",
            { class: "ps-home-memory-row", id: "ps-home-memory-row" },
            yearCard,
            past.length > 0 ? h("button", { type: "button", class: "ps-home-memory ps-home-memory--past ps-hub-onthisday", id: "ps-hub-onthisday", onclick: () => api.push("album", { smart: "on-this-day" }) }, h("img", { src: thumbUrl(past.find((work) => work.kind !== "video") ?? past[0]), alt: "", decoding: "async", loading: "lazy" }), h("b", { text: "過去の今ごろ" }), h("small", { text: `（${past.length}件）を見る ›` })) : null,
            others.map((group) => {
              const image = group.works.find((work) => work.kind !== "video") ?? group.works[0];
              return h("button", { type: "button", class: `ps-home-memory${group.live ? " is-live" : ""}`, dataset: { day: group.day }, onclick: () => openGroup(group) }, h("img", { src: thumbUrl(image), alt: "", decoding: "async", loading: "lazy" }), group.live ? h("b", { text: memoryTitle(group) }) : h("b", { class: "is-date" }, ...dateTitleNodes(memoryTitle(group))), h("small", { text: memoryTileSub(group) }));
            }),
          ),
        );
      }
      const modes = playableModes(works, { videoEnabled: api.videoEnabled });
      playNote.textContent = modes.map((item) => item.label).join("・");
      setChildren(
        playButtons,
        modes
          .filter((item) => item.mode !== "mixed")
          .map((item) =>
            h("button", { type: "button", class: "ps-hub-button ps-play-quick", id: `ps-hub-play-${item.mode}`, onclick: () => api.openPlayer(worksForMode(works, item.mode), item.mode, "思い出アルバム") }, lineIcon(PLAY_ICON), item.mode === "slideshow" ? "スライドショー" : "動画を続けて"),
          ),
        modes.some((item) => item.mode === "mixed") ? h("button", { type: "button", class: "ps-hub-button ps-hub-button--ghost", id: "ps-hub-play-more", onclick: () => api.push("play", {}) }, "まぜて再生・そのほか") : null,
      );
  };
  const memoriesReady = import("./photoMemories.js");
  // 先に描く分（多いときだけ）。全部が先に届いたら使わない
  let fullArrived = false;
  if (api.loadPreviewWorks) {
    previewShown = Promise.all([previewRequest, memoriesReady])
      .then(([preview, memoriesModule]) => {
        if (!preview || preview.works.length === 0 || fullArrived || !api.isCurrent()) return null;
        fill(preview.works, memoriesModule, { total: preview.total, seichiLater: Boolean(preview.seichiLater) });
        return imagesShown(keep, PREVIEW_IMAGES_WAITED, PREVIEW_WAIT_MS);
      })
      .catch(() => null);
  }
  Promise.all([loadAllWorks(), memoriesReady])
    .then(([works, memoriesModule]) => {
      fullArrived = true;
      fill(works, memoriesModule);
    })
    .catch(() => {});
}

// 【v457 photo7】先に描いたあと、全部の読み込みを頼む前に待つ：最初の数枚の縮小画像が出るまで（長くても PREVIEW_WAIT_MS）
export const PREVIEW_IMAGES_WAITED = 12; // 最近の思い出＋一覧の最初の数行（iPhone の1画面ぶん）
export const PREVIEW_WAIT_MS = 1500;
export function imagesShown(root, count, ms) {
  const images = [...root.querySelectorAll("img")].slice(0, count);
  const decoded = Promise.all(images.map((image) => (typeof image.decode === "function" ? image.decode().catch(() => {}) : Promise.resolve())));
  return Promise.race([decoded, new Promise((resolve) => setTimeout(resolve, ms))]);
}

// 【v445 photo】「〇〇年のふり返り」の入口のカード（画面は js/photoYearReview.js。開いたときだけ読む）
export function yearEntryCard(works, year, api, memoriesModule) {
  const list = works.filter((work) => memoriesModule.memoryDay(work).startsWith(`${year}-`));
  if (!year || list.length === 0) return null;
  const cover = list.find((work) => work.favorite && work.kind !== "video") ?? list.find((work) => work.kind !== "video") ?? list[0];
  return h(
    "button",
    { type: "button", class: "ps-home-memory ps-home-year", id: "ps-home-year", dataset: { year }, onclick: () => api.push("yearReview", { year }) },
    h("span", { class: "ps-home-year-cover" }, h("img", { src: api.objectUrl(cover.thumb), alt: "", decoding: "async", loading: "lazy" }), h("span", { class: "ps-home-year-badge", "aria-hidden": "true", text: year })),
    h("b", { text: `${year}年のふり返り` }),
    h("small", { text: `${list.length}件` }),
  );
}

// 「この日は公演がありました。この公演の思い出にしますか？」（1日分だけ。押したときだけまとめる）
// need：{ group, candidates }。after()：まとめたあとに描き直す
export function liveSuggestCard(need, { api, memoriesModule, after, id = "ps-live-suggest" }) {
  const { group } = need;
  // 【v451 photo】日付の分かる作品があるまとまりでは、撮影日の分からない作品（保存した日でここに並んだもの）は付けない（別の日の写真かもしれない）
  const datedOnly = Number.isFinite(group.dated) && group.dated > 0 && group.dated < group.works.length;
  const linkable = group.works.filter((work) => !work.virtual && (!datedOnly || memoriesModule.isDatedWork(work)));
  const undatedLeft = datedOnly ? group.works.filter((work) => !work.virtual).length - linkable.length : 0;
  // 【v452 photo2】聖地巡礼の写真（virtual）は公演を付けない。前は数にも説明にも出ず、「9件の日なのに6件」と理由が分からなかった
  const seichiLeft = group.works.filter((work) => work.virtual).length;
  // 【v452 photo2】前の日の公演（深夜の写真だけ）の候補があるときは、その日の公演に付けるのは深夜（0〜5時）以外の写真だけ。
  // 前：［DAY2］を押すと、DAY1 の帰りの深夜の写真（10/16 の 1時など）まで DAY2（10/16 の 18時開演）に付いた
  const lateIds = new Set(need.candidates.find((candidate) => candidate.lateNight)?.lateIds ?? []);
  const target = linkable.map((work) => work.workId);
  const sameDayTarget = lateIds.size > 0 ? target.filter((workId) => !lateIds.has(workId)) : target;
  // 深夜の写真しか無い日は、その日の公演（夕方から）を候補に出さない（深夜の写真は前の日の候補だけ）
  const candidates = need.candidates.filter((candidate) => candidate.lateNight || sameDayTarget.length > 0);
  const lateLeft = target.length - sameDayTarget.length;
  // 【v451 photo・レビュー#2】付けられる作品が0件なら、候補のカードは出さない（押しても何も起きないカードになる）。呼ぶ側は null を飛ばす
  if (target.length === 0 || candidates.length === 0) return null;
  const status = h("p", { class: "ps-status", role: "status", "aria-live": "polite" });
  // 【v445】カレンダー（公式の予定）から来た候補は、そうと分かるように「（公式の予定）」を付ける
  const baseLabel = (candidate) => `${candidate.title}${candidate.dayLabel ? ` ${candidate.dayLabel}` : ""}${candidate.venue ? `（${candidate.venue}）` : candidate.calendar ? "（公式の予定）" : candidate.exact ? "" : "（期間中の日）"}`;
  // 【v448 photo4】前の日の公演（深夜の写真だけに付ける候補）は、そうと分かる名前に
  const label = (candidate) => (candidate.lateNight ? `前の日：${candidate.title}${candidate.dayLabel ? ` ${candidate.dayLabel}` : ""}（深夜の${candidate.lateCount}件）` : baseLabel(candidate));
  const single = candidates.length === 1;
  // 【v445 photo】1つだけのときは、文を左・ボタンを右に縦に並べた小さなカード（v444：文2行＋ボタンの行で約105px、写真の一覧が下がった）
  const card = h("div", { class: `ps-live-suggest${single ? " is-compact" : ""}`, id, dataset: { day: group.day } });
  const link = async (candidate) => {
    if (target.length === 0) return;
    card.querySelectorAll("button").forEach((button) => (button.disabled = true));
    try {
      // 【v448 photo4】前の日の公演：深夜（0時〜5時前）の写真だけに付け、「自分で入れた日」を前の日に（撮影日時は変えない）
      if (candidate.lateNight) await api.updateWorks(candidate.lateIds ?? [], { ...memoriesModule.liveFieldsFor(candidate), lateNightDate: candidate.date });
      else await api.updateWorks(sameDayTarget, memoriesModule.liveFieldsFor(candidate));
      after?.(candidate);
    } catch {
      status.className = "ps-status is-error";
      status.textContent = "まとめられませんでした。もう一度お試しください（写真はそのままです）。";
      card.querySelectorAll("button").forEach((button) => (button.disabled = false));
    }
  };
  // 【v452 photo2】入れない理由を、種類ごとに短く（撮影日が分からない／聖地巡礼の写真）
  const leftParts = [undatedLeft > 0 ? `撮影日の分からない${undatedLeft}件` : "", seichiLeft > 0 ? `聖地巡礼の写真${seichiLeft}件` : ""].filter(Boolean);
  const explain = `行った公演・イベントならまとめると「ライブの思い出」になります（ライブ履歴の公演ならセトリ付き。行ったかどうかは、アプリでは決めません）。${leftParts.length > 0 ? `${leftParts.join("・")}は入れません（${undatedLeft > 0 ? "あとで［公演を選ぶ］で付けられます" : "聖地巡礼の写真には公演を付けません"}）。` : ""}`;
  const lead = `${memoryTitle({ day: group.day })}の${target.length}件`;
  // 【v451 photo・レビュー③】入れない件数は、説明の文（ホームでは畳まれて見えない）とは別に、短く1行で見せる
  const undatedLine = () => (leftParts.length > 0 ? h("p", { class: "ps-live-suggest-undated", id: `${id}-undated`, text: `${leftParts.join("・")}は入れません` }) : null);
  const no = h("button", { type: "button", class: "ps-text-button ps-live-suggest-no", id: `${id}-no`, text: single ? "ちがう" : "どれでもない", onclick: () => { memoriesModule.dismissDay(group.day); dismissed(); } });
  // 【v446 photo2】［ちがう］のあと：あとから自分で選べることを1行だけ（数秒で消える。カードの高さより小さい）
  const dismissed = () => {
    const later = h("p", { class: "ps-live-suggest-after", id: `${id}-later`, role: "status" }, h("small", { class: "ps-note", text: "あとから、その日の思い出の［公演を選ぶ］で付けられます。" }));
    card.replaceWith(later);
    setTimeout(() => later.remove(), 6000);
  };
  if (single && candidates[0].lateNight) {
    // 【v448 photo4】深夜の写真だけ：「前の日の公演の帰り？」と聞く（勝手には付けない）
    const candidate = candidates[0];
    const [, month, date] = group.day.split("-").map(Number);
    // 1行目に「何を聞いているか」を短く（SE でも切れない）。2行目は公演名だけ（長ければ…で切れてもよい）
    const lateLead = `${month}/${date} 深夜（0〜5時）の${candidate.lateCount}件は前の日の帰り？`;
    const liveName = `「${candidate.title}${candidate.dayLabel ? ` ${candidate.dayLabel}` : ""}」`;
    const lateExplain = `前の日の公演の帰りに撮った写真なら、前の日の思い出にまとめます（撮影日時はそのまま。あとで外せます）。`;
    card.classList.add("is-late");
    card.append(
      h("p", { class: "ps-live-suggest-title", title: `${month}/${date}の深夜（0〜5時）に撮った${candidate.lateCount}件は、前の日の${liveName}の帰りの写真ですか？${lateExplain}` }, h("small", { class: "ps-live-suggest-lead", text: lateLead }), h("b", { class: "ps-live-suggest-name", text: liveName })),
      h("p", { class: "ps-note ps-live-suggest-late-note", text: lateExplain }),
      h("div", { class: "ps-live-suggest-buttons" }, h("button", { type: "button", class: "ps-button ps-button--small", id: `${id}-link`, "aria-label": `深夜の${candidate.lateCount}件を前の日の「${baseLabel(candidate)}」の思い出にまとめる`, onclick: () => link(candidate) }, "前の日の思い出に"), no),
      status,
    );
    return card;
  }
  if (single) {
    const full = `${lead}は「${label(candidates[0])}」の日です。`;
    // 【v446 photo2】セトリのある公演なら、ボタンの名前で「ここに残す理由」（セトリ付きになる）を短く伝える（説明文は増やさない）
    // 公式の予定から来た候補は、名前が長くて「（公式の予定）」が切れることがあるので、1行目に書く
    // （SE の幅でも切れないように：1行目は「5/3（日）の12件は」と短く、「公式の予定」は2行目の先頭に）
    const calendar = Boolean(candidates[0].calendar);
    const [, month, date] = group.day.split("-").map(Number);
    const shortLead = `${month}/${date}（${"日月火水木金土"[new Date(`${group.day}T12:00`).getDay()]}）の${target.length}件は`;
    card.append(
      h("p", { class: "ps-live-suggest-title", title: `${full}${explain}` }, h("small", { class: "ps-live-suggest-lead", text: shortLead }), h("b", { class: "ps-live-suggest-name", text: calendar ? `公式の予定「${candidates[0].title}」の日です` : `「${label(candidates[0])}」の日です` })),
      ...[undatedLine()].filter(Boolean),
      h("p", { class: "ps-note", text: explain }),
      h("div", { class: "ps-live-suggest-buttons" }, h("button", { type: "button", class: "ps-button ps-button--small", id: `${id}-link`, "aria-label": `この日の写真・動画を「${label(candidates[0])}」の思い出にまとめる`, onclick: () => link(candidates[0]) }, candidates[0].performanceId ? "セトリ付きの思い出に" : "思い出にする"), no),
      status,
    );
    return card;
  }
  card.append(
    h("p", { class: "ps-live-suggest-title", title: explain }, h("b", { text: lead }), " の日は、公演・イベントがいくつかあります。"),
    ...[undatedLine()].filter(Boolean),
    h("p", { class: "ps-note", text: explain }),
    h(
      "div",
      { class: "ps-live-suggest-buttons" },
      // 【v452 photo2】深夜の写真を前の日の候補に分けたときは、その日の公演のボタンに「何件に付けるか」も出す
      candidates.slice(0, 4).map((candidate, index) => h("button", { type: "button", class: "ps-button ps-button--small", id: index === 0 ? `${id}-link` : `${id}-link-${index}`, onclick: () => link(candidate) }, `${label(candidate)}${!candidate.lateNight && lateLeft > 0 ? `・5時以降の${sameDayTarget.length}件` : ""}`)),
      no,
    ),
    status,
  );
  return card;
}

// ---- 飾る（完成例を大きく → 写真を選ぶ） ----
// api：{ push, pickInput, startFromFiles, makeShowcase(), objectUrl, loadStudioWorks() → Promise<作品（新しい順）>, hasSeichiPhotos, videoEnabled, isCurrent }
export function renderDecorateHome(content, api) {
  const recent = h("div", { class: "ps-recent", id: "ps-recent", hidden: true });
  put(
    content,
    h("p", { class: "ps-lead", id: "ps-decorate-lead", text: "写真を選ぶだけで、すぐにかわいく完成します。文字や色は、あとから自由に。" }),
    api.makeShowcase().element,
    h(
      "div",
      { class: "ps-main-actions", id: "ps-main-actions" },
      api.pickInput("写真・動画を選んで飾る", {
        id: "ps-pick-photo",
        className: "ps-main ps-main--primary",
        accept: api.videoEnabled ? "image/*,video/*" : "image/*",
        multiple: true,
        icon: h("span", { class: "ps-main-icon" }, lineIcon(ICONS.images)),
        sub: "1枚でも、2〜4枚を並べても",
        onFiles: (files) => api.startFromFiles(files),
      }),
      h(
        "div",
        { class: "ps-main-row" },
        h("button", { type: "button", class: "ps-main ps-main--sub", id: "ps-decorate-from-album", onclick: () => api.push("album", { pickFor: "decorate" }) }, h("span", { class: "ps-main-icon" }, lineIcon(ICONS.book)), h("span", { text: "アルバムから選ぶ" })),
        api.pickInput("写真を撮る", { id: "ps-decorate-take-photo", className: "ps-main ps-main--sub", capture: "environment", icon: h("span", { class: "ps-main-icon" }, lineIcon(ICONS.photo)), onFiles: (files) => api.startFromFiles(files) }),
      ),
      api.hasSeichiPhotos() ? h("button", { type: "button", class: "ps-text-button", id: "ps-open-seichi-pick", onclick: () => api.push("seichiPick", {}) }, lineIcon(ICONS.photo), "聖地巡礼で撮った写真から飾る") : null,
    ),
    recent,
  );
  api
    .loadStudioWorks()
    .then((works) => {
      const decorated = works.filter((work) => work.kind !== "plain");
      if (!api.isCurrent() || decorated.length === 0) return;
      recent.hidden = false;
      setChildren(
        recent,
        h("p", { class: "pfe-step-label", text: "飾った作品" }),
        h(
          "div",
          { class: "ps-recent-strip", id: "ps-recent-strip" },
          decorated.slice(0, 8).map((work) =>
            h(
              "button",
              { type: "button", class: "ps-recent-item", dataset: { workId: work.workId }, "aria-label": work.title || work.eventName || "作品", onclick: () => api.push("work", { workId: work.workId }) },
              h("img", { src: api.objectUrl(work.thumb), alt: "", loading: "lazy" }),
              work.kind === "video" ? h("span", { class: "ps-video-badge", text: "▶" }) : null,
            ),
          ),
        ),
      );
    })
    .catch(() => {});
}

// ---- 楽しむ（再生）：どれを・どう再生するか ----
// api：{ push, loadAllWorks, listAlbums() → Promise<albums>, workInAlbum(work, albumId), openPlayer, videoEnabled, storyEnabled, isCurrent }
// args：{ albumId? }（はじめに選んでおくアルバム）
export async function renderPlayHome(content, api, args = {}) {
  let works = [];
  let albums = [];
  try {
    [works, albums] = await Promise.all([api.loadAllWorks(), api.listAlbums()]);
  } catch {
    works = [];
  }
  if (!api.isCurrent()) return;
  let source = typeof args.albumId === "string" ? args.albumId : "all";
  const sourceRow = h("div", { class: "ps-chips ps-play-sources", role: "radiogroup", "aria-label": "どの写真・動画を再生するか", id: "ps-play-sources" });
  const list = h("div", { class: "ps-play-list", id: "ps-play-list" });
  const sources = () => [
    { id: "all", name: "すべて", works },
    ...(works.some((work) => work.favorite) ? [{ id: "fav", name: "お気に入り", works: works.filter((work) => work.favorite) }] : []),
    // 【v441 fix-photo V-03】「すべて」と同じ中身になるアルバム（全部が「その他」のときなど）は並べない（前：「すべて（54）」「その他（54）」が並んだ）
    ...albums.map((album) => ({ id: album.albumId, name: album.name, works: works.filter((work) => api.workInAlbum(work, album.albumId)) })).filter((item) => item.works.length > 0 && item.works.length < works.length),
  ];
  const draw = () => {
    const all = sources();
    if (!all.some((item) => item.id === source)) source = "all";
    const current = all.find((item) => item.id === source);
    setChildren(
      sourceRow,
      all.map((item) => h("button", { type: "button", class: "ps-chip", role: "radio", "aria-checked": item.id === source ? "true" : "false", dataset: { source: item.id }, text: `${item.name}（${item.works.length}）`, onclick: () => { source = item.id; draw(); } })),
    );
    const modes = playableModes(current.works, { videoEnabled: api.videoEnabled });
    setChildren(
      list,
      modes.length === 0
        ? h("p", { class: "ps-empty", id: "ps-play-empty" }, "まだ写真・動画がありません。", h("button", { type: "button", class: "ps-text-button", id: "ps-play-add", text: "思い出アルバムに追加する", onclick: () => api.push("album", {}) }))
        : modes.map((item) =>
            h(
              "button",
              { type: "button", class: "ps-play-card", id: `ps-play-${item.mode}`, onclick: () => api.openPlayer(worksForMode(current.works, item.mode), item.mode, current.id === "all" ? "思い出アルバム" : current.name) },
              h("span", { class: "ps-hub-icon ps-hub-icon--play" }, lineIcon(PLAY_ICON)),
              h("span", { class: "ps-hub-titles" }, h("b", { text: item.label }), h("small", { text: `${item.sub}（${item.unit} ${item.count}）` })),
            ),
          ),
      // 【v442】ランダム思い出再生：選んだまとまりを、毎回ちがう順番で（設定のランダムは変えない。この再生だけ）
      modes.length > 0 && current.works.length >= 3
        ? h(
            "button",
            { type: "button", class: "ps-play-card", id: "ps-play-random", onclick: () => { const list = shuffled(current.works); api.openPlayer(list, randomMode(list), current.id === "all" ? "思い出アルバム" : current.name); } },
            h("span", { class: "ps-hub-icon ps-hub-icon--play" }, lineIcon(SPARKLE_ICON)),
            h("span", { class: "ps-hub-titles" }, h("b", { text: "ランダムに思い出を再生" }), h("small", { text: `毎回ちがう順番で（${current.works.length}件から）` })),
          )
        : null,
    );
  };
  draw();
  put(
    content,
    h("p", { class: "ps-lead", text: "アルバムの写真・動画を、大きな画面で続けて見られます。" }),
    h("p", { class: "pfe-step-label", text: "どれを再生する？" }),
    sourceRow,
    list,
    h("p", { class: "ps-note", id: "ps-play-settings-note", text: "再生中に［設定］で、写真を見せる時間・ランダム・くり返し・順番を変えられます。選んだものだけ再生したいときは、思い出アルバムで［選ぶ］→［再生］。" }),
    api.storyEnabled
      ? h(
          "button",
          { type: "button", class: "ps-hub ps-hub--row", id: "ps-play-stories", onclick: () => api.push("stories", {}) },
          h("span", { class: "ps-hub-icon" }, lineIcon(SPARKLE_ICON)),
          h("span", { class: "ps-hub-titles" }, h("b", { text: "推し活ストーリー" }), h("small", { text: "写真を選んで並べ、1日の思い出を短い話にして見る" })),
          h("span", { class: "ps-hub-go", "aria-hidden": "true", text: "›" }),
        )
      : null,
  );
}

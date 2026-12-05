// 聖地巡礼モードの「自分だけの記録」の画面（2026-12-05 v438 新設）。写真の画面（js/seichiPhotoScreen.js）の中の一部として、開いたときだけ読み込む。
//
// 本人の追加の依頼（REQUEST_ADDENDUM 2026-12-05 の 4）：アプリに載っていない場所でも、写真を撮って記録したい。
//   A 写真だけ残す      … 撮る・選ぶ → そのままマイ巡礼へ（入力なし）
//   B 自由に写真を比べる … 登録済みの聖地を選ばずに、左＝参考写真・右＝自分の写真（今の「参考写真と比べる」の画面をそのまま使う。js/seichiPhotoScreen.js）
//   C 自分だけの聖地を登録 … 名前も写真も任意。詳しい情報（訪問日・曲・メンバー・作品・メモ・お気に入り・地図上の位置）は開いたときだけ
// この画面が受け持つ「中身の切り替え」（mode）：
//   memory-start（3つの入口）／memory-photo（写真だけ残す：保存して結果）／memory-new（C の登録）／memory-edit（直す）／
//   memory（1件の詳細）／memory-link（公開の聖地に関連付ける）／memory-location（地図で位置を決める）
//
// 【守ること】
// ・この端末の中だけ（記録は js/seichiPersonalStore.js の localStorage、写真は js/seichiPhotoStore.js の IndexedDB）。どこへも送らない。
// ・公開の聖地とはっきり分ける：「自分だけの記録」の札・説明を出す。公開の聖地の一覧・地図・件数・質問AI には入れない。
// ・写真の位置情報（GPS）は読まない（撮影日時だけを js/photoExif.js で読む）。地図上の位置は、本人が押したときだけ保存する。
// ・必須の入力はない（名前が無ければ「名前未設定の思い出」）。撮影日（写真）と保存日（アプリに入れた日）を分けて出す。
// ・データの文字は textContent で入れる（innerHTML にデータを入れない）。
import { iconSvg } from "./seichiArt.js";
import { processPhotoFile, photoErrorText } from "./seichiPhotoImage.js";
import { readPhotoTakenDate } from "./photoExif.js";
import { photoStoreErrorText } from "./seichiPhotoStore.js";
import { todayInJapan } from "./seichiStore.js";
import { memoryDisplayName, MEMORY_NAME_MAX, MEMORY_MEMO_MAX, MEMORY_WORK_MAX, MEMORY_SONGS_MAX, MEMORY_KIND_LABELS } from "./seichiPersonalStore.js";
import { SONGS } from "./data/songs.js";
import { MEMBERS } from "./data/members.js";

export const MEMORY_MODE_TITLES = {
  "memory-start": "思い出を残す",
  "memory-photo": "写真だけ残す",
  "memory-new": "自分だけの聖地を登録",
  "memory-edit": "記録を直す",
  memory: "自分だけの記録",
  "memory-link": "公開の聖地に関連付ける",
  "memory-location": "地図で位置を決める",
};
export const MEMORY_MODES = new Set(Object.keys(MEMORY_MODE_TITLES));
// 一度に保存する写真の数の上限（iPhone で一度にたくさん選んでも、メモリーが足りなくならないように）
export const MEMORY_PICK_MAX = 20;
export const KIND_LABELS = MEMORY_KIND_LABELS;
export const PRIVATE_NOTE = "自分だけの記録です（この端末の中だけ）。公開の聖地の一覧・地図・件数・質問AI には出ません。";

// ---- 小さな DOM の部品（js/seichiPhotoScreen.js と同じ書き方。文字はいつも textContent） ----
function h(tag, props = {}, ...children) {
  const element = document.createElement(tag);
  Object.entries(props ?? {}).forEach(([key, value]) => {
    if (value === null || value === undefined || value === false) return;
    if (key === "class") element.className = value;
    else if (key === "text") element.textContent = value;
    else if (key === "dataset") Object.assign(element.dataset, value);
    else if (key.startsWith("on") && typeof value === "function") element.addEventListener(key.slice(2), value);
    else if (key === "hidden") element.hidden = true;
    else if (value === true) element.setAttribute(key, "");
    else element.setAttribute(key, String(value));
  });
  children.flat(Infinity).forEach((child) => {
    if (child === null || child === undefined || child === false) return;
    element.append(child instanceof Node ? child : document.createTextNode(String(child)));
  });
  return element;
}

function put(parent, ...children) {
  children.flat(Infinity).forEach((child) => {
    if (child === null || child === undefined || child === false) return;
    parent.append(child);
  });
}

export function formatDate(date) {
  if (!date) return "";
  const [y, m, d] = date.split("-").map(Number);
  return `${y}年${m}月${d}日`;
}

function shortDate(date) {
  if (!date) return "";
  const [, m, d] = date.split("-").map(Number);
  return `${m}月${d}日`;
}

// 時刻（ミリ秒）→ 日本時間の日付
function dayOfTime(time) {
  return todayInJapan(new Date(Number.isFinite(time) && time > 0 ? time : Date.now()));
}

// 写真を選ぶボタン（<label> の中に <input type="file">。capture を付けない＝iPhone・Android は「写真を撮る／写真を選ぶ」をその場で選べる）
export function pickButton(text, { id = null, className = "seichi-button", multiple = true, icon = null, onFiles, sub = null }) {
  const input = h("input", { type: "file", accept: "image/*", class: "seichi-file-input", id, multiple, "aria-label": text });
  input.addEventListener("change", () => {
    const files = [...(input.files ?? [])];
    input.value = ""; // 同じ写真をもう一度選んでも change が来るように
    if (files.length > 0) onFiles(files);
  });
  return h("label", { class: `${className} seichi-file-button` }, icon ? iconSvg(icon, "seichi-button-icon") : null, sub ? h("span", { class: "seichi-pick-text" }, h("b", { text }), h("small", { text: sub })) : text, input);
}

// ---- 状態（この画面の中だけ） ----
const local = {
  draft: null, // memory-new の途中：{ items: [{ images, taken, url }], location, values }
  geolocation: null,
};

// 画面を出るとき（js/seichiPhotoScreen.js が呼ぶ）：登録の途中の写真を手放す
export function clearMemoryDraft() {
  local.draft?.items?.forEach((item) => item.url && URL.revokeObjectURL(item.url));
  local.draft = null;
}

// mode ごとに描く。api：js/seichiPhotoScreen.js が渡す（stores・画面の移動・object URL・共有・フォトスタジオ）
export function renderMemoryMode(mode, args, api) {
  if (mode === "memory-start") renderStart(api);
  else if (mode === "memory-photo") renderPhotoOnly(args, api);
  else if (mode === "memory-new") renderForm(args, api, { isNew: true });
  else if (mode === "memory-edit") renderForm(args, api, { isNew: false });
  else if (mode === "memory-link") renderLink(args, api);
  else if (mode === "memory-location") renderLocationPicker(args, api);
  else renderDetail(args, api);
}

// ======================================================================
// 3つの入口（画面の案：「思い出を残す：写真だけ残す／参考写真と比べる／自分だけの聖地を登録」）
// ======================================================================
// ホーム・マイ巡礼の部品（js/seichiPersonalSection.js の buildMemoryEntryCard）と同じ3つ。ここは「1つの入口」から開いたとき用
function renderStart(api) {
  const content = api.content;
  put(
    content,
    h("p", { class: "seichi-memory-lead", text: "アプリに載っていない場所でも大丈夫。写真と思い出を、この端末の中だけに残せます。" }),
    h(
      "div",
      { class: "seichi-memory-choices", role: "group", "aria-label": "思い出の残し方" },
      pickButton("写真だけ残す", { id: "seichi-memory-start-photo", className: "seichi-memory-choice seichi-memory-choice--photo", icon: "camera", sub: "撮る・選ぶだけ。そのままマイ巡礼へ", onFiles: (files) => api.replaceTop("memory-photo", { files }) }),
      h(
        "button",
        { class: "seichi-memory-choice seichi-memory-choice--compare", type: "button", id: "seichi-memory-start-compare", onclick: () => api.replaceTop("compare", { free: true }) },
        iconSvg("compare", "seichi-button-icon"),
        h("span", { class: "seichi-pick-text" }, h("b", { text: "参考写真と比べる" }), h("small", { text: "好きな2枚を左右に並べて比べる" })),
      ),
      h(
        "button",
        { class: "seichi-memory-choice seichi-memory-choice--place", type: "button", id: "seichi-memory-start-place", onclick: () => api.replaceTop("memory-new", {}) },
        iconSvg("pinPlus", "seichi-button-icon"),
        h("span", { class: "seichi-pick-text" }, h("b", { text: "自分だけの聖地を登録" }), h("small", { text: "載っていない場所を自分の記録に" })),
      ),
    ),
    h("p", { class: "seichi-note", text: "どれも、この端末の中だけに保存します（サーバーに送らない・公開されません）。写真の位置情報は読みません。" }),
  );
}

// ======================================================================
// 写真を記録に保存する（A・C・［写真を足す］で同じもの）
// ======================================================================

// 1枚の写真を読み込む：撮影日（撮影日時だけ。位置情報は読まない）→ 描き直し（撮影データを消す）
async function preparePhoto(file) {
  const taken = await readPhotoTakenDate(file); // 描き直す前の元のファイルから（描き直すと撮影日時も消えるため）
  const images = await processPhotoFile(file);
  return { images, taken };
}

// 読み込んだ写真を記録に入れる。戻り値：{ photoIds, failed: [理由] , stopped }
async function addPreparedPhotos(api, memoryId, prepared) {
  const store = await api.photoStore();
  const photoIds = [];
  const failed = [];
  let stopped = null;
  for (const item of prepared) {
    try {
      const today = todayInJapan();
      const takenOk = item.taken?.date && item.taken.date <= today;
      const record = await store.add({ spotId: null, memoryId, visitId: null, date: takenOk ? item.taken.date : today, dateFrom: takenOk ? "photo" : "saved", memo: "" }, item.images);
      photoIds.push(record.photoId);
    } catch (error) {
      failed.push(photoStoreErrorText(error));
      if (error?.code === "quota" || error?.code === "limit") {
        stopped = error.code; // 容量がいっぱい：ここで止める（保存できた分は残る）
        break;
      }
    }
  }
  return { photoIds, failed, stopped };
}

// ファイルを1枚ずつ読み込んで保存する（全部を同時にメモリーに持たない）。onProgress(済んだ数, 全部)
async function saveFilesToMemory(api, { memoryId, files, onProgress = () => {} }) {
  const list = files.slice(0, MEMORY_PICK_MAX);
  const result = { photoIds: [], failed: [], skipped: Math.max(0, files.length - list.length), stopped: null };
  for (let i = 0; i < list.length; i += 1) {
    onProgress(i, list.length);
    let prepared;
    try {
      prepared = await preparePhoto(list[i]);
    } catch (error) {
      result.failed.push(photoErrorText(error));
      continue;
    }
    const saved = await addPreparedPhotos(api, memoryId, [prepared]);
    result.photoIds.push(...saved.photoIds);
    result.failed.push(...saved.failed);
    if (saved.stopped) {
      result.stopped = saved.stopped;
      break;
    }
  }
  onProgress(list.length, list.length);
  return result;
}

// 1枚も保存できなかったとき：何枚を・なぜ（同じ理由は1回だけ）。写真は保存していない・記録も作っていない
function failedText(result) {
  const generic = photoStoreErrorText(null);
  const reasons = [...new Set(result.failed)].filter((reason) => reason !== generic).join(" ");
  // 【v438 再テスト N-2】この画面では保存できない（プライベートブラウズなど。理由に「何度押しても同じ」）ときは「もう一度お試しください」と言わない
  const retry = reasons.includes("何度押しても同じ") ? "選んだ写真は、スマホの写真アプリにそのまま残っています。" : "もう一度お試しください。";
  return `写真 ${result.total}枚を保存できませんでした。${reasons}マイ巡礼には何も追加していません。${retry}`;
}

function resultText(result, total) {
  const saved = result.photoIds.length;
  const parts = [];
  if (saved === total) parts.push(`${saved}枚を保存しました。`);
  else parts.push(`${total}枚のうち ${saved}枚を保存しました。`);
  if (result.failed.length > 0) {
    const reasons = [...new Set(result.failed)].filter((reason) => reason !== photoStoreErrorText(null));
    parts.push(`保存できなかった写真：${result.failed.length}枚${reasons.length > 0 ? `（${reasons.join(" ")}）` : ""}`);
  }
  if (result.skipped > 0) parts.push(`一度に保存できるのは ${MEMORY_PICK_MAX}枚までです。残りの ${result.skipped}枚は、もう一度選んでください。`);
  if (result.stopped) parts.push("容量（または枚数）が足りなくなったため、途中で止めました。保存できた写真は残っています。");
  return parts.join("");
}

// ======================================================================
// A 写真だけ残す（選んだらすぐ保存 → 結果）
// ======================================================================
// 同じ写真を2回保存しないように、保存は args に1回だけ結び付ける（［戻る］で描き直しても、もう一度保存しない）
function renderPhotoOnly(args, api) {
  const content = api.content;
  const box = h("div", { class: "seichi-memory-photo", id: "seichi-memory-photo" });
  put(content, box);
  const draw = () => {
    if (!box.isConnected) return;
    box.replaceChildren();
    if (args.result) drawPhotoResult(box, args, api);
    else put(box, h("p", { class: "seichi-inline-message", role: "status", id: "seichi-memory-progress", text: args.progressText ?? "写真を保存しています…" }));
  };
  if (!args.result && !args.running && Array.isArray(args.files) && args.files.length > 0) {
    args.running = (async () => {
      const files = args.files;
      args.files = null; // 写真のファイルは、保存が済んだら持たない
      let memoryId = args.memoryId ?? null;
      let created = false;
      if (!memoryId) {
        const memory = api.personalStore.add({ kind: "photo" });
        if (!memory) {
          args.result = { error: "この端末に記録を保存できませんでした（容量がいっぱい・プライベートブラウズなど）。写真は保存していません。", photoIds: [], failed: [], total: files.length };
          return;
        }
        memoryId = memory.memoryId;
        created = true;
      }
      const result = await saveFilesToMemory(api, {
        memoryId,
        files,
        onProgress: (done, total) => {
          args.progressText = `写真を保存しています…（${Math.min(done + 1, total)}／${total}）`;
          const line = document.getElementById("seichi-memory-progress");
          if (line) line.textContent = args.progressText;
        },
      });
      // 1枚も保存できなかった：今作った空の記録は残さない（成功に見せない）
      if (result.photoIds.length === 0 && created) {
        api.personalStore.remove(memoryId);
        memoryId = args.memoryId ?? null;
      }
      args.memoryId = memoryId;
      args.result = { ...result, total: Math.min(files.length, MEMORY_PICK_MAX) + result.skipped, created };
    })().finally(() => {
      args.running = null;
      if (api.isTop(args)) draw();
    });
  }
  draw();
}

function drawPhotoResult(box, args, api) {
  const result = args.result;
  if (result.error || result.photoIds.length === 0) {
    put(
      box,
      h("p", { class: "seichi-inline-message is-warn", role: "alert", id: "seichi-memory-photo-error", text: result.error ?? failedText(result) }),
      pickButton("写真を選び直す", { id: "seichi-memory-photo-retry", icon: "camera", onFiles: (files) => api.replaceTop("memory-photo", { files, memoryId: args.memoryId ?? null }) }),
    );
    return;
  }
  const memory = api.personalStore.get(args.memoryId);
  const thumbs = h("div", { class: "seichi-memory-thumbs", id: "seichi-memory-photo-thumbs" });
  const done = h(
    "div",
    { class: "seichi-save-done", role: "status", id: "seichi-memory-done" },
    h("span", { class: "seichi-memory-done-mark", "aria-hidden": "true" }, iconSvg("check", "seichi-button-icon")),
    h(
      "div",
      {},
      h("p", { class: "seichi-save-done-title", text: "マイ巡礼に保存しました" }),
      h("p", { class: "seichi-note", id: "seichi-memory-done-text", text: `${memory ? (memory.kind === "place" ? `「${memoryDisplayName(memory)}」に` : "写真だけの記録・") : ""}${resultText(result, result.total)}` }),
    ),
  );
  put(box, done, thumbs);
  // 保存した写真（小さな画像）を読み込んで並べる
  api.photoStore()
    .then((store) => store.list({ memoryId: args.memoryId }))
    .then((photos) => {
      const ids = new Set(result.photoIds);
      photos.filter((photo) => ids.has(photo.photoId)).forEach((photo) => {
        put(thumbs, h("button", { class: "seichi-memory-thumb", type: "button", "aria-label": "保存した写真を大きく見る", onclick: () => api.pushMode("viewer", { photoId: photo.photoId }) }, h("img", { src: api.objectUrl(photo.thumb ?? photo.blob), alt: "" })));
      });
    })
    .catch(() => {});
  const shareSlot = h("div", { class: "seichi-share-slot", id: "seichi-memory-share-slot" });
  put(
    box,
    h("p", { class: "seichi-memory-where", id: "seichi-memory-where", text: "保存先：この端末のアプリの中（マイ巡礼の「思い出の記録」）。スマホの「写真」アプリには入っていません。" }),
    h(
      "div",
      { class: "seichi-memory-next" },
      h("button", { class: "seichi-button", type: "button", id: "seichi-memory-open", onclick: () => api.pushMode("memory", { memoryId: args.memoryId }) }, iconSvg("journal", "seichi-button-icon"), "この思い出を見る"),
      h("button", { class: "seichi-button seichi-button--ghost", type: "button", id: "seichi-memory-studio", onclick: () => api.openStudioForPhoto(result.photoIds[0], studioFieldsOf(memory)) }, iconSvg("frame", "seichi-button-icon"), "フォトスタジオで飾る"),
    ),
    h(
      "div",
      { class: "seichi-inline-actions seichi-memory-sub" },
      pickButton("写真を足す", { id: "seichi-memory-add-more", className: "seichi-text-button", onFiles: (files) => api.replaceTop("memory-photo", { files, memoryId: args.memoryId }) }),
      h("button", { class: "seichi-text-button", type: "button", id: "seichi-memory-add-details", text: "名前・日付などを書く（任意）", onclick: () => api.pushMode("memory-edit", { memoryId: args.memoryId }) }),
      result.photoIds.length === 1
        ? h("button", {
            class: "seichi-text-button",
            type: "button",
            id: "seichi-memory-to-device",
            text: "スマホの写真にも保存",
            onclick: async () => {
              const photo = await (await api.photoStore()).get(result.photoIds[0]);
              if (photo) api.showPhotoShareConfirm(shareSlot, { blob: photo.blob, spotId: null, memo: "" });
            },
          })
        : null,
    ),
    shareSlot,
  );
}

// フォトスタジオ（CONTRACTS A）に入れておく文字（すべて省略可。フォトスタジオで変えられる）
export function studioFieldsOf(memory, photo = null) {
  const songTitle = memory?.songIds?.length ? SONGS.find((song) => song.id === memory.songIds[0])?.title ?? "" : "";
  return {
    title: memory?.name ?? "",
    placeName: memory?.name ?? "",
    workTitle: memory?.workTitle ?? "",
    songTitle,
    date: photo?.date ?? memory?.visitDate ?? todayInJapan(),
    memberIds: memory?.memberIds ?? [],
  };
}

// ======================================================================
// C 自分だけの聖地を登録 ／ 記録を直す（同じフォーム）
// ======================================================================
const activeMembersFirst = () => [...MEMBERS].sort((a, b) => (a.status === "active" ? 0 : 1) - (b.status === "active" ? 0 : 1) || (a.attendanceNumber ?? 99) - (b.attendanceNumber ?? 99));

function songTitleOf(songId) {
  return SONGS.find((song) => song.id === songId)?.title ?? null;
}

function memberNameOf(memberId) {
  return MEMBERS.find((member) => member.id === memberId)?.name ?? null;
}

function renderForm(args, api, { isNew }) {
  const content = api.content;
  const memory = isNew ? null : api.personalStore.get(args.memoryId);
  if (!isNew && !memory) {
    put(content, h("p", { class: "seichi-empty", text: "この記録は見つかりませんでした（ほかの画面で消した可能性があります）。" }));
    return;
  }
  // 登録の途中（写真・位置）：［地図で決める］から戻っても消えないように、画面の中で覚える
  if (isNew && (!local.draft || local.draft.args !== args)) {
    clearMemoryDraft();
    local.draft = { args, items: [], location: null, values: null, loading: 0 };
  }
  const draft = isNew ? local.draft : null;
  // 入力の途中の値：［地図で決める］などから戻っても消えないように、登録は draft、直すときはこの段（args）に覚える
  const values = (isNew ? draft?.values : args.values) ?? {
    kind: memory?.kind ?? "place",
    name: memory?.name ?? "",
    visitDate: memory?.visitDate ?? "",
    songIds: [...(memory?.songIds ?? [])],
    memberIds: [...(memory?.memberIds ?? [])],
    workTitle: memory?.workTitle ?? "",
    memo: memory?.memo ?? "",
    favorite: memory?.favorite ?? false,
  };
  if (draft) draft.values = values;
  else args.values = values;

  const form = h("div", { class: "seichi-memory-form", id: "seichi-memory-form" });
  if (isNew) put(form, h("p", { class: "seichi-memory-lead", text: "アプリに載っていない場所を、自分の記録として残します。入力はどれも任意です。" }));

  // ---- 写真（登録のときだけ。直すときは詳細の［写真を足す］）----
  if (isNew) {
    const photoBox = h("div", { class: "seichi-memory-form-photos", id: "seichi-memory-form-photos" });
    const drawPhotos = () => {
      photoBox.replaceChildren();
      const grid = h("div", { class: "seichi-memory-thumbs" });
      draft.items.forEach((item, index) =>
        put(
          grid,
          h(
            "span",
            { class: "seichi-memory-thumb is-draft" },
            h("img", { src: item.url, alt: `選んだ写真 ${index + 1}` }),
            h("button", { class: "seichi-memory-thumb-remove", type: "button", "aria-label": `選んだ写真 ${index + 1} を外す`, onclick: () => { URL.revokeObjectURL(item.url); draft.items.splice(index, 1); drawPhotos(); } }, iconSvg("close", "seichi-button-icon")),
          ),
        ),
      );
      put(
        photoBox,
        h("p", { class: "seichi-field-label", text: "写真（任意）" }),
        draft.items.length > 0 ? grid : null,
        pickButton(draft.items.length > 0 ? "写真を足す" : "写真を撮る・選ぶ", {
          id: "seichi-memory-form-pick",
          className: "seichi-button seichi-button--ghost seichi-button--small",
          icon: "camera",
          onFiles: async (files) => {
            api.ctx.playClickSound?.();
            const room = Math.max(0, MEMORY_PICK_MAX - draft.items.length);
            draft.loading += 1;
            drawPhotos();
            const errors = [];
            for (const file of files.slice(0, room)) {
              try {
                const prepared = await preparePhoto(file);
                if (local.draft !== draft) return;
                draft.items.push({ ...prepared, url: URL.createObjectURL(prepared.images.thumb ?? prepared.images.blob) });
              } catch (error) {
                errors.push(photoErrorText(error));
              }
            }
            draft.loading -= 1;
            draft.message = errors.length > 0 ? `読み込めなかった写真：${errors.length}枚（${[...new Set(errors)].join(" ")}）` : files.length > room ? `写真は一度に ${MEMORY_PICK_MAX}枚までです。` : "";
            if (photoBox.isConnected) drawPhotos();
          },
        }),
        draft.loading > 0 ? h("p", { class: "seichi-inline-message", role: "status", text: "写真を読み込んでいます…" }) : null,
        draft.message ? h("p", { class: "seichi-inline-message is-warn", role: "status", text: draft.message }) : null,
      );
    };
    drawPhotos();
    put(form, photoBox);
  }

  // ---- 場所の名前 ----
  const nameInput = h("input", { type: "text", class: "seichi-input", id: "seichi-memory-name", maxlength: String(MEMORY_NAME_MAX), placeholder: "例：MV に出てきたカフェ（空でも大丈夫）", autocomplete: "off" });
  nameInput.value = values.name;
  nameInput.addEventListener("input", () => {
    values.name = nameInput.value;
  });
  put(form, h("label", { class: "seichi-field", for: nameInput.id }, h("span", { class: "seichi-field-label", text: "場所の名前（任意）" }), nameInput));

  // ---- 詳しく（開いたときだけ）----
  const more = h("details", { class: "seichi-memory-more", id: "seichi-memory-more" }, h("summary", { text: "詳しく（訪問日・曲・メンバー・作品・メモ・位置）" }));
  if (!isNew || args.moreOpen) more.open = true;
  more.addEventListener("toggle", () => {
    args.moreOpen = more.open;
  });
  const today = todayInJapan();
  const dateInput = h("input", { type: "date", class: "seichi-input seichi-input--date", id: "seichi-memory-visit-date", max: today });
  dateInput.value = values.visitDate ?? "";
  dateInput.addEventListener("change", () => {
    values.visitDate = dateInput.value;
  });
  // 曲（選ぶたびに下に並ぶ。× で外す）
  const songChips = h("div", { class: "seichi-memory-chips", id: "seichi-memory-songs" });
  const songSelect = h("select", { class: "seichi-select", id: "seichi-memory-song-select", "aria-label": "関連する曲を選ぶ" });
  const drawSongs = () => {
    songChips.replaceChildren(
      ...values.songIds.map((songId) =>
        h("button", { class: "seichi-chip is-selected", type: "button", dataset: { songId }, "aria-label": `${songTitleOf(songId) ?? songId}を外す`, onclick: () => { values.songIds = values.songIds.filter((id) => id !== songId); drawSongs(); } }, songTitleOf(songId) ?? songId, h("span", { "aria-hidden": "true", text: " ×" })),
      ),
    );
    songSelect.replaceChildren(h("option", { value: "", text: values.songIds.length >= MEMORY_SONGS_MAX ? `曲は ${MEMORY_SONGS_MAX}曲まで` : "曲を選ぶ…" }), ...SONGS.filter((song) => !values.songIds.includes(song.id)).map((song) => h("option", { value: song.id, text: song.title })));
    songSelect.disabled = values.songIds.length >= MEMORY_SONGS_MAX;
  };
  songSelect.addEventListener("change", () => {
    if (songSelect.value && !values.songIds.includes(songSelect.value)) values.songIds.push(songSelect.value);
    drawSongs();
  });
  drawSongs();
  // メンバー（押すと選ぶ・もう一度押すと外す）
  const memberBox = h("div", { class: "seichi-memory-chips", id: "seichi-memory-members", role: "group", "aria-label": "関係するメンバー" });
  activeMembersFirst().forEach((member) => {
    const chip = h("button", { class: "seichi-chip", type: "button", dataset: { memberId: member.id }, "aria-pressed": String(values.memberIds.includes(member.id)), text: member.status === "active" ? member.name : `${member.name}（卒業）` });
    chip.addEventListener("click", () => {
      const on = !values.memberIds.includes(member.id);
      values.memberIds = on ? [...values.memberIds, member.id] : values.memberIds.filter((id) => id !== member.id);
      chip.setAttribute("aria-pressed", String(on));
    });
    put(memberBox, chip);
  });
  const workInput = h("input", { type: "text", class: "seichi-input", id: "seichi-memory-work", maxlength: String(MEMORY_WORK_MAX), placeholder: "例：○○の MV・△△のライブ・番組の名前", autocomplete: "off" });
  workInput.value = values.workTitle;
  workInput.addEventListener("input", () => {
    values.workTitle = workInput.value;
  });
  const memoInput = h("textarea", { class: "seichi-textarea", id: "seichi-memory-memo", rows: "3", maxlength: String(MEMORY_MEMO_MAX), placeholder: "メモ（この端末だけ）" });
  memoInput.value = values.memo;
  memoInput.addEventListener("input", () => {
    values.memo = memoInput.value;
  });
  const favorite = h("input", { type: "checkbox", id: "seichi-memory-favorite", checked: values.favorite });
  favorite.addEventListener("change", () => {
    values.favorite = favorite.checked;
  });
  put(
    more,
    h("label", { class: "seichi-field", for: dateInput.id }, h("span", { class: "seichi-field-label", text: "訪問日" }), dateInput, h("small", { class: "seichi-note", text: "写真の撮影日は、写真ごとに写真の撮影日時から（分かるときだけ）入ります。" })),
    h("div", { class: "seichi-field" }, h("label", { class: "seichi-field-label", for: songSelect.id, text: "関連する曲" }), songSelect, songChips),
    h("div", { class: "seichi-field" }, h("span", { class: "seichi-field-label", text: "メンバー" }), memberBox),
    h("label", { class: "seichi-field", for: workInput.id }, h("span", { class: "seichi-field-label", text: "番組・MV・イベント" }), workInput),
    h("label", { class: "seichi-field", for: memoInput.id }, h("span", { class: "seichi-field-label", text: "メモ" }), memoInput),
    h("label", { class: "seichi-check", for: favorite.id }, favorite, h("span", { text: "★ お気に入りにする" })),
    locationBlock(isNew ? { draft, args } : { memory, args }, api),
  );
  // 種類（直すときだけ）：写真だけの記録 ⇔ 自分だけの聖地
  if (!isNew) {
    const kindBox = h("div", { class: "seichi-field", role: "radiogroup", "aria-label": "記録の種類", id: "seichi-memory-kind" }, h("span", { class: "seichi-field-label", text: "記録の種類" }));
    ["place", "photo"].forEach((kind) => {
      const radio = h("input", { type: "radio", name: "seichi-memory-kind", id: `seichi-memory-kind-${kind}`, value: kind, checked: values.kind === kind });
      radio.addEventListener("change", () => {
        if (radio.checked) values.kind = kind;
      });
      put(kindBox, h("label", { class: "seichi-check", for: radio.id }, radio, h("span", { text: kind === "place" ? "自分だけの聖地（場所として残す）" : "写真だけの記録" })));
    });
    put(more, kindBox);
  }
  put(form, more);

  // ---- 登録・保存 ----
  const status = h("p", { class: "seichi-inline-message", role: "status", id: "seichi-memory-form-status", hidden: true });
  const submit = h("button", { class: "seichi-button seichi-memory-submit", type: "button", id: "seichi-memory-submit" }, iconSvg(isNew ? "pinPlus" : "check", "seichi-button-icon"), isNew ? "登録する" : "保存する");
  submit.addEventListener("click", async () => {
    if (submit.disabled) return;
    if (draft?.loading > 0) {
      status.hidden = false;
      status.className = "seichi-inline-message";
      status.textContent = "写真を読み込んでいます。終わってから、もう一度押してください。";
      return;
    }
    api.ctx.playClickSound?.();
    submit.disabled = true;
    status.hidden = false;
    status.className = "seichi-inline-message";
    status.textContent = isNew ? "登録しています…" : "保存しています…";
    const fields = { kind: values.kind, name: values.name, visitDate: values.visitDate || null, songIds: values.songIds, memberIds: values.memberIds, workTitle: values.workTitle, memo: values.memo, favorite: values.favorite };
    if (isNew) {
      const created = api.personalStore.add({ ...fields, kind: "place", location: draft.location });
      if (!created) {
        submit.disabled = false;
        status.className = "seichi-inline-message is-warn";
        status.textContent = "この端末に記録を保存できませんでした（容量がいっぱい・プライベートブラウズなど）。";
        return;
      }
      let photoNote = "";
      let photoProblem = false;
      if (draft.items.length > 0) {
        const saved = await addPreparedPhotos(api, created.memoryId, draft.items);
        photoProblem = saved.photoIds.length < draft.items.length;
        const reasons = [...new Set(saved.failed)].join(" ").replace(/。$/, "");
        if (!photoProblem) photoNote = `写真 ${saved.photoIds.length}枚も保存しました。`;
        else if (saved.photoIds.length === 0) photoNote = `ただし、写真は保存できませんでした（${reasons}）。下の［写真を撮る・選ぶ］から、もう一度足せます。`;
        else photoNote = `写真は ${draft.items.length}枚のうち ${saved.photoIds.length}枚を保存しました（${reasons}）。`;
      }
      clearMemoryDraft();
      // 写真を保存できなかったときは、成功の色にしない（注意の色で出す）
      api.replaceTop("memory", { memoryId: created.memoryId, flash: `自分だけの聖地を登録しました。${photoNote}`, flashWarn: photoProblem });
      return;
    }
    const updated = api.personalStore.update(memory.memoryId, fields);
    if (!updated) {
      submit.disabled = false;
      status.className = "seichi-inline-message is-warn";
      status.textContent = "保存できませんでした（容量がいっぱいなど）。もう一度お試しください。";
      return;
    }
    api.popWithFlash("保存しました。");
  });
  put(form, h("div", { class: "seichi-memory-submit-row" }, submit), status, h("p", { class: "seichi-note seichi-memory-private", text: PRIVATE_NOTE }));
  put(content, form);
}

// ---- 地図上の位置（本人が押したときだけ）----
function locationText(location) {
  if (!location) return "設定していません（写真の位置情報は読みません）";
  return `設定済み（${location.how === "current" ? "その場で現在地から" : "地図で"}決めた位置・この端末だけ）`;
}

function locationBlock(target, api) {
  const box = h("div", { class: "seichi-field seichi-memory-location", id: "seichi-memory-location" });
  const status = h("p", { class: "seichi-inline-message", role: "status", hidden: true, id: "seichi-memory-location-status" });
  const current = () => (target.draft ? target.draft.location : api.personalStore.get(target.memory.memoryId)?.location ?? null);
  const setLocation = (location) => {
    if (target.draft) {
      target.draft.location = location;
      return true;
    }
    return Boolean(api.personalStore.setLocation(target.memory.memoryId, location));
  };
  const draw = () => {
    const location = current();
    box.replaceChildren(
      h("span", { class: "seichi-field-label", text: "地図上の位置" }),
      h("p", { class: "seichi-note", id: "seichi-memory-location-text", text: locationText(location) }),
      h(
        "div",
        { class: "seichi-inline-actions" },
        h("button", {
          class: "seichi-button seichi-button--ghost seichi-button--small",
          type: "button",
          id: "seichi-memory-location-here",
          text: "今いる場所にする",
          onclick: async () => {
            api.ctx.playClickSound?.();
            status.hidden = false;
            status.className = "seichi-inline-message";
            status.textContent = "現在地を確かめています…（この1回だけ使います）";
            const position = await requestPositionOnce(api);
            if (position.error) {
              status.className = "seichi-inline-message is-warn";
              status.textContent = position.error;
              return;
            }
            if (!setLocation({ lat: position.lat, lng: position.lng, how: "current" })) {
              status.className = "seichi-inline-message is-warn";
              status.textContent = "位置を保存できませんでした。";
              return;
            }
            status.className = "seichi-inline-message is-ok";
            status.textContent = `位置を決めました（誤差 約${Math.round(position.accuracy ?? 0)}m）。${target.draft ? "［登録する］で保存します。" : "この端末に保存しました。"}`;
            draw();
          },
        }),
        h("button", { class: "seichi-button seichi-button--ghost seichi-button--small", type: "button", id: "seichi-memory-location-map", text: location ? "地図で見る・直す" : "地図で決める", onclick: () => api.pushMode("memory-location", target.draft ? { draft: true } : { memoryId: target.memory.memoryId }) }),
        location ? h("button", { class: "seichi-text-button", type: "button", id: "seichi-memory-location-clear", text: "位置を消す", onclick: () => { api.ctx.playClickSound?.(); setLocation(null); status.hidden = false; status.className = "seichi-inline-message"; status.textContent = "位置を消しました。"; draw(); } }) : null,
      ),
      status,
    );
  };
  draw();
  return box;
}

// 現在地を1回だけ（保存はしない。呼んだ所が、本人が決めた位置として記録に入れる）
function requestPositionOnce(api) {
  const geolocation = api.ctx.geolocation ?? (typeof navigator !== "undefined" ? navigator.geolocation : null);
  if (!geolocation || typeof geolocation.getCurrentPosition !== "function") return Promise.resolve({ error: "この端末・ブラウザでは位置情報を使えません。［地図で決める］で決められます。" });
  return new Promise((resolve) => {
    try {
      geolocation.getCurrentPosition(
        (position) => resolve({ lat: position.coords.latitude, lng: position.coords.longitude, accuracy: position.coords.accuracy }),
        (error) => resolve({ error: error?.code === 1 ? "位置情報の利用が許可されていません。［地図で決める］で決められます（位置は無くても大丈夫です）。" : "現在地を取得できませんでした。［地図で決める］で決められます。" }),
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
      );
    } catch {
      resolve({ error: "現在地を取得できませんでした。［地図で決める］で決められます。" });
    }
  });
}

// ---- 地図で位置を決める（Leaflet と OpenStreetMap の地図の画像。開いたときだけ読み込む）----
function renderLocationPicker(args, api) {
  const content = api.content;
  const token = api.token();
  const memory = args.memoryId ? api.personalStore.get(args.memoryId) : null;
  const start = args.draft ? local.draft?.location : memory?.location;
  if (!args.draft && !memory) {
    put(content, h("p", { class: "seichi-empty", text: "この記録は見つかりませんでした。" }));
    return;
  }
  let chosen = start ? { lat: start.lat, lng: start.lng } : null;
  const mapBox = h("div", { class: "seichi-memory-map", id: "seichi-memory-map", role: "application", "aria-label": "地図。押した所を位置にします" });
  const status = h("p", { class: "seichi-inline-message", role: "status", id: "seichi-memory-map-status", text: "地図を読み込んでいます…" });
  const save = h("button", { class: "seichi-button", type: "button", id: "seichi-memory-map-save", disabled: !chosen, text: "この位置にする" });
  save.addEventListener("click", () => {
    if (!chosen) return;
    api.ctx.playClickSound?.();
    if (args.draft) {
      if (local.draft) local.draft.location = { lat: chosen.lat, lng: chosen.lng, how: "map", setAt: Date.now() };
      api.popWithFlash(null);
      return;
    }
    if (!api.personalStore.setLocation(args.memoryId, { lat: chosen.lat, lng: chosen.lng, how: "map" })) {
      status.className = "seichi-inline-message is-warn";
      status.textContent = "位置を保存できませんでした。";
      return;
    }
    api.popWithFlash("位置を保存しました（この端末だけ）。");
  });
  put(
    content,
    h("p", { class: "seichi-note", text: "地図を押した所を、この記録の位置にします。位置はこの端末だけに保存します（写真の位置情報は使いません）。" }),
    mapBox,
    status,
    h("div", { class: "seichi-inline-actions" }, save, h("button", { class: "seichi-button seichi-button--ghost", type: "button", text: "やめる", onclick: () => api.popWithFlash(null) })),
  );
  const loadMap = api.ctx.loadMapModule ?? (() => import("./seichiMap.js"));
  loadMap()
    .then((module) => module.loadLeaflet())
    .then((L) => {
      if (!api.stillCurrent(token) || !mapBox.isConnected) return;
      const center = chosen ? [chosen.lat, chosen.lng] : [36.2, 138.25];
      const map = L.map(mapBox, { zoomControl: true, attributionControl: true }).setView(center, chosen ? 16 : 5);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors' }).addTo(map);
      let marker = chosen ? L.circleMarker(center, { radius: 9, color: "#c2255c", weight: 3, fillColor: "#ff4f96", fillOpacity: 0.85 }).addTo(map) : null;
      map.on("click", (event) => {
        chosen = { lat: event.latlng.lat, lng: event.latlng.lng };
        if (marker) marker.setLatLng(event.latlng);
        else marker = L.circleMarker(event.latlng, { radius: 9, color: "#c2255c", weight: 3, fillColor: "#ff4f96", fillOpacity: 0.85 }).addTo(map);
        save.disabled = false;
        status.className = "seichi-inline-message";
        status.textContent = "この位置でよければ［この位置にする］を押してください。";
      });
      status.textContent = chosen ? "今の位置です。地図を押すと変えられます。" : "地図を押して、位置を決めてください（拡大してから押すと正確です）。";
      requestAnimationFrame(() => map.invalidateSize());
    })
    .catch(() => {
      if (!mapBox.isConnected) return;
      status.className = "seichi-inline-message is-warn";
      status.textContent = "地図を読み込めませんでした（電波が弱い・地図の画像が読めないなど）。［今いる場所にする］で決めるか、位置は無いままでも大丈夫です。";
    });
}

// ======================================================================
// 1件の詳細
// ======================================================================
async function renderDetail(args, api) {
  const content = api.content;
  const token = api.token();
  const memoryId = args.memoryId;
  let photos = [];
  try {
    photos = await (await api.photoStore()).list({ memoryId });
  } catch {
    photos = null;
  }
  if (!api.stillCurrent(token)) return;
  const memory = api.personalStore.get(memoryId);
  if (!memory) {
    put(content, h("p", { class: "seichi-empty", id: "seichi-memory-missing", text: photos?.length ? "この記録の名前・メモなどは見つかりませんでした（写真だけ残っています）。" : "この記録は見つかりませんでした（ほかの画面で消した可能性があります）。" }));
    if (photos?.length) {
      put(
        content,
        h("button", {
          class: "seichi-button",
          type: "button",
          id: "seichi-memory-recreate",
          text: "写真だけの記録として残す",
          onclick: () => {
            if (api.personalStore.add({ memoryId, kind: "photo" })) api.replaceTop("memory", { memoryId });
          },
        }),
      );
    }
    return;
  }
  const api2 = { ...api, memory, photos: photos ?? [] };
  const name = memoryDisplayName(memory);
  const favorite = h("button", {
    class: `seichi-memory-fav${memory.favorite ? " is-on" : ""}`,
    type: "button",
    id: "seichi-memory-fav",
    "aria-pressed": String(memory.favorite),
    "aria-label": memory.favorite ? "お気に入りを外す" : "お気に入りにする",
    text: memory.favorite ? "★" : "☆",
    onclick: () => {
      api.ctx.playClickSound?.();
      const next = api.personalStore.setFavorite(memoryId, !memory.favorite);
      if (next) api.rerender();
    },
  });
  put(
    content,
    h(
      "div",
      { class: "seichi-memory-head", id: "seichi-memory-head" },
      h(
        "div",
        { class: "seichi-memory-head-text" },
        h("span", { class: `seichi-badge seichi-memory-kind seichi-memory-kind--${memory.kind}`, id: "seichi-memory-kind-badge", text: KIND_LABELS[memory.kind] }),
        h("h3", { class: `seichi-memory-name${memory.name ? "" : " is-unnamed"}`, id: "seichi-memory-name-title", text: name }),
      ),
      favorite,
    ),
    h("p", { class: "seichi-memory-private", id: "seichi-memory-private", text: PRIVATE_NOTE }),
    args.flash ? h("p", { class: `seichi-inline-message ${args.flashWarn ? "is-warn" : "is-ok"}`, role: "status", id: "seichi-memory-flash" }, args.flashWarn ? null : iconSvg("check", "seichi-button-icon"), args.flash) : null,
  );
  args.flash = null; // 1回だけ出す
  args.flashWarn = false;

  // ---- 写真 ----
  const grid = h("div", { class: "seichi-album-grid seichi-memory-grid", id: "seichi-memory-grid" });
  (photos ?? []).forEach((photo) =>
    put(
      grid,
      h(
        "button",
        { class: "seichi-album-thumb", type: "button", "aria-label": `${formatDate(photo.date)}の写真を大きく見る`, dataset: { photoId: photo.photoId }, onclick: () => api.pushMode("viewer", { photoId: photo.photoId }) },
        h("img", { src: api.objectUrl(photo.thumb ?? photo.blob), alt: "", width: String(photo.thumbWidth || 160), height: String(photo.thumbHeight || 160), loading: "lazy", decoding: "async" }),
        h("span", { class: "seichi-album-thumb-date", text: shortDate(photo.date) }),
      ),
    ),
  );
  put(
    content,
    photos === null ? h("p", { class: "seichi-inline-message is-warn", text: "写真を読み込めませんでした。" }) : photos.length > 0 ? grid : h("p", { class: "seichi-empty", id: "seichi-memory-no-photo", text: "写真はまだありません。" }),
    h(
      "div",
      { class: "seichi-memory-next" },
      pickButton(photos?.length ? "写真を足す" : "写真を撮る・選ぶ", { id: "seichi-memory-add-photo", className: photos?.length ? "seichi-button seichi-button--ghost" : "seichi-button", icon: "camera", onFiles: (files) => api.pushMode("memory-photo", { files, memoryId }) }),
      photos?.length ? h("button", { class: "seichi-button", type: "button", id: "seichi-memory-detail-studio", onclick: () => api.openStudioForPhoto(photos[0].photoId, studioFieldsOf(memory, photos[0])) }, iconSvg("frame", "seichi-button-icon"), "フォトスタジオで飾る") : null,
      h("button", { class: "seichi-button seichi-button--ghost", type: "button", id: "seichi-memory-detail-compare", onclick: () => api.pushMode("compare", memory.linkedSpotId ? { spotId: memory.linkedSpotId, minePhotoId: photos?.[0]?.photoId ?? null } : { free: true, memoryId, minePhotoId: photos?.[0]?.photoId ?? null }) }, iconSvg("compare", "seichi-button-icon"), "参考写真と比べる"),
    ),
  );

  // ---- 情報（入っているものだけ。日付は撮影日・保存日を分ける）----
  const info = h("dl", { class: "seichi-memory-info", id: "seichi-memory-info" });
  const row = (label, value, id = null) => put(info, h("div", { class: "seichi-memory-info-row", id }, h("dt", { text: label }), h("dd", {}, value)));
  row("訪問日", memory.visitDate ? formatDate(memory.visitDate) : "未設定", "seichi-memory-info-visit");
  if (photos?.length) {
    const dates = [...new Set(photos.map((photo) => photo.date))].sort();
    const fromPhoto = photos.every((photo) => photo.dateFrom === "photo");
    row("撮影日", `${dates.length > 1 ? `${formatDate(dates[0])}〜${formatDate(dates.at(-1))}` : formatDate(dates[0])}${fromPhoto ? "（写真の撮影日時から）" : photos.some((photo) => photo.dateFrom === "saved") ? "（分からない写真は保存した日）" : ""}`, "seichi-memory-info-taken");
  }
  row("保存日", formatDate(dayOfTime(memory.createdAt)), "seichi-memory-info-saved");
  const songs = memory.songIds.map(songTitleOf).filter(Boolean);
  if (songs.length) row("関連する曲", songs.join("・"));
  const members = memory.memberIds.map(memberNameOf).filter(Boolean);
  if (members.length) row("メンバー", members.join("・"));
  if (memory.workTitle) row("番組・MV・イベント", memory.workTitle);
  if (memory.memo) row("メモ", h("span", { class: "seichi-visit-memo", text: memory.memo }));
  row("地図上の位置", memory.location ? h("span", {}, locationText(memory.location), " ", h("button", { class: "seichi-text-button", type: "button", id: "seichi-memory-info-map", text: "地図で見る", onclick: () => api.pushMode("memory-location", { memoryId }) })) : "設定していません");
  const linked = memory.linkedSpotId ? api.spotOf(memory.linkedSpotId) : null;
  row(
    "公開の聖地",
    linked
      ? h("span", {}, h("button", { class: "seichi-text-button", type: "button", id: "seichi-memory-linked-spot", text: `${linked.name}（詳細を見る）`, onclick: () => api.ctx.openSpot?.(memory.linkedSpotId) }))
      : memory.linkedSpotId
        ? "関連付けた場所は、このアプリの版にありません"
        : "関連付けていません",
    "seichi-memory-info-linked",
  );
  put(content, info);

  // ---- 直す・関連付け・削除（小さく）----
  const confirmSlot = h("div", { class: "seichi-memory-confirm-slot", id: "seichi-memory-confirm-slot" });
  const status = h("p", { class: "seichi-inline-message", role: "status", hidden: true, id: "seichi-memory-status" });
  put(
    content,
    h(
      "div",
      { class: "seichi-inline-actions seichi-memory-sub" },
      h("button", { class: "seichi-text-button", type: "button", id: "seichi-memory-edit", text: memory.name ? "名前・詳しい情報を直す" : "名前・詳しい情報を書く", onclick: () => api.pushMode("memory-edit", { memoryId }) }),
      memory.linkedSpotId
        ? h("button", { class: "seichi-text-button", type: "button", id: "seichi-memory-unlink", text: "公開の聖地との関連付けを外す", onclick: () => unlinkMemory(api2, status) })
        : h("button", { class: "seichi-text-button", type: "button", id: "seichi-memory-link", text: "公開の聖地に関連付ける", onclick: () => api.pushMode("memory-link", { memoryId }) }),
      memory.kind === "photo" ? h("button", { class: "seichi-text-button", type: "button", id: "seichi-memory-to-place", text: "自分だけの聖地にする", onclick: () => { api.ctx.playClickSound?.(); if (api.personalStore.update(memoryId, { kind: "place" })) { args.flash = "自分だけの聖地にしました。"; api.rerender(); } } }) : null,
      h("button", { class: "seichi-text-button seichi-text-button--danger", type: "button", id: "seichi-memory-delete", text: "この記録を削除", onclick: () => showDeleteConfirm(api2, confirmSlot, status) }),
    ),
    confirmSlot,
    status,
  );
}

async function unlinkMemory(api, status) {
  const { memory } = api;
  api.ctx.playClickSound?.();
  try {
    await (await api.photoStore()).relinkMemory(memory.memoryId, null);
  } catch (error) {
    status.hidden = false;
    status.className = "seichi-inline-message is-warn";
    status.textContent = photoStoreErrorText(error);
    return;
  }
  if (!api.personalStore.link(memory.memoryId, null)) {
    // 記録を書けなかった：写真のつなぎも元に戻す（記録と写真が食い違わないように）
    await (await api.photoStore()).relinkMemory(memory.memoryId, memory.linkedSpotId).catch(() => {});
    status.hidden = false;
    status.className = "seichi-inline-message is-warn";
    status.textContent = "保存できませんでした（容量がいっぱいなど）。";
    return;
  }
  api.rerenderWithFlash("公開の聖地との関連付けを外しました（写真は、この記録に残っています）。");
}

// 削除の確認：写真のある記録は、写真をどうするかを選ぶ（別のアルバムの写真が知らないうちに消えないように）。
// フォトスタジオの作品（思い出アルバム）は別に保存されているので、ここで消しても残る
function showDeleteConfirm(api, slot, status) {
  const { memory, photos } = api;
  api.ctx.playClickSound?.();
  const count = photos.length;
  const linked = memory.linkedSpotId ? api.spotOf(memory.linkedSpotId) : null;
  const buttons = h("div", { class: "seichi-memory-delete-buttons" });
  const run = async (how) => {
    buttons.querySelectorAll("button").forEach((button) => {
      button.disabled = true;
    });
    status.hidden = false;
    status.className = "seichi-inline-message";
    status.textContent = "削除しています…";
    try {
      const store = await api.photoStore();
      if (how === "keep-in-spot") await store.detachMemory(memory.memoryId);
      if (how === "all") for (const photo of photos) await store.remove(photo.photoId);
      if (how === "keep-as-photo") {
        // 写真は残して、場所の登録（名前・メモなど）だけを消す：写真だけの記録にする
        const updated = api.personalStore.update(memory.memoryId, { kind: "photo", name: "", visitDate: null, songIds: [], memberIds: [], workTitle: "", memo: "", favorite: false });
        const located = updated ? api.personalStore.setLocation(memory.memoryId, null) : null;
        if (!updated || !located) throw new Error("save");
        api.rerenderWithFlash(`場所の登録を消しました。写真 ${count}枚は「写真だけの記録」に残っています。`);
        return;
      }
      if (!api.personalStore.remove(memory.memoryId)) throw new Error("save");
      api.popWithFlash(null);
    } catch (error) {
      status.className = "seichi-inline-message is-warn";
      status.textContent = error?.name === "SeichiPhotoStoreError" ? photoStoreErrorText(error) : "削除できませんでした。もう一度お試しください。";
      buttons.querySelectorAll("button").forEach((button) => {
        button.disabled = false;
      });
    }
  };
  const button = (text, how, kind, id) => h("button", { class: `seichi-button seichi-button--small${kind === "danger" ? " seichi-button--danger" : kind === "ghost" ? " seichi-button--ghost" : ""}`, type: "button", id, text, onclick: () => run(how) });
  let lead;
  if (count === 0) {
    lead = "この記録を削除しますか？（元に戻せません）";
    put(buttons, button("削除する", "all", "danger", "seichi-memory-delete-go"));
  } else if (memory.linkedSpotId) {
    lead = `この記録を削除しますか？ 写真 ${count}枚は「${linked?.name ?? "関連付けた聖地"}」の巡礼アルバムにも並んでいます。`;
    put(buttons, button(`記録だけ削除（写真は「${linked?.name ?? "その聖地"}」のアルバムに残す）`, "keep-in-spot", "", "seichi-memory-delete-keep"), button(`写真 ${count}枚も削除`, "all", "danger", "seichi-memory-delete-all"));
  } else if (memory.kind === "place") {
    lead = `この記録を削除しますか？ この記録には写真が ${count}枚あります。`;
    put(buttons, button("写真は残して、場所の登録だけ消す", "keep-as-photo", "ghost", "seichi-memory-delete-keep"), button(`記録と写真 ${count}枚を削除`, "all", "danger", "seichi-memory-delete-all"));
  } else {
    lead = `この写真だけの記録（写真 ${count}枚）を削除しますか？（元に戻せません）`;
    put(buttons, button(`写真 ${count}枚を削除`, "all", "danger", "seichi-memory-delete-all"));
  }
  put(buttons, h("button", { class: "seichi-text-button", type: "button", text: "やめる", onclick: () => slot.replaceChildren() }));
  slot.replaceChildren(
    h(
      "div",
      { class: "seichi-delete-confirm", role: "group", "aria-label": "記録の削除の確認", id: "seichi-memory-delete-confirm" },
      h("p", { class: "seichi-visit-confirm", text: lead }),
      h("p", { class: "seichi-note", text: "フォトスタジオで作った作品（思い出アルバム）は、ここで消しても残ります（別に保存されています）。消した写真は元に戻せません（バックアップのファイルに入っていれば、復元できます）。" }),
      buttons,
    ),
  );
  slot.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
}

// ======================================================================
// 公開の聖地に関連付ける（あとから「この場所だった」と分かったとき）
// ======================================================================
function normalize(text) {
  return String(text ?? "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[ァ-ヶ]/g, (char) => String.fromCharCode(char.charCodeAt(0) - 0x60))
    .replace(/[\s・ー－\-]/g, "");
}

function renderLink(args, api) {
  const content = api.content;
  const memory = api.personalStore.get(args.memoryId);
  if (!memory) {
    put(content, h("p", { class: "seichi-empty", text: "この記録は見つかりませんでした。" }));
    return;
  }
  // 訪問をおすすめしない場所（学校など）は候補に出さない（訪問をすすめないため）
  const spots = (api.ctx.listSpotIds?.() ?? []).map((spotId) => api.spotOf(spotId)).filter((spot) => spot && spot.visit !== "no-visit");
  const input = h("input", { type: "search", class: "seichi-input", id: "seichi-memory-link-search", placeholder: "場所の名前で探す（例：幕張メッセ）", autocomplete: "off", "aria-label": "公開の聖地を名前で探す" });
  const list = h("div", { class: "seichi-memory-link-list", id: "seichi-memory-link-list", role: "list" });
  const confirm = h("div", { class: "seichi-memory-confirm-slot", id: "seichi-memory-link-confirm" });
  const draw = () => {
    const query = normalize(input.value);
    list.replaceChildren();
    confirm.replaceChildren();
    if (!query) {
      put(list, h("p", { class: "seichi-note", text: `${spots.length}か所から探せます。名前の一部を入れてください。` }));
      return;
    }
    const hits = spots.filter((spot) => normalize(`${spot.name}${spot.place ?? ""}`).includes(query)).slice(0, 20);
    if (hits.length === 0) {
      put(list, h("p", { class: "seichi-empty", text: "見つかりませんでした。別の言葉で探すか、自分だけの聖地のままでも大丈夫です。" }));
      return;
    }
    hits.forEach((spot) =>
      put(
        list,
        h(
          "button",
          { class: "seichi-my-row", type: "button", role: "listitem", dataset: { spotId: spot.spotId }, onclick: () => showLinkConfirm(api, memory, spot, confirm) },
          h("span", { class: "seichi-my-row-text" }, h("b", { text: spot.name }), h("small", { text: spot.place ?? "" })),
          iconSvg("chevron", "seichi-chevron-icon"),
        ),
      ),
    );
  };
  input.addEventListener("input", draw);
  put(
    content,
    h("p", { class: "seichi-memory-lead", text: `「${memoryDisplayName(memory)}」が、アプリの聖地の一覧にある場所だったときに使います。` }),
    h("p", { class: "seichi-note", text: "関連付けると、この記録の写真がその場所の巡礼アルバムにも並びます（写真は複製しません）。自分だけの記録はそのまま残り、公開の聖地のデータは変わりません。" }),
    input,
    list,
    confirm,
  );
  draw();
}

async function showLinkConfirm(api, memory, spot, slot) {
  api.ctx.playClickSound?.();
  let photos = [];
  try {
    photos = await (await api.photoStore()).list({ memoryId: memory.memoryId });
  } catch {
    photos = [];
  }
  const date = memory.visitDate ?? photos.map((photo) => photo.date).sort().at(-1) ?? null;
  const visited = date ? api.seichiStore.visitsOf(spot.spotId).some((visit) => visit.date === date) : false;
  const addVisit = h("input", { type: "checkbox", id: "seichi-memory-link-visit", checked: Boolean(date) && !visited });
  const status = h("p", { class: "seichi-inline-message", role: "status", hidden: true, id: "seichi-memory-link-status" });
  const go = h("button", { class: "seichi-button", type: "button", id: "seichi-memory-link-go", text: "関連付ける" });
  go.addEventListener("click", async () => {
    go.disabled = true;
    try {
      await (await api.photoStore()).relinkMemory(memory.memoryId, spot.spotId);
    } catch (error) {
      go.disabled = false;
      status.hidden = false;
      status.className = "seichi-inline-message is-warn";
      status.textContent = photoStoreErrorText(error);
      return;
    }
    if (!api.personalStore.link(memory.memoryId, spot.spotId)) {
      await (await api.photoStore()).relinkMemory(memory.memoryId, memory.linkedSpotId ?? null).catch(() => {});
      go.disabled = false;
      status.hidden = false;
      status.className = "seichi-inline-message is-warn";
      status.textContent = "保存できませんでした（容量がいっぱいなど）。";
      return;
    }
    let visitNote = "";
    if (addVisit.checked && date && !visited) {
      visitNote = api.seichiStore.addVisit(spot.spotId, { date, method: "manual" }) ? `「行った」の記録（${shortDate(date)}）も付けました。` : "";
    }
    api.popWithFlash(`「${spot.name}」に関連付けました。${visitNote}`);
  });
  slot.replaceChildren(
    h(
      "div",
      { class: "seichi-share-confirm", role: "group", "aria-label": "関連付けの確認" },
      h("p", { class: "seichi-share-heading", text: `「${spot.name}」に関連付けますか？` }),
      h("p", { class: "seichi-note", text: `写真 ${photos.length}枚が、この場所の巡礼アルバムにも並びます（あとで外せます）。` }),
      date
        ? h("label", { class: "seichi-check", for: addVisit.id }, addVisit, h("span", { text: visited ? `${formatDate(date)}の「行った」の記録は、もうあります` : `${formatDate(date)}に「行った」の記録も付ける` }))
        : null,
      h("div", { class: "seichi-inline-actions" }, go, h("button", { class: "seichi-button seichi-button--ghost", type: "button", text: "やめる", onclick: () => slot.replaceChildren() })),
      status,
    ),
  );
  if (visited) addVisit.disabled = true;
  slot.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
}

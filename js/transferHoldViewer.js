// 「保留の控え」を、この端末の中だけで見て、引き継ぎで控えに回った値を戻せるようにする部品
// （2026-12-16 v454 ui3・本人の指示 §7「保留の控えは、保存されるだけでなく本人が見て戻せるか」）。
//
// 【なぜ必要か】v453 までは、控え（identityMergeHold）を見られるのは「フレンド → 詳細情報 →［比べる］」の後だけだった。
//   ［比べる］はクラウドを読むので、電波が無い・読めないときは、端末の中にある控えも見られなかった。
//   また、控えの値を元へ戻す手段が無く、「控えに残します」と書いても本人には使い道が無かった。
// 【どう動くか】
// - 控えの一覧は localStorage から読むだけ（Firebase に触れない・どこにも送らない）。どの種類の控えも一覧には出す。
// - 戻せるのは、引き継ぎ（kind が "transfer-merge"）で控えに回った項目だけ。
//   さらに「今の値が、引き継いだ直後の値（item.current）のまま」のときだけ戻す（その後に遊んで変わった値は上書きしない）。
// - 戻すときは値を入れ替える（控えの previous と current を交換して restoredAt を付ける）。もう一度押せば元に戻る＝消える値が無い。
// - 書いたら読み直して確かめ、控えの書き込みに失敗したら値も元へ戻す（片方だけ変わった状態を残さない）。
// - 端末に1つだけのキー（☆の calendarFavorites など、プレイヤーの接頭辞が付かないもの）は対象外（控えにも入らない種類）。
// 文字はすべて textContent で入れる。
// 【2026-12-17 v455 merge4・本人の依頼 A§8】安全に出せる値は「今」と「前」を1行で具体的に出す（例：推しメン 今：最推し ○○／前：最推し △△）。
//   出すのは推しメン（名前）・お気に入り曲・選んだ曲（曲数と、前にだけある曲名を2つまで）・苦手曲の集計（曲数）だけ。
//   名前はアプリの中のメンバー・曲の表から引く（呼び出し側が memberNameOf・songTitleOf を渡す）。表に無い id は出さない
//   （UID・内部の id・設定の生の値は出さない）。行は折りたたみの中なので、画面は長くならない。

import { HOLD_LOGICAL_KEY, classifyBackupKey, CATEGORY_LABELS } from "./identityDataComparison.js";
import { FAVORITES_LOG_KEY, recordFavoriteChange } from "./favoriteSongsLog.js";

export const TRANSFER_HOLD_KIND = "transfer-merge";

// 項目の名前。お気に入り曲・選んだ曲は「設定・お気に入り」より具体的な名前にする
const KEY_LABELS = Object.freeze({ favoriteSongs: "お気に入り曲", pickedSongs: "選んだ曲（曲を選んで再生）" });
function labelOf(key) {
  if (typeof key !== "string" || !key) return "記録";
  return KEY_LABELS[key] ?? CATEGORY_LABELS[classifyBackupKey(key)] ?? "記録";
}

function parseJson(raw) {
  if (typeof raw !== "string") return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

// 名前の並び（2つまで＋ほか N）。表に無い id は名前を出さず、数だけに入れる
function namesText(ids, nameOf, unit) {
  const names = ids.map((id) => (typeof nameOf === "function" ? nameOf(id) : "")).filter((name) => typeof name === "string" && name);
  const shown = names.slice(0, 2);
  const rest = ids.length - shown.length;
  if (shown.length === 0) return `${ids.length}${unit}`;
  return `${shown.join("・")}${rest > 0 ? ` ほか${rest}${unit}` : ""}`;
}

// 推しメンの値を短い文に（{ mostOshiMemberId, favoriteMemberIds }。古い名前 oshiMemberIds も読む）
function oshiText(raw, memberNameOf) {
  const value = parseJson(raw);
  if (!value || typeof value !== "object") return null;
  const list = Array.isArray(value.favoriteMemberIds) ? value.favoriteMemberIds : Array.isArray(value.oshiMemberIds) ? value.oshiMemberIds : [];
  const ids = list.filter((id) => typeof id === "string");
  const most = typeof value.mostOshiMemberId === "string" ? value.mostOshiMemberId : "";
  if (most) {
    const name = typeof memberNameOf === "function" ? memberNameOf(most) : "";
    const others = ids.filter((id) => id !== most).length;
    return `最推し ${name || "（今のアプリの一覧に無いメンバー）"}${others ? `・ほかの推し ${others}人` : ""}`;
  }
  if (ids.length === 0) return "なし";
  return `推し ${namesText(ids, memberNameOf, "人")}`;
}

function songIdList(raw) {
  const value = parseJson(raw);
  return Array.isArray(value) ? value.filter((id) => typeof id === "string") : null;
}

// 1項目の「今」と「控えの値」を1行の文にする（純粋関数）。出せない種類・読めない値は ""（行を出さない）
//   nowRaw：今この端末で使っている値／otherRaw：控えにある値／otherLabel：控えの値の呼び方（前・引き継いだ値・以前）
export function describeHoldValues(key, nowRaw, otherRaw, { memberNameOf, songTitleOf, nowLabel = "今", otherLabel = "前" } = {}) {
  const line = (a, b) => (a === null || b === null ? "" : `${nowLabel}：${a}／${otherLabel}：${b}`);
  if (key === "oshiMembers") return line(oshiText(nowRaw, memberNameOf), oshiText(otherRaw, memberNameOf));
  if (key === "favoriteSongs" || key === "pickedSongs") {
    const now = songIdList(nowRaw);
    const other = songIdList(otherRaw);
    if (!now || !other) return "";
    const onlyOther = other.filter((id) => !now.includes(id));
    const base = line(`${now.length}曲`, `${other.length}曲`);
    return onlyOther.length ? `${base}（${otherLabel}にだけある曲：${namesText(onlyOther, songTitleOf, "曲")}）` : base;
  }
  if (classifyBackupKey(key) === "counters") {
    const count = (raw) => {
      const value = parseJson(raw);
      return value?.songs && typeof value.songs === "object" ? `${Object.keys(value.songs).length}曲分` : null;
    };
    return line(count(nowRaw), count(otherRaw));
  }
  return "";
}

function holdStorageKey(storagePrefix) {
  return `${storagePrefix}${HOLD_LOGICAL_KEY}`;
}

// 控えの一覧（壊れていれば空）。storagePrefix は "equalLoveIntroQuiz." ＋ プレイヤーの接頭辞
export function readHolds(storage, storagePrefix) {
  try {
    const parsed = JSON.parse(storage.getItem(holdStorageKey(storagePrefix)) ?? "null");
    return Array.isArray(parsed?.holds) ? parsed.holds.filter((h) => h && typeof h.id === "string") : [];
  } catch {
    return [];
  }
}

function formatDate(ms) {
  if (typeof ms !== "number" || !Number.isFinite(ms)) return "日時不明";
  const d = new Date(ms);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// 画面に出す形（純粋関数）：[{ id, title, items: [{ key, label, state, canSwap, note }] }]
//   state："held"（控えに前の値がある）／"restored"（前の値へ戻した。もう一度押すと引き継いだ値へ）
//   resolvers：{ memberNameOf, songTitleOf }（任意。無ければ名前を出さず数だけ）。各項目に detail（1行の具体的な値。出せなければ ""）
export function describeHolds(holds, storage, storagePrefix, resolvers = {}) {
  return holds.map((hold) => {
    const isTransfer = hold.kind === TRANSFER_HOLD_KIND;
    const items = (Array.isArray(hold.items) ? hold.items : []).map((item) => {
      const label = labelOf(item?.key);
      const restored = typeof item?.restoredAt === "number";
      if (!isTransfer || typeof item?.previous !== "string" || typeof item?.current !== "string") {
        // 整理（以前のあなた／現在のあなた）の控え：整理したときの「以前」と「現在」の値
        const detail = typeof item?.previous === "string" && typeof item?.current === "string" ? describeHoldValues(item.key, item.current, item.previous, { ...resolvers, nowLabel: "現在", otherLabel: "以前" }) : "";
        return { key: item?.key, label, state: "view", canSwap: false, detail, note: "見るだけ（戻すときは「フレンド → 詳細情報」の整理から）" };
      }
      const now = storage.getItem(`${storagePrefix}${item.key}`);
      const unchanged = now === item.current;
      return {
        detail: describeHoldValues(item.key, now, item.previous, { ...resolvers, otherLabel: restored ? "引き継いだ値" : "前" }),
        key: item.key,
        label,
        state: restored ? "restored" : "held",
        canSwap: unchanged,
        note: unchanged
          ? restored
            ? "引き継ぐ前のこの端末の値に戻しています"
            : "引き継いだデータの値を使っています（この端末の前の値は控えにあります）"
          : "引き継いだあとに値が変わったので、ここからは戻せません（今の値を守るため）",
      };
    });
    const title = isTransfer ? `${formatDate(hold.savedAt)} の引き継ぎの控え` : `${formatDate(hold.savedAt)} の整理の控え`;
    return { id: hold.id, title, items };
  });
}

// 1項目を入れ替える（前の値 ⇄ 引き継いだ値）。戻り値 { ok, reason?, state? }
export function swapTransferHoldItem(storage, storagePrefix, holdId, key, { now = Date.now() } = {}) {
  const holds = readHolds(storage, storagePrefix);
  const hold = holds.find((h) => h.id === holdId);
  if (!hold || hold.kind !== TRANSFER_HOLD_KIND) return { ok: false, reason: "この控えは、ここからは戻せません" };
  const item = (hold.items ?? []).find((i) => i && i.key === key);
  if (!item || typeof item.previous !== "string" || typeof item.current !== "string") return { ok: false, reason: "控えに戻せる値がありません" };
  const valueKey = `${storagePrefix}${key}`;
  const before = storage.getItem(valueKey);
  if (before !== item.current) return { ok: false, reason: "引き継いだあとに値が変わったので、戻しませんでした（今の値はそのままです）" };

  const restoring = typeof item.restoredAt !== "number";
  const nextItem = { ...item, previous: item.current, current: item.previous };
  if (restoring) nextItem.restoredAt = now;
  else delete nextItem.restoredAt;
  const nextHolds = holds.map((h) => (h.id !== holdId ? h : { ...h, items: h.items.map((i) => (i && i.key === key ? nextItem : i)) }));
  const holdKey = holdStorageKey(storagePrefix);
  const holdBefore = storage.getItem(holdKey);
  let parsedBefore = null;
  try {
    parsedBefore = JSON.parse(holdBefore ?? "null");
  } catch {
    parsedBefore = null;
  }
  const holdRaw = JSON.stringify({ ...(parsedBefore && typeof parsedBefore === "object" ? parsedBefore : { schemaVersion: 1 }), holds: nextHolds });
  // 【v455 レビュー R-1】お気に入り曲を入れ替えるときは「足した・外した」の記録（favoriteSongsLog）も同時に書く。
  // 書かないと、戻した曲に「外した印」が残ったままになり、次の統合でまた外れてしまう（控えから戻した操作が取り消される）。
  const logKey = key === "favoriteSongs" ? `${storagePrefix}${FAVORITES_LOG_KEY}` : null;
  const logBefore = logKey ? storage.getItem(logKey) : null;
  let logRaw = null;
  if (logKey) {
    const toIds = (raw) => {
      try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed.filter((id) => typeof id === "string") : [];
      } catch {
        return [];
      }
    };
    const fromIds = toIds(item.current);
    const nextIds = toIds(item.previous);
    const fromSet = new Set(fromIds);
    const nextSet = new Set(nextIds);
    logRaw = recordFavoriteChange(
      logBefore,
      { added: nextIds.filter((id) => !fromSet.has(id)), removed: fromIds.filter((id) => !nextSet.has(id)) },
      nextIds,
      now
    );
  }
  try {
    storage.setItem(valueKey, item.previous);
    if (storage.getItem(valueKey) !== item.previous) throw new Error("value-readback");
    if (logKey) {
      storage.setItem(logKey, logRaw);
      if (storage.getItem(logKey) !== logRaw) throw new Error("log-readback");
    }
    storage.setItem(holdKey, holdRaw);
    if (storage.getItem(holdKey) !== holdRaw) throw new Error("hold-readback");
  } catch {
    // 片方だけ変わった状態を残さない（値・記録・控えの3つとも元へ）
    try {
      storage.setItem(valueKey, before);
      if (logKey) {
        if (logBefore === null) storage.removeItem(logKey);
        else storage.setItem(logKey, logBefore);
      }
      if (holdBefore === null) storage.removeItem(holdKey);
      else storage.setItem(holdKey, holdBefore);
    } catch {
      // 戻す途中の失敗は、ここでは何もできない（呼んだ側に失敗を返す）
    }
    return { ok: false, reason: "この端末に保存できませんでした。値は前のままです" };
  }
  return { ok: true, state: restoring ? "restored" : "held" };
}

function el(tag, { className = "", text = "", attrs = {} } = {}) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
  return node;
}

// 画面へ（container の中身を作り直す）。控えが無ければ container を隠す。
//   getStoragePrefix：() => "equalLoveIntroQuiz." ＋ プレイヤーの接頭辞、onChanged：値を変えたあとに呼ぶ（バックアップの予約・再読み込みの案内など）
//   memberNameOf・songTitleOf：メンバー・曲の id から名前を返す関数（アプリの表から。無い id は "" を返す）
export function renderTransferHoldViewer(container, { storage = localStorage, getStoragePrefix, onChanged, memberNameOf, songTitleOf } = {}) {
  if (!container) return 0;
  const prefix = getStoragePrefix();
  const holds = readHolds(storage, prefix);
  container.replaceChildren();
  container.hidden = holds.length === 0;
  if (holds.length === 0) return 0;

  const details = el("details", { className: "transfer-hold-viewer" });
  details.appendChild(el("summary", { text: `📦 保留の控え（${holds.length}件）を見る・戻す` }));
  details.appendChild(
    el("p", {
      className: "lyrics-import-caption",
      text: "引き継ぎや整理で、1つしか持てない値（推しメン・苦手曲の集計など）を片方に決めたとき、もう片方の値をここに残しています。この端末の中だけで読み、どこにも送りません。",
    })
  );
  const status = el("p", { className: "transfer-hold-status", attrs: { role: "status" } });
  describeHolds(holds, storage, prefix, { memberNameOf, songTitleOf }).forEach((hold) => {
    const box = el("div", { className: "transfer-hold" });
    box.appendChild(el("p", { className: "transfer-hold-title", text: hold.title }));
    hold.items.forEach((item) => {
      const row = el("div", { className: "transfer-hold-item" });
      row.appendChild(el("span", { className: "transfer-hold-label", text: item.label }));
      if (item.detail) row.appendChild(el("span", { className: "transfer-hold-detail", text: item.detail }));
      row.appendChild(el("span", { className: "transfer-hold-note", text: item.note }));
      if (item.canSwap) {
        const button = el("button", {
          className: "secondary-button transfer-hold-swap",
          text: item.state === "restored" ? "引き継いだ値に戻す" : "この端末の前の値に戻す",
          attrs: { type: "button" },
        });
        button.addEventListener("click", () => {
          const result = swapTransferHoldItem(storage, prefix, hold.id, item.key);
          const message = result.ok ? `「${item.label}」を入れ替えました。表示を新しくするには、アプリを開き直してください。` : result.reason;
          if (result.ok) onChanged?.();
          renderTransferHoldViewer(container, { storage, getStoragePrefix, onChanged, memberNameOf, songTitleOf });
          const nextStatus = container.querySelector(".transfer-hold-status");
          const nextDetails = container.querySelector("details");
          if (nextDetails) nextDetails.open = true;
          if (nextStatus) nextStatus.textContent = message;
        });
        row.appendChild(button);
      }
      box.appendChild(row);
    });
    details.appendChild(box);
  });
  details.appendChild(status);
  container.appendChild(details);
  return holds.length;
}

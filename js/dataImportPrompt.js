// 音源・歌詞・コール表がこの端末に無い人に、「データを入れる画面」への行き先ボタンを出す共通の部品（2026-12-06 v438 新設・I-11）。
//
// なぜ要るか：今までは「ホームの『データを追加・更新』から追加してください」と文字で書くだけで、
// どこにあるかを自分で探す必要があった（ホームのいちばん下の「マイページ・データ」の中）。
// ボタンを押すと、アプリの出来事 "app-open-data-import" を出し、js/main.js が
// 設定・データ管理の「最新版データを読み込む」の欄を開く（ホームの［データを追加・更新］と同じ行き先）。
// ・データそのもの（音源・歌詞・コール）には触らない。画面を開くだけ
// ・同じ所に2つ以上出さない（id で1つだけ）

export const DATA_IMPORT_EVENT = "app-open-data-import";

export function requestDataImportScreen(target = globalThis.window) {
  target?.dispatchEvent?.(new CustomEvent(DATA_IMPORT_EVENT));
}

// ボタンだけを作る
export function createDataImportButton({ id = "", label = "データを入れる画面へ", doc = globalThis.document } = {}) {
  const button = doc.createElement("button");
  button.type = "button";
  button.className = "data-import-prompt-button";
  if (id) button.id = id;
  button.textContent = label;
  button.addEventListener("click", () => requestDataImportScreen());
  return button;
}

// 案内の文（text）とボタンをまとめた欄を、anchor の直後（where = "after"）か直前（"before"）に1つだけ置く。
// text を空にすると、ボタンだけ。戻り値：置いた欄
export function showDataImportPrompt(anchor, { id, text = "", where = "after", label } = {}) {
  if (!anchor || !id) return null;
  const doc = anchor.ownerDocument ?? globalThis.document;
  doc.getElementById(id)?.remove();
  const box = doc.createElement("div");
  box.className = "data-import-prompt";
  box.id = id;
  if (text) {
    const note = doc.createElement("p");
    note.className = "data-import-prompt-text";
    note.textContent = text;
    box.append(note);
  }
  box.append(createDataImportButton({ id: `${id}-button`, label, doc }));
  if (where === "before") anchor.before(box);
  else anchor.after(box);
  return box;
}

export function hideDataImportPrompt(id, doc = globalThis.document) {
  doc?.getElementById?.(id)?.remove();
}

// 【2026-12-15 v450 polish2】ゲームの準備画面で、この端末に必要なデータ（音源・歌詞）が1曲も無いとき、
// 開始の前に案内とボタンを出す（1曲以上あれば消す）。歌詞クイズ（v438）と、音源の要るモードで同じ形を使う。
// getIds：この端末に入っている曲の id の一覧を返す関数（Promise）。テストでは代わりの関数を渡す。
// 失敗（データベースが開けない等）は何もしない（案内が出ないだけで、［開始する］の押したときの案内は今までどおり）。
// 戻り値：案内を出したら true、出さなかったら false
export async function syncSetupDataPrompt({ anchor, id, text, getIds, doc = anchor?.ownerDocument ?? globalThis.document }) {
  try {
    const ids = await getIds();
    if (anchor && Array.isArray(ids) && ids.length === 0) {
      showDataImportPrompt(anchor, { id, where: "before", text });
      return true;
    }
    hideDataImportPrompt(id, doc);
  } catch {
    // 調べられなかったときは何もしない
  }
  return false;
}

// 案内の文が「データを追加・更新」へ行くように言っているか（その文の後ろにだけボタンを出すため）
export const mentionsDataImport = (text) => /データを追加・更新/.test(String(text ?? ""));

// 案内の文の欄を見張り、「データを追加・更新」へ行くように言っている間だけ、すぐ後ろにボタンを出す。
// （クイズの開始できない理由・連続再生の空の案内など、文を出す所はそのままで、ボタンだけを足す）
// 見張るのは渡した欄だけ（ページ全体は見張らない＝軽い）。戻り値：見張りをやめる関数
export function watchDataImportMessages(elements, { Observer = globalThis.MutationObserver } = {}) {
  const list = [...(elements ?? [])].filter(Boolean);
  if (typeof Observer !== "function") return () => {};
  const observers = list.map((element, index) => {
    const id = `${element.id || `data-message-${index}`}-data-prompt`;
    const sync = () => {
      const show = !element.hidden && mentionsDataImport(element.textContent);
      const existing = (element.ownerDocument ?? document).getElementById(id);
      if (show && !existing) showDataImportPrompt(element, { id });
      else if (!show && existing) existing.remove();
    };
    const observer = new Observer(sync);
    observer.observe(element, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
    sync();
    return observer;
  });
  return () => observers.forEach((observer) => observer.disconnect());
}

// ---- 【v450 decide・本人の判断 P1＝案B】音源の無い端末で［▶］を押したときの案内 ----
// 前は「未読み込みの曲は静かに何もしない」方針で、［▶］が見えるのに押しても何も起きなかった（楽曲一覧・お気に入り・プレイリスト・
// 問題をつくるの試聴）。本人の判断（2026-12-15）：押したときだけ「この端末に音源がありません」と出し、音源を入れる画面
// （［データを追加・更新］＝設定の「最新版データを読み込む」の欄）へ進めるボタンを付ける。毎回の確認画面は出さない。
// 出す場所は今の「再生できませんでした」の小さな案内と同じ（曲名の下）。データには触らない（画面を開くだけ）。
export const NO_AUDIO_NOTICE_TEXT = "この端末に音源がありません。";
export const NO_AUDIO_BUTTON_LABEL = "データを追加・更新へ";

// 案内（文＋ボタン）の要素を作る。className は置く場所に合わせた見た目（例："track-meta-line track-no-audio-note"）
export function buildNoAudioNotice({ className = "", doc = globalThis.document } = {}) {
  const box = doc.createElement("span");
  box.className = `no-audio-notice${className ? ` ${className}` : ""}`;
  box.setAttribute("role", "status");
  const text = doc.createElement("span");
  text.className = "no-audio-notice-text";
  text.textContent = NO_AUDIO_NOTICE_TEXT;
  const button = createDataImportButton({ label: NO_AUDIO_BUTTON_LABEL, doc });
  button.classList.add("no-audio-notice-button");
  // 曲の行の文字の欄は SE（幅 320）で約 130px と狭い。折り返すときに「追 / 加」のように言葉の途中で切れないよう、
  // 切れてよい所（「・」の後）だけで分ける（読み上げ・textContent は同じ「データを追加・更新へ」）
  button.replaceChildren(
    // 後読みの正規表現（(?<=…)）は古い iPhone（iOS 16.3 以前）で読み込めないので使わない（tests の後読みの確かめ）
    ...NO_AUDIO_BUTTON_LABEL.split("・").map((part, index, parts) => (index < parts.length - 1 ? `${part}・` : part)).filter(Boolean).map((part) => {
      const piece = doc.createElement("span");
      piece.className = "no-audio-notice-button-part";
      piece.textContent = part;
      return piece;
    }),
  );
  box.append(text, button);
  return box;
}

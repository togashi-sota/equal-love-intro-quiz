// 【v447 ui】質問AI の入力欄（textarea）の決まり。DOM に触れるのは渡された入力欄だけ（エンジンは読まない）。
//
// 【送り方】Enter（スマホのキーボードの［送信］）で送る。日本語の変換中は送らない：
//   ・keydown の isComposing が true／keyCode が 229（iOS Safari は変換を確定する Enter で compositionend が先に来て、
//     isComposing が false でも keyCode 229 になる）／compositionstart〜compositionend の間／compositionend の直後（COMPOSITION_GRACE_MS）
//   ・Android のキーボードには keydown で Enter を知らせず、beforeinput（insertLineBreak・insertParagraph）だけを出すものがある → そこでも同じ判定で送る
//   ・Shift＋Enter も送らない・改行も入れない（質問は1文。改行は意味を持たない）。貼り付けた改行は空白にする
//   ※ スマホで「改行キーでは送らず、ボタンだけで送る」案は採らなかった（理由は C:\EqualLove-ai-lab\v447\ui\NOTES.md）
// 【高さ】短いときは1行。長くなると自動で高く、最大 QA_INPUT_MAX_LINES 行。見える高さ（キーボードが出ているとき）が低いときは、
//   その QA_INPUT_MAX_VIEWPORT_RATIO まで（下限 QA_INPUT_MIN_LINES 行）。それを超えたら欄の中でスクロール

export const QA_INPUT_MAX_LINES = 6;
export const QA_INPUT_MIN_LINES = 3;
export const QA_INPUT_MAX_VIEWPORT_RATIO = 0.3;
export const COMPOSITION_GRACE_MS = 120;

// 入力欄の最大の高さ（px）
export function qaInputMaxHeight({ lineHeight = 24, padding = 0, viewportHeight = 800 } = {}) {
  const byLines = lineHeight * QA_INPUT_MAX_LINES + padding;
  const byViewport = Math.floor(viewportHeight * QA_INPUT_MAX_VIEWPORT_RATIO);
  const floor = lineHeight * QA_INPUT_MIN_LINES + padding;
  const max = Math.max(floor, Math.min(byLines, byViewport));
  // 行の途中で切れて見えないよう、行の高さの倍数にそろえる
  const lines = Math.max(QA_INPUT_MIN_LINES, Math.floor((max - padding) / lineHeight));
  return lineHeight * lines + padding;
}

// Enter の keydown が「送る」か（変換中・変換の確定は送らない）。now・lastCompositionEnd は ms
export function isSendEnter(event, { composing = false, lastCompositionEnd = -Infinity, now = Date.now() } = {}) {
  if (!event || event.key !== "Enter") return false;
  if (event.isComposing || event.keyCode === 229 || composing) return false;
  if (now - lastCompositionEnd < COMPOSITION_GRACE_MS) return false;
  if (event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return false;
  return true;
}

// 入力欄に Enter・改行の決まりを付ける。onSubmit：送るとき（form.requestSubmit など）
export function createQaComposerGuard({ input, onSubmit, now = () => Date.now() }) {
  const state = { composing: false, lastCompositionEnd: -Infinity, sentByKeydownAt: -Infinity };
  const onCompositionStart = () => {
    state.composing = true;
  };
  const onCompositionEnd = () => {
    state.composing = false;
    state.lastCompositionEnd = now();
  };
  const onKeyDown = (event) => {
    if (event.key !== "Enter") return;
    // 変換中・変換を確定する Enter はブラウザ（日本語入力）に任せる（確定だけ。改行は入らない）
    if (event.isComposing || event.keyCode === 229 || state.composing) return;
    // 改行は入れない（Shift＋Enter も）
    event.preventDefault();
    if (isSendEnter(event, { composing: state.composing, lastCompositionEnd: state.lastCompositionEnd, now: now() })) {
      state.sentByKeydownAt = now();
      onSubmit?.();
    }
  };
  // keydown で Enter を知らせないキーボード（Android の一部）：改行を入れる代わりに送る（変換中・確定の直後は送らない）。
  // keydown で送った同じ Enter の beforeinput では、2回送らない
  const onBeforeInput = (event) => {
    if (event.inputType !== "insertLineBreak" && event.inputType !== "insertParagraph") return;
    event.preventDefault();
    if (event.isComposing || state.composing) return;
    if (now() - state.lastCompositionEnd < COMPOSITION_GRACE_MS) return;
    if (now() - state.sentByKeydownAt < 100) return;
    onSubmit?.();
  };
  input.addEventListener("compositionstart", onCompositionStart);
  input.addEventListener("compositionend", onCompositionEnd);
  input.addEventListener("keydown", onKeyDown);
  input.addEventListener("beforeinput", onBeforeInput);
  return {
    // 貼り付け・音声などで入った改行を空白にする（カーソルの位置は保つ）
    stripNewlines() {
      const value = String(input.value ?? "");
      if (!/[\r\n]/.test(value)) return false;
      const position = typeof input.selectionStart === "number" ? input.selectionStart : value.length;
      input.value = value.replace(/\r\n?|\n/g, " ");
      try {
        input.setSelectionRange(position, position);
      } catch (error) {
        // 何もしない
      }
      return true;
    },
    isComposing: () => state.composing,
    destroy() {
      input.removeEventListener("compositionstart", onCompositionStart);
      input.removeEventListener("compositionend", onCompositionEnd);
      input.removeEventListener("keydown", onKeyDown);
      input.removeEventListener("beforeinput", onBeforeInput);
    },
  };
}

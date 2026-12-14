// 音源（歌詞クイズは歌詞）がこの端末に1曲も無いとき、ゲームの準備画面の［開始する］を「押しても始まらない」と分かる形にする
// （2026-12-15 v451 review 新設・本人の指示 §12「音源がないゲーム」）。
//
// 【何が起きていたか（事実）】音源0曲でも［開始する］はいつもの色で押せるように見えた。押すと、貼り付いた帯の中に
//   「音源を読み込んだ曲が足りません…」と［データを入れる画面へ］が出るが、ボタンは帯の背景の外にはみ出し、設定の上に浮いて見えた。
//   v450 polish2 で画面の上に「まだ音源が入っていません」の案内を足したが、［開始する］そのものは変わっていなかった。
//   これは試験の環境だけでなく、本番でも音源を入れていない端末なら誰にでも起きる。
// 【この部品がすること】
//   ・画面を開いたときに、この端末のデータの数を数える（音源：getImportedSongIds／歌詞：getImportedLyricsSongIds）。
//   ・0曲なら［開始する］を灰色にし（aria-disabled）、すぐ上に理由を1行出す。設定を見る・変える・保存するは今までどおり。
//   ・灰色の［開始する］を押したら、ゲームを始める処理は動かさず、理由を目立たせ、データを入れる画面への案内
//     （v450 polish2 の画面の上の案内。無い画面では理由の下のボタン）を見せる。押して何も起きない、を無くす。
//   ・1曲でもあれば何もしない（曲数が足りない・カテゴリが狭いなどは、今までどおり押したときの案内）。
//   ・数えられなかったとき（データベースが開けない等）も何もしない（今までどおり押せる）。
// 【文】理由は SE（幅 320）でも1行に収まる長さにする（「この端末に」は画面の上の案内に書いてある）。
// 【データ】音源・歌詞のデータには触らない（数えるだけ）。

import { createDataImportButton } from "./dataImportPrompt.js";

export const START_GATE_TEXT = Object.freeze({
  audio: "音源が入っていないため、開始できません。",
  lyrics: "歌詞が入っていないため、開始できません。",
});

// 画面の名前 → ［開始する］のボタン・要るデータ・画面の上の案内（v450 polish2 の syncSetupDataPrompt の id。無い画面は null）
export const SETUP_START_GATES = Object.freeze({
  gameHub: { buttonId: "start-button", need: "audio", promptId: null },
  timeAttackSetup: { buttonId: "time-attack-start-button", need: "audio", promptId: "time-attack-audio-data-prompt" },
  randomPlaybackSetup: { buttonId: "random-playback-start-button", need: "audio", promptId: "random-playback-audio-data-prompt" },
  outroQuizSetup: { buttonId: "outro-quiz-start-button", need: "audio", promptId: "outro-quiz-audio-data-prompt" },
  instantChallengeSetup: { buttonId: "instant-challenge-start-button", need: "audio", promptId: "instant-challenge-audio-data-prompt" },
  lyricsQuizSetup: { buttonId: "lyrics-quiz-start-button", need: "lyrics", promptId: "lyrics-quiz-data-prompt" },
});

// 数えた結果から、開始できないか（DOM に触れない。テストで使う）。数えられなかった（ids が配列でない）ときは false
export function isStartBlocked(ids) {
  return Array.isArray(ids) && ids.length === 0;
}

const noteIdOf = (buttonId) => `${buttonId}-gate-note`;

// ボタンの見た目と、すぐ上の理由の1行を、blocked に合わせる。withButton：理由の下に［データを入れる画面へ］を付けるか
export function applyStartGate(button, { blocked, need = "audio", withButton = false } = {}) {
  if (!button) return null;
  const doc = button.ownerDocument;
  const noteId = noteIdOf(button.id);
  let note = doc.getElementById(noteId);
  // 貼り付いた帯（.quiz-setup-start-sticky）の中なら、帯ごと白い背景を敷く（後ろの設定が透けないように）
  const bar = button.parentElement?.classList.contains("quiz-setup-start-sticky") ? button.parentElement : null;
  if (!blocked) {
    bar?.classList.remove("is-start-gated-bar");
    button.classList.remove("is-start-gated");
    button.removeAttribute("aria-disabled");
    button.removeAttribute("aria-describedby");
    note?.remove();
    return null;
  }
  if (!note) {
    note = doc.createElement("p");
    note.id = noteId;
    note.className = "setup-start-gate-note";
    note.setAttribute("role", "status");
    button.before(note);
  }
  // 「、」の後ろにだけ折り返しの場所を置く（SE で「開／始できません」と言葉の途中で折れないように。CSS は keep-all）
  const [head, ...rest] = (START_GATE_TEXT[need] ?? START_GATE_TEXT.audio).split("、");
  note.replaceChildren(doc.createTextNode(rest.length ? `${head}、` : head));
  if (rest.length) note.append(doc.createElement("wbr"), doc.createTextNode(rest.join("、")));
  if (withButton) note.append(createDataImportButton({ id: `${noteId}-button`, doc }));
  bar?.classList.add("is-start-gated-bar");
  button.classList.add("is-start-gated");
  button.setAttribute("aria-disabled", "true");
  button.setAttribute("aria-describedby", noteId);
  return note;
}

// 灰色の［開始する］が押されたとき：理由を目立たせ、データを入れる画面への案内を見せる
function nudgeGate(config, doc) {
  const note = doc.getElementById(noteIdOf(config.buttonId));
  if (note) {
    note.classList.remove("is-attention");
    // 続けて押しても毎回動くように、描き直してから付け直す
    void note.offsetWidth;
    note.classList.add("is-attention");
  }
  const prompt = config.promptId ? doc.getElementById(config.promptId) : null;
  const target = prompt ?? note;
  target?.scrollIntoView?.({ block: "center", behavior: "smooth" });
  const button = (prompt ?? note)?.querySelector?.("button");
  button?.focus?.({ preventScroll: true });
}

// onScreenChange(listener)：画面が変わったら listener(screenName)（js/screens.js）
// getIds：{ audio: () => Promise<string[]>, lyrics: () => Promise<string[]> }
// 戻り値：今の画面を数え直す関数（テスト・データを入れたあと用）
export function installSetupStartGates({ onScreenChange, getIds, doc = globalThis.document, gates = SETUP_START_GATES } = {}) {
  const blockedByScreen = new Map();

  const sync = async (screenName) => {
    const config = gates[screenName];
    if (!config) return;
    const button = doc.getElementById(config.buttonId);
    if (!button) return;
    let ids = null;
    try {
      ids = await getIds[config.need]();
    } catch {
      ids = null;
    }
    const blocked = isStartBlocked(ids);
    blockedByScreen.set(screenName, blocked);
    applyStartGate(button, { blocked, need: config.need, withButton: !config.promptId });
  };

  Object.entries(gates).forEach(([screenName, config]) => {
    const button = doc.getElementById(config.buttonId);
    const parent = button?.parentElement;
    if (!parent) return;
    // ゲームを始める処理（ボタン自身の click）より先に受け取る（親の capture）。今その画面にいて、開始できないときだけ止める
    parent.addEventListener(
      "click",
      (event) => {
        if (!event.target?.closest?.(`#${config.buttonId}`)) return;
        if (doc.body.dataset.screen !== screenName || blockedByScreen.get(screenName) !== true) return;
        event.stopPropagation();
        event.preventDefault();
        nudgeGate(config, doc);
      },
      true
    );
  });

  onScreenChange?.((screenName) => {
    sync(screenName);
  });
  return () => sync(doc.body.dataset.screen);
}

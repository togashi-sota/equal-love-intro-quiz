// 「質問AI」の画面（#qa-screen。2026-11-03新設・R11-C）。全体検索とは別の、独立した画面。
// ・質問を入れて［質問する］（Enter でも。日本語入力の変換中の Enter は無視）→ 答えのカード（短い答え・詳しく・根拠・開く先）
// ・おすすめ質問（カテゴリ別）：押すとその質問で答える。答えられることをテストした質問だけ（js/data/qaSuggestions.js）
// ・質問は外に送らず、保存もしない（履歴を持たない）。画面を離れて戻ったときは、最後の質問と答えをそのまま出す
// ・【2026-12-02 R14】会話の続き：今の話題（メンバー・曲・予定）だけをメモリーに持つ（保存しない。アプリを閉じると消える）。
//   話題を画面に出し、［話題をリセット］で消せる。前の質問の続きとして答えたときは、答えにそう書く
// ・【2026-12-03】答えのカードの構成：まず答え（最初の1〜2文）→ 一覧（先頭の数件＋［すべて見る］）→ 見える注意 → 開く先 →
//   ［詳しく見る］（説明の続き）・［根拠を見る］（読み取った条件・情報源・かかった時間）→ 続けて聞く。どこに出すかは js/qaAnswerView.js
// 文字はすべて textContent で入れる（HTML として解釈しない）。開く先の移動は main.js（openSearchTarget）が行う。
import { copyText } from "./clipboardCopy.js"; // 【v451 report】コピーの処理は共通の部品へ（「この情報が違うかも」と同じもの）
// 【v463 qa11】MV ギャラリーの質問（最近公開・何万回以上・MV を見たい）も数を読む（js/qaV463.js が js/qaV460.js の準備を呼ぶ）
import { prepareVideoStatsForQa } from "./qaV463.js";
// 【v470 係F】巡礼プランナー・新着聖地の質問のときだけ、聖地のデータを読み込む（js/qaSeichiPlanner.js）
import { prepareSeichiPlannerForQa } from "./qaSeichiPlanner.js";
import { answerQuestion, prepareQaSearch, prepareCalendarForQuestion, QA_STATUS, formatQaDate, createQaConversation, resetQaConversation } from "./qaEngine.js";
import { QA_SUGGESTION_CATEGORIES } from "./data/qaSuggestions.js";
import { buildQaAnswerView, splitLeadAsides, isQaCautionText, buildQaReportText, splitAnswerSentences } from "./qaAnswerView.js";
// 【2026-12-03】マイク入力（声を文字にして入力欄に入れるだけ。答えのエンジンとは別の仕組み。自動では質問しない）
import { attachQaVoiceInput } from "./qaVoiceInput.js";
import { qaActionToTarget, QA_MAX_ACTIONS } from "./qaActions.js";
import { readQaDeviceContext } from "./qaDeviceContext.js";
// 【2026-12-08 v444】答えのあとの関連する質問（答えられることを確かめたものだけ）
import { nextQuestionsFor, nextQuestionsMaxFor, verifyNextQuestions } from "./qaNextQuestions.js";
import { MEMBERS } from "./data/members.js";
// 【v447 ui】答えの「形」（answer.display：1つ・順位・表・一覧・手順）を描く部品。display が無い答えは今までどおり文で描く
import { renderQaDisplay, normalizeQaDisplay } from "./qaDisplayView.js";
// 【v447 ui】入力欄の決まり（高さ・送信の判定）
import { createQaComposerGuard, qaInputMaxHeight } from "./qaComposer.js";

export const QA_TITLE = "質問AI";
// 【2026-12-03】マイク入力を足したので、「外に送らない」のが何か（答えを作ること・質問の文）と、声の扱いは別に説明することを書く
export const QA_DISCLAIMER = "生成AIではありません。アプリに登録された情報から、決まった形で答えます。答えは端末の中で作り、質問は外に送らず、保存もしません（続けて聞くための話題は、アプリを閉じるまで端末の中だけで覚えます）。マイク入力の声の扱いは、使う前に説明します。";
// 【R14】続けて聞ける質問（話題の種類ごと。答えられることをテストした質問だけ：tests/qaR14.test.js）
export const QA_FOLLOW_UP_SUGGESTIONS = {
  member: ["誕生日は？", "センター曲は？", "今何してる？"],
  song: ["センターは？", "何枚目？", "その次のシングルは？"],
  work: ["収録曲は？", "発売日は？"],
  event: ["その前にライブある？", "その後の予定は？"],
};
// 【R14】「確認できません」の理由ごとの札（データが無い・推定しかない・読み込めない、を見分ける）
// 【R16】答えでないときの札を、理由ごとに分ける（登録が無い／条件を確かめられない／まだ先）
// 【v466 pp13】noConsent：YouTube の機能に同意する前（出演図鑑のデータを読んでいない。読めないのとは分ける）
const REASON_LABELS = { inferredOnly: "推定のみ", notLoaded: "読み込めません", noConsent: "同意の前", privacy: "答えられません", noData: "登録なし", partialCondition: "条件を確かめられません", notYet: "まだ先" };
const STATUS_LABELS = {
  [QA_STATUS.ANSWER]: "答え",
  [QA_STATUS.CANDIDATES]: "候補",
  [QA_STATUS.NOT_FOUND]: "確認できません",
  [QA_STATUS.REFUSE]: "答えられません",
  [QA_STATUS.UNKNOWN]: "読み取れません",
};

let container = null;
let callbacks = {};
let built = false;
let voice = null; // マイク入力（js/qaVoiceInput.js）
const parts = {};
const state = { question: "", answer: null, category: QA_SUGGESTION_CATEGORIES[0].id, conversation: createQaConversation(), pendingNext: null, nextPromise: Promise.resolve(), personal: [], busy: false, lastSent: { text: "", at: 0 } };
const QA_PLACEHOLDER_SHORT = "例：みりにゃ何歳？";
const QA_PLACEHOLDER_LONG = "例：呪って呪っては何枚目のシングル？";
// 【v447 ui】同じ文を続けて送ったとき（連打）に無視する時間
export const QA_SAME_QUESTION_IGNORE_MS = 1200;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

function externalLink(className, text, href) {
  const link = el("a", className, text);
  link.href = href;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  return link;
}

// 【2026-12-03 答えの画面を読みやすく】たたむ欄（details/summary）。見出しは「詳しく見る」「根拠を見る」など。
// summary は押すと開く（読み上げでは「折りたたみ・閉じている」と伝わる）。中身は開くまで見えない
function foldBox(className, title, hint) {
  const box = el("details", `qa-fold ${className}`);
  const summary = el("summary", "qa-fold-summary");
  summary.appendChild(el("span", "qa-fold-title", title));
  if (hint) summary.appendChild(el("span", "qa-fold-hint", hint));
  box.appendChild(summary);
  return box;
}

// 文を、本体と「（…）」の添え書きに分けて入れる（添え書きは少し弱く見せる。文字はそのまま。注意の言葉を含む添え書きは弱めない）
function appendWithAsides(parent, value) {
  splitLeadAsides(value).forEach((segment) => {
    if (!segment.aside) parent.appendChild(document.createTextNode(segment.text));
    else parent.appendChild(el("span", isQaCautionText(segment.text) ? "qa-lead-aside is-caution" : "qa-lead-aside", segment.text));
  });
}

// まず答えの文。短ければ全部を太字に。長いときは、最初の文（または最初の区切り）だけを太字にして、続きは普通の太さ（太字は短く）
// 【v447 ui】一覧の形（順位・表・一覧）の答えで display.lead があるときは、画面の一番上は短い1文だけ。
// 全員を書き並べた長い文は画面に出さない（下の一覧と同じ中身）。answer.text はそのまま残す（コピー・テスト・採点はこちら）。
// 注意の文（推定・確認できない など）は、短い文のあとに残す
export const QA_SHORT_LEAD_TYPES = ["ranking", "list", "table"];
function screenAnswerOf(answer) {
  const display = normalizeQaDisplay(answer?.display);
  if (!display?.lead || !QA_SHORT_LEAD_TYPES.includes(display.type)) return answer;
  const cautions = splitAnswerSentences(String(answer.text ?? "")).map((sentence) => sentence.trim()).filter((sentence) => sentence && isQaCautionText(sentence));
  return { ...answer, text: [display.lead, ...cautions].join("") };
}

function leadParagraph(view) {
  const text = el("p", "qa-card-text");
  text.id = "qa-answer-text";
  text.tabIndex = -1;
  if (!view.leadKey) {
    // 太字にする区切りが無い長い答えは、太字をやめて読みやすくする
    text.classList.add("is-long");
    appendWithAsides(text, view.leadRest);
    return text;
  }
  if (!view.leadRest) {
    appendWithAsides(text, view.leadKey);
    return text;
  }
  text.classList.add("has-key");
  const key = el("span", "qa-lead-key");
  appendWithAsides(key, view.leadKey);
  text.appendChild(key);
  appendWithAsides(text, view.leadRest);
  return text;
}

// 一覧の行（セットリストの見出しの行は、太字の小見出しにする。セットリストは曲の番号があるので、行の頭の点を付けない）
function detailRows(rows, isSetlist) {
  const list = el("ul", isSetlist ? "qa-details is-setlist" : "qa-details");
  rows.forEach((row) => list.appendChild(el("li", row.heading ? "qa-detail-heading" : null, row.text)));
  return list;
}

function renderAnswer() {
  const area = parts.answer;
  area.replaceChildren();
  const answer = state.answer;
  if (!answer) {
    area.hidden = true;
    return;
  }
  area.hidden = false;
  area.dataset.status = answer.status;
  // 【2026-12-03】見せ方（まず答え・見える注意・一覧・詳しく見る）は js/qaAnswerView.js で決める。エンジンの答えは変えない
  const view = buildQaAnswerView(screenAnswerOf(answer));
  const card = el("article", `qa-card is-${answer.status}`);
  card.setAttribute("aria-live", "polite");
  const head = el("div", "qa-card-head");
  // 【v447 ui】質問は全文を出す（省略しない・長ければ折り返す）。入力欄は送ったあと空になるので、ここが質問の控え
  head.append(el("span", `qa-badge is-${answer.status}`, REASON_LABELS[answer.reason] ?? STATUS_LABELS[answer.status] ?? ""), el("span", "qa-card-question", `Q. ${answer.question}`));
  // 答えが出なかったとき（読み取れない・候補・確認できない）は、質問を入力欄に戻して直せる
  if (answer.status !== QA_STATUS.ANSWER && answer.question) {
    const edit = el("button", "qa-edit-question", "質問を直す");
    edit.type = "button";
    edit.addEventListener("click", () => editQuestion(answer.question));
    head.appendChild(edit);
  }
  card.appendChild(head);
  // 【R14】前の質問の続きとして答えたときは、そう書く（取り違えに気づけるように。たたまない）
  if (answer.contextNote) card.appendChild(el("p", "qa-context-note", answer.contextNote));
  // 【まず答え】最初の1〜2文（短い質問には結論だけ）。注意に当たる文は、たたまずにすぐ下へ
  const lead = el("div", "qa-lead");
  // 【v447 ui】答えの形（display）。1つの答え（single）は名前と値を大きく先に、順位・表・一覧・手順は最初の文のすぐ下に
  const displayInfo = normalizeQaDisplay(answer.display);
  const displayNode = displayInfo ? renderQaDisplay(displayInfo, { onOpenTarget: (target) => callbacks.onOpenTarget?.(target), toTarget: displayHrefToTarget }) : null;
  if (displayNode && displayInfo.type === "single") lead.appendChild(displayNode);
  const leadText = leadParagraph(view);
  if (displayNode) leadText.classList.add("is-with-display");
  lead.appendChild(leadText);
  // 1つの答えは、名前と値 → 答えの文 → 注記・［内訳を見る］の順（文より先に内訳が来ないように）
  if (displayNode && displayInfo.type === "single") displayNode.querySelectorAll(":scope > .qa-display-note, :scope > .qa-display-breakdown").forEach((node) => lead.appendChild(node));
  if (view.sub.length) lead.appendChild(el("p", "qa-card-sub", view.sub.join("")));
  // 【v441】この端末の推しメン・行った記録を使って答えたときは、そう書く（たたまない・小さく）
  if (view.deviceNote) lead.appendChild(el("p", "qa-device-note", view.deviceNote));
  card.appendChild(lead);
  if (displayNode && displayInfo.type !== "single") card.appendChild(displayNode);
  // 【v441 次に押すボタン】アプリ内の案内のボタンは、まず答えのすぐ下に置く（1つ目を目立たせる）
  const actionTargets = (answer.actions ?? []).map((action) => ({ action, target: qaActionToTarget(action) })).filter((entry) => entry.target).slice(0, QA_MAX_ACTIONS);
  if (actionTargets.length) {
    const row = el("div", "qa-actions");
    actionTargets.forEach(({ action, target }, index) => {
      const button = el("button", index === 0 ? "qa-action is-primary" : "qa-action", `${action.label} →`);
      button.type = "button";
      button.dataset.screen = action.screen;
      button.addEventListener("click", () => callbacks.onOpenTarget?.(target));
      row.appendChild(button);
    });
    card.appendChild(row);
  }
  // 【v447 ui】display がある答えは、一覧の行（details の文）を表・順位の一覧に置きかえる（文は読み上げ・コピー用に答えの中に残る）
  if (view.rows.length && !displayNode) {
    // 【R14】長い一覧は、最初の数行だけ出して残りはたたむ（要点を先に）
    const isSetlist = view.rows.some((row) => row.heading);
    if (view.visibleRows > 0) card.appendChild(detailRows(view.rows.slice(0, view.visibleRows), isSetlist));
    if (view.visibleRows < view.rows.length) {
      const more = el("details", "qa-more");
      // 【v441】一覧を全部たたんだ答え（海外の聖地など）は［一覧を見る（N件）］
      more.appendChild(el("summary", null, view.visibleRows === 0 ? `一覧を見る（${view.hiddenCount}${view.unit}）` : `すべて見る（あと ${view.hiddenCount}${view.unit}）`));
      more.appendChild(detailRows(view.rows.slice(view.visibleRows), isSetlist));
      card.appendChild(more);
    }
  }
  // 誤解につながる注意（公式の情報ではない・推定・日付の基準・一部だけ など）は、たたまずに小さく見せる
  // 【v448 age】答えの形（display）の注記にもう出ている文（「年齢は今日（…）の時点で計算」など）は、黄色の注意に重ねて出さない
  const displayNotes = displayInfo ? [displayInfo.note, displayInfo.breakdown?.note].filter(Boolean).join(" ") : "";
  const cautionLines = view.cautions.filter((line) => !(displayNotes && displayNotes.includes(line)));
  if (cautionLines.length) {
    const cautions = el("ul", "qa-cautions");
    cautions.setAttribute("aria-label", "注意");
    cautionLines.forEach((line) => cautions.appendChild(el("li", null, line)));
    card.appendChild(cautions);
  }
  if (answer.candidates.length) {
    const list = el("div", "qa-candidates");
    answer.candidates.forEach((candidate) => {
      const button = el("button", "qa-candidate", candidate.label);
      button.type = "button";
      if (candidate.sublabel) button.appendChild(el("span", "qa-candidate-sub", candidate.sublabel));
      button.addEventListener("click", () => {
        if (candidate.question) ask(candidate.question);
        else if (candidate.target) callbacks.onOpenTarget?.(candidate.target);
      });
      list.appendChild(button);
    });
    card.appendChild(list);
  }
  // 【R24】アプリ内の案内（CONTRACTS C）のボタンは、【v441】まず答えのすぐ下に移した（上の actionTargets）
  // 案内のボタンと同じ行き先のリンクは重ねて出さない
  const sameTarget = (a, b) => a && b && a.kind === b.kind && ["songId", "memberId", "workId", "liveId", "spotId"].every((key) => (a[key] ?? null) === (b[key] ?? null));
  const links = answer.links.filter((link) => !actionTargets.some(({ target }) => sameTarget(target, link.target)));
  if (links.length) {
    const row = el("div", "qa-links");
    links.forEach((link) => {
      if (link.url) {
        row.appendChild(externalLink("qa-link is-external", link.label, link.url));
        return;
      }
      const button = el("button", "qa-link", `${link.label} →`);
      button.type = "button";
      button.addEventListener("click", () => callbacks.onOpenTarget?.(link.target));
      row.appendChild(button);
    });
    card.appendChild(row);
  }
  const folds = el("div", "qa-folds");
  // 【詳しく見る】答えの文の残り（説明の続き・補足）。押すと開く
  if (view.more.length || view.notes.length) {
    const moreBox = foldBox("qa-detail-more", "詳しく見る", view.notes.length ? "補足・注意" : "説明の続き");
    if (view.more.length) moreBox.appendChild(el("p", "qa-detail-more-text", view.more.join("")));
    // 【v441】答えの補足（画面の場所・保存先・選び方・行く前に確かめること）
    if (view.notes.length) {
      const list = el("ul", "qa-detail-notes");
      view.notes.forEach((line) => list.appendChild(el("li", null, line)));
      moreBox.appendChild(list);
    }
    folds.appendChild(moreBox);
  }
  // 【根拠を見る】【R16】質問から読み取った条件・答えに当てた条件・どの情報から答えたか・かかった時間（たたんでおく）
  const understood = answer.understood ?? [];
  const checks = answer.checks ?? [];
  const hasEvidence = Boolean(understood.length || checks.length || answer.usedRecords || answer.evidence.length);
  const timeLine = el("p", "qa-time", `答えるのにかかった時間：${answer.tookMs}ms（端末の中で計算）`);
  const box = foldBox("qa-evidence", "根拠を見る", "読み取った条件・情報源");
  if (understood.length) box.appendChild(el("p", "qa-evidence-line", `質問から読み取ったこと：${understood.join("／")}`));
  if (checks.length) box.appendChild(el("p", "qa-evidence-line", `答えに当てた条件：${checks.map((entry) => entry.replace(/^条件：/, "")).join("／")}`));
  // 【R17】答えに実際に使った記録（関連する登録情報の欄とは別）
  if (answer.usedRecords) box.appendChild(el("p", "qa-evidence-line", `使った記録：${answer.usedRecords}`));
  if (answer.evidence.length) {
    const list = el("ul", "qa-evidence-list");
    answer.evidence.forEach((item) => {
      const li = el("li", null, `${item.label}${item.checkedAt ? `（${formatQaDate(item.checkedAt)} 確認）` : ""}`);
      item.urls.forEach((url, index) => {
        li.appendChild(document.createTextNode(" "));
        li.appendChild(externalLink("qa-source", `出典${index + 1}`, url));
      });
      list.appendChild(li);
    });
    box.appendChild(list);
  }
  // 根拠が何も無い答え（読み取れなかった・推測の質問など）は、根拠の欄を出さない（かかった時間は、いちばん下に小さく）
  // 【v441 答えを短く】答えが出たときは、決まり（登録に無いことは〜）と報告用のコピーも根拠の欄の中へ（いつも見える所を短く）
  const noteInFold = hasEvidence && answer.status === QA_STATUS.ANSWER && Boolean(answer.note);
  if (hasEvidence) {
    if (noteInFold) box.appendChild(el("p", "qa-note", answer.note));
    box.appendChild(timeLine);
    box.appendChild(reportCopyRow(answer));
    folds.appendChild(box);
  }
  if (folds.childElementCount) card.appendChild(folds);
  // 【R15】関連する登録情報：答えを確定できなかったときだけ。答えとは別の枠で「答えではありません」と書く
  if (answer.related?.length) {
    const related = el("section", "qa-related");
    related.setAttribute("aria-label", "関連する登録情報");
    related.appendChild(el("p", "qa-related-title", "関連する登録情報（答えではありません。近い言葉の登録を出しています）"));
    const list = el("ul", "qa-related-list");
    answer.related.forEach((item) => {
      const li = el("li", null);
      if (item.target) {
        const button = el("button", "qa-related-item", `${item.kind}：${item.text}`);
        button.type = "button";
        button.addEventListener("click", () => callbacks.onOpenTarget?.(item.target));
        li.appendChild(button);
      } else if (item.url) {
        // アプリに開くページが無いもの（ライブ映像商品など）は、公式の情報を開く
        li.appendChild(externalLink("qa-related-item is-external", `${item.kind}：${item.text}`, item.url));
      } else li.appendChild(el("span", "qa-related-item is-plain", `${item.kind}：${item.text}`));
      list.appendChild(li);
    });
    related.appendChild(list);
    card.appendChild(related);
  }
  // 【R14】読み取れなかったときの聞き方の例（押すと、その質問で答える）
  if (answer.examples?.length) {
    const row = el("div", "qa-followups");
    row.appendChild(el("span", "qa-followups-label", "聞き方の例"));
    answer.examples.forEach((question) => {
      const button = el("button", "qa-followup", question);
      button.type = "button";
      button.addEventListener("click", () => ask(question));
      row.appendChild(button);
    });
    card.appendChild(row);
  }
  // 【続けて質問】【R14】続けて聞ける質問（この答えが話題を使ったときだけ。今聞いた質問と同じものは出さない）
  // ［話題をリセット］のあとは出さない
  const subjectKind = state.conversation.subject ? answer.subjectKind : null;
  // 【R16】今聞いたことと同じ聞き方（「その曲のセンターは？」のあとの「センターは？」）は出さない
  // 【2026-12-03】「の」を外して比べる（「野口衣織がセンターの曲は？」のあとに「センター曲は？」を出さない）
  const asked = answer.question.normalize("NFKC").replace(/の/g, "");
  const followUps = answer.status === QA_STATUS.ANSWER && subjectKind ? (QA_FOLLOW_UP_SUGGESTIONS[subjectKind] ?? []).filter((question) => question !== answer.question && !asked.includes(question.replace(/[はって？?]+$/, "").replace(/の/g, ""))) : [];
  // 【v444】関連する質問（答えの種類ごとの決まりで候補を作り、実際に答えられたものだけ）。答えを先に出してから、あとで入れる（速さを落とさない）
  const nextHost = el("div", "qa-next-host");
  card.appendChild(nextHost);
  scheduleNextQuestions(answer, nextHost, { exclude: [...followUps, ...(answer.nextQuestions ?? [])] });
  if (followUps.length) {
    const row = el("div", "qa-followups is-continue");
    row.appendChild(el("span", "qa-followups-label", `続けて聞く：${state.conversation.subject?.name ?? ""}について`));
    followUps.forEach((question) => {
      const button = el("button", "qa-followup", question);
      button.type = "button";
      button.addEventListener("click", () => ask(question));
      row.appendChild(button);
    });
    card.appendChild(row);
  }
  // 【v441】使い方の案内・聖地のおすすめの「続けて聞く」（押すと、その質問で答える）
  if (answer.status === QA_STATUS.ANSWER && Array.isArray(answer.nextQuestions) && answer.nextQuestions.length && !followUps.length) {
    const row = el("div", "qa-followups is-continue is-next");
    row.appendChild(el("span", "qa-followups-label", "続けて聞く"));
    answer.nextQuestions.slice(0, 3).forEach((question) => {
      const button = el("button", "qa-followup", question);
      button.type = "button";
      button.addEventListener("click", () => ask(question));
      row.appendChild(button);
    });
    card.appendChild(row);
  }
  // 登録に無いことは無かったという意味ではない、という決まり（答えが出なかったときは、小さく見せる。答えが出たときは根拠の欄の中）
  if (answer.note && !noteInFold) card.appendChild(el("p", "qa-note", answer.note));
  if (!hasEvidence) {
    card.appendChild(timeLine);
    card.appendChild(reportCopyRow(answer));
  }
  area.appendChild(card);
  renderTopic();
}

// 【v444】関連する質問を、答えを出したあとで作って入れる。会話の例（dialogs）の続きの質問は先頭に置く（答えられると確かめたときだけ）。
// 関連する質問を出したときは、話題の決まった「続けて聞く：〇〇について」は隠す（合わせて画面をボタンだらけにしない）
function scheduleNextQuestions(answer, host, { exclude = [] } = {}) {
  const pending = state.pendingNext;
  state.pendingNext = null;
  if (answer.status !== QA_STATUS.ANSWER) {
    state.nextPromise = Promise.resolve();
    return;
  }
  const conversation = state.conversation;
  state.nextPromise = new Promise((resolve) => {
    setTimeout(() => {
      try {
        if (state.answer !== answer) return;
        const options = { device: readQaDeviceContext() };
        const first = pending ? verifyNextQuestions([pending], conversation, { ...options, asked: answer.question, max: 1, current: answer }) : [];
        const rest = nextQuestionsFor(answer, conversation, options).filter((question) => !first.includes(question) && !exclude.includes(question));
        const list = [...first, ...rest].slice(0, nextQuestionsMaxFor(answer));
        if (!list.length) return;
        const row = el("div", "qa-followups is-continue is-related");
        row.appendChild(el("span", "qa-followups-label", first.length ? "続けて聞く（会話の例）" : "続けて聞く"));
        list.forEach((question, index) => {
          const button = el("button", `qa-next${index === 0 && first.length ? " is-suggested" : ""}`, question);
          button.type = "button";
          button.addEventListener("click", () => ask(question));
          row.appendChild(button);
        });
        host.replaceChildren(row);
        const statics = host.parentElement?.querySelector(".qa-followups.is-continue:not(.is-related)");
        if (statics) statics.hidden = true;
      } catch (error) {
        // 関連する質問を作れなくても、答えはそのまま
      } finally {
        resolve();
      }
    }, 0);
  });
}

// 【R22】「この回答を報告用にコピー」：押したときだけ、質問・答え・読み取った条件の短い文をクリップボードに入れる（送信・保存はしない）
function reportCopyRow(answer) {
  const row = el("div", "qa-report-copy");
  const button = el("button", "qa-report-copy-button", "この回答を報告用にコピー");
  button.type = "button";
  const status = el("span", "qa-report-copy-status", "");
  status.setAttribute("aria-live", "polite");
  button.addEventListener("click", async () => {
    const copied = await copyText(buildQaReportText(answer));
    status.textContent = copied ? "コピーしました（送信はしていません）" : "コピーできませんでした";
  });
  row.append(button, status);
  return row;
}

// 【R14】今の話題（会話の続きで引き継ぐもの）と、消すボタン
function renderTopic() {
  if (!parts.topic) return;
  const subject = state.conversation.subject;
  parts.topic.hidden = !subject;
  parts.topicName.textContent = subject ? subject.name : "";
}

// 【v447 ui】送る：二重に送らない（答えを作っている間は止める・同じ文の連打は無視）→ 入力欄を空にしてキーボードを閉じる →
//   答えを出したら、答えの頭（札・質問・最初の文）が見える位置へ（見えていれば動かさない＝画面を大きく飛ばさない）
async function ask(question) {
  const text = String(question ?? "").replace(/[\r\n]+/g, " ").trim();
  if (!text) {
    // 空のまま送った：答えは消さず、入力欄に戻るだけ
    parts.input.focus();
    return;
  }
  if (state.busy) return;
  const now = Date.now();
  if (state.lastSent.text === text && now - state.lastSent.at < QA_SAME_QUESTION_IGNORE_MS) return;
  state.lastSent = { text, at: now };
  state.busy = true;
  state.question = text;
  setInputValue("");
  // キーボードを閉じる（入力欄から外す）。答えを読む邪魔をしない
  if (document.activeElement === parts.input) parts.input.blur();
  parts.submit.disabled = true;
  parts.form?.setAttribute("aria-busy", "true");
  try {
    try {
      await prepareQaSearch();
    } catch (error) {
      // 全体検索を読み込めなくても、型に当たる質問には答えられる（候補だけが出なくなる）
    }
    // 【2026-11-24追加】予定の質問のときだけ、カレンダーのデータを読み終えるまで待つ
    await prepareCalendarForQuestion(text, { conversation: state.conversation });
    // 【v460 qa9】再生回数の質問のときだけ、自動で取得した再生回数のファイルを読み終えるまで待つ（最大3秒。読めなければ「取得できていません」と答える）
    await prepareVideoStatsForQa(text);
    // 【v470 係F】巡礼プランナーの質問（「原宿で1時間で回れる聖地は？」など）のときだけ、聖地のデータを読み終えるまで待つ（読めなければ今までの答え）
    try {
      await prepareSeichiPlannerForQa(text);
    } catch (error) {
      // 読み込めなくても、今までの答え方で答える
    }
    // 【v441】この端末の推しメン・聖地の行きたい・行った記録（id だけ）を、答えを作るときだけ読む（外へ送らない・保存しない：js/qaDeviceContext.js）
    state.answer = answerQuestion(text, { conversation: state.conversation, device: readQaDeviceContext() });
  } finally {
    state.busy = false;
    parts.submit.disabled = false;
    parts.form?.removeAttribute("aria-busy");
  }
  renderAnswer();
  revealAnswerHead();
  document.getElementById("qa-answer-text")?.focus({ preventScroll: true });
}

// 【v447 ui】答えの頭が見えるようにする。最初の文の終わりまで見えていれば動かさない。
// キーボードが閉じると見える高さが変わる（iPhone）ので、見える高さ（visualViewport）が変わったときに1回だけ確かめ直す
function revealAnswerHead() {
  const card = parts.answer?.querySelector(".qa-card");
  if (!card) return;
  const check = () => {
    const viewport = window.visualViewport;
    const height = viewport ? viewport.height : window.innerHeight;
    const top = card.getBoundingClientRect().top - (viewport ? viewport.offsetTop : 0);
    const leadNode = card.querySelector("#qa-answer-text") ?? card;
    const leadBottom = leadNode.getBoundingClientRect().bottom - (viewport ? viewport.offsetTop : 0);
    const margin = qaTopMargin();
    if (top >= margin - 4 && leadBottom <= height - 8) return; // もう見えている
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    window.scrollTo({ top: Math.max(0, window.scrollY + top - margin), behavior: reduce ? "auto" : "smooth" });
  };
  const viewport = window.visualViewport;
  requestAnimationFrame(check);
  if (viewport) {
    let done = false;
    const onResize = () => {
      if (done) return;
      done = true;
      viewport.removeEventListener("resize", onResize);
      requestAnimationFrame(check);
    };
    viewport.addEventListener("resize", onResize);
    setTimeout(() => {
      done = true;
      viewport.removeEventListener("resize", onResize);
    }, 900);
  }
}

// 【v447 ui】入力欄の枠（文と［マイク］［質問する］）が、見える範囲（キーボードの上）に入るように少しだけ動かす。
// 入っていれば動かさない。枠が見える高さより高いときは、枠の下（ボタン）を優先する
function keepComposerVisible() {
  const composer = parts.form?.querySelector(".qa-composer");
  if (!composer || document.body.dataset.screen !== "qa") return;
  const viewport = window.visualViewport;
  const top = viewport ? viewport.offsetTop : 0;
  const height = viewport ? viewport.height : window.innerHeight;
  const rect = composer.getBoundingClientRect();
  const margin = 8;
  let delta = 0;
  if (rect.bottom > top + height - margin) delta = rect.bottom - (top + height - margin);
  else if (rect.top < top + margin) delta = rect.top - (top + margin);
  if (Math.abs(delta) < 2) return;
  window.scrollBy({ top: delta, behavior: "auto" });
}

// 上に浮かぶ［戻る］（js/floatingBack.js）と安全域の分だけ、答えの頭を下げる
function qaTopMargin() {
  const floating = document.getElementById("floating-back-button");
  const rect = floating && !floating.hidden ? floating.getBoundingClientRect() : null;
  return Math.max(12, rect && rect.bottom > 0 ? Math.round(rect.bottom) + 8 : 12);
}

// 【v447 ui】答えの「質問を直す」：質問を入力欄に戻して、そこへ
function editQuestion(question) {
  setInputValue(question);
  parts.form?.scrollIntoView?.({ block: "nearest" });
  parts.input.focus({ preventScroll: true });
  try {
    parts.input.setSelectionRange(question.length, question.length);
  } catch (error) {
    // 何もしない
  }
}

// 入力欄の文を変える（高さも合わせる）
function setInputValue(text) {
  parts.input.value = text;
  autosizeInput();
}

// 【v447 ui】入力欄の高さ：短いときは1行、長くなると自動で高く。最大 QA_INPUT_MAX_LINES 行（見える高さが低いとき＝キーボードが出ているときはもっと低く）。
// それを超えたら欄の中でスクロール
function autosizeInput() {
  const input = parts.input;
  if (!input) return;
  const style = window.getComputedStyle(input);
  const lineHeight = parseFloat(style.lineHeight) || 24;
  const padding = (parseFloat(style.paddingTop) || 0) + (parseFloat(style.paddingBottom) || 0);
  const viewportHeight = window.visualViewport ? window.visualViewport.height : window.innerHeight;
  const max = qaInputMaxHeight({ lineHeight, padding, viewportHeight });
  input.style.height = "auto";
  // 空のときの例（placeholder）が2行に折れる幅なら、短い例にする（空の欄はいつも1行）
  if (!input.value && input.placeholder !== QA_PLACEHOLDER_SHORT && input.clientWidth > 0 && input.scrollHeight > lineHeight * 1.5 + padding) {
    input.placeholder = QA_PLACEHOLDER_SHORT;
  }
  const needed = input.scrollHeight;
  const height = Math.min(needed, max);
  input.style.height = `${Math.ceil(height)}px`;
  input.style.overflowY = needed > max + 1 ? "auto" : "hidden";
  input.dataset.lines = String(Math.max(1, Math.round((height - padding) / lineHeight)));
}

// 答えの手順・一覧の行の開く先（href）をアプリの開く先にする：{ screen, params }＝案内（js/qaActions.js）と同じ形／{ kind, … }＝そのまま
function displayHrefToTarget(href) {
  if (!href || typeof href !== "object") return null;
  if (typeof href.screen === "string") return qaActionToTarget({ type: "open", screen: href.screen, params: href.params ?? {}, label: href.label ?? "" });
  if (typeof href.kind === "string") return href;
  return null;
}

function renderSuggestions() {
  parts.tabs.querySelectorAll(".qa-suggest-tab").forEach((button) => {
    const active = button.dataset.category === state.category;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-selected", String(active));
    button.tabIndex = active ? 0 : -1;
  });
  const category = QA_SUGGESTION_CATEGORIES.find((entry) => entry.id === state.category);
  parts.suggestList.replaceChildren();
  // 【v444】おすすめのタブ：この端末の推しメン・今週の予定に合わせた例（答えられると確かめたものだけ）を先に。合わせて4つまで
  const personal = category.id === "recommend" ? state.personal : [];
  const base = category.questions.filter((question) => !personal.some((entry) => entry.replaces === question || entry.question === question));
  const questions = [...personal.map((entry) => entry.question), ...base].slice(0, category.id === "recommend" ? 4 : category.questions.length);
  questions.forEach((question) => {
    const tag = personal.find((entry) => entry.question === question)?.tag ?? null;
    const button = el("button", "qa-suggest", question);
    button.type = "button";
    if (tag) button.prepend(el("span", "qa-suggest-tag", tag));
    button.addEventListener("click", () => ask(question));
    parts.suggestList.appendChild(button);
  });
  (category.dialogs ?? []).forEach((dialog) => {
    const button = el("button", "qa-suggest is-dialog");
    button.type = "button";
    button.append(el("span", "qa-suggest-q", dialog.q), el("span", "qa-suggest-then", `→ ${dialog.then}`));
    button.addEventListener("click", () => {
      state.pendingNext = dialog.then;
      ask(dialog.q);
    });
    parts.suggestList.appendChild(button);
  });
  parts.suggestNote.textContent = category.dialogs?.length
    ? "押すと最初の質問に答え、続けて聞く質問を答えの下に出します。"
    : category.needs === "youtube"
    ? "YouTube 出演のデータを読み込めたときに答えます。"
    : category.needs === "news"
      ? "最新情報（公式 NEWS）を読み込めたときに答えます。読み込めないときは、そう答えます。"
      : category.needs === "calendar"
        ? "＝LOVEカレンダー（公式 SCHEDULE）に収録された予定から答えます。未発表の予定は答えません。"
        : "";
  parts.suggestNote.hidden = !parts.suggestNote.textContent;
}

// 【v437 仕上げ】トップの説明は1行だけ見せ、全文（データの扱い・話題の覚え方・マイク）は押したときに開く。
// 下の「できること・できないこと」と重なる説明を、最初の画面に5行並べない（入力欄を上に）
// 【2026-12-15 v452 data】前は「質問は外に送りません」。マイク入力でブラウザの音声認識（外部のサービス）を選ぶと、話した質問の声は外に送られるので、
// 言い切らない形にした（全文の QA_DISCLAIMER と、マイクの説明は今までどおり）
export const QA_DISCLAIMER_SHORT = "生成AIではありません。答えは端末の中で作ります";

function buildDisclaimer() {
  const about = el("details", "qa-about");
  about.id = "qa-about";
  const summary = el("summary", "qa-about-summary");
  // 狭い画面で2行になるときは、文の切れ目（。の後）で折り返す
  const short = el("span", "qa-about-short");
  QA_DISCLAIMER_SHORT.split("。").filter(Boolean).forEach((part, index, parts) => short.append(el("span", "qa-about-part", index < parts.length - 1 ? `${part}。` : part)));
  summary.append(short, el("span", "qa-about-more", "くわしく"));
  about.append(summary, el("p", "qa-disclaimer", QA_DISCLAIMER));
  return about;
}

function build() {
  container.replaceChildren();
  container.appendChild(buildDisclaimer());
  // 【v447 ui】入力欄：複数行の textarea（短いときは1行・長くなると自動で高く・最大 6 行で欄の中でスクロール）。
  //   その下の行の右に［マイク］［質問する］（文が長くなっても、ボタンの位置は欄の右下で変わらない。ChatGPT のスマホの入力欄と同じ並び）。
  //   幅が広い画面（600px 以上）は、ボタンを欄の右に並べて1行にする（css/qa.css）
  const form = el("form", "qa-form");
  form.setAttribute("role", "search");
  form.noValidate = true;
  const composer = el("div", "qa-composer");
  const input = el("textarea", "qa-input");
  input.id = "qa-input";
  input.rows = 1;
  input.enterKeyHint = "send";
  input.autocomplete = "off";
  input.setAttribute("autocapitalize", "off");
  input.spellcheck = false;
  // 入力欄が幅いっぱいになったので、例は少し長くてもよい（320px でも1行に入る長さ）
  input.placeholder = window.innerWidth < 360 ? QA_PLACEHOLDER_SHORT : QA_PLACEHOLDER_LONG;
  input.setAttribute("aria-label", "質問を入れる");
  input.maxLength = 120;
  const bar = el("div", "qa-composer-bar");
  const submit = el("button", "qa-submit", "質問する");
  submit.type = "submit";
  bar.appendChild(submit);
  composer.append(input, bar);
  form.appendChild(composer);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    ask(input.value);
  });
  // 【v447 ui】Enter で送る。日本語の変換中（isComposing・keyCode 229・変換を確定した直後）の Enter では送らない。改行は入れない
  const guard = createQaComposerGuard({ input, onSubmit: () => (typeof form.requestSubmit === "function" ? form.requestSubmit(submit) : form.dispatchEvent(new Event("submit", { cancelable: true }))) });
  input.addEventListener("input", () => {
    guard.stripNewlines();
    autosizeInput();
  });
  container.appendChild(form);
  parts.form = form;
  parts.input = input;
  parts.submit = submit;
  // 見える高さが変わったら（キーボードの出し入れ・回転）、入力欄の最大の高さを合わせ直し、入力中なら［質問する］まで見える位置に
  window.visualViewport?.addEventListener("resize", () => {
    autosizeInput();
    if (document.activeElement === input) keepComposerVisible();
  });
  // 入力欄を押したとき・文が増えて高くなったとき：キーボードの上に［質問する］まで見えるように（隠れていなければ動かさない）
  input.addEventListener("focus", () => setTimeout(keepComposerVisible, 350));
  input.addEventListener("input", () => {
    if (document.activeElement === input) keepComposerVisible();
  });
  window.addEventListener("orientationchange", autosizeInput);
  // 【2026-12-03】マイク入力：入力欄の右下のマイクのボタン。説明・聞いている間の表示・案内は、質問欄のすぐ下
  const voiceHost = el("div", "qa-voice");
  container.appendChild(voiceHost);
  parts.voiceSettings = el("div", "qa-voice-settings-host");
  voice?.destroy();
  voice = attachQaVoiceInput({ form, input, submitButton: submit, host: voiceHost, settingsHost: parts.voiceSettings, onTextChange: autosizeInput });
  // 【R14】今の話題（例：「いまの話題：野口衣織」［話題をリセット］）
  // 【2026-12-03】話題の札（「いまの話題」）・名前・説明を分けて、何を引き継いでいるかを分かりやすく
  parts.topic = el("div", "qa-topic");
  parts.topic.hidden = true;
  const topicText = el("p", "qa-topic-text");
  topicText.appendChild(el("span", "qa-topic-tag", "いまの話題"));
  parts.topicName = el("span", "qa-topic-name");
  topicText.appendChild(parts.topicName);
  topicText.appendChild(el("span", "qa-topic-hint", "続けて聞くと、この話題について答えます"));
  const topicReset = el("button", "qa-topic-reset", "話題をリセット");
  topicReset.type = "button";
  topicReset.addEventListener("click", () => {
    resetQaConversation(state.conversation);
    renderTopic();
    renderAnswer();
    parts.input.focus();
  });
  parts.topic.append(topicText, topicReset);
  container.appendChild(parts.topic);
  parts.answer = el("section", "qa-answer");
  parts.answer.setAttribute("aria-label", "答え");
  parts.answer.hidden = true;
  container.appendChild(parts.answer);

  const suggest = el("section", "qa-suggestions");
  suggest.appendChild(el("h3", "qa-section-title", "聞けることの例（押すと答えます）"));
  parts.tabs = el("div", "qa-suggest-tabs");
  parts.tabs.setAttribute("role", "tablist");
  parts.tabs.setAttribute("aria-label", "質問のカテゴリ");
  QA_SUGGESTION_CATEGORIES.forEach((category) => {
    const button = el("button", "qa-suggest-tab", category.label);
    button.type = "button";
    button.dataset.category = category.id;
    button.setAttribute("role", "tab");
    button.addEventListener("click", () => {
      state.category = category.id;
      renderSuggestions();
    });
    parts.tabs.appendChild(button);
  });
  suggest.appendChild(parts.tabs);
  parts.suggestList = el("div", "qa-suggest-list");
  parts.suggestList.setAttribute("role", "tabpanel");
  suggest.appendChild(parts.suggestList);
  parts.suggestNote = el("p", "qa-suggest-note");
  suggest.appendChild(parts.suggestNote);
  container.appendChild(suggest);

  // 【v447 ui】「できること・できないこと」は閉じた欄にする（初めての画面で、例と入力欄を先に見せる。押すと全文）
  const limits = el("details", "qa-limits");
  const limitsSummary = el("summary", "qa-limits-summary");
  limitsSummary.appendChild(el("h3", "qa-section-title", "できること・できないこと"));
  limits.appendChild(limitsSummary);
  const list = el("ul");
  [
    "曲・メンバー・CD と特典映像・テレビ・CM・ライブ・予定（＝LOVEカレンダー）・YouTube 出演・アプリの機能について、アプリに登録された情報から答えます。",
    "「誕生日は？」「その前にライブある？」のように、前の質問の続きでも聞けます。比べる質問（どっちが年上？）や、年で絞る質問（2024年に発売したCDは？）にも答えます。",
    "登録に無いこと（作詞・作曲者など）や、推測・好みの質問（次のセンターなど）には答えません。",
    "言い方によっては読み取れないことがあります。そのときは候補を出すので、選ぶか言い方を変えてください。",
    // 【2026-12-03 公開前・本人の方針】実際の力より大きく見せない（新しい質問では間違えることもある、と正直に書く）
    "答えが間違っていることもあります。大事なことは、答えに付いている登録の情報や、公式の情報で確かめてください。",
    // 【2026-12-03】マイク入力：声の扱い（端末内の認識か、ブラウザの外部のサービスか）と、自動では質問しないこと
    "マイクのボタンで、声で質問を入力できます（使えるブラウザだけ）。声を文字にするのはブラウザの機能で、ブラウザによっては声が外部のサービスに送られます（使う前に説明します）。認識した文は入力欄に入るだけで、自動では質問しません。",
    "キーワードで一覧を探すときは、ホームの「検索」が便利です。",
  ].forEach((line) => list.appendChild(el("li", null, line)));
  limits.appendChild(list);
  limits.appendChild(parts.voiceSettings);
  container.appendChild(limits);
  built = true;
  renderSuggestions();
}

// 【v444】おすすめの中の「あなた向け」の例：推しメン（この端末に登録されたとき）・今週の予定（収録されているとき）。
// 作った質問で実際に答えてみて、答えが出たものだけを出す（新しい会話で試すので、今の会話は変えない）
export function buildPersonalSuggestions(device = readQaDeviceContext()) {
  const out = [];
  const oshiId = device?.mostOshiMemberId ?? (device?.oshiMemberIds?.length === 1 ? device.oshiMemberIds[0] : null);
  const oshi = oshiId ? MEMBERS.find((member) => member.id === oshiId && member.status === "active") : null;
  const tries = [{ question: "今週のイコラブの予定は？", tag: "今週", replaces: null }];
  if (oshi) {
    tries.push({ question: `${oshi.name}がセンターの曲を発売順に教えて`, tag: "推し", replaces: "衣織がセンターの曲を発売順に教えて" });
    tries.push({ question: `今月の${oshi.name}の予定は？`, tag: "推し", replaces: null });
  }
  for (const entry of tries) {
    if (out.length >= 2) break;
    if (verifyNextQuestions([entry.question], createQaConversation(), { device, max: 1 }).length) out.push(entry);
  }
  return out;
}
function refreshPersonalSuggestions() {
  try {
    state.personal = buildPersonalSuggestions();
  } catch (error) {
    state.personal = [];
  }
  if (built) renderSuggestions();
}

// 画面を開く。options.question：その質問で答える
export function openQaScreen(options = {}) {
  if (!container) return;
  if (!built) build();
  prepareQaSearch().catch(() => {});
  // 【v444】おすすめの「今週」「推し」の例：予定を読み込んでから、答えられるか確かめて出す
  refreshPersonalSuggestions();
  prepareCalendarForQuestion("今週の予定は？", { conversation: null }).then(refreshPersonalSuggestions).catch(() => {});
  if (typeof options.question === "string") ask(options.question);
  else renderAnswer();
  // 画面が見えてから、入力欄の高さを合わせる（作った直後は幅が決まっていないことがある）
  requestAnimationFrame(autosizeInput);
}

// elements: { container }。options.onOpenTarget(target)：答えのボタンで、アプリの中のページを開く（main.js）
export function initQaScreen(elements, options = {}) {
  container = elements.container;
  callbacks = { onOpenTarget: options.onOpenTarget ?? null };
}

export function focusQaInput() {
  parts.input?.focus({ preventScroll: true });
}

// テスト用
export function getQaScreenParts() {
  return { form: parts.form ?? null, input: parts.input ?? null, submit: parts.submit ?? null, answer: parts.answer ?? null };
}
// 答えを画面に描くだけ（エンジンを通さない。display の描き方のテスト用）
export function renderQaAnswerForTest(answer) {
  state.answer = answer;
  renderAnswer();
}
export async function waitQaIdleForTest() {
  for (let i = 0; state.busy && i < 1000; i++) await new Promise((resolve) => setTimeout(resolve, 10));
}
export function isQaBusyForTest() {
  return state.busy;
}
export function getQaScreenState() {
  return { question: state.question, status: state.answer?.status ?? null, category: state.category, subject: state.conversation.subject?.name ?? null };
}
// テスト用：今の答えのデータ（画面に出した文ではなく、エンジンの答えそのもの）
export function getQaAnswerForTest() {
  return state.answer ?? null;
}
export async function askQaForTest(question) {
  // テストは前の質問（例を押したなど）が答え終わるのを待ってから聞く。同じ質問を続けて聞くこともある（連打の無視はしない）
  await waitQaIdleForTest();
  state.lastSent = { text: "", at: 0 };
  await ask(question);
  await state.nextPromise;
}
// 会話の例を押したのと同じ（最初の質問で答え、続けて聞く質問を関連する質問の先頭に出す）
export async function askQaDialogForTest(dialog) {
  await waitQaIdleForTest();
  state.lastSent = { text: "", at: 0 };
  state.pendingNext = dialog.then;
  await ask(dialog.q);
  await state.nextPromise;
}
export function resetQaScreenForTest() {
  voice?.destroy();
  voice = null;
  state.question = "";
  state.answer = null;
  resetQaConversation(state.conversation);
  state.category = QA_SUGGESTION_CATEGORIES[0].id;
  state.pendingNext = null;
  state.personal = [];
  state.busy = false;
  state.lastSent = { text: "", at: 0 };
  built = false;
}

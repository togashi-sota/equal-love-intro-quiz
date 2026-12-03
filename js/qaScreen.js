// 「質問AI」の画面（#qa-screen。2026-11-03新設・R11-C）。全体検索とは別の、独立した画面。
// ・質問を入れて［質問する］（Enter でも。日本語入力の変換中の Enter は無視）→ 答えのカード（短い答え・詳しく・根拠・開く先）
// ・おすすめ質問（カテゴリ別）：押すとその質問で答える。答えられることをテストした質問だけ（js/data/qaSuggestions.js）
// ・質問は外に送らず、保存もしない（履歴を持たない）。画面を離れて戻ったときは、最後の質問と答えをそのまま出す
// ・【2026-12-02 R14】会話の続き：今の話題（メンバー・曲・予定）だけをメモリーに持つ（保存しない。アプリを閉じると消える）。
//   話題を画面に出し、［話題をリセット］で消せる。前の質問の続きとして答えたときは、答えにそう書く
// 文字はすべて textContent で入れる（HTML として解釈しない）。開く先の移動は main.js（openSearchTarget）が行う。
import { answerQuestion, prepareQaSearch, prepareCalendarForQuestion, QA_STATUS, formatQaDate, createQaConversation, resetQaConversation } from "./qaEngine.js";
import { QA_SUGGESTION_CATEGORIES } from "./data/qaSuggestions.js";

export const QA_TITLE = "質問AI";
export const QA_DISCLAIMER = "生成AIではありません。アプリに登録された情報から、決まった形で答えます。質問は外に送らず、保存もしません（続けて聞くための話題は、アプリを閉じるまで端末の中だけで覚えます）。";
// 【R14】続けて聞ける質問（話題の種類ごと。答えられることをテストした質問だけ：tests/qaR14.test.js）
export const QA_FOLLOW_UP_SUGGESTIONS = {
  member: ["誕生日は？", "センター曲は？", "今何してる？"],
  song: ["センターは？", "何枚目？", "その次のシングルは？"],
  work: ["収録曲は？", "発売日は？"],
  event: ["その前にライブある？", "その後の予定は？"],
};
// 【R14】「確認できません」の理由ごとの札（データが無い・推定しかない・読み込めない、を見分ける）
// 【R16】答えでないときの札を、理由ごとに分ける（登録が無い／条件を確かめられない／まだ先）
const REASON_LABELS = { inferredOnly: "推定のみ", notLoaded: "読み込めません", privacy: "答えられません", noData: "登録なし", partialCondition: "条件を確かめられません", notYet: "まだ先" };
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
const parts = {};
const state = { question: "", answer: null, category: QA_SUGGESTION_CATEGORIES[0].id, conversation: createQaConversation() };
const DETAILS_VISIBLE = 5;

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
  const card = el("article", `qa-card is-${answer.status}`);
  card.setAttribute("aria-live", "polite");
  const head = el("div", "qa-card-head");
  head.append(el("span", `qa-badge is-${answer.status}`, REASON_LABELS[answer.reason] ?? STATUS_LABELS[answer.status] ?? ""), el("span", "qa-card-question", `Q. ${answer.question}`));
  card.appendChild(head);
  // 【R14】前の質問の続きとして答えたときは、そう書く（取り違えに気づけるように）
  if (answer.contextNote) card.appendChild(el("p", "qa-context-note", answer.contextNote));
  const text = el("p", "qa-card-text", answer.text);
  text.id = "qa-answer-text";
  // 長い答え（「どんな人？」の紹介など）は、太字をやめて読みやすくする
  if (answer.text.length > 80) text.classList.add("is-long");
  text.tabIndex = -1;
  card.appendChild(text);
  if (answer.details.length) {
    // 【R14】長い一覧は、最初の数行だけ出して残りはたたむ（要点を先に）
    const list = el("ul", "qa-details");
    const visible = answer.details.length > DETAILS_VISIBLE + 1 ? answer.details.slice(0, DETAILS_VISIBLE) : answer.details;
    visible.forEach((line) => list.appendChild(el("li", null, line)));
    card.appendChild(list);
    if (visible.length < answer.details.length) {
      const more = el("details", "qa-more");
      more.appendChild(el("summary", null, `ほか${answer.details.length - visible.length}件を見る`));
      const rest = el("ul", "qa-details");
      answer.details.slice(visible.length).forEach((line) => rest.appendChild(el("li", null, line)));
      more.appendChild(rest);
      card.appendChild(more);
    }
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
  if (answer.links.length) {
    const row = el("div", "qa-links");
    answer.links.forEach((link) => {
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
  // 【R16】根拠の欄：質問から読み取った条件・答えに当てた条件・どの情報から答えたか（たたんでおく）
  const understood = answer.understood ?? [];
  const checks = answer.checks ?? [];
  if (answer.evidence.length || understood.length || checks.length || answer.usedRecords) {
    const box = el("details", "qa-evidence");
    box.appendChild(el("summary", null, "根拠（読み取った条件・情報源）"));
    if (understood.length) box.appendChild(el("p", "qa-evidence-line", `質問から読み取ったこと：${understood.join("／")}`));
    if (checks.length) box.appendChild(el("p", "qa-evidence-line", `答えに当てた条件：${checks.map((entry) => entry.replace(/^条件：/, "")).join("／")}`));
    // 【R17】答えに実際に使った記録（関連する登録情報の欄とは別）
    if (answer.usedRecords) box.appendChild(el("p", "qa-evidence-line", `使った記録：${answer.usedRecords}`));
    const list = el("ul");
    answer.evidence.forEach((item) => {
      const li = el("li", null, `${item.label}${item.checkedAt ? `（${formatQaDate(item.checkedAt)} 確認）` : ""}`);
      item.urls.forEach((url, index) => {
        li.appendChild(document.createTextNode(" "));
        li.appendChild(externalLink("qa-source", `出典${index + 1}`, url));
      });
      list.appendChild(li);
    });
    box.appendChild(list);
    card.appendChild(box);
  }
  // 【R15】関連する登録情報：答えを確定できなかったときだけ。答えとは別の枠で「答えではありません」と書く
  if (answer.related?.length) {
    const box = el("section", "qa-related");
    box.setAttribute("aria-label", "関連する登録情報");
    box.appendChild(el("p", "qa-related-title", "関連する登録情報（答えではありません。近い言葉の登録を出しています）"));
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
    box.appendChild(list);
    card.appendChild(box);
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
  // 【R14】続けて聞ける質問（この答えが話題を使ったときだけ。今聞いた質問と同じものは出さない）
  // ［話題をリセット］のあとは出さない
  const subjectKind = state.conversation.subject ? answer.subjectKind : null;
  // 【R16】今聞いたことと同じ聞き方（「その曲のセンターは？」のあとの「センターは？」）は出さない
  const asked = answer.question.normalize("NFKC");
  const followUps = answer.status === QA_STATUS.ANSWER && subjectKind ? (QA_FOLLOW_UP_SUGGESTIONS[subjectKind] ?? []).filter((question) => question !== answer.question && !asked.includes(question.replace(/[はって？?]+$/, ""))) : [];
  if (followUps.length) {
    const row = el("div", "qa-followups");
    row.appendChild(el("span", "qa-followups-label", `続けて聞く（${state.conversation.subject?.name ?? ""}）`));
    followUps.forEach((question) => {
      const button = el("button", "qa-followup", question);
      button.type = "button";
      button.addEventListener("click", () => ask(question));
      row.appendChild(button);
    });
    card.appendChild(row);
  }
  if (answer.note) card.appendChild(el("p", "qa-note", answer.note));
  card.appendChild(el("p", "qa-time", `答えるのにかかった時間：${answer.tookMs}ms（端末の中で計算）`));
  area.appendChild(card);
  renderTopic();
}

// 【R14】今の話題（会話の続きで引き継ぐもの）と、消すボタン
function renderTopic() {
  if (!parts.topic) return;
  const subject = state.conversation.subject;
  parts.topic.hidden = !subject;
  parts.topicName.textContent = subject ? `いまの話題：${subject.name}` : "";
}

async function ask(question) {
  const text = String(question ?? "").trim();
  state.question = text;
  parts.input.value = text;
  if (!text) {
    state.answer = null;
    renderAnswer();
    parts.input.focus();
    return;
  }
  parts.submit.disabled = true;
  try {
    await prepareQaSearch();
  } catch (error) {
    // 全体検索を読み込めなくても、型に当たる質問には答えられる（候補だけが出なくなる）
  }
  // 【2026-11-24追加】予定の質問のときだけ、カレンダーのデータを読み終えるまで待つ
  await prepareCalendarForQuestion(text, { conversation: state.conversation });
  state.answer = answerQuestion(text, { conversation: state.conversation });
  parts.submit.disabled = false;
  renderAnswer();
  parts.answer.scrollIntoView?.({ block: "nearest" });
  document.getElementById("qa-answer-text")?.focus({ preventScroll: true });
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
  category.questions.forEach((question) => {
    const button = el("button", "qa-suggest", question);
    button.type = "button";
    button.addEventListener("click", () => ask(question));
    parts.suggestList.appendChild(button);
  });
  parts.suggestNote.textContent = category.needs === "youtube"
    ? "YouTube 出演のデータを読み込めたときに答えます。"
    : category.needs === "news"
      ? "最新情報（公式 NEWS）を読み込めたときに答えます。読み込めないときは、そう答えます。"
      : category.needs === "calendar"
        ? "＝LOVEカレンダー（公式 SCHEDULE）に収録された予定から答えます。未発表の予定は答えません。"
        : "";
  parts.suggestNote.hidden = !parts.suggestNote.textContent;
}

function build() {
  container.replaceChildren();
  container.appendChild(el("p", "qa-disclaimer", QA_DISCLAIMER));
  const form = el("form", "qa-form");
  form.setAttribute("role", "search");
  form.noValidate = true;
  const input = el("input", "qa-input");
  input.type = "text";
  input.id = "qa-input";
  input.enterKeyHint = "send";
  input.autocomplete = "off";
  input.placeholder = window.innerWidth < 360 ? "例：呪って呪っては何枚目？" : "例：呪って呪っては何枚目のシングル？";
  input.setAttribute("aria-label", "質問を入れる");
  input.maxLength = 120;
  const submit = el("button", "qa-submit", "質問する");
  submit.type = "submit";
  form.append(input, submit);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    ask(input.value);
  });
  // 日本語入力の変換を確定する Enter では送らない
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && (event.isComposing || event.keyCode === 229)) event.stopPropagation();
  });
  container.appendChild(form);
  parts.input = input;
  parts.submit = submit;
  // 【R14】今の話題（例：「いまの話題：野口衣織」［話題をリセット］）
  parts.topic = el("div", "qa-topic");
  parts.topic.hidden = true;
  parts.topicName = el("span", "qa-topic-name");
  const topicReset = el("button", "qa-topic-reset", "話題をリセット");
  topicReset.type = "button";
  topicReset.addEventListener("click", () => {
    resetQaConversation(state.conversation);
    renderTopic();
    renderAnswer();
    parts.input.focus();
  });
  parts.topic.append(parts.topicName, topicReset);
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

  const limits = el("section", "qa-limits");
  limits.appendChild(el("h3", "qa-section-title", "できること・できないこと"));
  const list = el("ul");
  [
    "曲・メンバー・CD と特典映像・テレビ・CM・ライブ・予定（＝LOVEカレンダー）・YouTube 出演・アプリの機能について、アプリに登録された情報から答えます。",
    "「誕生日は？」「その前にライブある？」のように、前の質問の続きでも聞けます。比べる質問（どっちが年上？）や、年で絞る質問（2024年に発売したCDは？）にも答えます。",
    "登録に無いこと（作詞・作曲者など）や、推測・好みの質問（次のセンターなど）には答えません。",
    "言い方によっては読み取れないことがあります。そのときは候補を出すので、選ぶか言い方を変えてください。",
    // 【2026-12-03 公開前・本人の方針】実際の力より大きく見せない（新しい質問では間違えることもある、と正直に書く）
    "答えが間違っていることもあります。大事なことは、答えに付いている登録の情報や、公式の情報で確かめてください。",
    "キーワードで一覧を探すときは、ホームの「検索」が便利です。",
  ].forEach((line) => list.appendChild(el("li", null, line)));
  limits.appendChild(list);
  container.appendChild(limits);
  built = true;
  renderSuggestions();
}

// 画面を開く。options.question：その質問で答える
export function openQaScreen(options = {}) {
  if (!container) return;
  if (!built) build();
  prepareQaSearch().catch(() => {});
  if (typeof options.question === "string") ask(options.question);
  else renderAnswer();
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
export function getQaScreenState() {
  return { question: state.question, status: state.answer?.status ?? null, category: state.category, subject: state.conversation.subject?.name ?? null };
}
export async function askQaForTest(question) {
  await ask(question);
}
export function resetQaScreenForTest() {
  state.question = "";
  state.answer = null;
  resetQaConversation(state.conversation);
  state.category = QA_SUGGESTION_CATEGORIES[0].id;
  built = false;
}

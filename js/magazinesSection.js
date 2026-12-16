// 【2026-12-15 v452 research・本人の指示 §15】個人ページ「MAGAZINE 雑誌の掲載」と、＝LOVEについて「雑誌の掲載（＝LOVE名義）」の表示。
// データは js/data/magazines.js（1件＝1冊の号への掲載。メンバーは memberIds、＝LOVE名義は form: "group"）。
// 見た目は CM・広告（js/commercialsSection.js）と同じカードを使い、新しい CSS は足していない。
// 雑誌のページ・写真・記事の文は載せない（雑誌名・号・発売日・出版社・掲載の形と、公式の告知へのリンクだけ）。
import { MAGAZINE_RECORDS, MAGAZINE_FORMS } from "./data/magazines.js";
import { MEMBERS } from "./data/members.js";
import { moreLabel } from "./moreLabel.js";
// 当時の人数（加入日・卒業日から計算）は CM・広告と同じ数え方を使う
import { countMembersOnDate } from "./commercialsSection.js";

// ＝LOVEについての＝LOVE名義の欄で最初に見せる件数（CM・広告と同じ5件）。超えた分は「もっと見る」で開く。
// 個人ページは v453 から別の形（最近の3件＋すべて見る。下の MAGAZINE_RECENT_COUNT）。
export const MAGAZINE_INITIAL_VISIBLE_COUNT = 5;

export function getTodayInJapanForMagazines(now = new Date()) {
  return now.toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
}

function byDateDesc(a, b) {
  if (a.date === b.date) return a.id < b.id ? 1 : -1;
  return a.date < b.date ? 1 : -1;
}

// そのメンバーの名前が告知に出た掲載（新しい順）。＝LOVE名義（個人名なし）は個人ページに複製しない。
export function getMemberMagazines(memberId, records = MAGAZINE_RECORDS) {
  return records.filter((record) => (record.memberIds ?? []).includes(memberId)).sort(byDateDesc);
}

// ＝LOVE名義の掲載（告知に個人名が無いもの）を新しい順で返す
export function getGroupMagazines(records = MAGAZINE_RECORDS) {
  return records.filter((record) => record.form === MAGAZINE_FORMS.GROUP).sort(byDateDesc);
}

// 「sweet 12月号」のように、雑誌名と号を1行にする（号が書かれていない告知は雑誌名だけ）
export function formatMagazineTitle(record) {
  return [record.magazine, record.issue].filter(Boolean).join(" ");
}

// 「2026年11月12日発売」。今日より先なら「発売予定」（発売前に「掲載済み」と見せないため）
export function formatMagazineDate(dateText, today = getTodayInJapanForMagazines()) {
  if (typeof dateText !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(dateText)) return "";
  const [year, month, day] = dateText.split("-").map(Number);
  return `${year}年${month}月${day}日${dateText > today ? "発売予定" : "発売"}`;
}

// そのメンバーが表紙か（告知に「表紙」とその人の名前が書かれているときだけ）
export function isCoverMember(record, memberId) {
  return (record.coverMemberIds ?? []).includes(memberId);
}

// 掲載の形（グラビア・インタビューなど）。告知に書かれた言葉だけ。表紙は別に出すのでここには入れない。
export function describeMagazineRoles(record) {
  return (record.roles ?? []).filter((role) => role !== "表紙").join("・");
}

function nameOf(memberId) {
  return MEMBERS.find((member) => member.id === memberId)?.name ?? memberId;
}

function buildTag(text, className) {
  const tag = document.createElement("span");
  tag.className = className;
  tag.textContent = text;
  return tag;
}

function appendLine(card, className, text) {
  if (!text) return;
  const line = document.createElement("p");
  line.className = className;
  line.textContent = text;
  card.appendChild(line);
}

// 公式の告知と、出版社・雑誌の公式ページ（告知に書かれていたものだけ）。外部リンクは別タブ＋opener遮断。
function appendMagazineLinks(parent, record, linkClassName) {
  const links = [
    ...(record.officialUrls ?? []).slice(0, 1).map((url) => ({ label: "＝LOVE公式の告知", url })),
    ...(record.publisherUrls ?? []).slice(0, 1).map((url) => ({ label: "出版社・雑誌のページ", url })),
  ];
  links.forEach((link) => {
    const anchor = document.createElement("a");
    anchor.className = linkClassName;
    anchor.href = link.url;
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";
    anchor.textContent = link.label;
    parent.appendChild(anchor);
  });
}

function buildMoreToggle(hiddenItems, buttonClassName) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = buttonClassName;
  const update = (expanded) => {
    button.setAttribute("aria-expanded", String(expanded));
    button.textContent = expanded ? "たたむ" : moreLabel(hiddenItems.length);
    hiddenItems.forEach((item) => {
      item.hidden = !expanded;
    });
  };
  update(false);
  button.addEventListener("click", () => update(button.getAttribute("aria-expanded") !== "true"));
  return button;
}

// ---- 個人ページ ----
// 【v453 research2・本人の指示 §10】情報が多い人（大谷映美里 111件）も少ない人（数件）も自然に見えるよう、形を変えた。
//   ・最初は「件数・年の幅・表紙の数」の1行と、最近の3件だけ（5件以下の人は全部出して、ボタンも出さない）。
//   ・1件は2〜3行の小さな行（前の CM と同じカードは 1件 約270〜310px あり、111件を開くと SE で 24,488px になった）。
//   ・［すべて見る（n件）］で、年ごとの見出しつきの一覧を開く。件数が多い人（MAGAZINE_FILTER_MIN_COUNT 以上）だけ、
//     年・雑誌名・掲載の形で絞れる。掲載の形は告知に書かれた言葉だけで分ける（書かれていない号は「すべて」でだけ出る。推測で付けない）。
export const MAGAZINE_RECENT_COUNT = 3;
export const MAGAZINE_SHOW_ALL_AT_MOST = 5;
export const MAGAZINE_FILTER_MIN_COUNT = 20;

// 掲載の形の分け方（告知の言葉 roles から。表紙は coverMemberIds で決まった人だけ）
export const MAGAZINE_KIND_FILTERS = Object.freeze([
  { key: "all", label: "すべて" },
  { key: "cover", label: "表紙" },
  { key: "model", label: "グラビア・ファッション・美容", roles: ["グラビア", "ファッション", "美容"] },
  { key: "interview", label: "インタビュー・対談", roles: ["インタビュー", "対談"] },
  { key: "serial", label: "連載", roles: ["連載"] },
]);

export function matchesMagazineKind(record, memberId, kindKey) {
  if (!kindKey || kindKey === "all") return true;
  if (kindKey === "cover") return isCoverMember(record, memberId);
  const filter = MAGAZINE_KIND_FILTERS.find((item) => item.key === kindKey);
  return Boolean(filter?.roles) && (record.roles ?? []).some((role) => filter.roles.includes(role));
}

// 年・雑誌名・掲載の形で絞る（空の条件は「すべて」）
// 絞り込みの条件を1つでも選んでいるか（全解除のボタンを出すかどうか）
export function isMagazineFilterActive({ year = "", magazine = "", kind = "all" } = {}) {
  return year !== "" || magazine !== "" || (kind !== "all" && kind !== "");
}

export function filterMemberMagazines(records, memberId, { year = "", magazine = "", kind = "all" } = {}) {
  return records.filter(
    (record) => (!year || record.date.startsWith(year)) && (!magazine || record.magazine === magazine) && matchesMagazineKind(record, memberId, kind),
  );
}

// 欄の上の1行：「2017〜2026年・表紙 3件」（件数は見出しにあるので繰り返さない）
export function summarizeMemberMagazines(records, memberId) {
  if (records.length === 0) return "";
  const years = records.map((record) => record.date.slice(0, 4)).sort();
  const span = years[0] === years[years.length - 1] ? `${years[0]}年` : `${years[0]}〜${years[years.length - 1]}年`;
  const covers = records.filter((record) => isCoverMember(record, memberId)).length;
  return `${span}${covers ? `・表紙 ${covers}件` : ""}`;
}

// 選べる値（件数つき。0件の選択肢は出さない）。雑誌名は件数の多い順・同じなら名前順
export function magazineFilterOptions(records, memberId) {
  const count = (keyOf) => records.reduce((map, record) => map.set(keyOf(record), (map.get(keyOf(record)) ?? 0) + 1), new Map());
  const years = [...count((record) => record.date.slice(0, 4))].sort((a, b) => (a[0] < b[0] ? 1 : -1));
  const magazines = [...count((record) => record.magazine)].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "ja"));
  const kinds = MAGAZINE_KIND_FILTERS.map((item) => ({ ...item, count: records.filter((record) => matchesMagazineKind(record, memberId, item.key)).length })).filter(
    (item) => item.key === "all" || item.count > 0,
  );
  return { years, magazines, kinds };
}

// 1件の小さな行（日付・表紙の札・雑誌名と号／出版社・掲載の形・一緒に掲載／告知のリンク）
export function buildMemberMagazineCard(record, memberId, today = getTodayInJapanForMagazines()) {
  const card = document.createElement("div");
  card.className = "magazine-card magazine-row";
  card.dataset.magazineId = record.id;
  const head = document.createElement("p");
  head.className = "magazine-row-head";
  head.appendChild(buildTag(formatMagazineDate(record.date, today), "magazine-row-date"));
  if (isCoverMember(record, memberId)) head.appendChild(buildTag("表紙", "magazine-row-cover"));
  head.appendChild(buildTag(formatMagazineTitle(record), "magazine-row-title"));
  card.appendChild(head);
  const roles = describeMagazineRoles(record);
  const others = (record.memberIds ?? []).filter((id) => id !== memberId).map(nameOf);
  const details = [
    record.publisher,
    // 特別版・増刊・限定版の表紙は、通常版の表紙と取り違えないよう書き添える
    isCoverMember(record, memberId) && record.coverNote ? `表紙：${record.coverNote}` : "",
    roles ? `掲載：${roles}` : "",
    others.length ? `一緒に：${others.join("・")}` : "",
  ].filter(Boolean);
  appendLine(card, "magazine-row-detail", details.join("／"));
  const row = document.createElement("p");
  row.className = "magazine-row-links";
  appendMagazineLinks(row, record, "magazine-row-link");
  if (row.childElementCount > 0) card.appendChild(row);
  return card;
}

function buildSelect(className, label, options, onChange) {
  const wrap = document.createElement("label");
  wrap.className = "magazine-filter";
  wrap.appendChild(buildTag(label, "magazine-filter-label"));
  const select = document.createElement("select");
  select.className = className;
  options.forEach(([value, text]) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = text;
    select.appendChild(option);
  });
  select.addEventListener("change", onChange);
  wrap.appendChild(select);
  return { wrap, select };
}

// 年ごとの見出しをつけて、行を並べる（絞った結果が0件なら一言）
function renderYearGroups(listElement, records, memberId, today) {
  listElement.replaceChildren();
  if (records.length === 0) {
    appendLine(listElement, "magazine-empty", "この条件の掲載はありません。");
    return;
  }
  let currentYear = "";
  let yearList = null;
  records.forEach((record) => {
    const year = record.date.slice(0, 4);
    if (year !== currentYear) {
      currentYear = year;
      const yearCount = records.filter((item) => item.date.startsWith(year)).length;
      const heading = document.createElement("p");
      heading.className = "magazine-year-heading";
      heading.textContent = `${year}年（${yearCount}件）`;
      listElement.appendChild(heading);
      yearList = document.createElement("div");
      yearList.className = "magazine-year-list";
      listElement.appendChild(yearList);
    }
    yearList.appendChild(buildMemberMagazineCard(record, memberId, today));
  });
}

// ［すべて見る］で開く部分（年ごとの一覧と、件数が多い人だけ絞り込み）
function buildAllPanel(own, memberId, today) {
  const panel = document.createElement("div");
  panel.className = "magazine-all-panel";
  panel.hidden = true;
  const list = document.createElement("div");
  list.className = "magazine-all-list";
  const countLine = document.createElement("p");
  countLine.className = "magazine-filter-count";
  countLine.setAttribute("aria-live", "polite");

  if (own.length >= MAGAZINE_FILTER_MIN_COUNT) {
    const { years, magazines, kinds } = magazineFilterOptions(own, memberId);
    const filters = document.createElement("div");
    filters.className = "magazine-filters";
    const state = { year: "", magazine: "", kind: "all" };
    // 【v454 ui3・本人の指示 §11】絞り込みの全解除（条件を1つでも選んでいる間だけ出す。0件のときは一覧の中にも出す）
    const clearButton = document.createElement("button");
    clearButton.type = "button";
    clearButton.className = "magazine-filter-clear";
    clearButton.textContent = "条件をすべて解除";
    const clearAll = () => {
      state.year = "";
      state.magazine = "";
      state.kind = "all";
      year.select.value = "";
      magazine.select.value = "";
      kind.select.value = "all";
      apply();
      year.select.focus?.({ preventScroll: true });
    };
    clearButton.addEventListener("click", clearAll);
    const apply = () => {
      const shown = filterMemberMagazines(own, memberId, state);
      const filtered = isMagazineFilterActive(state);
      countLine.textContent = `${shown.length}件を表示（全${own.length}件）`;
      countLine.classList.toggle("is-filtered", filtered);
      countLine.classList.toggle("is-zero", shown.length === 0);
      clearButton.hidden = !filtered;
      renderYearGroups(list, shown, memberId, today);
      if (shown.length === 0 && filtered) {
        // 0件のとき：理由（選んだ条件の組み合わせ）と、すぐ戻れるボタンを一覧の場所に出す
        appendLine(list, "magazine-empty-hint", "年・雑誌・掲載の形の組み合わせに合う号がありません。条件を1つ外すか、すべて解除してください。");
        const emptyClear = document.createElement("button");
        emptyClear.type = "button";
        emptyClear.className = "magazine-filter-clear is-in-empty";
        emptyClear.textContent = "条件をすべて解除";
        emptyClear.addEventListener("click", clearAll);
        list.appendChild(emptyClear);
      }
    };
    const year = buildSelect("magazine-filter-year", "年", [["", "すべての年"], ...years.map(([y, n]) => [y, `${y}年（${n}）`])], (event) => {
      state.year = event.target.value;
      apply();
    });
    const magazine = buildSelect("magazine-filter-magazine", "雑誌", [["", "すべての雑誌"], ...magazines.map(([m, n]) => [m, `${m}（${n}）`])], (event) => {
      state.magazine = event.target.value;
      apply();
    });
    const kind = buildSelect("magazine-filter-kind", "掲載", kinds.map((item) => [item.key, item.key === "all" ? item.label : `${item.label}（${item.count}）`]), (event) => {
      state.kind = event.target.value;
      apply();
    });
    filters.append(year.wrap, magazine.wrap, kind.wrap);
    panel.appendChild(filters);
    appendLine(panel, "magazine-filter-note", "掲載の形は、告知に書かれた号だけで分けています（書かれていない号は「すべて」で見られます）。");
    const countRow = document.createElement("div");
    countRow.className = "magazine-filter-count-row";
    countRow.append(countLine, clearButton);
    panel.appendChild(countRow);
    panel.appendChild(list);
    apply();
  } else {
    panel.appendChild(list);
    renderYearGroups(list, own, memberId, today);
  }
  return panel;
}

export function buildMemberMagazinesSection(memberId, records = MAGAZINE_RECORDS, today = getTodayInJapanForMagazines()) {
  const fragment = document.createDocumentFragment();
  const own = getMemberMagazines(memberId, records);
  if (own.length === 0) return fragment;

  const section = document.createElement("div");
  section.className = "stage-voice-section is-magazine";
  section.dataset.section = "magazine";

  const heading = document.createElement("p");
  heading.className = "section-heading stage-voice-heading";
  heading.textContent = "MAGAZINE";
  const sub = document.createElement("span");
  sub.className = "stage-voice-heading-sub";
  sub.textContent = `　雑誌の掲載（${own.length}件）`;
  heading.appendChild(sub);
  section.appendChild(heading);
  appendLine(section, "magazine-summary", summarizeMemberMagazines(own, memberId));

  // 最近の数件（5件以下の人は全部）
  const recent = document.createElement("div");
  recent.className = "magazine-recent-list";
  const recentCount = own.length <= MAGAZINE_SHOW_ALL_AT_MOST ? own.length : MAGAZINE_RECENT_COUNT;
  own.slice(0, recentCount).forEach((record) => recent.appendChild(buildMemberMagazineCard(record, memberId, today)));
  section.appendChild(recent);

  if (own.length > recentCount) {
    // 全件の一覧は、初めて［すべて見る］を押したときに作る（開かない人の画面に 100件超の行を作らない）
    let panel = document.createElement("div");
    panel.className = "magazine-all-panel";
    panel.hidden = true;
    const ensurePanel = () => {
      if (panel.dataset.built === "true") return;
      const built = buildAllPanel(own, memberId, today);
      built.dataset.built = "true";
      panel.replaceWith(built);
      panel = built;
    };
    const button = document.createElement("button");
    button.type = "button";
    button.className = "stage-voice-more-button magazine-all-button";
    // 長い一覧の下からもたためるよう、一覧の終わりにも同じ働きのボタンを置く（開いている間だけ見える）
    const bottomButton = document.createElement("button");
    bottomButton.type = "button";
    bottomButton.className = "stage-voice-more-button magazine-collapse-button";
    bottomButton.textContent = `最近の${MAGAZINE_RECENT_COUNT}件だけにする`;
    const update = (expanded) => {
      if (expanded) ensurePanel();
      button.setAttribute("aria-expanded", String(expanded));
      button.textContent = expanded ? `最近の${MAGAZINE_RECENT_COUNT}件だけにする` : `すべて見る（${own.length}件）`;
      panel.hidden = !expanded;
      bottomButton.hidden = !expanded;
      recent.hidden = expanded; // 開いている間は、同じ行が2回出ないよう最近の欄を隠す
    };
    update(false);
    button.addEventListener("click", () => update(button.getAttribute("aria-expanded") !== "true"));
    bottomButton.addEventListener("click", () => {
      update(false);
      // たたんだら欄の頭へ戻す（長い一覧の下に取り残されないように）
      section.scrollIntoView?.({ block: "start" });
      button.focus?.({ preventScroll: true });
    });
    section.append(button, panel, bottomButton);
  }
  appendLine(section, "commercial-group-note-text magazine-source-note", "＝LOVE 公式サイトのスケジュールで告知された雑誌の掲載です。誌面の中身は各誌でご覧ください。");
  fragment.appendChild(section);
  return fragment;
}

// ---- ＝LOVEについて（告知に個人名が無い、＝LOVE名義の掲載）----
// 告知に「全員」とあるものだけ「全員（当時n人）」。それ以外は全員かどうか分からないので「＝LOVE名義」とだけ書く
export function describeGroupMagazineParticipation(record) {
  if (record.allMembers) return `＝LOVE全員（当時${countMembersOnDate(record.date)}人）`;
  return "＝LOVE名義（告知に個人名なし）";
}

export function buildGroupMagazineCard(record, today = getTodayInJapanForMagazines()) {
  const card = document.createElement("div");
  card.className = "sister-group-card group-magazine-card";
  card.dataset.magazineId = record.id;
  appendLine(card, "sister-group-name", formatMagazineTitle(record));
  appendLine(card, "sister-group-reading", [record.publisher, formatMagazineDate(record.date, today)].filter(Boolean).join(" ／ "));
  appendLine(card, "sister-group-reading magazine-participation", describeGroupMagazineParticipation(record));
  const roles = (record.roles ?? []).join("・");
  appendLine(card, "sister-group-description magazine-roles", roles ? `掲載：${roles}` : "");
  appendLine(card, "sister-group-description magazine-cover-note", record.coverNote ? `表紙：${record.coverNote}` : "");
  const row = document.createElement("div");
  row.className = "sister-group-links";
  appendMagazineLinks(row, record, "official-link-button");
  if (row.childElementCount > 0) card.appendChild(row);
  return card;
}

export function buildGroupMagazinesSection(records = MAGAZINE_RECORDS, today = getTodayInJapanForMagazines()) {
  const wrapper = document.createElement("div");
  wrapper.id = "group-magazine-section";
  const items = getGroupMagazines(records);
  if (items.length === 0) return wrapper;

  const heading = document.createElement("p");
  heading.className = "section-heading";
  heading.textContent = "MAGAZINE";
  const sub = document.createElement("span");
  sub.className = "stage-voice-heading-sub";
  sub.textContent = "　雑誌の掲載（＝LOVE名義）";
  heading.appendChild(sub);
  wrapper.appendChild(heading);

  const list = document.createElement("div");
  list.className = "sister-group-list";
  const cards = items.map((record) => buildGroupMagazineCard(record, today));
  cards.forEach((card) => list.appendChild(card));
  wrapper.appendChild(list);
  const hidden = cards.slice(MAGAZINE_INITIAL_VISIBLE_COUNT);
  if (hidden.length > 0) wrapper.appendChild(buildMoreToggle(hidden, "stage-voice-more-button"));
  return wrapper;
}

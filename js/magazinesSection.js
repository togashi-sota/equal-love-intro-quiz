// 【2026-12-15 v452 research・本人の指示 §15】個人ページ「MAGAZINE 雑誌の掲載」と、＝LOVEについて「雑誌の掲載（＝LOVE名義）」の表示。
// データは js/data/magazines.js（1件＝1冊の号への掲載。メンバーは memberIds、＝LOVE名義は form: "group"）。
// 見た目は CM・広告（js/commercialsSection.js）と同じカードを使い、新しい CSS は足していない。
// 雑誌のページ・写真・記事の文は載せない（雑誌名・号・発売日・出版社・掲載の形と、公式の告知へのリンクだけ）。
import { MAGAZINE_RECORDS, MAGAZINE_FORMS } from "./data/magazines.js";
import { MEMBERS } from "./data/members.js";
import { moreLabel } from "./moreLabel.js";
// 当時の人数（加入日・卒業日から計算）は CM・広告と同じ数え方を使う
import { countMembersOnDate } from "./commercialsSection.js";

// 最初に見せる件数（CM・広告と同じ5件）。超えた分は「もっと見る」で開く。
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
export function buildMemberMagazineCard(record, memberId, today = getTodayInJapanForMagazines()) {
  const card = document.createElement("div");
  card.className = "activity-card stage-voice-card magazine-card";
  card.dataset.magazineId = record.id;
  card.appendChild(buildTag(isCoverMember(record, memberId) ? "表紙" : "雑誌", "activity-card-type"));
  card.appendChild(buildTag(formatMagazineDate(record.date, today), "stage-voice-year"));
  appendLine(card, "activity-card-title", formatMagazineTitle(record));
  appendLine(card, "stage-voice-period magazine-publisher", record.publisher);
  // 特別版・増刊・限定版の表紙は、通常版の表紙と取り違えないよう書き添える
  appendLine(card, "stage-voice-role magazine-cover-note", isCoverMember(record, memberId) && record.coverNote ? `表紙：${record.coverNote}` : "");
  const roles = describeMagazineRoles(record);
  appendLine(card, "stage-voice-role magazine-roles", roles ? `掲載：${roles}` : "");
  const others = (record.memberIds ?? []).filter((id) => id !== memberId).map(nameOf);
  appendLine(card, "stage-voice-role magazine-costars", others.length ? `一緒に掲載：${others.join("・")}` : "");
  const row = document.createElement("div");
  row.className = "stage-voice-link-row";
  appendMagazineLinks(row, record, "official-link-button activity-card-link");
  if (row.childElementCount > 0) card.appendChild(row);
  return card;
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

  const list = document.createElement("div");
  list.className = "activity-list stage-voice-list";
  const cards = own.map((record) => buildMemberMagazineCard(record, memberId, today));
  cards.forEach((card) => list.appendChild(card));
  section.appendChild(list);
  const hidden = cards.slice(MAGAZINE_INITIAL_VISIBLE_COUNT);
  if (hidden.length > 0) section.appendChild(buildMoreToggle(hidden, "stage-voice-more-button"));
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

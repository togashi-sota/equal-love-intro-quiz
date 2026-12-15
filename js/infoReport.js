// 「この情報が違うかも」：報告用の文を作る部分（v451 report・本人の指示 §9 案E）。DOM には触れない（tests.html・node から確かめられる）。
//
// 考え方
// ・新しい投稿サーバー・Firebase の保存場所は作らない。自動では送らない。利用者が選んだ項目を「報告用の文」にして、コピーするだけ。
//   （質問AIの［この回答を報告用にコピー］〈js/qaAnswerView.js の buildQaReportText〉と同じ形。コピーの処理は js/clipboardCopy.js を共通で使う）
// ・入るもの：画面名／楽曲名やメンバー名（と ID）／違うかもしれない項目とその今の表示／アプリの版／本人が書いた補足。どれもチェックで外せる。
// ・入れないもの：私的な写真、歌詞の本文、ユーザー ID、位置情報（現在地・座標）、秘密の情報（鍵・トークン）、巡礼の記録・メモ、遊んだ記録。
//   項目はアプリのデータ（公式の情報の写し）からだけ作り、端末に保存した利用者のデータは読まない。
//   念のため、項目の値と補足の文に、写真のデータ・座標・長い ID・鍵らしい文字列が入っていたら外す（scrubPrivateText）。
// 画面の部品（入口・チェック・コピー）は js/infoReportPanel.js。

import { formatCenterLine } from "./centerChart.js";
import { songVideoButtonLabel } from "./songVideo.js";

export const INFO_REPORT_ENTRY_LABEL = "この情報が違うかも";
export const INFO_REPORT_HEADING = "【＝LOVE アプリ 情報の報告（違うかも）】";
// 画面の説明に出す「入らないもの」（テストでも同じ一覧を使う）
export const INFO_REPORT_EXCLUDED = ["写真", "歌詞の本文", "ユーザーID", "位置情報", "巡礼・遊んだ記録", "秘密の情報"];
export const INFO_REPORT_NOTE_LIMIT = 300;
const VALUE_LIMIT = 160;
const ORDER_LIMIT = 400;
const OMITTED = "（省きました）";

const clip = (text, limit = VALUE_LIMIT) => {
  const value = String(text ?? "").replace(/\s+/g, " ").trim();
  return value.length > limit ? `${value.slice(0, limit)}…` : value;
};

// 年月日（"2021-05-12" → "2021年5月12日"。形が違えばそのまま）
export function formatReportDate(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso ?? ""));
  return match ? `${match[1]}年${Number(match[2])}月${Number(match[3])}日` : String(iso ?? "");
}

// ---- 私的な情報を外す ----
// 写真のデータ（data:・blob:）／座標（35.6812, 139.7671 の形）／長い英数字（Firebase のユーザー ID は 28 文字）／鍵・トークンらしい文字列
const PRIVATE_PATTERNS = [
  /(?:data:[a-z]+\/[\w.+-]+;base64,[A-Za-z0-9+/=]+|blob:[^\s）)]+)/gi,
  /-?\d{1,3}\.\d{3,}\s*[,、，]\s*-?\d{1,3}\.\d{3,}/g,
  /\b(?:AIza[0-9A-Za-z_-]{16,}|gh[pousr]_[A-Za-z0-9]{16,}|sk-[A-Za-z0-9_-]{16,}|ya29\.[A-Za-z0-9._-]{16,})/g,
];
// 長い英数字（URL の一部は除く）。古い iPhone の Safari は後読み（?<!）を読めないので、前の1文字を組にして残す
const LONG_ID_PATTERN = /(^|[^\w/=.-])([A-Za-z0-9]{20,})(?=$|[^\w/=.-])/g;
// 【v452 ux・本人の指示 §19「補足欄の個人情報」】メールアドレスと電話番号（日本の 0 から始まる 10〜11 桁。ハイフン・空白・全角の数字も）も外す。
// 名前・住所の文字は見分けられないので、補足の欄に「書かないでください」と一言出す（js/infoReportPanel.js）。
// 電話番号は、URL・ID の途中（前が英数字・/・=・.・-）では数えない（YouTube の動画 ID などを消さないため）。後読みは使わない（古い Safari）
const EMAIL_PATTERN = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;
const PHONE_PATTERN = /(^|[^\w/=.\-０-９])([0０][0-9０-９]{1,4}(?:[-‐－ー\s]?[0-9０-９]{1,4}){1,2}[-‐－ー\s]?[0-9０-９]{3,4})(?![0-9０-９])/g;
const countDigits = (text) => (text.match(/[0-9０-９]/g) ?? []).length;
export function scrubPrivateText(text) {
  let value = String(text ?? "");
  let removed = false;
  value = value.replace(EMAIL_PATTERN, () => {
    removed = true;
    return OMITTED;
  });
  value = value.replace(PHONE_PATTERN, (all, before, number) => {
    const digits = countDigits(number);
    if (digits < 10 || digits > 11) return all;
    removed = true;
    return `${before}${OMITTED}`;
  });
  for (const pattern of PRIVATE_PATTERNS) {
    value = value.replace(pattern, () => {
      removed = true;
      return OMITTED;
    });
  }
  value = value.replace(LONG_ID_PATTERN, (all, before) => {
    removed = true;
    return `${before}${OMITTED}`;
  });
  return { text: value, removed };
}

// 補足（利用者が書いた文）：空白をまとめ、長さを決め、私的な情報らしい所を外す
export function cleanReportNote(note) {
  const { text, removed } = scrubPrivateText(String(note ?? "").replace(/\s+/g, " ").trim());
  return { text: clip(text, INFO_REPORT_NOTE_LIMIT), removed };
}

// 項目の形をそろえる（値が空の項目・私的な情報らしい値の項目は出さない）
function field(key, label, value) {
  const text = clip(value);
  if (!text) return null;
  if (scrubPrivateText(text).removed) return null;
  return { key, label, value: text };
}
const compact = (list) => list.filter(Boolean);
// 画面から渡された項目（{ key, label, value }）も、同じ決まり（長さ・私的な情報らしい値は出さない）にそろえる
export function normalizeReportFields(list) {
  return (Array.isArray(list) ? list : []).map((item) => (item && item.key && item.label ? field(String(item.key), clip(item.label, 30), item.value) : null)).filter(Boolean);
}

// ---- 曲（収録曲一覧の行） ----
// 歌詞・音源・お気に入り・遊んだ記録は入れない（曲のデータ js/data/songs.js の公開の項目だけ）
export function songReportFields(song) {
  if (!song) return [];
  const credits = (song.specialCredits ?? []).map((credit) => credit?.text).filter(Boolean).join("／");
  return compact([
    field("title", "曲名", song.title),
    field("category", "曲の種類", song.category),
    field("releaseDate", "発売日", formatReportDate(song.releaseDate)),
    field("single", "収録", song.single),
    Array.isArray(song.members) && song.members.length ? field("members", "歌唱メンバー", song.members.join("・")) : null,
    song.centerType ? field("center", "センター", formatCenterLine(song.center ?? [], song.centerType, song)) : null,
    song.youtubeUrl ? field("video", "動画", `${songVideoButtonLabel(song)}（${song.youtubeUrl}）`) : null,
    field("note", "曲の説明", [song.shortNote, song.releaseContext, song.description].filter(Boolean).join(" ")),
    field("credits", "クレジット", credits),
  ]);
}

// ---- メンバー（個人ページ） ----
// プロフィールの事実（公式プロフィールの写し）だけ。推しの設定・フレンドの情報は入れない
export function memberReportFields(member, profile = null) {
  if (!member) return [];
  const colorName = (color) => (color && typeof color === "object" ? color.name : color);
  return compact([
    field("name", "名前", member.name),
    field("reading", "読み方", member.reading),
    member.attendanceNumber != null ? field("attendanceNumber", "出席番号", `${member.attendanceNumber}番`) : null,
    field("roles", "役割", (member.roles ?? []).join("・")),
    field("memberColor", "メンバーカラー", colorName(member.memberColor)),
    field("penlightColors", "ペンライトカラー", (member.penlightColors ?? []).map(colorName).filter(Boolean).join("・")),
    field("birthday", "誕生日", formatReportDate(member.birthday)),
    field("birthplace", "出身地", member.birthplace),
    member.heightCm ? field("height", "身長", `${member.heightCm}cm`) : null,
    field("bloodType", "血液型", member.bloodType),
    field("joinDate", "加入日", formatReportDate(member.joinDate)),
    field("graduationDate", "卒業日", formatReportDate(member.graduationDate)),
    field("introduction", "紹介文", clip(profile?.introduction?.text, 80)),
  ]);
}

// ---- ライブのセットリスト（【ライブ】の公演のページ） ----
// options：{ dateLabel（画面の日付の書き方）, verificationLabel（確認の札）}。曲順は画面と同じ並び（曲名だけ）
export function setlistReportFields(performance, { dateLabel = null, verificationLabel = null } = {}) {
  if (!performance) return [];
  const items = Array.isArray(performance.items) ? performance.items : [];
  const order = items.map((item, index) => `${item.order ?? index + 1}. ${item.title ?? item.songId ?? ""}`).join(" / ");
  return compact([
    field("title", "公演名", performance.title),
    field("date", "日付", dateLabel ?? formatReportDate(performance.date)),
    field("venue", "会場", performance.venue),
    field("verification", "確認の状態", [verificationLabel, performance.completeness === "full" ? "全曲判明" : performance.completeness ? "一部の曲だけ判明" : null].filter(Boolean).join("／")),
    field("members", "出演", performance.membersNote),
    items.length ? field("order", `曲順（${items.length}曲）`, clip(order, ORDER_LIMIT)) : null,
  ]);
}

// ---- 報告用の文 ----
// report：{ screenName, subjectLabel（「曲「Oh！Darling」」など）, subjectId, fields, selectedKeys, include:{ screen, subject, version }, appVersion, note }
// include の既定：画面名・対象・アプリの版は入れる（外せる）。補足は書いたときだけ入る
export function buildInfoReportText(report = {}) {
  const include = { screen: true, subject: true, version: true, ...(report.include ?? {}) };
  const selected = new Set(report.selectedKeys ?? []);
  const lines = [INFO_REPORT_HEADING];
  if (include.screen && report.screenName) lines.push(`画面：${clip(report.screenName, 60)}`);
  if (include.subject && report.subjectLabel) {
    const id = report.subjectId && !scrubPrivateText(report.subjectId).removed ? `（ID：${clip(report.subjectId, 60)}）` : "";
    lines.push(`対象：${clip(report.subjectLabel, 80)}${id}`);
  }
  const picked = normalizeReportFields(report.fields).filter((item) => selected.has(item.key));
  if (picked.length) {
    lines.push("違うかもしれない情報：");
    picked.forEach((item) => lines.push(`・${item.label}（今の表示：${item.value}）`));
  } else {
    lines.push("違うかもしれない情報：（選んでいません）");
  }
  const note = cleanReportNote(report.note);
  if (note.text) lines.push(`補足：${note.text}`);
  if (include.version) lines.push(`アプリの版：${report.appVersion ? clip(report.appVersion, 30) : "確かめられませんでした"}`);
  return lines.join("\n");
}

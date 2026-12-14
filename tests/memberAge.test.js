// 【2026-12-02新設】メンバーの年齢（生年月日からその日に計算する。js/memberAge.js）のテスト。
// 期待する年齢は、生年月日と日付から人が数えたもの（計算の処理から作らない）。
import { birthdayInYear, computeAge, formatAge, isValidIsoDate, japanTodayIso, refreshAgeElements } from "../js/memberAge.js";
import { initMembersScreen, openMemberDetail } from "../js/membersScreen.js";
import { SONGS } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { MEMBER_PROFILES } from "../js/data/memberProfiles.js";
import { MEMBER_ACTIVITIES } from "../js/data/memberActivities.js";
import { answerQuestion } from "../js/qaEngine.js";
import { assertEqual } from "./test-utils.js";

function runCalculationTests() {
  // 大谷映美里（1998-03-15）
  assertEqual([computeAge("1998-03-15", "2026-03-14"), computeAge("1998-03-15", "2026-03-15"), computeAge("1998-03-15", "2026-03-16")], [27, 28, 28], "誕生日の前日は27歳・当日に28歳・翌日も28歳");
  assertEqual([computeAge("2000-01-01", "2025-12-31"), computeAge("2000-01-01", "2026-01-01")], [25, 26], "年末年始：1月1日生まれは、大みそかは25歳・元日に26歳");
  assertEqual([computeAge("1999-12-31", "2026-12-30"), computeAge("1999-12-31", "2026-12-31"), computeAge("1999-12-31", "2027-01-01")], [26, 27, 27], "年末年始：12月31日生まれは、大みそかに1歳増える");
  assertEqual([computeAge("2004-02-29", "2027-02-28"), computeAge("2004-02-29", "2027-03-01"), computeAge("2004-02-29", "2028-02-28"), computeAge("2004-02-29", "2028-02-29")], [22, 23, 23, 24], "2月29日生まれ：うるう年でない年は3月1日に、うるう年は2月29日に1歳増える");
  assertEqual([birthdayInYear("2004-02-29", 2027), birthdayInYear("2004-02-29", 2028), birthdayInYear("1998-03-15", 2027)], ["2027-03-01", "2028-02-29", "2027-03-15"], "1歳増える日（2月29日生まれの平年は3月1日）");
  assertEqual([computeAge("1998-02-30", "2026-12-02"), computeAge("", "2026-12-02"), computeAge(undefined, "2026-12-02"), computeAge("2030-01-01", "2026-12-02"), computeAge("1998/03/15", "2026-12-02")], [null, null, null, null, null], "生年月日が正しくない・無い・未来の日付：年齢を出さない");
  assertEqual([isValidIsoDate("2028-02-29"), isValidIsoDate("2027-02-29")], [true, false], "うるう日の日付の確かめ");
  assertEqual([formatAge(28), formatAge(null), formatAge(-1)], ["28歳", null, null], "表示の形「28歳」");
  // 日本時間の日付の境目：UTC 2026-03-14 15:00 は日本時間 2026-03-15 0:00（大谷映美里の誕生日）
  assertEqual([japanTodayIso(new Date("2026-03-14T14:59:59Z")), japanTodayIso(new Date("2026-03-14T15:00:00Z"))], ["2026-03-14", "2026-03-15"], "日本時間で日付が変わる（UTC 15:00）");
  assertEqual(computeAge("1998-03-15", japanTodayIso(new Date("2026-03-14T15:00:00Z"))), 28, "日本時間の0時に1歳増える（端末の時間帯に左右されない）");
}

function runProfileTests() {
  const name = document.createElement("h2");
  const content = document.createElement("div");
  initMembersScreen({ memberDetailName: name, memberDetailContent: content, onSelectMember: () => {} });
  openMemberDetail(SONGS, MEMBERS, MEMBER_PROFILES, MEMBER_ACTIVITIES, "otani-emiri");
  const keys = [...content.querySelectorAll(".fact-list .fact-row-key")].map((key) => key.textContent);
  const birthIndex = keys.indexOf("生年月日");
  assertEqual(keys.slice(birthIndex, birthIndex + 3), ["生年月日", "年齢", "出身地"], "個人ページ：生年月日のすぐ下に「年齢」");
  const ageValue = [...content.querySelectorAll(".fact-row")].find((row) => row.querySelector(".fact-row-key").textContent === "年齢").querySelector(".fact-row-value");
  assertEqual([/^\d+歳$/.test(ageValue.textContent), ageValue.dataset.ageBirthday], [true, "1998-03-15"], "年齢は「○○歳」の形。生年月日から計算する印を持つ（数字は保存しない）");
  // 開いたまま誕生日を迎えた：日付が変わったときに書き直す
  ageValue.textContent = "27歳";
  assertEqual([refreshAgeElements(content, "2026-03-15"), ageValue.textContent], [1, "28歳"], "開いたまま誕生日を迎えたら、その場で28歳に書き直す");
  assertEqual(refreshAgeElements(content, "2026-03-15"), 0, "同じ日なら書き直さない");
  // 【v448 age】卒業メンバーにも生年月日（公式）を登録した：年齢の行が出る
  openMemberDetail(SONGS, MEMBERS, MEMBER_PROFILES, MEMBER_ACTIVITIES, "satake-nonno");
  const gradKeys = [...content.querySelectorAll(".fact-list .fact-row-key")].map((key) => key.textContent);
  assertEqual(gradKeys.includes("年齢"), true, "卒業メンバー（佐竹のん乃）にも、生年月日から計算した年齢の行");
  // 生年月日が無いメンバー（試験用に生年月日を外した写し）：年齢の行を出さない
  const noBirthday = MEMBERS.map((member) => (member.id === "satake-nonno" ? { ...member, birthday: null } : member));
  openMemberDetail(SONGS, noBirthday, MEMBER_PROFILES, MEMBER_ACTIVITIES, "satake-nonno");
  const noKeys = [...content.querySelectorAll(".fact-list .fact-row-key")].map((key) => key.textContent);
  assertEqual(noKeys.includes("年齢"), false, "生年月日が無いメンバーには、適当な年齢を出さない");
}

function runQaTests() {
  const ask = (question, today) => answerQuestion(question, { today });
  assertEqual(ask("みりにゃ何歳？", "2026-03-14").text.includes("27歳"), true, "質問AI：誕生日の前日は27歳");
  assertEqual(ask("みりにゃ何歳？", "2026-03-15").text.includes("28歳"), true, "質問AI：誕生日の当日は28歳（個人ページと同じ計算）");
  assertEqual(ask("山本杏奈の年齢は？", "2026-12-02").text.includes("29歳"), true, "質問AI：山本杏奈（1997-11-30）は 2026-12-02 に29歳");
  assertEqual(ask("みりにゃいくつ？", "2026-12-02").text.includes("28歳"), true, "質問AI：「いくつ」も年齢");
  assertEqual(ask("衣織の誕生日いつ？", "2026-12-02").text.includes("4月26日"), true, "質問AI：誕生日を聞いたときは誕生日");
}

export function runMemberAgeTests() {
  console.log("\n=== メンバーの年齢 ===");
  runCalculationTests();
  runProfileTests();
  runQaTests();
}

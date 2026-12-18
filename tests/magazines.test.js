// 【2026-12-15 v452 research・本人の指示 §15】雑誌の掲載（js/data/magazines.js・js/magazinesSection.js）の回帰テスト。
// データ：公式の告知だけ・id と告知が重ならない・メンバーの id・形（solo／multiple／group）・表紙の人は告知で決まった人だけ・
//   記事の文を持ち込まない（決まった項目だけ）・雑誌ではないもの（写真集・ラジオ・ゲーム大会など）を入れていない。
// 画面：個人ページの欄（新しい順・最近の3件・すべて見る〈v453 で変えた。詳しくは tests/magazinesV453.test.js〉・表紙の札・外部リンクは別タブ）、＝LOVEについての＝LOVE名義の欄。
import { MAGAZINE_RECORDS, MAGAZINE_FORMS, MAGAZINE_ROLES, MAGAZINES_CHECKED_DATE } from "../js/data/magazines.js";
import { MEMBERS } from "../js/data/members.js";
import {
  MAGAZINE_RECENT_COUNT,
  getMemberMagazines,
  getGroupMagazines,
  formatMagazineTitle,
  formatMagazineDate,
  isCoverMember,
  describeGroupMagazineParticipation,
  buildMemberMagazinesSection,
  buildGroupMagazinesSection,
} from "../js/magazinesSection.js";
import { assertEqual } from "./test-utils.js";

const fetchText = async (file) => (await fetch(file, { cache: "no-store" })).text();
const memberIds = new Set(MEMBERS.map((member) => member.id));
const ALLOWED_KEYS = new Set(["id", "date", "magazine", "issue", "publisher", "memberIds", "form", "roles", "coverMemberIds", "coverNote", "allMembers", "officialUrls", "publisherUrls", "lastVerifiedDate", "verificationUrls"]);

function runDataTests() {
  const records = MAGAZINE_RECORDS;
  // 公式 SCHEDULE の雑誌の候補 358 件から、雑誌ではない 14 件を除き（v452 R2 のあとに S Cawaii! の Web 記事 1 件を除外）、同じ日・同じ号・同じ掲載の形の告知を 1 件にまとめた（1 組。v452 research・検証役の指摘で連載とそれ以外は分けた）
  // 【v455 mag4】全件の照合のあと、候補選びで漏れていた掲載 38 件を足した（343 → 381）
  // 【v457 qa7】v455 で読み残した題名 523 件を見て、graduation2019中学卒業 1 件を足した（381 → 382）
  assertEqual(records.length, 382, "雑誌：掲載は382件（公式 SCHEDULE の告知から。v457 qa7 の時点）");
  assertEqual(MAGAZINES_CHECKED_DATE, "2026-12-18", "雑誌：確かめた日（v457 qa7 の読み残しの確認）");
  assertEqual(new Set(records.map((r) => r.id)).size, records.length, "雑誌：id が重ならない");
  const urls = records.flatMap((r) => r.officialUrls);
  assertEqual(new Set(urls).size, urls.length, "雑誌：同じ公式の告知が2件に入っていない");
  assertEqual(records.every((r) => r.officialUrls.length > 0 && r.officialUrls.every((u) => /^https:\/\/equal-love\.jp\/schedule\/detail\/\d+$/.test(u))), true, "雑誌：全部に＝LOVE 公式の告知（詳細ページ）");
  assertEqual(records.every((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.date) && r.date >= "2017-04-29"), true, "雑誌：発売日は結成より後の YYYY-MM-DD");
  const balanced = (text) => (text.match(/[「『｢]/g) ?? []).length === (text.match(/[」』｣]/g) ?? []).length;
  assertEqual(records.every((r) => typeof r.magazine === "string" && r.magazine.length > 0 && balanced(r.magazine) && balanced(r.issue ?? "")), true, "雑誌：雑誌名があり、かぎかっこが片方だけ残っていない");
  assertEqual(records.every((r) => Object.keys(r).every((key) => ALLOWED_KEYS.has(key))), true, "雑誌：決まった項目だけ（記事の要約・本文の項目を持たない）");
  assertEqual(records.every((r) => r.memberIds.every((id) => memberIds.has(id))), true, "雑誌：memberIds は members.js の id");
  assertEqual(records.every((r) => (r.form === MAGAZINE_FORMS.GROUP) === (r.memberIds.length === 0)), true, "雑誌：＝LOVE名義（group）は個人名なし、それ以外は1人以上");
  assertEqual(records.every((r) => r.form !== MAGAZINE_FORMS.SOLO || r.memberIds.length === 1), true, "雑誌：solo は1人");
  assertEqual(records.every((r) => r.form !== MAGAZINE_FORMS.MULTIPLE || r.memberIds.length >= 2), true, "雑誌：multiple は2人以上");
  assertEqual(records.every((r) => (r.roles ?? []).every((role) => MAGAZINE_ROLES.includes(role))), true, "雑誌：掲載の形は決まった言葉だけ");
  assertEqual(records.every((r) => (r.coverMemberIds ?? []).every((id) => r.memberIds.includes(id))), true, "雑誌：表紙の人は掲載のメンバーの中");
  assertEqual(records.every((r) => !(r.coverMemberIds ?? []).length || (r.roles ?? []).includes("表紙")), true, "雑誌：表紙の人がいる号は掲載の形にも「表紙」");
  assertEqual(records.every((r) => (r.publisherUrls ?? []).every((u) => /^https?:\/\//.test(u) && !/equal-love\.jp|twitter\.com|x\.com|amazon|7net|shop/i.test(u))), true, "雑誌：出版社のリンクは公式の告知に書かれた出版社・雑誌のページだけ（通販・SNS は入れない）");
  // 入れないと決めたもの（写真集・ラジオ・ゲーム大会・スポーツ紙の特別版）
  const excluded = ["3695", "4045", "6369", "5348", "5091", "2474", "7009", "2754", "6972"];
  assertEqual(urls.some((u) => excluded.some((id) => u.endsWith(`/${id}`))), false, "雑誌：写真集・ラジオ・ゲーム大会・スポーツ紙の特別版などを入れていない");
  // 告知の本文で確かめた例
  const sweet = records.find((r) => r.id === "mag-2026-11-12-12271");
  assertEqual(sweet && `${formatMagazineTitle(sweet)}／${sweet.publisher}／${sweet.memberIds.length}人`, "sweet 12月号／宝島社／5人", "雑誌：sweet 12月号（2026-11-12）は宝島社・5人");
  const pb = records.find((r) => r.id === "mag-2021-03-15-3810");
  assertEqual(pb && pb.coverMemberIds.join(","), "otani-emiri", "雑誌：週刊プレイボーイ（2021-03-15）の表紙は大谷映美里（髙松瞳はグラビアで表紙ではない）");
  assertEqual(pb && pb.memberIds.includes("takamatsu-hitomi"), true, "雑誌：同じ号の髙松瞳も掲載に入る");
  const special = records.find((r) => r.id === "mag-2026-06-17-11507");
  assertEqual(special && special.coverNote, "特別版の表紙", "雑誌：特別版の表紙は coverNote で通常版と分ける");
  const blt = records.filter((r) => r.date === "2021-07-26" && r.magazine === "B.L.T");
  assertEqual(blt.length === 1 && blt[0].officialUrls.length === 2, true, "雑誌：同じ日・同じ号の告知2件（B.L.T. 9月号）は1件にまとめ、告知は2つとも残す");
  // 独立の検証役の抜き取り（19件）の指摘で直したもの
  assertEqual(records.find((r) => r.id === "mag-2019-11-15-2293")?.memberIds.length, 3, "雑誌：出演の欄が複数行の告知（EX大衆 2019年12月号）は3人とも入る");
  assertEqual(records.find((r) => r.id === "mag-2021-12-09-4646")?.coverMemberIds, undefined, "雑誌：限定版の「＝LOVE表紙」は、表紙に写る人が告知に無いので人を決めない");
  assertEqual(records.every((r) => (r.publisherUrls ?? []).every((u) => !/bit\.ly|bitly\.com|t\.co\/|goo\.gl|amzn/.test(u))), true, "雑誌：短縮 URL（購入のリンク）を出版社のページにしない");
  assertEqual(records.find((r) => r.id === "mag-2022-02-15-5049")?.roles, undefined, "雑誌：同じ号でも連載の告知と別の告知は分ける（連載を全員に付けない）");
  // 【v452 レビュー R2 の指摘の直し】
  assertEqual(records.filter((r) => r.issue).every((r) => !/^[.．]/.test(r.issue)), true, "雑誌：号は「.」で始まらない（「B.L.T.2月号」の点は誌名の側）");
  assertEqual(records.filter((r) => r.issue).every((r) => !/[\d年月]\s+[\d月号]/.test(r.issue)), true, "雑誌：号の数字と「月号」の間に空白を残さない");
  assertEqual(records.every((r) => (r.publisherUrls ?? []).every((u) => !/fujitv\.co\.jp|fujisan\.co\.jp|t\.pia\.jp|[?&](utm_|vos=|aff|ref=)|7net|hmv|tower\.jp|rakuten|yahoo|shop|store/i.test(u))), true, "雑誌：publisherUrls に番組・販売サイト・追跡付きの URL が入らない");
  assertEqual(records.filter((r) => r.magazine === "S Cawaii!").every((r) => r.publisher), true, "雑誌：S Cawaii! は全部出版社が入る（告知の「【発 行】」の字の間の空白を読む）");
  assertEqual(records.find((r) => r.id === "mag-2019-10-21-2234")?.publisher, "集英社", "雑誌：週刊プレイボーイ（2019-10-21）の出版社は集英社");
  const scw = records.find((r) => r.id === "mag-2024-09-17-8850");
  assertEqual(scw && `${scw.publisher}／${scw.coverNote}`, "イマジカインフォス／特別版の表紙", "雑誌：直しの表のキーの重なりで消えていた直し（出版社）と表紙の注記が両方入る（重なりは作る道具が ast で止める）");
  const all = records.find((r) => r.id === "mag-2021-12-28-4848");
  assertEqual(all && all.allMembers === true && describeGroupMagazineParticipation(all).startsWith("＝LOVE全員（当時"), true, "雑誌：告知に「全メンバー」とある号だけ「＝LOVE全員（当時n人）」");
  // 【v455 mag4】全件の照合で直した・足したもの
  const verified = records.filter((r) => r.lastVerifiedDate === "2026-12-17");
  assertEqual(verified.length, 42, "雑誌：直した 4 件・足した 38 件に lastVerifiedDate");
  assertEqual(records.every((r) => !r.lastVerifiedDate || (["2026-12-17", "2026-12-18"].includes(r.lastVerifiedDate) && r.officialUrls.length > 0)), true, "雑誌：直した・足した記録は確かめた日と公式の告知を持つ");
  assertEqual(records.every((r) => (r.verificationUrls ?? []).every((u) => /^https:\/\//.test(u))), true, "雑誌：公式以外の出典は https の URL");
  assertEqual(records.every((r) => !r.verificationUrls || r.lastVerifiedDate), true, "雑誌：公式以外の出典を持つ記録には確かめた日もある");
  assertEqual(records.find((r) => r.id === "mag-2024-07-16-8186")?.memberIds.join(","), "oba-hana,noguchi-iori,yamamoto-anna", "雑誌：EX大衆 2024年8月号は連載の大場花菜とインタビューの野口衣織・山本杏奈（出演の欄の2行目）");
  assertEqual(records.find((r) => r.id === "mag-2023-11-15-7428")?.memberIds.includes("saito-kiara"), true, "雑誌：EX大衆 2023年12月号のインタビューの齋藤樹愛羅が入る");
  assertEqual(records.find((r) => r.id === "mag-2018-04-25-569")?.publisher, "おおいたインフォメーションハウス", "雑誌：シティ情報おおいたの出版社（告知のリンクの中の名前）");
  const ex10 = records.find((r) => r.id === "mag-2023-09-15-7164");
  assertEqual(ex10 && `${ex10.date}／${ex10.verificationUrls.length}`, "2023-09-14／2", "雑誌：EX大衆 2023年10月号の発売日は告知の本文と書店の書誌の 9月14日（SCHEDULE の日付 9/15 ではない）");
  const animage = records.filter((r) => r.magazine === "アニメージュ" && /^2018年\d+月号$/.test(r.issue ?? ""));
  assertEqual(animage.length, 6, "雑誌：アニメージュ 2018年7〜12月号の6件（題名の「アニメ」で候補から外れていた）");
  const bog = records.find((r) => r.id === "mag-2021-07-30-4297");
  assertEqual(bog && `${bog.coverMemberIds.join(",")}／${bog.memberIds.length}人`, "otani-emiri,saito-nagisa,sasaki-maika／6人", "雑誌：BIG ONE GIRLS 9月号は表紙3人・中面3人（告知の「表紙：」「中面：」）");
  const added = ["4641", "5751", "6941", "7252", "11597", "12301"];
  assertEqual(urls.some((u) => added.some((id) => u.endsWith(`/${id}`))), false, "雑誌：Web の記事・会社の冊子・ボイスドラマ・ブランドのカタログは入れない（v455 mag4 の判断）");
  // 【v457 qa7】読み残しの題名から足したもの・入れないと決めたもの
  const v457 = records.filter((r) => r.lastVerifiedDate === "2026-12-18");
  assertEqual(v457.map((r) => r.id).join(","), "mag-2019-03-01-1351", "雑誌：v457 qa7 で足したのは graduation2019中学卒業 の1件");
  const grad = records.find((r) => r.id === "mag-2019-03-01-1351");
  assertEqual(grad && `${grad.magazine}／${grad.publisher}／${grad.memberIds.join(",")}／${grad.form}／${(grad.roles ?? []).join(",")}／${grad.issue ?? "号なし"}／${(grad.coverMemberIds ?? []).length}`, "graduation2019中学卒業／東京ニュース通信社／saito-nagisa／solo／グラビア／号なし／0", "雑誌：graduation2019中学卒業は告知のとおり（雑誌名・出版社・齊藤なぎさ・制服グラビア。号と表紙は告知に無いので書かない）");
  const notAdded457 = ["7009", "7607", "8346", "6972", "4566", "7391", "8473", "9917", "11409", "6820", "2479"];
  assertEqual(urls.some((u) => notAdded457.some((id) => u.endsWith(`/${id}`))), false, "雑誌：新聞の別刷り（BAY☆スタ）・S Cawaii! の Web 記事・単行本（オフィシャルブック・衣装本・書籍）・ブランドブック・フリーペーパーは入れない（v457 qa7 の判断）");
  const groupNoAll = getGroupMagazines().find((r) => !r.allMembers);
  assertEqual(groupNoAll ? describeGroupMagazineParticipation(groupNoAll) : "", "＝LOVE名義（告知に個人名なし）", "雑誌：「全員」と書かれていない＝LOVE名義は全員と言わない");
}

function runModelTests() {
  const otani = getMemberMagazines("otani-emiri");
  assertEqual(otani.length > 30, true, "雑誌：大谷映美里の掲載が見つかる");
  assertEqual(otani.every((r, i) => i === 0 || otani[i - 1].date >= r.date), true, "雑誌：個人の一覧は発売日の新しい順");
  assertEqual(getMemberMagazines("no-such-member").length, 0, "雑誌：知らない id は0件");
  assertEqual(formatMagazineDate("2026-11-12", "2026-12-15"), "2026年11月12日発売", "雑誌：発売済みは「発売」");
  assertEqual(formatMagazineDate("2026-12-22", "2026-12-15"), "2026年12月22日発売予定", "雑誌：今日より先は「発売予定」");
  assertEqual(formatMagazineTitle({ magazine: "FLASH" }), "FLASH", "雑誌：号の無い告知は雑誌名だけ");
  assertEqual(isCoverMember({ coverMemberIds: ["noguchi-iori"] }, "noguchi-iori") && !isCoverMember({ coverMemberIds: ["noguchi-iori"] }, "sasaki-maika"), true, "雑誌：表紙の札はその人だけ");
}

function runScreenTests() {
  const host = document.createElement("div");
  host.appendChild(buildMemberMagazinesSection("otani-emiri", MAGAZINE_RECORDS, "2026-12-15"));
  const section = host.querySelector('[data-section="magazine"]');
  assertEqual(Boolean(section), true, "雑誌の欄：個人ページに MAGAZINE の欄が出る");
  // 【v453 research2】最初は最近の3件だけ。［すべて見る］で年ごとの一覧（全件）を開く
  const recentCards = () => [...section.querySelectorAll(".magazine-recent-list .magazine-card")];
  assertEqual(recentCards().length, MAGAZINE_RECENT_COUNT, "雑誌の欄：最初は最近の3件だけ");
  const more = section.querySelector(".magazine-all-button");
  more.click();
  const allCards = [...section.querySelectorAll(".magazine-all-panel .magazine-card")];
  assertEqual(allCards.length, getMemberMagazines("otani-emiri").length, "雑誌の欄：［すべて見る］で、その人の掲載が全部出る");
  const links = [...section.querySelectorAll("a")];
  assertEqual(links.length > 0 && links.every((a) => a.target === "_blank" && a.rel.includes("noopener")), true, "雑誌の欄：外部リンクは別タブ＋opener 遮断");
  const coverHost = document.createElement("div");
  coverHost.appendChild(buildMemberMagazinesSection("noguchi-iori", MAGAZINE_RECORDS, "2026-12-15"));
  coverHost.querySelector(".magazine-all-button").click();
  const coverCard = coverHost.querySelector('[data-magazine-id="mag-2024-08-23-8845"]');
  assertEqual(coverCard?.querySelector(".magazine-row-cover")?.textContent, "表紙", "雑誌の欄：表紙の号は札が「表紙」");
  const specialHost = document.createElement("div");
  specialHost.appendChild(buildMemberMagazinesSection("otoshima-risa", MAGAZINE_RECORDS, "2026-12-15"));
  specialHost.querySelector(".magazine-all-button")?.click();
  assertEqual((specialHost.querySelector('[data-magazine-id="mag-2026-06-17-11507"] .magazine-row-detail')?.textContent ?? "").includes("表紙：特別版の表紙"), true, "雑誌の欄：特別版の表紙は「表紙：特別版の表紙」と書き添える");
  const empty = document.createElement("div");
  empty.appendChild(buildMemberMagazinesSection("otani-emiri", [], "2026-12-15"));
  assertEqual(empty.childElementCount, 0, "雑誌の欄：掲載が無い人には欄を出さない");
  const group = buildGroupMagazinesSection(MAGAZINE_RECORDS, "2026-12-15");
  assertEqual(group.id, "group-magazine-section", "＝LOVEについて：＝LOVE名義の雑誌の欄");
  assertEqual(group.querySelectorAll(".group-magazine-card").length, getGroupMagazines().length, "＝LOVEについて：＝LOVE名義の掲載が全部カードになる");
}

async function runWiringTests() {
  const [membersScreen, discography, sw, tests] = await Promise.all(["./js/membersScreen.js", "./js/discographyScreen.js", "./sw.js", "./tests.html"].map(fetchText));
  assertEqual(membersScreen.indexOf("buildMemberMagazinesSection(member.id)") > membersScreen.indexOf("buildMemberCommercialsSection(member.id)"), true, "つなぎ：個人ページで CM・AD の欄の下に雑誌の欄");
  assertEqual(discography.indexOf("buildGroupMagazinesSection()") > discography.indexOf("buildGroupCommercialsSection()"), true, "つなぎ：＝LOVEについてで CM・AD の下に雑誌の欄");
  assertEqual(sw.includes('"./js/data/magazines.js"') && sw.includes('"./js/magazinesSection.js"'), true, "つなぎ：sw.js の一覧に2つのファイル");
  assertEqual(tests.includes("runMagazinesTests"), true, "つなぎ：tests.html に登録");
}

export async function runMagazinesTests() {
  runDataTests();
  runModelTests();
  runScreenTests();
  await runWiringTests();
}

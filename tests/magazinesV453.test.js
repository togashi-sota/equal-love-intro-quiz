// 【2026-12-16 v453 research2・本人の指示 §10・§15】雑誌の個人ページの形（最近の3件＋すべて見る・年ごと・絞り込み）と、
// 楽曲一覧の「この情報が違うかも」を［…］にまとめたことの回帰テスト。
// ・件数の多い人（大谷映美里）も少ない人（合成の2件）も自然に見えること。
// ・掲載の形の絞り込みは告知の言葉（roles）と、告知で決まった表紙（coverMemberIds）だけで分けること（推測で足さない）。
// ・楽曲一覧の入口は1曲に1つのまま（消していない）・ふだんは隠れていること（js/songlist.js は画面の要素を探すので、ここでは読み込まず文で確かめる）。
import { MAGAZINE_RECORDS } from "../js/data/magazines.js";
import {
  MAGAZINE_RECENT_COUNT,
  MAGAZINE_SHOW_ALL_AT_MOST,
  MAGAZINE_FILTER_MIN_COUNT,
  getMemberMagazines,
  filterMemberMagazines,
  summarizeMemberMagazines,
  magazineFilterOptions,
  matchesMagazineKind,
  buildMemberMagazinesSection,
} from "../js/magazinesSection.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-16";
const fetchText = async (file) => (await fetch(file, { cache: "no-store" })).text();

function section(memberId, records = MAGAZINE_RECORDS) {
  const host = document.createElement("div");
  host.appendChild(buildMemberMagazinesSection(memberId, records, TODAY));
  return host.querySelector('[data-section="magazine"]');
}

const visible = (node) => {
  for (let current = node; current; current = current.parentElement) if (current.hidden) return false;
  return true;
};

function runManyTests() {
  const otani = getMemberMagazines("otani-emiri");
  const sec = section("otani-emiri");
  assertEqual(sec.querySelector(".magazine-summary")?.textContent, summarizeMemberMagazines(otani, "otani-emiri"), "多い人：年の幅・表紙の数の1行");
  assertEqual(/^\d{4}〜\d{4}年・表紙 \d+件$/.test(sec.querySelector(".magazine-summary").textContent), true, "多い人：「2017〜2026年・表紙 n件」の形（件数は見出しにあるので繰り返さない）");
  assertEqual(sec.querySelectorAll(".magazine-card").length, MAGAZINE_RECENT_COUNT, "多い人：開く前は最近の3件だけ作る（全件の行は作らない）");
  assertEqual([...sec.querySelectorAll(".magazine-recent-list .magazine-card")].map((c) => c.dataset.magazineId), otani.slice(0, 3).map((r) => r.id), "多い人：最近の3件は新しい順の先頭3件");
  const button = sec.querySelector(".magazine-all-button");
  assertEqual([button.textContent, button.getAttribute("aria-expanded")], [`すべて見る（${otani.length}件）`, "false"], "多い人：［すべて見る（n件）］");
  button.click();
  const panel = sec.querySelector(".magazine-all-panel");
  assertEqual([panel.hidden, sec.querySelector(".magazine-recent-list").hidden, button.getAttribute("aria-expanded")], [false, true, "true"], "すべて見る：一覧が開き、最近の欄は隠れる（同じ行を2回出さない）");
  assertEqual(panel.querySelectorAll(".magazine-card").length, otani.length, "すべて見る：全件");
  const years = new Set(otani.map((r) => r.date.slice(0, 4)));
  assertEqual(panel.querySelectorAll(".magazine-year-heading").length, years.size, "すべて見る：年ごとの見出し");
  assertEqual(panel.querySelector(".magazine-year-heading").textContent.startsWith(`${otani[0].date.slice(0, 4)}年（`), true, "すべて見る：新しい年から");
  assertEqual(Boolean(panel.querySelector(".magazine-filters")), otani.length >= MAGAZINE_FILTER_MIN_COUNT, "すべて見る：件数が多い人には絞り込み");

  // 雑誌名で絞る
  const magSelect = panel.querySelector("select.magazine-filter-magazine");
  const bisCount = otani.filter((r) => r.magazine === "bis").length;
  assertEqual(magSelect.options[1].value, "bis", "絞り込み：雑誌名は件数の多い順（大谷映美里は bis が最多）");
  magSelect.value = "bis";
  magSelect.dispatchEvent(new Event("change"));
  assertEqual(panel.querySelectorAll(".magazine-card").length, bisCount, "絞り込み：雑誌名 bis の件数");
  assertEqual(panel.querySelector(".magazine-filter-count").textContent, `${bisCount}件を表示（全${otani.length}件）`, "絞り込み：件数の表示");
  // 表紙だけ（bis と重ねる → 告知の表紙が bis に無ければ0件の一言）
  const kindSelect = panel.querySelector("select.magazine-filter-kind");
  kindSelect.value = "cover";
  kindSelect.dispatchEvent(new Event("change"));
  const bisCover = otani.filter((r) => r.magazine === "bis" && (r.coverMemberIds ?? []).includes("otani-emiri")).length;
  assertEqual(panel.querySelectorAll(".magazine-card").length, bisCover, "絞り込み：雑誌名と表紙を重ねられる");
  if (bisCover === 0) assertEqual(panel.querySelector(".magazine-empty")?.textContent, "この条件の掲載はありません。", "絞り込み：0件なら一言");
  magSelect.value = "";
  magSelect.dispatchEvent(new Event("change"));
  const covers = otani.filter((r) => (r.coverMemberIds ?? []).includes("otani-emiri"));
  assertEqual([...panel.querySelectorAll(".magazine-card")].map((c) => c.dataset.magazineId), covers.map((r) => r.id), "絞り込み：表紙は告知で決まった号だけ");
  assertEqual([...panel.querySelectorAll(".magazine-card")].every((c) => c.querySelector(".magazine-row-cover")?.textContent === "表紙"), true, "絞り込み：表紙の行には札");

  // 年で絞る
  kindSelect.value = "all";
  kindSelect.dispatchEvent(new Event("change"));
  const yearSelect = panel.querySelector("select.magazine-filter-year");
  yearSelect.value = "2019";
  yearSelect.dispatchEvent(new Event("change"));
  assertEqual(panel.querySelectorAll(".magazine-card").length, otani.filter((r) => r.date.startsWith("2019")).length, "絞り込み：年");

  // たたむ（一覧の下のボタン）
  const bottom = sec.querySelector(".magazine-collapse-button");
  assertEqual(bottom.hidden, false, "すべて見る：一覧の下にも［最近の3件だけにする］");
  bottom.click();
  assertEqual([sec.querySelector(".magazine-all-panel").hidden, sec.querySelector(".magazine-recent-list").hidden, bottom.hidden, button.textContent], [true, false, true, `すべて見る（${otani.length}件）`], "たたむ：最近の3件に戻る");
}

function runKindTests() {
  const otani = getMemberMagazines("otani-emiri");
  const { kinds, magazines, years } = magazineFilterOptions(otani, "otani-emiri");
  assertEqual(kinds[0].key, "all", "掲載の形：最初は「すべて」");
  assertEqual(kinds.every((k) => k.key === "all" || k.count > 0), true, "掲載の形：0件の形は選択肢に出さない");
  assertEqual(magazines.reduce((n, [, c]) => n + c, 0), otani.length, "雑誌名の選択肢の件数の合計＝全件");
  assertEqual(years.reduce((n, [, c]) => n + c, 0), otani.length, "年の選択肢の件数の合計＝全件");
  // roles の無い号は「すべて」以外のどの形にも入らない（推測で分けない）
  const noRole = otani.find((r) => !(r.roles ?? []).length && !(r.coverMemberIds ?? []).length);
  assertEqual(["cover", "model", "interview", "serial"].some((k) => matchesMagazineKind(noRole, "otani-emiri", k)), false, "掲載の形：告知に書かれていない号は、どの形にも入れない");
  // 表紙の札は告知で決まった人だけ（roles に「表紙」があっても coverMemberIds が無ければ表紙にしない）
  const groupCover = MAGAZINE_RECORDS.find((r) => (r.roles ?? []).includes("表紙") && !(r.coverMemberIds ?? []).length && r.memberIds.length);
  if (groupCover) assertEqual(matchesMagazineKind(groupCover, groupCover.memberIds[0], "cover"), false, "掲載の形：誰の表紙か決まらない号は「表紙」で出さない");
  assertEqual(filterMemberMagazines(otani, "otani-emiri", { kind: "interview" }).every((r) => r.roles.some((x) => x === "インタビュー" || x === "対談")), true, "掲載の形：インタビュー・対談");
  assertEqual(filterMemberMagazines(otani, "otani-emiri", { kind: "model" }).every((r) => r.roles.some((x) => ["グラビア", "ファッション", "美容"].includes(x))), true, "掲載の形：グラビア・ファッション・美容");
}

function runFewTests() {
  // 合成の2件（少ない人）：全部出して、ボタン・絞り込みは出さない
  const records = [
    { id: "t-1", date: "2025-03-01", magazine: "テスト誌", issue: "4月号", memberIds: ["test-member"], form: "solo", officialUrls: ["https://equal-love.jp/schedule/detail/1"] },
    { id: "t-2", date: "2026-01-10", magazine: "テスト誌B", memberIds: ["test-member", "otani-emiri"], form: "multiple", roles: ["インタビュー"], coverMemberIds: ["test-member"] },
  ];
  const sec = section("test-member", records);
  assertEqual([sec.querySelectorAll(".magazine-card").length, Boolean(sec.querySelector(".magazine-all-button")), Boolean(sec.querySelector(".magazine-filters"))], [2, false, false], "少ない人：全部出して、ボタン・絞り込みは無し");
  assertEqual(sec.querySelector(".magazine-summary").textContent, "2025〜2026年・表紙 1件", "少ない人：年の幅・表紙の数の1行");
  const first = sec.querySelector(".magazine-card");
  assertEqual([first.dataset.magazineId, first.querySelector(".magazine-row-title").textContent, first.querySelector(".magazine-row-detail").textContent], ["t-2", "テスト誌B", "掲載：インタビュー／一緒に：大谷映美里"], "少ない人：1件の行（題名・掲載の形・一緒に）");
  assertEqual(first.querySelector(".magazine-row-date").textContent, "2026年1月10日発売", "行：発売日");
  const links = [...sec.querySelectorAll("a")];
  assertEqual(links.length === 1 && links[0].target === "_blank" && links[0].rel.includes("noopener"), true, "行：外部リンクは別タブ＋opener 遮断");
  // 6〜19件：ボタンはあるが絞り込みは無い（年ごとの見出しだけ）
  const middle = Array.from({ length: MAGAZINE_SHOW_ALL_AT_MOST + 3 }, (_, i) => ({ id: `m-${i}`, date: `20${20 + (i % 3)}-0${1 + (i % 9)}-01`, magazine: "中くらい誌", memberIds: ["mid-member"], form: "solo" }));
  const mid = section("mid-member", middle);
  assertEqual(mid.querySelectorAll(".magazine-card").length, MAGAZINE_RECENT_COUNT, "6件以上：最初は3件");
  mid.querySelector(".magazine-all-button").click();
  assertEqual([mid.querySelectorAll(".magazine-all-panel .magazine-card").length, Boolean(mid.querySelector(".magazine-filters")), mid.querySelectorAll(".magazine-year-heading").length], [middle.length, false, 3], "6〜19件：年ごとの見出しだけ（絞り込みは出さない）");
}

function runVisibleTests() {
  // 雑誌の行は記事の文・誌面を持たない（決まった項目だけを表示）
  const sec = section("noguchi-iori");
  sec.querySelector(".magazine-all-button").click();
  const texts = [...sec.querySelectorAll(".magazine-row-detail")].map((n) => n.textContent);
  assertEqual(texts.every((t) => t.length < 160), true, "行：補足の行は短い（記事の文を写していない）");
  assertEqual(sec.querySelectorAll("img").length, 0, "行：表紙・誌面の画像は出さない");
  assertEqual(visible(sec.querySelector(".magazine-source-note")), true, "欄の下に出典の一言");
}

async function runSonglistMenuTests() {
  const [songlist, css, html, sw, tests] = await Promise.all(["./js/songlist.js", "./css/compactInfoV453.css", "./index.html", "./sw.js", "./tests.html"].map(fetchText));
  const builder = songlist.slice(songlist.indexOf("function buildTrackMoreMenu("), songlist.indexOf("// 曲のお気に入りハートボタンを作る。"));
  assertEqual((songlist.match(/createInfoReportEntry\(\{/g) ?? []).length, 1, "楽曲一覧：「この情報が違うかも」の入口は消していない（1か所で作る）");
  assertEqual(builder.includes("createInfoReportEntry({") && builder.includes("menu.hidden = true"), true, "楽曲一覧：入口は［…］の中（ふだんは隠れる）");
  assertEqual(builder.includes("openAddToPlaylistModal(song)"), true, "楽曲一覧：［…］の中に「プレイリストに追加」（再生しなくても使える）");
  assertEqual(/actionColumn\.appendChild\(moreMenu\.button\)/.test(songlist), true, "楽曲一覧：［…］は右の列（ハート・分類の下）。行の高さを増やさない");
  assertEqual(builder.includes("openTrackMoreMenu.setOpen(false)"), true, "楽曲一覧：一度に開くのは1曲だけ");
  assertEqual(builder.includes('event.key !== "Escape"') && builder.includes("button.focus()"), true, "楽曲一覧：Esc で閉じて［…］へ戻る");
  assertEqual(/aria-expanded/.test(builder) && /aria-controls/.test(builder) && /aria-label/.test(builder), true, "楽曲一覧：［…］に読み上げの名前と開閉の状態");
  assertEqual(/\.track-more-menu\[hidden\]\s*\{\s*display:\s*none/.test(css), true, "css：閉じた［…］の中身は場所を取らない");
  assertEqual(html.includes('href="css/compactInfoV453.css"') && sw.includes('"./css/compactInfoV453.css"') && tests.includes("runMagazinesV453Tests"), true, "つなぎ：index.html・sw.js・tests.html に登録");
}

export async function runMagazinesV453Tests() {
  console.log("--- v453 research2：雑誌の個人ページの形・楽曲一覧の［…］ ---");
  runManyTests();
  runKindTests();
  runFewTests();
  runVisibleTests();
  await runSonglistMenuTests();
}

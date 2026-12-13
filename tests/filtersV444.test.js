// 【v444 filters】聖地巡礼の絞り込みの複数選択・「MV・写真集の撮影地」・動画の無い作品の行と帯
// ・同じ分類（種類）の中は「または」、ほかの条件（都道府県など）とは「かつ」。重複して出さない
// ・SNS は「投稿へのリンクで絞る」（複数）。［すべての SNS］は無くした（何も選ばない＝本人SNS・訪問地の全体）
// ・前の形（section："mv"・snsPlatform："x"）も読める
// 期待する値は、データから別の数え方（区分ごとの集合の和）で求めて比べる（同じ関数の結果どうしを比べない）
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { SEICHI_APPEARANCES } from "../js/data/seichiAppearances.js";
import { SONGS } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { MEMBER_PROFILES } from "../js/data/memberProfiles.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
import { SEICHI_SECTIONS } from "../js/seichiSchema.js";
import {
  buildSeichiIndex,
  filterSeichiEntries,
  sectionIdsOf,
  entryHasSnsPlatform,
  entryHasAnySnsPlatform,
  snsPlatformCounts,
  describeSeichiFilters,
  sanitizeSeichiFilters,
  isSeichiFilterActive,
  selectedSeichiSections,
  selectedSeichiSnsPlatforms,
  DEFAULT_SEICHI_FILTERS,
} from "../js/seichiModel.js";
import { openSeichi, toggleSeichiSection } from "../js/seichiScreen.js";
import { setupSeichiScreenForTest } from "./seichiUx4.test.js";
import { TV_VARIETY_RECORDS, TV_VARIETY_REGULARS } from "../js/data/tvVariety.js";
import { filterTvVariety, filterTvVarietyRegulars, isDefaultTvVarietyFilter, tvVarietyMemberIdsOf } from "../js/tvVarietyModel.js";
import { assertEqual } from "./test-utils.js";

const wait = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));
async function waitFor(check, timeout = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (check()) return true;
    await wait(20);
  }
  return false;
}

const INDEX = buildSeichiIndex({ spots: SEICHI_SPOTS, appearances: SEICHI_APPEARANCES, songs: SONGS, members: MEMBERS, profiles: MEMBER_PROFILES, lives: LIVE_EVENTS });
const ids = (list) => list.map((entry) => entry.id).sort();
const filterIds = (filters) => ids(filterSeichiEntries(INDEX, { ...DEFAULT_SEICHI_FILTERS, ...filters }));

function runModelTests() {
  console.log("--- v444 filters：種類の複数選択（同じ分類は「または」・ほかとは「かつ」） ---");
  const label = SEICHI_SECTIONS.find((section) => section.id === "mv")?.label;
  assertEqual(label, "MV・写真集の撮影地", "区分の名前：「MV撮影地」→「MV・写真集の撮影地」");

  // 区分ごとの集合（別の数え方：sectionIdsOf をそのまま使い、本人SNS はリンクのある場所も足す）
  // 【v447 seichi】本人SNS・訪問地にリンクのある場所を足すのはやめた（公式の活動の会場と混ざるため）。どの区分も sectionIdsOf のまま
  const inSection = (id) => new Set(INDEX.entries.filter((entry) => sectionIdsOf(entry).includes(id)).map((entry) => entry.id));
  const mv = inSection("mv");
  const media = inSection("media");
  const union = [...new Set([...mv, ...media])].sort();
  assertEqual(filterIds({ sections: ["mv", "media"] }), union, `MV・写真集＋番組 は和集合（${mv.size}＋${media.size}→${union.length}か所）`);
  assertEqual(new Set(filterIds({ sections: ["mv", "media"] })).size, filterIds({ sections: ["mv", "media"] }).length, "同じ場所を2回出さない");
  assertEqual(filterIds({ sections: ["media", "mv"] }), union, "選んだ順は結果に関係しない");

  const chiba = union.filter((id) => INDEX.byId.get(id).spot.prefecture === "千葉県");
  assertEqual(filterIds({ prefecture: "千葉県", sections: ["mv", "media"] }), chiba.sort(), `千葉県 かつ（MV・写真集 または 番組）＝ ${chiba.length}か所`);
  assertEqual(chiba.length > 0, true, "千葉県の MV・写真集・番組の場所がある（データの前提）");
  assertEqual(filterIds({ sections: [] }), ids(INDEX.entries), "何も選ばなければ全部");
  assertEqual(filterIds({ sections: SEICHI_SECTIONS.map((section) => section.id) }).length <= INDEX.entries.length, true, "全部選んでも全体を超えない");

  // 前の形
  assertEqual(filterIds({ section: "mv" }), [...mv].sort(), "前の形 section：\"mv\" も読める");
  assertEqual(selectedSeichiSections({ section: "food" }), ["food"], "前の形 → 配列");
  assertEqual(selectedSeichiSections({ sections: ["live", "mv", "live", "nobody"] }), ["mv", "live"], "決まった順・重複なし・知らない値は捨てる");
  assertEqual(sanitizeSeichiFilters({ section: "mv" }).sections, ["mv"], "保存された前の形（section）を読むと sections に移る");
  assertEqual(sanitizeSeichiFilters({ sections: ["sns", "bad"] }).sections, ["sns"], "保存された新しい形も、知らない値を捨てて読む");
  assertEqual(sanitizeSeichiFilters({ sections: "壊れた" }).sections, [], "壊れた値は空（すべて）");
  assertEqual([isSeichiFilterActive({ sections: ["mv"] }), isSeichiFilterActive({ sections: [] })], [true, false], "絞り込み中かどうか");

  console.log("--- v444 filters：SNS は投稿へのリンクで絞る（複数） ---");
  const counts = snsPlatformCounts(INDEX, {});
  // 【v447 seichi】SNS の投稿へのリンクは区分とは別の条件（かつ）。件数は今の条件（区分を含む）のまま数える
  const linked = INDEX.entries.filter((entry) => ["instagram", "x", "tiktok"].some((platform) => entryHasSnsPlatform(entry, platform))).length;
  assertEqual([counts.all, counts.linked], [INDEX.entries.length, linked], `条件なし ${counts.all}か所のうち、投稿へのリンクあり ${counts.linked}か所`);
  const snsCounts = snsPlatformCounts(INDEX, { sections: ["sns"] });
  assertEqual(snsCounts.all, inSection("sns").size, `本人SNS・訪問地の数（${snsCounts.all}）は SNS・雑誌の登場がある場所だけ`);
  assertEqual(snsCounts.linked < snsCounts.all, true, "本人SNS・訪問地には投稿へのリンクの無い場所（雑誌の取材記事など）も入る");
  const xOrTiktok = INDEX.entries.filter((entry) => entryHasSnsPlatform(entry, "x") || entryHasSnsPlatform(entry, "tiktok"));
  assertEqual(filterIds({ snsPlatforms: ["x", "tiktok"] }), ids(xOrTiktok), `X または TikTok の投稿へのリンクがある場所（区分を選ばず ${xOrTiktok.length}か所）`);
  assertEqual(filterIds({ sections: ["sns"], snsPlatforms: ["x", "tiktok"] }), ids(xOrTiktok.filter((entry) => inSection("sns").has(entry.id))), "本人SNS・訪問地 かつ X・TikTok の投稿");
  assertEqual(filterIds({ section: "sns", snsPlatform: "x" }), ids(INDEX.entries.filter((entry) => inSection("sns").has(entry.id) && entryHasSnsPlatform(entry, "x"))), "前の形 snsPlatform：\"x\" も読める");
  assertEqual(selectedSeichiSnsPlatforms({ sections: ["live"], snsPlatforms: ["x"] }), ["x"], "本人SNS・訪問地を選んでいなくても SNS の絞り込みは効く（区分とは別の条件）");
  assertEqual(filterIds({ sections: ["live"], snsPlatforms: ["tiktok"] }), ids(INDEX.entries.filter((entry) => inSection("live").has(entry.id) && entryHasSnsPlatform(entry, "tiktok"))), "ライブ・イベント かつ TikTok の投稿（公演のお礼の投稿の会場）");
  const liveOrSnsX = new Set([...inSection("live"), ...inSection("sns")].filter((id) => entryHasSnsPlatform(INDEX.byId.get(id), "x")));
  assertEqual(filterIds({ sections: ["live", "sns"], snsPlatforms: ["x"] }), [...liveOrSnsX].sort(), "（ライブ・イベント または 本人SNS・訪問地）かつ X の投稿");
  // 公式の活動の会場が本人SNS・訪問地に入らない（本人の指示 2026-12-14）
  assertEqual(["fujiq-highland-conifer-forest", "tsunoshima-ohashi", "lucua-osaka", "hisui-kaigan", "jr-hakata-city-kyushu-hall"].filter((id) => inSection("sns").has(id)), [], "公式の投稿リンクがあるだけの会場（ライブ・MV・コラボ・番組）と CD 店の来店は本人SNS・訪問地に入らない");

  assertEqual(describeSeichiFilters({ sections: ["mv", "media"] }), ["MV・写真集の撮影地 または 番組・YouTubeロケ地"], "帯の札：同じ分類は「または」で1つに");
  assertEqual(describeSeichiFilters({ sections: ["sns"], snsPlatforms: ["tiktok", "x"] }), ["本人SNS・訪問地", "X・TikTok の投稿"], "帯の札：SNS は決まった順");
  assertEqual(describeSeichiFilters({ snsPlatforms: ["tiktok"] }), ["TikTok の投稿"], "【v447 seichi】区分を選ばずに SNS だけでも帯の札が出る");
  assertEqual(describeSeichiFilters({ section: "sns", snsPlatform: "instagram" }), ["本人SNS・訪問地", "Instagram の投稿"], "前の形の帯の札は今までと同じ");

  // 押す動き（画面の部品）
  let f = { ...DEFAULT_SEICHI_FILTERS };
  f = toggleSeichiSection(f, "mv");
  f = toggleSeichiSection(f, "media");
  assertEqual(f.sections, ["mv", "media"], "押すと足す");
  f = toggleSeichiSection(f, "mv");
  assertEqual(f.sections, ["media"], "もう一度押すと外す");
  f = toggleSeichiSection({ ...f, sections: ["sns"], snsPlatforms: ["x"] }, "live");
  assertEqual([f.sections, f.snsPlatforms], [["sns", "live"], ["x"]], "ほかの区分を足しても SNS の選択は残る");
  f = toggleSeichiSection(f, "sns");
  // 【v447 seichi】SNS の投稿は区分とは別の条件になったので残る（帯に札が出て、［×］・［条件を解除］で外せる）
  assertEqual([f.sections, f.snsPlatforms], [["live"], ["x"]], "本人SNS・訪問地を外しても SNS の選択は残る（区分とは別の条件）");
  assertEqual(toggleSeichiSection(f, "all").sections, [], "［すべて］で全部外す");
}

async function runScreenTests() {
  console.log("--- v444 filters：画面（複数選択のチップ・帯・SNS・近くの聖地・動画の無い作品） ---");
  const screen = setupSeichiScreenForTest();
  const { main } = screen;
  const pressed = (selector) => [...main.querySelectorAll(`${selector} [aria-pressed="true"]`)];
  try {
    openSeichi({ returnScreen: "start" });
    await waitFor(() => main.querySelector("#seichi-show-all"));
    main.querySelector("#seichi-show-all").click();
    await waitFor(() => main.querySelector("#seichi-section-chips"));
    assertEqual(pressed("#seichi-section-chips").map((chip) => chip.dataset.section), ["all"], "初めは［すべて］だけがピンク");
    main.querySelector('#seichi-section-chips [data-section="mv"]').click();
    await waitFor(() => main.querySelector('#seichi-section-chips [data-section="mv"][aria-pressed="true"]'));
    main.querySelector('#seichi-section-chips [data-section="media"]').click();
    await waitFor(() => main.querySelector('#seichi-section-chips [data-section="media"][aria-pressed="true"]'));
    assertEqual(pressed("#seichi-section-chips").map((chip) => chip.dataset.section), ["mv", "media"], "2つ同時にピンク（［すべて］は外れる）");
    const expected = filterSeichiEntries(INDEX, { sections: ["mv", "media"] }).length;
    assertEqual(main.querySelector(".seichi-filter-banner-count b")?.textContent, String(expected), `件数がすぐ変わる（${expected}）`);
    assertEqual(main.querySelector(".seichi-filter-chip")?.textContent.replace(/⁠/g, ""), "MV・写真集の撮影地 または 番組・YouTubeロケ地", "選んでいる条件が帯で分かる");
    const cards = [...main.querySelectorAll("#seichi-results .seichi-card")].map((card) => card.dataset.spotId);
    assertEqual(new Set(cards).size, cards.length, "一覧に同じ場所が2回出ない");
    // もっと見る
    const more = main.querySelector("#seichi-results-more");
    if (more) {
      more.click();
      await wait(50);
      const after = [...main.querySelectorAll("#seichi-results .seichi-card")].map((card) => card.dataset.spotId);
      assertEqual([after.length > cards.length, new Set(after).size === after.length, after.every((id) => filterSeichiEntries(INDEX, { sections: ["mv", "media"] }).some((entry) => entry.id === id))], [true, true, true], "［もっと見る］でも条件のまま・重複なし");
    }
    main.querySelector('#seichi-section-chips [data-section="mv"]').click();
    await waitFor(() => main.querySelector('#seichi-section-chips [data-section="mv"][aria-pressed="false"]'));
    assertEqual(pressed("#seichi-section-chips").map((chip) => chip.dataset.section), ["media"], "もう一度押すと外れる");
    // SNS
    main.querySelector('#seichi-section-chips [data-section="sns"]').click();
    await waitFor(() => main.querySelector("#seichi-sns-platform-chips"));
    const lead = main.querySelector("#seichi-sns-platform-lead")?.textContent ?? "";
    // 【v447 seichi】件数は今の条件（番組・YouTubeロケ地 または 本人SNS・訪問地）のまま。公式の投稿も入ることを書く
    const counts = snsPlatformCounts(INDEX, { sections: ["media", "sns"] });
    assertEqual([lead.includes("投稿へのリンクで絞る"), lead.includes(`${counts.all}か所`), lead.includes(`${counts.linked}か所`), lead.includes("公式")], [true, true, true, true], "SNS のチップの見出しで、件数の意味（公式・本人の投稿へのリンク）が分かる");
    main.querySelector('#seichi-sns-platform-chips [data-sns-platform="x"]').click();
    await waitFor(() => main.querySelector('#seichi-sns-platform-chips [data-sns-platform="x"][aria-pressed="true"]'));
    main.querySelector('#seichi-sns-platform-chips [data-sns-platform="tiktok"]').click();
    await waitFor(() => main.querySelector('#seichi-sns-platform-chips [data-sns-platform="tiktok"][aria-pressed="true"]'));
    const want = filterSeichiEntries(INDEX, { sections: ["media", "sns"], snsPlatforms: ["x", "tiktok"] }).length;
    assertEqual(main.querySelector(".seichi-filter-banner-count b")?.textContent, String(want), `（番組 または 本人SNS）かつ X・TikTok の投稿（${want}）`);
    // 条件を解除
    main.querySelector("#seichi-clear-filters").click();
    await waitFor(() => main.querySelector('#seichi-section-chips [data-section="all"][aria-pressed="true"]'));
    // 【v447 seichi】SNS のチップは「さらに絞り込む」の中にいつもある。解除で選択が外れる
    assertEqual([pressed("#seichi-section-chips").length, pressed("#seichi-sns-platform-chips").length], [1, 0], "条件を解除で全部外れる");

    // 近くの聖地の絞り込みも同じチップ（複数）
    openSeichi({ returnScreen: "start", view: "near" });
    await waitFor(() => main.querySelector("#seichi-near-section-chips") || main.querySelector("#seichi-near-chooser"));
    // 基準が無いと絞り込みは出ないので、登録済みの場所を基準に選ぶ
    const pick = main.querySelector("#seichi-near-pick");
    if (pick && !main.querySelector("#seichi-near-section-chips")) {
      pick.value = "幕張";
      pick.dispatchEvent(new Event("input"));
      await waitFor(() => main.querySelector(".seichi-near-pick-item"));
      main.querySelector(".seichi-near-pick-item")?.click();
      await waitFor(() => main.querySelector("#seichi-near-section-chips"));
    }
    const nearChips = main.querySelector("#seichi-near-section-chips");
    assertEqual(Boolean(nearChips) && nearChips.querySelectorAll("[data-section]").length === SEICHI_SECTIONS.length + 1, true, "近くの聖地：種類は複数選べるチップ（select ではない）");
    if (nearChips) {
      nearChips.querySelector('[data-section="live"]').click();
      await waitFor(() => main.querySelector('#seichi-near-section-chips [data-section="live"][aria-pressed="true"]'));
      main.querySelector('#seichi-near-section-chips [data-section="food"]').click();
      await waitFor(() => main.querySelector('#seichi-near-section-chips [data-section="food"][aria-pressed="true"]'));
      assertEqual(pressed("#seichi-near-section-chips").map((chip) => chip.dataset.section), ["food", "live"], "近くの聖地でも2つ同時に選べる");
    }

    // 動画の無い作品：大きな濃い色の絵ではなく、小さな印の帯
    openSeichi({ returnScreen: "start", view: "works" });
    await waitFor(() => main.querySelector("#seichi-work-shelves"));
    main.querySelector('#seichi-work-shelves [data-shelf="media"]')?.click();
    await waitFor(() => main.querySelector(".seichi-work-row.is-novideo"));
    const row = main.querySelector(".seichi-work-row.is-novideo");
    assertEqual(Boolean(row?.querySelector(".seichi-art")), true, "動画の無い作品の行には is-novideo（淡い色の小さな印）");
    row.click();
    await waitFor(() => main.querySelector(".seichi-work-hero-visual"));
    const hero = main.querySelector(".seichi-work-hero-visual");
    assertEqual([hero?.classList.contains("is-novideo"), hero?.querySelector(".seichi-art--hero"), hero?.textContent.includes("公式の動画はありません")], [true, null, true], "動画の無い作品のいちばん上は小さな帯（大きな絵を出さない）");
  } finally {
    screen.cleanup();
  }
}

function runTvVarietyTests() {
  console.log("--- v444 filters：テレビ出演のメンバーを複数選ぶ（どちらかが出ている回） ---");
  const [a, b] = MEMBERS.filter((member) => TV_VARIETY_RECORDS.some((record) => (record.memberIds ?? []).includes(member.id))).map((member) => member.id);
  const has = (record, id) => (record.memberIds ?? []).includes(id);
  const want = TV_VARIETY_RECORDS.filter((record) => has(record, a) || has(record, b)).map((record) => record.id).sort();
  const got = filterTvVariety(TV_VARIETY_RECORDS, { memberId: [a, b] }).map((record) => record.id).sort();
  assertEqual(got, want, `2人（${a}・${b}）のどちらかが出ている回（${want.length}件）`);
  assertEqual(new Set(got).size, got.length, "同じ回を2回出さない");
  assertEqual(filterTvVariety(TV_VARIETY_RECORDS, { memberId: a }).length, TV_VARIETY_RECORDS.filter((record) => has(record, a)).length, "前の形（1人の id）も今までどおり");
  assertEqual(filterTvVariety(TV_VARIETY_RECORDS, { memberId: [] }).length, filterTvVariety(TV_VARIETY_RECORDS, {}).length, "空の配列は指定なし");
  assertEqual([isDefaultTvVarietyFilter({ memberId: [] }), isDefaultTvVarietyFilter({ memberId: [a] }), isDefaultTvVarietyFilter({ memberId: "all" })], [true, false, true], "条件を戻す の判定");
  assertEqual(tvVarietyMemberIdsOf([a, a, "all", ""]), [a], "重複・all・空は捨てる");
  const regulars = filterTvVarietyRegulars(TV_VARIETY_REGULARS, { memberId: [a, b] }).length;
  assertEqual(regulars, TV_VARIETY_REGULARS.filter((item) => has(item, a) || has(item, b)).length, "レギュラー番組も同じ考え方");
}

export async function runFiltersV444Tests() {
  runModelTests();
  runTvVarietyTests();
  await runScreenTests();
}

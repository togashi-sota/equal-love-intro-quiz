// 【2026-12-14 v447 seichi】公式の活動の会場と、本人の SNS の訪問地を混ぜないことのテスト
// 記録：C:\EqualLove-ai-lab\v447\seichi\NOTES.md
// ・「本人SNS・訪問地」は SNS・ブログ・取材の記事の登場がある場所だけ。公式の投稿（ライブのお礼の TikTok・観光協会の Instagram・番組やコラボの X）があるだけの場所は入れない
// ・［Instagram］［X］［TikTok］の投稿へのリンクの条件は、区分とは別の条件（かつ）。区分を選ばずに使える（TikTok の公演の会場は今までどおり絞れる）
// ・その条件が見えないまま効かない：帯に札が出る・「さらに絞り込む」を開いたまま・近くの聖地の絞り込みにもチップが出る
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { SEICHI_APPEARANCES } from "../js/data/seichiAppearances.js";
import { SONGS } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
import { SEICHI_SECTIONS, appearanceInSection, postsOfAppearance } from "../js/seichiSchema.js";
import { buildSeichiIndex, filterSeichiEntries, isSeichiFilterActive, describeSeichiFilters, snsPlatformCounts, sectionIdsOf } from "../js/seichiModel.js";
import { openSeichi, resetSeichiFilterUiForTest } from "../js/seichiScreen.js";
import { setupSeichiScreenForTest } from "./seichiUx4.test.js";
import { assertEqual } from "./test-utils.js";

const INDEX = buildSeichiIndex({ spots: SEICHI_SPOTS, appearances: SEICHI_APPEARANCES, songs: SONGS, members: MEMBERS, lives: LIVE_EVENTS });
const SNS = SEICHI_SECTIONS.find((section) => section.id === "sns");
const wait = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));
async function waitFor(check, timeout = 8000) {
  const start = Date.now();
  while (!check()) {
    if (Date.now() - start > timeout) throw new Error("待っても画面が変わらない");
    await wait(20);
  }
}

function runModelTests() {
  console.log("--- v447 聖地：本人SNS・訪問地に公式の活動の会場を混ぜない ---");
  const sns = filterSeichiEntries(INDEX, { sections: ["sns"] });
  assertEqual(sns.every((entry) => entry.appearances.some((item) => appearanceInSection(SNS, item))), true, `本人SNS・訪問地（${sns.length}か所）はどれも SNS・雑誌の登場がある`);
  assertEqual(sns.length, INDEX.entries.filter((entry) => sectionIdsOf(entry).includes("sns")).length, "区分の数え方と一覧の数が同じ（投稿のリンクで足さない）");
  // 公式の投稿のリンクがあるだけの場所の代表（ライブ会場の TikTok・MV の観光協会の Instagram・コラボと番組の X）
  ["fujiq-highland-conifer-forest", "ariake-arena", "tsunoshima-ohashi", "lucua-osaka", "hisui-kaigan", "jr-hakata-city-kyushu-hall"].forEach((id) => {
    assertEqual(sns.some((entry) => entry.id === id), false, `${id} は本人SNS・訪問地に出ない`);
  });
  // 本人の SNS・ブログ・取材の場所は今までどおり
  ["houston-city", "eiffel-tower", "omiya-bonsai-art-museum", "taipei-101"].forEach((id) => {
    assertEqual(sns.some((entry) => entry.id === id), true, `${id} は本人SNS・訪問地に出る`);
  });
  const hakata = SEICHI_APPEARANCES.find((item) => item.appearanceId === "jr-hakata-city-kyushu-hall--tower-amu-hakata-2021");
  assertEqual([hakata.kind, hakata.post?.platform], ["event", "x"], "CD 店への来店（店の公式 X）は公式の活動＝event。投稿のリンクは残す");

  console.log("--- v447 聖地：SNS の投稿へのリンクは区分とは別の条件 ---");
  const tiktok = filterSeichiEntries(INDEX, { snsPlatforms: ["tiktok"] });
  assertEqual([tiktok.length > 0, tiktok.every((entry) => entry.appearances.some((item) => postsOfAppearance(item).some((post) => post.platform === "tiktok" && post.url)))], [true, true], `区分なしの TikTok で、TikTok の投稿のある場所（${tiktok.length}か所）`);
  assertEqual(tiktok.every((entry) => sectionIdsOf(entry).some((id) => id !== "sns")), true, "TikTok の場所は、ライブ・番組などの本当の区分を持つ");
  assertEqual(filterSeichiEntries(INDEX, { sections: ["live"], snsPlatforms: ["tiktok"] }).length, tiktok.filter((entry) => sectionIdsOf(entry).includes("live")).length, "ライブ・イベント かつ TikTok");
  assertEqual(isSeichiFilterActive({ snsPlatforms: ["tiktok"] }), true, "区分なしで TikTok だけでも「絞り込み中」（前は「すべての聖地を表示しています」と出た）");
  assertEqual(describeSeichiFilters({ snsPlatforms: ["tiktok"] }), ["TikTok の投稿"], "帯の札");
  const counts = snsPlatformCounts(INDEX, { sections: ["sns"] });
  assertEqual([counts.all, counts.tiktok], [sns.length, 0], "本人SNS・訪問地の中の TikTok は 0 か所（今の TikTok の投稿は公式の告知だけ）");
}

async function runScreenTests() {
  console.log("--- v447 聖地：画面（SNS のチップは「さらに絞り込む」の中・帯・近くの聖地） ---");
  const screen = setupSeichiScreenForTest();
  const { main } = screen;
  // 前のテストが残した「さらに絞り込む」の開き・SNS の条件を、始める前にも初めの状態に戻す
  resetSeichiFilterUiForTest();
  try {
    openSeichi({ returnScreen: "start" });
    await waitFor(() => main.querySelector("#seichi-show-all"));
    main.querySelector("#seichi-show-all").click();
    await waitFor(() => main.querySelector("#seichi-section-chips"));
    const more = main.querySelector("#seichi-more-filters");
    assertEqual([Boolean(more?.querySelector("#seichi-sns-platform-chips")), more?.open], [true, false], "SNS のチップは閉じた「さらに絞り込む」の中");
    main.querySelector('#seichi-sns-platform-chips [data-sns-platform="tiktok"]').click();
    await waitFor(() => main.querySelector('#seichi-sns-platform-chips [data-sns-platform="tiktok"][aria-pressed="true"]'));
    const tiktok = filterSeichiEntries(INDEX, { snsPlatforms: ["tiktok"] }).length;
    assertEqual(main.querySelector('[data-filter-banner="list"] .seichi-filter-banner-count b')?.textContent, String(tiktok), `帯の件数が一覧と同じ（${tiktok}）`);
    assertEqual([...main.querySelectorAll('[data-filter-banner="list"] .seichi-filter-chip')].map((chip) => chip.textContent.replace(/\u2060/g, "")).includes("TikTok の投稿"), true, "帯に「TikTok の投稿」の札");
    assertEqual(main.querySelectorAll("#seichi-results .seichi-card").length, tiktok, "カードの数も同じ");
    assertEqual(main.querySelector("#seichi-more-filters")?.open, true, "SNS で絞っているあいだは「さらに絞り込む」が開いている");
    // 本人SNS・訪問地を足すと 0 か所。0 か所の［TikTok］は選んでいるので押せる（外せる）
    main.querySelector('#seichi-section-chips [data-section="sns"]').click();
    await waitFor(() => main.querySelector('#seichi-section-chips [data-section="sns"][aria-pressed="true"]'));
    const tiktokChip = main.querySelector('#seichi-sns-platform-chips [data-sns-platform="tiktok"]');
    assertEqual([tiktokChip?.textContent, tiktokChip?.disabled], ["TikTok（0）", false], "選んでいる 0 か所のチップは押せる（外せる）");
    tiktokChip.click();
    await waitFor(() => main.querySelector('#seichi-sns-platform-chips [data-sns-platform="tiktok"][aria-pressed="false"]'));
    assertEqual(main.querySelector('#seichi-sns-platform-chips [data-sns-platform="tiktok"]')?.disabled, true, "選んでいない 0 か所のチップは押せない");
    assertEqual(main.querySelector("#seichi-sns-platform-lead")?.textContent.includes("公式"), true, "見出しに「公式・本人・お店などの投稿」");
    // 近くの聖地の絞り込みにも同じ条件のチップ（件数は出さない）
    main.querySelector('#seichi-sns-platform-chips [data-sns-platform="instagram"]').click();
    await wait(50);
    openSeichi({ returnScreen: "start", view: "near", reset: false });
    await waitFor(() => main.querySelector("#seichi-near-section-chips") || main.querySelector("#seichi-near-chooser"));
    // 基準が無いと絞り込みは出ないので、登録済みの場所を基準に選ぶ（filtersV444 と同じ手順）
    const pick = main.querySelector("#seichi-near-pick");
    if (pick && !main.querySelector("#seichi-near-section-chips")) {
      pick.value = "幕張";
      pick.dispatchEvent(new Event("input"));
      await waitFor(() => main.querySelector(".seichi-near-pick-item"));
      main.querySelector(".seichi-near-pick-item")?.click();
      await waitFor(() => main.querySelector("#seichi-near-section-chips"));
    }
    const nearChips = main.querySelector("#seichi-near-sns-platform-chips");
    assertEqual([nearChips?.querySelectorAll("[data-sns-platform]").length, nearChips?.querySelector(".seichi-sns-platform-count") ?? null], [3, null], "近くの聖地の絞り込みにも［Instagram］［X］［TikTok］（件数なし）");
    assertEqual(nearChips?.querySelector('[data-sns-platform="instagram"]')?.getAttribute("aria-pressed"), "true", "一覧で選んだ Instagram の条件が、近くの聖地でも見える（見えないまま効かない）");
  } finally {
    // 【v446 統合】選んだ SNS の条件と開いた「さらに絞り込む」を戻す（次のテスト seichiSnsV440 が「初めは閉じている」を確かめるため）
    resetSeichiFilterUiForTest();
    screen.cleanup();
  }
}

export async function runSeichiV447Tests() {
  runModelTests();
  await runScreenTests();
}

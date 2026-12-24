// 「アプリに最近追加された情報」（js/data/appUpdates.js・js/appUpdatesPanel.js）のテスト（2026-12-04新設）
import { APP_UPDATES } from "../js/data/appUpdates.js";
import { sortAppUpdates, buildAppUpdatesList, initAppUpdatesPanel, formatUpdateDate, APP_UPDATES_NOTE } from "../js/appUpdatesPanel.js";
import { MEMBERS } from "../js/data/members.js";
import { COMMERCIALS } from "../js/data/commercials.js";
import { assertEqual } from "./test-utils.js";

async function fetchText(path) {
  const response = await fetch(path, { cache: "no-store" });
  return response.text();
}

export async function runAppUpdatesTests() {
  const html = await fetchText("./index.html");
  const memberIds = new Set(MEMBERS.map((member) => member.id));
  const ids = APP_UPDATES.map((update) => update.id);
  assertEqual(new Set(ids).size, ids.length, "最近追加：ID が重ならない");
  APP_UPDATES.forEach((update) => {
    assertEqual(/^\d{4}-\d{2}-\d{2}$/.test(update.date) && /^v\d+$/.test(update.version) && Boolean(update.title) && (update.links ?? []).length > 0, true, `最近追加：${update.id} は日付・版・題・行き先を持つ`);
    update.links.forEach((link) => {
      const target = link.target;
      // 【v463】MV・公式動画図鑑のタブ（MVギャラリーなど）は、質問AI と同じ type "officialVideos" で開く（main.js の openSearchFeatureAction）
      const ok = target.kind === "member"
        ? memberIds.has(target.memberId)
        : target.kind === "feature" && target.action?.type === "officialVideos"
          ? typeof target.action.tab === "string" && target.action.tab.length > 0
          : target.kind === "feature" && target.action?.type === "click" && html.includes(`id="${target.action.selector.replace(/^#/, "")}"`);
      assertEqual(ok, true, `最近追加：${update.id} の「${link.label}」は実在の画面（メンバー・ホームの入口）へ行ける`);
    });
  });
  // AOKI：5人のページの、AOKI のカードへ
  const aoki = APP_UPDATES.find((update) => update.id === "v431-aoki-campaign-character");
  assertEqual(aoki.links.map((link) => link.target.memberId).sort(), ["noguchi-iori", "oba-hana", "otani-emiri", "otoshima-risa", "takamatsu-hitomi"], "最近追加：AOKI は5人それぞれのページへ行ける");
  assertEqual(aoki.links.every((link) => COMMERCIALS.some((cm) => link.target.focusSelector === `[data-activity-id="${cm.id}"]`)), true, "最近追加：AOKI の行き先は、CM・広告のデータの同じ1件のカード");
  assertEqual(["v429-seichi-240", "v430-photo-studio"].every((id) => ids.includes(id)), true, "最近追加：v429 の聖地240か所・v430 の推しフォトスタジオが載っている");

  // 新しい順・日付の書き方
  const sorted = sortAppUpdates(APP_UPDATES).map((update) => update.date);
  assertEqual(sorted.every((date, index) => index === 0 || sorted[index - 1] >= date), true, "最近追加：新しい順に並ぶ");
  assertEqual(formatUpdateDate("2026-12-04"), "2026年12月4日", "最近追加：日付は「2026年12月4日」の形");

  // 一覧：押すと、その行き先で開く
  const opened = [];
  const list = buildAppUpdatesList(APP_UPDATES, (target) => opened.push(target));
  assertEqual(list.querySelectorAll(".app-update").length, APP_UPDATES.length, "最近追加：全部の項目が並ぶ");
  list.querySelector('[data-update-id="v430-photo-studio"] .app-update-link').click();
  assertEqual(opened, [{ kind: "feature", action: { type: "click", selector: "#photo-studio-home-link" } }], "最近追加：ボタンを押すと元の画面（フォトスタジオ）の行き先で開く");

  // ダイアログ：公式 NEWS とは別と書く。押したら閉じてから移る
  const dialog = document.createElement("dialog");
  const entry = document.createElement("button");
  const targets = [];
  initAppUpdatesPanel({ entryButton: entry, dialog, openTarget: (target) => targets.push(target) });
  assertEqual(dialog.textContent.includes(APP_UPDATES_NOTE) && APP_UPDATES_NOTE.includes("公式の NEWS ではありません"), true, "最近追加：＝LOVE 公式の NEWS とははっきり分ける（説明の文）");
  dialog.querySelector('[data-update-id="v429-seichi-240"] .app-update-link').click();
  assertEqual([targets.length, targets[0]?.action?.selector, dialog.open], [1, "#seichi-home-link", false], "最近追加：聖地巡礼へ移るときはダイアログを閉じる");

  // ホーム：小さな入口だけ（大きなカードにしない）・CSS と Service Worker
  // 【2026-12-07 v442】入口は、上のプロフィールの横の小さなベル（下の1行は無くし、ゲームを上へ）
  const entryDoc = new DOMParser().parseFromString(html, "text/html");
  const bell = entryDoc.querySelector(".home-topbar #app-updates-home-link.home-bell");
  assertEqual(Boolean(bell) && !bell.closest(".home-card") && !bell.classList.contains("home-quick") && bell.getAttribute("aria-label") === "アプリのお知らせ", true, "最近追加：ホームには小さな入口（ベル）だけ");
  assertEqual(html.includes('<dialog id="app-updates-dialog"') && html.includes('href="css/appUpdates.css"'), true, "最近追加：ダイアログと CSS がある");
  const css = await fetchText("./css/appUpdates.css");
  assertEqual(css.includes("flex-wrap: wrap") && css.includes("calc(100vw - 24px)") && css.includes("overflow-wrap: anywhere"), true, "最近追加：320px の幅でも折り返して、はみ出さない");
  const sw = await fetchText("./sw.js");
  assertEqual(["./css/appUpdates.css", "./js/appUpdatesPanel.js", "./js/data/appUpdates.js"].every((file) => sw.includes(`"${file}"`)), true, "最近追加：オフラインでも開けるよう Service Worker に入れる");
}

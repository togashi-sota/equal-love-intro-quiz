// 【2026-12-07 v442 safety-tech】プレイ履歴の一覧を、長く使った端末でも速く開く（js/historyScreen.js の appendHistoryCards）。
//   ・最初は HISTORY_RENDER_BATCH 件だけカードを作り、下に［さらに表示（あと N件）］
//   ・押す（または近づく）と次の分を下に足す（上の位置は変わらない）。全部出たらボタンは消える
//   ・同じタブ・絞り込みで開き直すと、前に出していた件数まで作る（前の位置へ戻れる）
//   ・サマリー（総プレイ回数）は全件で数える（一覧の作り方を変えても数字は変わらない）
import { assertEqual } from "./test-utils.js";
import { initHistoryScreen, renderHistoryScreen, HISTORY_RENDER_BATCH } from "../js/historyScreen.js";
import { getPlayerKeyPrefix } from "../js/playerProfile.js";

function fakeElements() {
  const make = (tag = "div") => document.createElement(tag);
  return {
    summaryPlayCount: make("span"),
    summaryAnswerCount: make("span"),
    summaryAccuracy: make("span"),
    tabOfflineButton: make("button"),
    tabOnlineButton: make("button"),
    tabPartyButton: make("button"),
    filterChipsContainer: make(),
    listContainer: make(),
    emptyState: make("p"),
    clearButton: make("button"),
    confirmModalOverlay: make(),
    confirmCancelButton: make("button"),
    confirmDeleteButton: make("button"),
    detailModalOverlay: make(),
    detailModalTitle: make(),
    detailModalBody: make(),
    detailModalCloseButton: make("button"),
  };
}

function seedEntries(count) {
  const now = Date.UTC(2026, 11, 7);
  return Array.from({ length: count }, (_, i) => ({
    id: `batch-test-${i}`,
    schemaVersion: 1,
    playedAt: now - i * 60000,
    modeId: "lyricsQuiz",
    modeLabel: "歌詞クイズ",
    questionCount: 5,
    isAllSongsMode: true,
    correctCount: 4,
    wrongCount: 1,
    skippedCount: 0,
    score: null,
    averageResponseMs: null,
    completed: true,
    details: {},
  }));
}

export function runHistoryListBatchTests() {
  console.log("--- プレイ履歴の一覧を少しずつ作る（長く使った端末）---");
  const prefix = getPlayerKeyPrefix();
  const keys = [`equalLoveIntroQuiz.${prefix}unifiedPlayHistory`, `equalLoveIntroQuiz.${prefix}playHistory`, `equalLoveIntroQuiz.${prefix}timeAttackHistory`];
  const saved = keys.map((key) => localStorage.getItem(key));
  try {
    keys.forEach((key) => localStorage.removeItem(key));
    const total = HISTORY_RENDER_BATCH * 2 + 37;
    localStorage.setItem(keys[0], JSON.stringify({ schemaVersion: 1, entries: seedEntries(total) }));
    const el = fakeElements();
    // 一覧は画面に付けない（近づいたら足す仕組み〈IntersectionObserver〉が勝手に動かないように。押したときの動きを確かめる）
    initHistoryScreen(el);
    renderHistoryScreen();
    const cards = () => el.listContainer.querySelectorAll(".history-entry").length;
    const more = () => el.listContainer.querySelector(".history-more-button");
    assertEqual(HISTORY_RENDER_BATCH, 100, "一度に作るのは 100件");
    assertEqual(cards(), HISTORY_RENDER_BATCH, "最初は 100件だけ作る");
    assertEqual(more()?.textContent, `さらに表示（あと${total - HISTORY_RENDER_BATCH}件）`, "残りの件数つきの［さらに表示］がある");
    assertEqual(el.listContainer.lastElementChild === more(), true, "［さらに表示］は一覧のいちばん下");
    assertEqual(el.summaryPlayCount.textContent, `${total}回`, "サマリーは全件で数える");
    const firstCard = el.listContainer.querySelector(".history-entry");
    more().click();
    assertEqual(cards(), HISTORY_RENDER_BATCH * 2, "押すと次の 100件を下に足す");
    assertEqual(el.listContainer.querySelector(".history-entry") === firstCard, true, "上のカードは作り直さない（見ている位置がずれない）");
    more().click();
    assertEqual([cards(), more()], [total, null], "全部出たら［さらに表示］は消える");
    // 開き直し（同じタブ・絞り込み）：前に出していた件数まで作る
    renderHistoryScreen();
    assertEqual(cards(), total, "同じ一覧を開き直すと、前に出していた件数まで作る（前の位置へ戻れる）");
    // 件数が少ないとき
    localStorage.setItem(keys[0], JSON.stringify({ schemaVersion: 1, entries: seedEntries(3) }));
    renderHistoryScreen();
    assertEqual([cards(), more()], [3, null], "100件より少なければ全部・ボタンなし");
    localStorage.setItem(keys[0], JSON.stringify({ schemaVersion: 1, entries: [] }));
    renderHistoryScreen();
    assertEqual([cards(), el.emptyState.hidden], [0, false], "0件なら空の案内");
  } finally {
    keys.forEach((key, index) => {
      if (saved[index] === null) localStorage.removeItem(key);
      else localStorage.setItem(key, saved[index]);
    });
  }
}

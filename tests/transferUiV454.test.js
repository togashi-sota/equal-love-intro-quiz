// 【2026-12-16 v454 ui3・本人の指示 §7】引き継ぎの確認画面を短く／置き換えの2段目の確認／保留の控えを見て戻す／
// コードの受け付けと読み込みがずれたときの文。純粋関数は node でも動く（画面の部品は document がある所だけ）。
import { assertEqual } from "./test-utils.js";
import { describeTransferChoicesShort, summarizeEntries } from "../js/transferMerge.js";
import { showTransferConfirm, REPLACE_CONFIRM_GUARD_MS } from "../js/transferConfirmPanel.js";
import { readHolds, describeHolds, swapTransferHoldItem, renderTransferHoldViewer, TRANSFER_HOLD_KIND } from "../js/transferHoldViewer.js";
import { describeClaimFailure } from "../js/backupSync.js";

const J = (v) => JSON.stringify(v);

function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    dump: () => Object.fromEntries(map),
  };
}

function testShortText() {
  const summary = summarizeEntries({
    achievements: J({ schemaVersion: 1, unlockedAchievementIds: ["a", "b", "c"], unlockedAtById: {} }),
    unifiedPlayHistory: J({ schemaVersion: 1, entries: [{ id: "1" }, { id: "2" }] }),
    "highScore.5.all": "4",
    favoriteSongs: J(["s1"]),
  });
  const t = describeTransferChoicesShort(summary);
  assertEqual(
    t.chips.map((c) => `${c.label}${c.count}`),
    ["称号3個", "プレイ履歴2件", "自己ベスト1区分", "お気に入り1曲"],
    "[v454 ui3] 確認：この端末の記録の数を種類ごとの札にする"
  );
  assertEqual([t.merge.title, t.replace.title, t.cancel.title.startsWith("キャンセル")], ["両方の記録を残す（おすすめ）", "引き継ぐデータに置き換える", true], "[v454 ui3] 確認：3つの選び方の名前（本人の指示どおり）");
  assertEqual(t.replace.lost, "プレイ履歴 2件・自己ベスト 1区分・お気に入り 1曲", "[v454 ui3] 確認：置き換えで失うもの（称号は残るので数えない）");
  assertEqual(t.replaceConfirm.lines[0].includes("元に戻せません"), true, "[v454 ui3] 確認：置き換えの2段目は元に戻せないことを書く");
  assertEqual(t.notices.length, 3, "[v454 ui3] 確認：大事な注意は3行（履歴の上限・1つしか持てない値・引き継がないもの）");
  assertEqual(t.notices[0].includes("2,000件"), true, "[v454 ui3] 確認：履歴の保存上限（いちばん多い種類の件数）を見える所に書く");
  assertEqual(t.notices[2].startsWith("写真・動画、聖地巡礼の記録"), true, "[v454 ui3] 確認：引き継がない項目を見える所に書く");
  assertEqual(t.detail.merge.length, 4, "[v454 ui3] 確認：細かい決まり（v453 の4行）は折りたたみに残す");
  // 称号だけの端末：置き換えても消えるものは無い
  const onlyAch = describeTransferChoicesShort(summarizeEntries({ achievements: J({ schemaVersion: 1, unlockedAchievementIds: ["a"], unlockedAtById: {} }) }));
  assertEqual([onlyAch.replace.lost, onlyAch.replaceConfirm.lines[0]], ["", "この端末で消えるものはありません。"], "[v454 ui3] 確認：称号だけの端末は「消えるもの無し」");
}

function testClaimFailure() {
  assertEqual(describeClaimFailure({ claimed: true, failure: "network" }).includes("同じコードをもう一度"), true, "[v454 ui3] 受け付け後に通信が切れた：同じコードで送り直す（新しいコードを求めない）");
  assertEqual(describeClaimFailure({ claimed: true, failure: "network" }).includes("新しいコードを発行"), false, "[v454 ui3] 受け付け後：旧端末で発行し直せという行き止まりの案内を出さない");
  assertEqual(describeClaimFailure({ claimed: false, failure: "network" }).includes("同じコードをもう一度"), true, "[v454 ui3] 受け付け前に通信が切れた：同じコードで送り直す");
  assertEqual(describeClaimFailure({ claimed: false, failure: "not-owner" }).includes("無効か、有効期限切れ"), true, "[v454 ui3] 使用済み・無効のコード：前と同じ文");
  assertEqual(describeClaimFailure({ claimed: true, failure: "not-owner" }).includes("データを復旧する"), true, "[v454 ui3] 受け付け後の想定外の失敗：同じコードか管理者への依頼を案内");
  assertEqual(describeClaimFailure({ claimed: true, failure: "after-write" }).includes("データはこの端末に入りました"), true, "[v454 ui3] 書いたあとの失敗：データは入っていると伝える（前のままと言わない）");
}

const P = "equalLoveIntroQuiz.";
function holdStore({ nowValue = J({ mostOshiMemberId: "m2" }) } = {}) {
  return fakeStorage({
    [`${P}oshiMembers`]: nowValue,
    [`${P}identityMergeHold`]: J({
      schemaVersion: 1,
      holds: [
        { id: "transfer.1", savedAt: 1, kind: TRANSFER_HOLD_KIND, items: [{ key: "oshiMembers", previous: J({ mostOshiMemberId: "m1" }), current: J({ mostOshiMemberId: "m2" }) }] },
        { id: "p.2", savedAt: 2, kind: "backup-merge", items: [{ key: "weakSongStats", previous: "{}", current: "{}", reason: "not-mergeable" }] },
      ],
    }),
  });
}

function testHolds() {
  const st = holdStore();
  assertEqual(readHolds(st, P).length, 2, "[v454 ui3] 控え：端末の中だけで一覧を読む（クラウドを読まない）");
  const view = describeHolds(readHolds(st, P), st, P);
  assertEqual([view[0].items[0].canSwap, view[1].items[0].canSwap], [true, false], "[v454 ui3] 控え：戻せるのは引き継ぎの控えだけ（整理の控えは見るだけ）");
  const r1 = swapTransferHoldItem(st, P, "transfer.1", "oshiMembers", { now: 5 });
  assertEqual([r1.ok, JSON.parse(st.getItem(`${P}oshiMembers`)).mostOshiMemberId], [true, "m1"], "[v454 ui3] 控え：この端末の前の値に戻す");
  const after = readHolds(st, P)[0].items[0];
  assertEqual([JSON.parse(after.previous).mostOshiMemberId, typeof after.restoredAt], ["m2", "number"], "[v454 ui3] 控え：入れ替えた値（引き継いだ値）は控えに残る＝消える値が無い");
  assertEqual(readHolds(st, P)[1].id, "p.2", "[v454 ui3] 控え：ほかの控えには触れない");
  const r2 = swapTransferHoldItem(st, P, "transfer.1", "oshiMembers", { now: 6 });
  assertEqual([r2.ok, JSON.parse(st.getItem(`${P}oshiMembers`)).mostOshiMemberId, readHolds(st, P)[0].items[0].restoredAt], [true, "m2", undefined], "[v454 ui3] 控え：もう一度押すと引き継いだ値へ戻る");
  // 引き継いだあとに値が変わっていたら戻さない（今の値を守る）
  const changed = holdStore({ nowValue: J({ mostOshiMemberId: "m9" }) });
  const r3 = swapTransferHoldItem(changed, P, "transfer.1", "oshiMembers");
  assertEqual([r3.ok, JSON.parse(changed.getItem(`${P}oshiMembers`)).mostOshiMemberId], [false, "m9"], "[v454 ui3] 控え：その後に変わった値は上書きしない");
  // 書けなかったら両方とも元のまま
  const broken = holdStore();
  const origSet = broken.setItem;
  broken.setItem = (k, v) => {
    if (k.endsWith("identityMergeHold")) throw new Error("quota");
    origSet(k, v);
  };
  const beforeHold = broken.getItem(`${P}identityMergeHold`);
  const r4 = swapTransferHoldItem(broken, P, "transfer.1", "oshiMembers");
  broken.setItem = origSet;
  assertEqual([r4.ok, JSON.parse(broken.getItem(`${P}oshiMembers`)).mostOshiMemberId, broken.getItem(`${P}identityMergeHold`) === beforeHold], [false, "m2", true], "[v454 ui3] 控え：途中で書けなければ値も控えも元のまま");
  assertEqual(readHolds(fakeStorage({ [`${P}identityMergeHold`]: "{壊れ" }), P), [], "[v454 ui3] 控え：壊れた控えは空として読む（落ちない）");
}

function testPanelDom() {
  if (typeof document === "undefined") return;
  const box = document.createElement("div");
  box.id = "t-v454-confirm";
  document.body.appendChild(box);
  try {
    const calls = [];
    let clock = 0;
    const summary = summarizeEntries({ achievements: J({ schemaVersion: 1, unlockedAchievementIds: ["a"], unlockedAtById: {} }), "highScore.5.all": "4" });
    const open = () => showTransferConfirm(box, { summary, onConfirm: (m) => calls.push(m), onCancel: () => calls.push("cancel"), now: () => clock });
    open();
    assertEqual(box.querySelectorAll(".transfer-confirm-choice-button").length, 3, "[v454 ui3] 画面：選び方はボタン3つ");
    assertEqual(box.querySelectorAll(".transfer-confirm-count").length, 2, "[v454 ui3] 画面：この端末の記録の数の札");
    assertEqual([!!box.querySelector("details.transfer-confirm-details"), box.querySelector("details.transfer-confirm-details").open], [true, false], "[v454 ui3] 画面：細かい決まりは閉じた折りたたみ");
    assertEqual(box.querySelector(".transfer-confirm-notices").closest("details"), null, "[v454 ui3] 画面：大事な注意は折りたたみの外（見える位置）");
    assertEqual(document.activeElement === box.querySelector(".transfer-confirm-merge"), true, "[v454 ui3] 画面：最初のフォーカスは「両方の記録を残す」");
    // 置き換え：1回目は2段目を出すだけ。すぐの二度押しでは進まない
    box.querySelector(".transfer-confirm-replace").click();
    assertEqual([calls.length, box.querySelector(".transfer-confirm-replace-box").hidden, box.querySelector(".transfer-confirm-choices").hidden], [0, false, true], "[v454 ui3] 画面：置き換えは押しても進まず、2段目の確認を出す");
    assertEqual(document.activeElement === box.querySelector(".transfer-confirm-replace-back"), true, "[v454 ui3] 画面：2段目の最初のフォーカスは［戻る（選び直す）］");
    clock += REPLACE_CONFIRM_GUARD_MS - 100;
    box.querySelector(".transfer-confirm-replace-yes").click();
    assertEqual(calls.length, 0, "[v454 ui3] 画面：2段目を出した直後の二度押しでは置き換えない");
    box.querySelector(".transfer-confirm-replace-back").click();
    assertEqual([box.querySelector(".transfer-confirm-replace-box").hidden, box.querySelector(".transfer-confirm-choices").hidden, calls.length], [true, false, 0], "[v454 ui3] 画面：［戻る］で選び直せる（何も起きない）");
    box.querySelector(".transfer-confirm-replace").click();
    clock += REPLACE_CONFIRM_GUARD_MS + 1;
    box.querySelector(".transfer-confirm-replace-yes").click();
    assertEqual([calls[0], box.hidden], ["replace", true], "[v454 ui3] 画面：2段目で確かめたときだけ置き換える");
    open();
    box.querySelector(".transfer-confirm-merge").click();
    assertEqual(calls[1], "merge", "[v454 ui3] 画面：両方の記録を残す（1回で進む）");
    open();
    box.querySelector(".transfer-confirm-cancel").click();
    assertEqual([calls[2], box.hidden, box.childElementCount], ["cancel", true, 0], "[v454 ui3] 画面：キャンセルは何もしないで閉じる");

    // 控えの画面
    const st = holdStore();
    const holdBox = document.createElement("div");
    document.body.appendChild(holdBox);
    let changed = 0;
    const n = renderTransferHoldViewer(holdBox, { storage: st, getStoragePrefix: () => P, onChanged: () => (changed += 1) });
    assertEqual([n, holdBox.hidden, holdBox.querySelectorAll(".transfer-hold-swap").length], [2, false, 1], "[v454 ui3] 控えの画面：2件を出し、戻すボタンは引き継ぎの控えだけ");
    holdBox.querySelector(".transfer-hold-swap").click();
    assertEqual([changed, JSON.parse(st.getItem(`${P}oshiMembers`)).mostOshiMemberId, holdBox.querySelector(".transfer-hold-swap").textContent], [1, "m1", "引き継いだ値に戻す"], "[v454 ui3] 控えの画面：戻すと値が入れ替わり、ボタンは逆向きになる");
    const empty = document.createElement("div");
    assertEqual([renderTransferHoldViewer(empty, { storage: fakeStorage(), getStoragePrefix: () => P }), empty.hidden], [0, true], "[v454 ui3] 控えの画面：控えが無ければ出さない");
    holdBox.remove();
  } finally {
    box.remove();
  }
}

// §11［戻る］が2つ：浮く札は、画面の［戻る］そのものが見える・隠れるの変化（IntersectionObserver）でも決め直す
async function testFloatingBackWatch() {
  if (typeof document === "undefined" || typeof fetch !== "function") return;
  const src = await (await fetch("./js/floatingBack.js", { cache: "no-store" })).text();
  const update = src.slice(src.indexOf("export function updateFloatingBack"), src.indexOf("function scheduleUpdate"));
  assertEqual(/new IntersectionObserver\(\(\) => scheduleUpdate\(\)\)/.test(src), true, "[v454 ui3] 戻る：画面の［戻る］の見え隠れを IntersectionObserver で見張る");
  assertEqual(update.includes("watchControl(control)"), true, "[v454 ui3] 戻る：決め直すたびに、今の画面の［戻る］を見張る対象にする");
  assertEqual(/state\.intersection\.unobserve\(state\.watched\)/.test(src), true, "[v454 ui3] 戻る：前の画面の［戻る］の見張りは外す");
}

export async function runTransferUiV454Tests() {
  testShortText();
  testClaimFailure();
  testHolds();
  testPanelDom();
  await testFloatingBackWatch();
}

// node で直接動かしたとき
if (typeof process !== "undefined" && process.argv?.[1]?.endsWith("transferUiV454.test.js")) {
  runTransferUiV454Tests().then(() => console.log("transferUiV454: done"));
}

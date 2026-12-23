// 確認待ちの Issue に、1件ごとの「反映先」と「判断の行」を添える（2026-12-23 v461 auto10 新設）。
//
// 【なぜ】今までの一覧の Issue は、1件ごとに題・日付・出典だけで、
//   ・図鑑のどのファイルに入れると、どの画面まで出るのか（ほかに直す所があるのか）
//   ・decisions.json に写す1行（印の写し間違いが起きやすい）
//   を、人が毎回ほかの資料で調べて組み立てていた。1回の Issue を見るだけで判断して、1行を貼れば終わるようにする。
// 【決まり】
//   ・公式の題（とくに YouTube の題）はここでは書かない。印（key）・ファイル名・機能の名前だけ。
//   ・点検（check:…）は、データを直すと次の日に自動で片づくので、判断の行は付けない。
//   ・判断の行の state は、いちばん多い使い方の registered を入れる。入れないときの書き換え先を添える。
//   ・decidedOn は Issue を書いた日（一覧の Issue は中身が変わった日だけ書き直すので、判断する日より前のことがある）。
//     前の日付のまま貼っても、その後に公式の内容が変われば「確かめ直し」に戻る側に働く（reviewQueueCore の acknowledged）ので安全。
import { propagationKindForQueueItem, describeReflectTargets } from "../../tools/data-check/propagationMap.mjs";

const japanDate = (now) => new Date(now.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10);

// decisions.json の decisions にそのまま貼れる1行（js/autoUpdateStatusPanel.js の decisionLineFor と同じ形）
export function decisionLineForIssue(key, state = "registered", now = new Date()) {
  return `{ "key": ${JSON.stringify(key)}, "state": ${JSON.stringify(state)}, "decidedOn": "${japanDate(now)}" },`;
}

// 1件ぶんの追加の行（字下げつき）。無ければ空の配列
export function reviewHintLines(item, { now = new Date() } = {}) {
  if (!item || typeof item.key !== "string" || item.kind === "check") return [];
  const lines = [];
  const kindId = propagationKindForQueueItem(item);
  const targets = kindId ? describeReflectTargets(kindId) : "";
  if (targets) lines.push(`  反映先：${targets}`);
  lines.push(`  判断の行：\`${decisionLineForIssue(item.key, "registered", now)}\`（入れないなら state を verified・on-hold・rejected に）`);
  return lines;
}

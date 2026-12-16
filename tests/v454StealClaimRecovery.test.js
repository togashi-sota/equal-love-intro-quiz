// v454 rules3係（2026-12-16）：早押しで「回答は届いていたのに応答の前に通信が切れた」ときの勝ち負けの読み直し。
// 不具合：再接続すると SDK が同じ書き込みを送り直し、2回目が拒否される。
//   ・回答の段階で起きると already-answered で終わり、claim が送られず、いちばん早く正解した人が勝者になれなかった。
//   ・claim の段階で起きると「勝者あり」で拒否され、勝者が自分なのに「負け（lost-race）」と表示していた。
// 再現：エミュレーター（v454\rules3\emu\steal-b-flow.mjs の「送った直後に切断→再接続」）。今の公開版の js で 30 回中数回起きる。
// Rules に依存しない（今の Rules v2.2 の2段階でも、方式 b でも同じ）。
import { assertEqual } from "./test-utils.js";
import { decideStealClaimRecovery, STEAL_CLAIM_OUTCOME } from "../js/lyricsQuizBattleFirebasePayloads.js";

export function runV454StealClaimRecoveryTests() {
  const answer = { selectedSongId: "song-001", hintLevel: 1, submittedAt: 1 };
  assertEqual(decideStealClaimRecovery({ savedAnswer: answer, winner: { uid: "U", submittedAt: 2 }, uid: "U", selectedSongId: "song-001" }),
    { outcome: STEAL_CLAIM_OUTCOME.WON }, "勝者が自分なら won（届いていた claim を負けと言わない）");
  assertEqual(decideStealClaimRecovery({ savedAnswer: answer, winner: { uid: "X", submittedAt: 2 }, uid: "U", selectedSongId: "song-001" }),
    { outcome: STEAL_CLAIM_OUTCOME.LOST_RACE }, "勝者が別の人なら lost-race（回答は保存済み）");
  assertEqual(decideStealClaimRecovery({ savedAnswer: answer, winner: null, uid: "U", selectedSongId: "song-001" }),
    { claimable: true }, "回答は保存済み・勝者なしなら claim を送ってよい");
  assertEqual(decideStealClaimRecovery({ savedAnswer: { ...answer, selectedSongId: "song-002" }, winner: null, uid: "U", selectedSongId: "song-001" }),
    null, "保存されている回答が別の曲なら判断しない（別の曲の回答で勝者を名乗らない）");
  assertEqual(decideStealClaimRecovery({ savedAnswer: null, winner: { uid: "U" }, uid: "U", selectedSongId: "song-001" }),
    null, "自分の回答が無いなら判断しない");
  assertEqual(decideStealClaimRecovery({ savedAnswer: "壊れた値", winner: null, uid: "U", selectedSongId: "song-001" }),
    null, "回答の形が壊れていても例外にしない");
}

async function fetchSource(path) {
  const response = await fetch(path);
  return response.text();
}
export async function runV454StealClaimRecoveryWiringTests(readSource = fetchSource) {
  const src = await readSource("js/lyricsQuizBattleFirebase.js");
  const start = src.indexOf("export async function submitLyricsQuizAnswerWithStealClaim");
  const body = src.slice(start, src.indexOf("\n}\n", start));
  const stage1 = body.indexOf("const answerResult = await submitLyricsQuizAnswer(");
  const recovery = body.indexOf("readOwnStealClaimState(", stage1);
  const stage2 = body.indexOf("questionClaims/${questionIndex}/winner`)", recovery);
  assertEqual([stage1 > 0, recovery > stage1, stage2 > recovery], [true, true, true],
    "回答の段階で already-answered のとき、サーバーを読み直してから claim（ステージ2）へ進む");
  assertEqual(/winnerSnapshot\.val\(\)\?\.uid === uid\) return \{ ok: true, outcome: STEAL_CLAIM_OUTCOME\.WON \}/.test(body), true,
    "claim が拒否されたとき、勝者が自分なら won を返す");
  assertEqual(/ALREADY_ANSWERED\) return answerResult/.test(body), true, "不正解（claim しない）の already-answered は今までどおり");
}

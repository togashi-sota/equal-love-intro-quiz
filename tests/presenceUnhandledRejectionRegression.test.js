// プレゼンス（接続状態）管理の書き込みに.catch()が付いているかの回帰防止テスト
// （2026-09-06、長時間耐久検証PHASE Lの防御的ソース監査で発見）。
//
// 【発見された不具合】js/onlineBattle.jsのstartPresenceTracking()内の
// onDisconnect(...).set(false)・set(entityConnectedRef, true)、および
// handlePresenceVisibilityChange()内のset(entityConnectedRef, ...)の3箇所が、
// .catch()の無いfire-and-forgetな書き込みになっていた。書き込みが失敗すると
// 未処理のPromise rejectionとなり、接続状態（connected）フラグが直らないまま
// エラーにも気付けない状態だった。この関数のヘッダーコメント自体が「スマホを
// バックグラウンドに回して戻ってくると『切断中』の表示が直らない」不具合の調査記録を
// 残しているのに、その修正時にこの3箇所だけ.catch()が付け忘れられていた
// （joinRoom等、ファイル内の他のFirebase書き込みは全て.catch()で保護されている）。
//
// 【なぜソーステキストの構造チェックなのか】js/onlineBattle.jsはFirebase接続を
// 直接張るため、tests.htmlへ安全にimportできない
// （tests/inviteFullRoomRegression.test.js等と同じ理由）。
import { assertEqual } from "./test-utils.js";

export async function runPresenceUnhandledRejectionRegressionTests() {
  const response = await fetch("js/onlineBattle.js");
  const source = await response.text();
  assertEqual(source.length > 500, true, "js/onlineBattle.jsのソースを取得できた（前提条件）");

  // 【2026-12-16 v453 online2係】3箇所の書き込みは、確認つきの関数 writeOwnConnectedIfStillMember() の中へ移した
  // （自分の記録がまだルームにあるときだけ書く。キックされた後の「幽霊の参加者」を作らないため）。
  // 再接続（startPresenceTracking）と表示の切り替え（handlePresenceVisibilityChange）は、この関数を呼ぶだけ。
  {
    const fnStart = source.indexOf("async function writeOwnConnectedIfStillMember(");
    assertEqual(fnStart !== -1, true, "writeOwnConnectedIfStillMember()が存在する（前提条件）");
    const fnBody = source.slice(fnStart, source.indexOf("export function forgetRemovedRoomPresence", fnStart));

    assertEqual(
      fnBody.includes("onDisconnect(entityConnectedRef)") && /\.set\(false\)\s*\.catch\(/.test(fnBody),
      true,
      "onDisconnect(entityConnectedRef).set(false)に.catch()が付いている（未処理のPromise rejection防止）"
    );
    assertEqual(
      /set\(entityConnectedRef,\s*value\)\s*\.catch\(/.test(fnBody),
      true,
      "set(entityConnectedRef, value)に.catch()が付いている（未処理のPromise rejection防止）"
    );
    assertEqual(
      /try \{\s*snapshot = await get\(entityConnectedRef\);\s*\} catch/.test(fnBody),
      true,
      "書く前の確認（get）の失敗も捕まえている（未処理のPromise rejection防止）"
    );
  }
  {
    const trackStart = source.indexOf("function startPresenceTracking(roomId, uid, kind = \"players\") {");
    const visStart = source.indexOf("function handlePresenceVisibilityChange() {");
    assertEqual(trackStart !== -1 && visStart !== -1, true, "startPresenceTracking()・handlePresenceVisibilityChange()が存在する（前提条件）");
    assertEqual(
      [source.slice(trackStart, trackStart + 1200).includes("writeOwnConnectedIfStillMember("), source.slice(visStart, visStart + 600).includes("writeOwnConnectedIfStillMember(")],
      [true, true],
      "再接続・表示の切り替えの両方が、確認つきの関数を通して書く"
    );
  }
}

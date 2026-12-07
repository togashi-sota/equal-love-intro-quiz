// 【2026-12-07 v442 ux-review3】第三者 UX レビューの直し（C:\EqualLove-ai-lab\v442\ux-review3\ISSUES.md）のテスト
// ・U-03：クイズの結果で「平均回答時間」が2つ違う値で並ぶ → 正解した問題だけの方を「正解した問題の平均回答時間」と書く
// ・U-02：称号一覧のモーダルで3〜4列が狭く、称号の名前が3行に割れる → モーダルの中は2列
// ・U-04：音源・歌詞はあるがコール表が0曲の端末で、全曲に「代表的なコールなし」と出る → データが無いことと入れ方を出す
// ・U-13〜16：言葉のずれ（歌詞検索の案内・連続再生の案内）、フレンドの公開の切り替えが小さい、オンライン対戦の表示名の欄に説明が無い
// ・U-01：通信できない（匿名ログインが終わらない）とき、ランキング・フレンドが空白のまま止まらず、
//         オンライン対戦の［ルームを作る］［参加する］が押せないまま止まらない（約10秒で案内に変わる）
import { resolveWithin, NETWORK_WAIT_TIMEOUT_MS } from "../js/asyncTimeout.js";
import { assertEqual } from "./test-utils.js";

async function source(path) {
  return (await fetch(path)).text();
}

export async function runUxReview3V442Tests() {
  console.log("--- v442 ux-review3 U-01：通信できないときに止まらない ---");
  // resolveWithin：間に合えばその値、間に合わなければ代わりの値。失敗はそのまま失敗。
  assertEqual(await resolveWithin(Promise.resolve("ok"), 50, "late"), "ok", "間に合えば元の結果を返す");
  assertEqual(await resolveWithin(new Promise(() => {}), 20, "late"), "late", "終わらない処理は決めた時間で代わりの値を返す");
  assertEqual(await resolveWithin("plain", 20, "late"), "plain", "Promise でない値もそのまま返す");
  let rejected = false;
  try {
    await resolveWithin(Promise.reject(new Error("x")), 50, "late");
  } catch {
    rejected = true;
  }
  assertEqual(rejected, true, "失敗（reject）は代わりの値にせず、そのまま失敗を返す");
  assertEqual(NETWORK_WAIT_TIMEOUT_MS >= 5000 && NETWORK_WAIT_TIMEOUT_MS <= 15000, true, "待ち時間は5〜15秒（普通の遅れより長く、止まったと感じる前）");

  // 画面の入口が authReady を直に待たない（待ち時間つきの waitForAuthReady を使う）
  const firebaseClient = await source("js/firebaseClient.js");
  assertEqual(/export function waitForAuthReady\(/.test(firebaseClient), true, "firebaseClient に waitForAuthReady がある");
  const onlineBattle = await source("js/onlineBattle.js");
  for (const fn of ["createRoom", "joinRoom", "spectateRoom"]) {
    const body = onlineBattle.slice(onlineBattle.indexOf(`export async function ${fn}(`)).slice(0, 600);
    assertEqual(/waitForAuthReady\(\)/.test(body) && !/^\s*await authReady;/m.test(body.split("\n").slice(1, 4).join("\n")), true, `${fn} はログインを待ち続けない`);
  }
  const leaderboardSync = await source("js/timeAttackLeaderboardSync.js");
  const top10 = leaderboardSync.slice(leaderboardSync.indexOf("export async function fetchTimeAttackLeaderboardTop10("), leaderboardSync.indexOf("function buildBackfillFlagKey"));
  assertEqual(/waitForAuthReady\(\)/.test(top10) && /resolveWithin\(/.test(top10), true, "ランキングの取得は時間を決めて待つ");
  const profileSync = await source("js/publicProfileSync.js");
  const fetchAll = profileSync.slice(profileSync.indexOf("export async function fetchAllPublicProfiles("));
  assertEqual(/waitForAuthReady\(\)/.test(fetchAll.slice(0, 800)), true, "フレンド一覧の取得は時間を決めて待つ");

  // ランキング：切り替えのボタンと一覧を、管理者の確認より先に描く
  const leaderboardScreen = await source("js/timeAttackLeaderboardScreen.js");
  const show = leaderboardScreen.slice(leaderboardScreen.indexOf("export async function showTimeAttackLeaderboard("));
  assertEqual(show.indexOf("renderTabs();") < show.indexOf("refreshAdminState()") && !/await refreshAdminState\(\)/.test(show.slice(0, 1500)), true, "ランキング：管理者の確認を待たずに切り替えと一覧を出す");
  // フレンド：一覧を、自分のIDの確認より先に描き始める
  const fanScreen = await source("js/fanProfilesScreen.js");
  const render = fanScreen.slice(fanScreen.indexOf("export async function renderFanProfilesScreen("));
  assertEqual(render.indexOf("renderProfileList();") < render.indexOf("await uidReady"), true, "フレンド：IDの確認を待たずに一覧（読み込み中）を出す");

  // 案内の文は「何をすればよいか」まで書く
  const html = await source("index.html");
  assertEqual(/id="time-attack-leaderboard-offline"[^>]*>ランキングを読み込めませんでした。電波の良い場所で、もう一度開いてください。</.test(html), true, "ランキング：読み込めないときの案内");
  const onlineScreen = await source("js/onlineBattleScreen.js");
  assertEqual(/ルームを作っています…/.test(onlineScreen) && /参加しています…/.test(onlineScreen), true, "オンライン対戦：待っている間はボタンの文字で知らせる");

  console.log("--- v442 ux-review3 U-03：平均回答時間の2つを区別する ---");
  const main = await source("js/main.js");
  assertEqual((main.match(/averageResponseTimeDisplayElement\.textContent = `平均回答時間 /g) ?? []).length, 0, "正解だけの平均を、ただの「平均回答時間」と書かない");
  assertEqual((main.match(/正解した問題の平均回答時間 \$\{/g) ?? []).length, 2, "イントロ・アウトロの結果で「正解した問題の平均回答時間」と書く");

  console.log("--- v442 ux-review3 U-02：称号一覧は2列 ---");
  const css = await source("css/style.css");
  assertEqual(/#title-list-modal \.growth-series-row \{\s*grid-template-columns: repeat\(2, 1fr\);/.test(css), true, "称号一覧のモーダルの中は2列");
  assertEqual(/#title-list-modal \.growth-badge-guidance \{\s*white-space: nowrap;/.test(css), true, "「まずはここから」の札は1行");

  console.log("--- v442 ux-review3 U-04：コール表のデータが無いときの一覧 ---");
  const liveCall = await source("js/liveCallScreen.js");
  assertEqual(/else if \(sheetIds\.size === 0\) showDataImportPrompt\(count, \{ id: "lc-data-prompt"/.test(liveCall), true, "コール表が0曲なら、データを入れる案内を出す（音源・歌詞があっても）");
  assertEqual(liveCall.includes('sheetIds.size === 0 ? "コール表のデータなし" : "代表的なコールなし"'), true, "コール表が0曲のときの札は「コール表のデータなし」、ほかは今までどおり「代表的なコールなし」");

  console.log("--- v442 ux-review3 U-13〜16：小さな直し ---");
  assertEqual(html.includes("下の［データ管理を開く］から歌詞データを読み込むと") && !html.includes("ホーム下部の「データ管理（音源・歌詞の読み込み）」"), true, "歌詞検索：案内の文が、すぐ下のボタンの名前と同じ");
  const continuous = await source("js/continuousPlayScreen.js");
  assertEqual(continuous.includes("再生設定で再生元を選んで、［この内容で再生］を押してください") && !continuous.includes("再生設定を開いて、再生元を選んでください"), true, "連続再生：設定が開いていても合う案内");
  assertEqual(/#fan-profiles-sharing-toggle \{[^}]*min-height: 40px;/.test(css), true, "フレンド：公開の切り替えは押せる大きさ（高さ40px以上）");
  for (const id of ["online-battle-create-name-input", "online-battle-join-name-input"]) {
    assertEqual(new RegExp(`id="${id}"[^>]*placeholder="対戦相手に見える名前（例：みーこ）"[^>]*aria-label="あなたの表示名"`).test(html), true, `オンライン対戦：表示名の欄に例と名前（${id}）`);
  }
}

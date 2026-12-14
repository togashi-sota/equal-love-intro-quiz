// 【2026-12-14 v448 appguide 新設】質問AI：アプリの使い方の答えを、実際の画面（index.html のボタンの名前・行き先）と照らして直したところのテスト。
// 1) 画面と違っていた案内の文・ボタンの名前（ホームのボタンの名前と合わせた：今週の予定・最新情報・ライブ履歴・セトリ・はじめてのライブ・実績・効果音設定・お知らせ）
//    → 答えに出す［名前］が、index.html にあることを確かめる（画面の名前を変えたら、ここが落ちる → 案内も直す）
// 2) 利用者の言い方（ひらがな・話し言葉・「〜できない」「〜どこ？」「〜こわれた」）で、正しい使い方の答えになる
// 3) 無い機能（倍速・メンバーへのメッセージ）は「ありません」と答え、使えるとは言わない
// 4) 答えのボタンが、聞かれたことの画面を開く（引き継ぎコード・データが消えた → 機種変更・データ引き継ぎ）
import { QA_APP_GUIDE_BY_ID, answerAppGuideEntry } from "../js/qaAppGuide.js";
import { QA_FEATURE_FACTS } from "../js/data/qaFeatureIndex.js";
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import { assertEqual } from "./test-utils.js";

async function fetchText(path) {
  const response = await fetch(path, { cache: "no-store" });
  return response.ok ? response.text() : null;
}
const ask = (q) => answerQuestion(q, { today: "2026-12-14", conversation: createQaConversation() });
const idOf = (a) => a.featureFactId ?? a.appGuideId ?? null;

export async function runQaAppGuideV448Tests() {
  const html = await fetchText("./index.html");

  // 1) ホームのボタンの名前と同じ名前で案内する
  const homeNames = [
    ["calendar", "今週の予定"],
    ["news", "最新情報"],
    ["live-hub", "ライブ履歴・セトリ"],
    ["sound", "詳細設定"],
    ["updates", "お知らせ"],
  ];
  for (const [id, label] of homeNames) {
    const entry = QA_APP_GUIDE_BY_ID.get(id);
    assertEqual(String(entry?.can ?? "").includes(`［${label}］`), true, `v448 appguide：${id} の案内はホームのボタン［${label}］の名前で言う`);
    assertEqual(Boolean(html?.includes(`>${label}<`) || html?.includes(`<b>${label}</b>`) || html?.includes(`${label}</span>`) || html?.includes(`${label}</button>`)), true, `v448 appguide：［${label}］が index.html の画面にある`);
  }
  // 画面に無い名前を案内しない（前は［サウンド設定］［＝LOVEカレンダー］［ライブ］とだけ言っていた）
  assertEqual(QA_APP_GUIDE_BY_ID.get("sound").can.includes("［サウンド設定］"), false, "v448 appguide：［サウンド設定］というボタンは無いので言わない");
  assertEqual(Boolean(html?.includes("サウンド設定")), false, "v448 appguide：index.html に「サウンド設定」の文字が無い（できたらこのテストと案内を見直す）");
  assertEqual(html?.includes('<h2 id="sfx-settings-modal-title">効果音設定</h2>'), true, "v448 appguide：［詳細設定］で開くのは「効果音設定」");
  // ボタンの名前（開く）も、ホームの名前に合わせる
  const labels = [
    ["sound", "効果音設定を開く"],
    ["live-hub", "ライブ履歴・セトリを開く"],
    ["live-guide", "はじめてのライブを開く"],
    ["achievements", "実績（称号）を開く"],
    ["battle", "オンライン対戦を開く"],
  ];
  for (const [id, label] of labels) {
    const answer = answerAppGuideEntry(id);
    assertEqual(answer?.actions?.[0]?.label, label, `v448 appguide：${id} の開くボタンは「${label}」`);
  }
  // プレイ履歴の場所：ホームの「イントロクイズ」のすぐ下（前は「ゲームで遊ぶの［📊 プレイ履歴］」）
  const historyRule = QA_FEATURE_FACTS.find((fact) => fact.id === "history-rule");
  assertEqual(historyRule.where.includes("イントロクイズ") && !historyRule.a.includes("📊"), true, "v448 appguide：プレイ履歴の場所はホームのイントロクイズのすぐ下");
  assertEqual(/class="home-intro-link" type="button" data-home-action="history">[\s\S]{0,300}?<span>プレイ履歴<\/span>/.test(html ?? ""), true, "v448 appguide：ホームのイントロクイズの下に［プレイ履歴］がある");
  // タイムアタックの出題タイプは［詳細設定］の中
  const taType = QA_FEATURE_FACTS.find((fact) => fact.id === "ta-type");
  assertEqual(taType.a.includes("［詳細設定］"), true, "v448 appguide：タイムアタックの出題タイプは［詳細設定］の中と言う");
  assertEqual(/<summary><span class="quiz-setup-details-title">詳細設定<\/span>[\s\S]{0,600}<legend>出題タイプ<\/legend>/.test(html ?? ""), true, "v448 appguide：index.html でも出題タイプは［詳細設定］の中");

  // 2) 利用者の言い方 → 正しい使い方の答え
  const cases = [
    ["いんとろくいずの問題の数かえたい", "intro-settings"],
    ["全曲から出題したいんだけどどこで選ぶ？", "intro-settings"],
    ["クイズの始め方がわからない", "intro-quiz"],
    ["1秒だけ聞いて当てるやつどこ", "instant"],
    ["タイムアタックで間違えたらどうなるの", "ta-rule"],
    ["歌詞くいずのヒント増やせる？", "lyrics-quiz-rule"],
    ["自分で好きな曲えらんでクイズつくれる？", "original-quiz"],
    ["問題をつくるって何曲えらべばいいの", "original-rule"],
    ["1台で対戦は何人まで", "party-rule"],
    ["ランキングに自分がのらない", "ranking-rule"],
    ["しょうごうのもらい方", "achievements"],
    ["前にあそんだ結果みたい", "history"],
    ["曲ちゃんと入ってるか確認したい", "data-status"],
    ["引き継ぎコードっていつまで使える？", "transfer-code"],
    ["前のスマホこわれた", "backup-restore"],
    ["写真もひきつぎできる？", "photo-backup"],
    ["曲をシャッフルで聴きたい", "listen-repeat"],
    ["聖地の行きたいリストどこ", "seichi-wish"],
    ["最新情報ってどこで見るの", "news"],
    ["アプリのお知らせどこ", "updates"],
  ];
  for (const [q, id] of cases) {
    const a = ask(q);
    assertEqual(`${a.status}:${idOf(a)}`, `answer:${id}`, `v448 appguide：「${q}」→ ${id}`);
  }
  // 中身：オンライン対戦のルームコードは［ルームに参加する］で入れる・人数は10人まで
  const room = ask("ルームコードどこに入れるの");
  assertEqual(room.text.includes("［ルームに参加する］") && room.text.includes("ルームコード（6文字）") && room.text.includes("10人"), true, "v448 appguide：ルームコードを入れる所を言う");
  // 中身：引き継ぎコードは24時間・新しい端末で［コードを送信する］
  const code = ask("引き継ぎコードっていつまで使える？");
  assertEqual(code.text.includes("24時間") && code.text.includes("［コードを送信する］"), true, "v448 appguide：引き継ぎコードは24時間・［コードを送信する］");
  assertEqual(html?.includes(">コードを送信する</button>") && html?.includes(">引き継ぎコードを発行する</button>"), true, "v448 appguide：引き継ぎコードのボタンの名前が画面にある");
  // 中身：聖地の行きたい場所は［マイ巡礼］の「行きたい場所」
  assertEqual(ask("聖地の行きたいリストどこ").text.includes("［マイ巡礼］の「行きたい場所」"), true, "v448 appguide：行きたい場所はマイ巡礼で見られる");

  // 3) 無い機能は「ありません」
  for (const [q, id] of [["イントロクイズを2倍速にできる？", "intro-no-speed"], ["メンバーにメッセージ送りたい", "member-message"]]) {
    const a = ask(q);
    assertEqual(`${idOf(a)}:${/ありません/.test(a.text)}`, `${id}:true`, `v448 appguide：「${q}」は無い機能と答える`);
  }
  // 「メンバーからのメッセージ」（データの質問）には、無い機能の答えを出さない
  assertEqual(ask("メンバーからのメッセージ動画ってある？").featureFactId === "member-message", false, "v448 appguide：メンバーからのメッセージは、送る機能の話ではない");
  // 分からない言い直しの質問は、無理に答えない（誤った案内をしない）
  const unclear = ask("ダークモードにしたい");
  assertEqual(unclear.status === "answer" && /appGuide/.test(unclear.intent ?? "") && !/ありません/.test(unclear.text), false, "v448 appguide：無い機能（ダークモード）を使えると案内しない");

  // 4) ボタンの行き先：引き継ぎコード・データが消えた・前の端末が壊れた → 機種変更・データ引き継ぎ（写真のバックアップではない）
  for (const q of ["引き継ぎコードっていつまで使える？", "データぜんぶ消えた", "前のスマホこわれた"]) {
    const a = ask(q);
    assertEqual(a.actions?.[0]?.params?.featureId, "transfer", `v448 appguide：「${q}」のボタンは機種変更・データ引き継ぎ`);
  }
  // 効果音を小さく → 効果音設定（［設定］→［詳細設定］）
  const sound = ask("効果音うるさいから小さくしたい");
  assertEqual(sound.text.includes("［設定］→［詳細設定］") && sound.actions?.[0]?.label === "効果音設定を開く", true, "v448 appguide：効果音の音量は［設定］→［詳細設定］");

  // 5) 聞かれたことを、画面に出る最初の文（leadSentences）の中で答える（残りは［詳しく見る］に入って見えにくい）
  const leadOf = (a) => (a.text.match(/[^。]*。/g) ?? [a.text]).slice(0, a.leadSentences ?? 1).join("");
  const best = ask("履歴を消したら自己ベストも消える？");
  assertEqual(leadOf(best).includes("［履歴をすべて削除］しても自己ベストは消えません"), true, "v448 appguide：履歴を消しても自己ベストが消えないことを、画面に出る文で答える");
  const bell = ask("アプリのお知らせどこ");
  assertEqual(bell.appGuideId === "updates" && leadOf(bell).includes("ベル［お知らせ］"), true, "v448 appguide：アプリのお知らせの場所（ベル）を、画面に出る文で答える");
}

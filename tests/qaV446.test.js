// 【2026-12-14 v446 qa2 新設】質問AI：今までの答え方が読み取れなかった質問の共通の部品（js/qaV446Ops.js）と、関連する質問の重なり（js/qaNextQuestions.js）のテスト。
// 1) 場所 → 都道府県・会場（聖地のデータ・曲順のデータの会場）。「そこ」「その球場」「それ」は前の答えの場所
// 2) 曲名の条件（入っている・で始まる・種類）＋聞きたいこと（1曲ずつ）
// 3) 前の答えの一覧への、名前を言わない聞き方（「センターは誰？」「それぞれ誰のソロ？」）
// 4) 売上の一番・誕生日が近い順
// 5) 使わない質問（聞き返すのが正しい質問・前の答えの人の日数・会話で選んだライブの「どこ」）
// 6) 関連する質問に、今の質問を読み取った文・今の答えと同じ答えになる質問を出さない
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import { readTitleCondition, readPlaceAsk, findPlacesInText, questionForItem } from "../js/qaV446Ops.js";
import { nextQuestionsFor } from "../js/qaNextQuestions.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-07";
function talk(questions) {
  const conversation = createQaConversation();
  return { answers: questions.map((question) => answerQuestion(question, { today: TODAY, conversation })), conversation };
}
const has = (answer, words) => words.every((word) => String(answer.text ?? "").includes(word));

export async function runQaV446Tests() {
  // 1) 場所
  {
    const [a] = talk(["IGアリーナって何県にあるの？"]).answers;
    assertEqual([a.status, has(a, ["愛知県"])], ["answer", true], "v446：場所の名前→都道府県（IGアリーナ→愛知県）");
    assertEqual(a.sources.some((source) => source.file === "js/data/seichiSpots.js" && source.key === "ig-arena"), true, "v446：場所の都道府県の根拠は聖地のデータの記録");
    const [b] = talk(["角島大橋ってどこの県？"]).answers;
    assertEqual([b.status, has(b, ["山口県"])], ["answer", true], "v446：「〜周辺」の付いた名前でも当たる（角島大橋→山口県）");
    const [c] = talk(["LuckyFes'25ってどこでやってた？"]).answers;
    assertEqual([c.status, has(c, ["国営ひたち海浜公園", "茨城県"])], ["answer", true], "v446：フェスの名前→会場（曲順のデータの venue）と都道府県");
    const [d] = talk(["ロッキン2026の会場ってどこだった？"]).answers;
    assertEqual([d.status, has(d, ["千葉市蘇我スポーツ公園"])], ["answer", true], "v446：略称（ロッキン）でも会場が出る");
    const pointer = talk(["8周年ツアーファイナルの横浜スタジアムで、最後に歌った曲は？", "下に出てきたほう", "ちなみにその球場って何県にあるの？"]).answers[2];
    assertEqual([pointer.status, has(pointer, ["横浜スタジアム", "神奈川県"])], ["answer", true], "v446：「その球場」は前の答えの場所（横浜スタジアム→神奈川県）");
    const it = talk(["夏名残サマーチューンのMVってどこで撮った？", "それ何県？"]).answers[1];
    assertEqual([it.status, has(it, ["千葉県"])], ["answer", true], "v446：「それ何県？」は前の答えに出た1つの場所");
    assertEqual(readPlaceAsk("そのセンターの子が始球式で投げた球団ってどこ？"), null, "v446：「球団ってどこ」は場所の質問として読まない");
    assertEqual(findPlacesInText("今日はいい天気").length, 0, "v446：場所の名前の無い文からは場所を拾わない");
  }
  // 2) 曲名の条件
  {
    assertEqual(readTitleCondition("曲名が「ラブ」で始まる曲、センターはそれぞれ誰？")?.mode, "start", "v446：「〜で始まる」を読む");
    assertEqual(readTitleCondition("タイトルに「夏」の字がある曲、センターは誰？")?.term, "夏", "v446：「〜の字がある」を読む");
    const [love] = talk(["曲名が「ラブ」で始まる曲、センターはそれぞれ誰？"]).answers;
    assertEqual([love.status, has(love, ["ラブクリエイト", "ラブロケ", "ラブソングに襲われる", "野口衣織", "大場花菜", "佐々木舞香"])], ["answer", true], "v446：「ラブ」で始まる3曲のセンターを1曲ずつ");
    const [koi] = talk(["タイトルに「恋」が入ってる表題曲って、センターは誰がやってる？"]).answers;
    assertEqual([koi.status, has(koi, ["恋人以上、好き未満", "恋、はじめました。", "佐々木舞香", "全員"]), has(koi, ["夏祭り恋慕う"])], ["answer", true, false], "v446：表題曲だけに絞ってセンター（カップリングの曲は入れない）");
    const [suki] = talk(["「好き」って入ってる曲名の曲、それぞれいつ出た？"]).answers;
    assertEqual([suki.status, has(suki, ["2022年9月28日", "2023年11月29日", "2025年2月26日"])], ["answer", true], "v446：曲名の条件＋発売日を1曲ずつ");
    const [hana] = talk(["タイトルに「花」が入ってる配信限定曲、あれって誰のソロ？"]).answers;
    assertEqual([hana.status, has(hana, ["齊藤なぎさ", "山本杏奈"])], ["answer", true], "v446：曲名の条件＋種類（配信限定）＋誰のソロ");
    const [none] = talk(["タイトルに「宇宙」が入ってる曲、センターは誰？"]).answers;
    assertEqual(none.status === "answer", false, "v446：当てはまる曲が無ければ答えを作らない");
  }
  // 3) 前の一覧の1件ずつ
  {
    const centers = talk(["タイトルに「夏」が入ってる曲は？", "センターは誰？"]).answers[1];
    assertEqual([centers.status, has(centers, ["佐々木舞香", "大場花菜"])], ["answer", true], "v446：前の曲の一覧への「センターは誰？」を1曲ずつ");
    const solo = talk(["2023年に出たユニット曲は？", "その中でソロ曲だけにすると？", "それぞれ誰のソロ？"]).answers[2];
    assertEqual([solo.status, has(solo, ["齋藤樹愛羅", "齊藤なぎさ", "山本杏奈", "諸橋沙夏"])], ["answer", true], "v446：「それぞれ誰のソロ？」");
    const works = talk(["2024年に出たシングルは？", "センターはそれぞれ誰？"]).answers[1];
    assertEqual([works.status, has(works, ["野口衣織", "佐々木舞香"])], ["answer", true], "v446：シングルの一覧は表題曲として聞く");
    assertEqual(questionForItem("「ラブロケ」", "いつ出た？"), "「ラブロケ」はいつ出た？", "v446：疑問の言葉で始まるときは「〇〇は〜」");
    assertEqual(questionForItem("「ラブロケ」", "センターは誰？"), "「ラブロケ」のセンターは誰？", "v446：名詞で始まるときは「〇〇の〜」");
  }
  // 4) 売上・誕生日
  {
    const [sales] = talk(["イコラブで一番売れたシングルってどれ"]).answers;
    assertEqual([sales.status, has(sales, ["恋、はじめました。"])], ["answer", true], "v446：一番売れたシングル（オリコンの推定累積売上の順位）");
    assertEqual(sales.sources.some((source) => source.file === "js/data/cdSales.js"), true, "v446：売上の根拠は cdSales.js");
    const [recent] = talk(["いちばん最近誕生日だった人だれ"]).answers;
    assertEqual([recent.status, recent.answerMemberId], ["answer", "yamamoto-anna"], "v446：いちばん最近誕生日だった今のメンバー（12/7 の時点で山本杏奈 11/30）");
    const [next] = talk(["誕生日がいちばん近くに控えてる現役メンバー"]).answers;
    assertEqual([next.status, next.answerMemberId], ["answer", "takamatsu-hitomi"], "v446：次に誕生日が来る今のメンバー（髙松瞳 1/19）");
  }
  // 5) 使わない質問
  {
    const [clarify] = talk(["タイトルに「お姫様」が入ってる曲、あれのセンターは誰がやってる？"]).answers;
    assertEqual(clarify.status, "candidates", "v446：「あれ」で1曲を指す質問は、今までどおり聞き返す");
    const days = talk(["髙松瞳の誕生日は？", "その人、次の誕生日まで今日から何日？"]).answers[1];
    assertEqual(days.intent === "birthdayNearest", false, "v446：前の答えの人の日数は、誕生日が近い順で答えない");
  }
  // 6) 関連する質問
  {
    const { answers, conversation } = talk(["9周年コンサートのDAY1の最後の曲は？", "じゃあDAY2は？", "その曲のセンターは？", "その人の誕生日は？", "その人がセンターの曲は？", "その中で一番新しいのは？", "そのMVの撮影地は？"]);
    const last = answers.at(-1);
    const next = nextQuestionsFor(last, conversation, { today: TODAY });
    const norm = (text) => String(text ?? "").normalize("NFKC").replace(/[\s？?]/g, "");
    assertEqual(next.some((question) => norm(question) === norm(last.effectiveQuestion)), false, "v446：関連する質問に、今の質問を読み取った文（〇〇のMVの撮影地は？）を出さない");
    assertEqual(next.length >= 1, true, "v446：ほかの関連する質問は出る");
  }
}

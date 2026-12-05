// 【2026-12-06新設・R29】質問AI：関係の表（js/qaGraph.js）と、質問を式に読んでたどる部品（js/qaFormula.js）。
//   質問はすべて開発担当が作った言い方（評価の集の問題文は入れていない）。答えの値は、テストの中でデータから作る。
import { answerQuestion, createQaConversation, parseQuestion } from "../js/qaEngine.js";
import { getQaGraph, qaGraphStats } from "../js/qaGraph.js";
import { answerByFormula, scanFormulaForTest } from "../js/qaFormula.js";
import { setQaNewsProvider } from "../js/qaNewsBridge.js";
import { setYoutubeAppearanceSnapshotForTest } from "../js/youtubeAppearanceData.js";
import { MEMBERS } from "../js/data/members.js";
import { SONGS } from "../js/data/songs.js";
import { SETLIST_PERFORMANCES } from "../js/data/setlists.js";
import { SEICHI_MV_LEDGER } from "../js/data/seichiMvLedger.js";
import { COMMERCIALS } from "../js/data/commercials.js";
import { loadSeedCalendarForQaTests } from "./qaNatural.test.js";
import { QA_FAKE_YOUTUBE, QA_FAKE_NEWS } from "./fixtures/qa/qaFakeSources.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-02";
const askOne = (question) => answerQuestion(question, { today: TODAY, conversation: createQaConversation() });
const isFormula = (answer) => String(answer.trace?.route ?? "").startsWith("formula:");
const memberId = (name) => MEMBERS.find((member) => member.name === name)?.id;
const songIdsOf = (answer) => (answer.resultSet?.items ?? []).map((item) => item.songId ?? item.id).sort();
const fmt = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${y}年${m}月${d}日`;
};

function runGraphTests() {
  const stats = qaGraphStats();
  assertEqual([stats.members, stats.songs], [MEMBERS.length, SONGS.length], "R29 関係の表：人・曲の数がデータと同じ");
  assertEqual(stats.perfs >= SETLIST_PERFORMANCES.length, true, "R29 関係の表：曲順の記録の公演が全部入る");
  const g = getQaGraph();
  // 曲⇔センターの人は両向きに同じ
  const song = SONGS.find((entry) => (entry.center ?? []).length === 1 && entry.category === "表題曲");
  const centerId = memberId(song.center[0]);
  assertEqual([g.songs.get(song.id).centerIds.includes(centerId), (g.centerSongsOf.get(centerId) ?? []).includes(song.id)], [true, true], "R29 関係の表：曲⇔センターの人");
  // 曲順のファンの資料だけの行は使わない
  const refOnly = SETLIST_PERFORMANCES.flatMap((perf) => (perf.items ?? []).filter((item) => item.referenceOnly).map((item) => ({ perf, item })));
  assertEqual(refOnly.every(({ perf, item }) => !g.perfs.get(perf.id).items.some((entry) => entry.order === item.order && entry.songId === item.songId)), true, "R29 関係の表：referenceOnly の行を使わない");
}

function runFormulaTests() {
  // 2段：曲→歌う人→（年上を選ぶ）→出身
  const queens = SONGS.find((entry) => entry.title === "Queens");
  const singers = (queens.members ?? []).map((name) => MEMBERS.find((member) => member.name === name)).sort((a, b) => a.birthday.localeCompare(b.birthday));
  const older = askOne("Queensを歌っている2人のうち年上のほうの出身県は？");
  assertEqual([isFormula(older), older.status, older.text.includes(singers[0].birthplace)], [true, "answer", true], "R29 式：曲→歌う人→年上→出身");
  assertEqual(older.details.some((line) => line.startsWith("参考：たどった記録") && line.includes(singers[0].name)), true, "R29 式：たどった記録を根拠に付ける");
  // 3段：人→センターの表題曲→一番古い→MV の公開日
  const maika = memberId("佐々木舞香");
  const oldest = SONGS.filter((entry) => entry.category === "表題曲" && (entry.center ?? []).includes("佐々木舞香")).sort((a, b) => a.releaseDate.localeCompare(b.releaseDate))[0];
  const mv = SEICHI_MV_LEDGER.find((entry) => entry.songId === oldest.id)?.publishedAt;
  const mvAnswer = askOne("佐々木舞香がセンターの表題曲で、一番古い曲のMVの公開日は？");
  assertEqual([isFormula(mvAnswer), mvAnswer.text.includes(fmt(mv))], [true, true], "R29 式：人→センター曲→一番古い→MV の公開日");
  // 条件を全部使う：年以降・表題曲・センター
  const want = SONGS.filter((entry) => entry.category === "表題曲" && (entry.center ?? []).includes("佐々木舞香") && entry.releaseDate >= "2023").map((entry) => entry.id).sort();
  const conditions = askOne("2023年以降に出た表題曲で、佐々木舞香がセンターの曲は？");
  assertEqual([isFormula(conditions), songIdsOf(conditions).join()], [true, want.join()], "R29 式：条件を全部使う");
  assertEqual(Boolean(maika), true, "R29 式：テストのメンバーがいる");
  // 組み合わせ：2つのライブの両方のセトリ（データから積を作る）
  const perfOf = (title) => SETLIST_PERFORMANCES.filter((perf) => perf.title.includes(title));
  const songsIn = (perf) => new Set(perf.items.filter((item) => item.songId && item.form !== "other" && !item.referenceOnly).map((item) => item.songId));
  const [fourth] = perfOf("4th ANNIVERSARY");
  const [fifth] = perfOf("5th ANNIVERSARY");
  const both = [...songsIn(fourth)].filter((id) => songsIn(fifth).has(id) && SONGS.some((entry) => entry.id === id)).sort();
  const bothAnswer = askOne("4周年と5周年、両方のセトリに入っている曲は？");
  assertEqual([isFormula(bothAnswer), songIdsOf(bothAnswer).join()], [true, both.join()], "R29 式：両方のセトリ（積）");
  // 組み合わせ：1つのライブの日ごと（初日にあって2日目に無い）
  const [day1, day2] = perfOf("7th ANNIVERSARY").sort((a, b) => a.date.localeCompare(b.date));
  const onlyFirst = [...songsIn(day1)].filter((id) => !songsIn(day2).has(id) && SONGS.some((entry) => entry.id === id)).sort();
  const diff = askOne("7周年の初日では歌ったのに2日目では歌わなかった曲は？");
  assertEqual([isFormula(diff), songIdsOf(diff).join()], [true, onlyFirst.join()], "R29 式：日ごとの差");
  // CM：個人で出た人（グループ名義の記録は数えない）
  const mac = [...new Set(COMMERCIALS.filter((cm) => /マクドナルド/.test(cm.brand ?? "") && !cm.isGroup).flatMap((cm) => cm.memberIds ?? []))].sort();
  const cm = askOne("マクドナルドのCMに個人で出たメンバーは？");
  assertEqual([isFormula(cm), [...(cm.answerMemberIds ?? [])].sort().join()], [true, mac.join()], "R29 式：CM に個人で出た人");
}

function runGateTests() {
  // 1段だけの質問は今のエンジンに任せる
  assertEqual(isFormula(askOne("Queensのセンターは誰？")), false, "R29 入口：1段の質問は式で答えない");
  // 当てはまるかを聞く質問（条件の言葉で終わる）は式で答えない
  assertEqual(isFormula(askOne("Queensの撮影地は公式に確認されてる？")), false, "R29 入口：当てはまるかを聞く質問");
  // 指す言葉で始まるのに前の答えが無い
  assertEqual(answerByFormula(parseQuestion("その人の出身県で撮影されたMVの曲は？"), { conversation: createQaConversation() }), null, "R29 入口：指すものが無ければ答えない");
  // どのライブか決まらない（同じ会場で2つ以上）
  assertEqual(isFormula(askOne("代々木第一体育館でやったライブの最後の曲は？")), false, "R29 入口：どのライブか決まらない");
  // 1つの値を2人から引く（センターが2人の曲の「センターだった人の出身」）は確かめる側に任せる
  const double = SONGS.find((entry) => (entry.center ?? []).length === 2 && entry.category === "表題曲");
  assertEqual(answerByFormula(parseQuestion(`${double.title}でセンターだった人の出身地を知りたい`), {}), null, "R29 入口：2人から1つの値を引かない");
  // 読めない言葉が残る質問
  const scanned = scanFormulaForTest(parseQuestion("Queensを歌っている2人のうち、料理が得意なほうは？"), "");
  assertEqual(scanned.leftover.length > 0, true, "R29 入口：読めない言葉を残りとして出す");
  assertEqual(isFormula(askOne("Queensを歌っている2人のうち、料理が得意なほうは？")), false, "R29 入口：読めない言葉が残れば答えない");
}

function runFollowUpTests() {
  // 前の式を使い直す：条件を足す・名前を入れかえる
  const conversation = createQaConversation();
  const ask = (question) => answerQuestion(question, { today: TODAY, conversation });
  const first = ask("2023年以降に出た表題曲で、佐々木舞香がセンターの曲は？");
  const newest = SONGS.filter((entry) => songIdsOf(first).includes(entry.id)).sort((a, b) => b.releaseDate.localeCompare(a.releaseDate))[0];
  const picked = ask("じゃあ一番新しいのは？");
  assertEqual([String(picked.trace?.route).startsWith("formula:follow"), picked.answerSongId], [true, newest.id], "R29 会話：前の式に選び方を足す");
  const swapped = ask("野口衣織だったら？");
  const want = SONGS.filter((entry) => entry.category === "表題曲" && (entry.center ?? []).includes("野口衣織") && entry.releaseDate >= "2023").sort((a, b) => b.releaseDate.localeCompare(a.releaseDate));
  assertEqual(String(swapped.trace?.route).startsWith("formula:follow"), true, "R29 会話：名前を入れかえて前の式でたどる");
  assertEqual(swapped.answerSongId, want[0]?.id, "R29 会話：入れかえても前の選び方（一番新しい）を使う");
}

export async function runQaR29Tests() {
  await loadSeedCalendarForQaTests();
  setYoutubeAppearanceSnapshotForTest(QA_FAKE_YOUTUBE);
  setQaNewsProvider(() => QA_FAKE_NEWS);
  runGraphTests();
  runFormulaTests();
  runGateTests();
  runFollowUpTests();
}

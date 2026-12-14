// 【2026-12-15 v451 seichi2】聖地・公式活動の残りの調査（本人の指示 §10）で足した・直したデータのテスト
// 記録：C:\EqualLove-ai-lab\v451\seichi2\NOTES.md
// ・ゼロイチ（2021-05-15）の川越氷川神社：訪れた場所の名前は公式に出ていないので「推定」（ファン調査による推定と同じ扱い）。写真は Commons の CC BY-SA
// ・テレビ出演の #オルガン坂生徒会（2019-08-06）：公式の告知は「ロケ映像にて出演」「生出演はございません」→ 生出演の札を外した
// ・グループの歴史のエピソード：公式ブログのリレー企画「裏話」とインタビュー記事で確かめた制作の話 4件（質問AI の「〜の裏話」「〜の MV の撮影秘話」で答える）
import { SEICHI_SPOTS } from "../js/data/seichiSpots.js";
import { SEICHI_APPEARANCES } from "../js/data/seichiAppearances.js";
import { SEICHI_SPOT_PHOTOS } from "../js/data/seichiSpotPhotos.js";
import { SONGS } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { LIVE_EVENTS } from "../js/data/liveHistory.js";
import { TV_VARIETY_RECORDS } from "../js/data/tvVariety.js";
import { HISTORY_EPISODES } from "../js/data/groupHistory.js";
import { validateSeichiData } from "../js/seichiSchema.js";
import { buildSeichiIndex, sectionIdsOf } from "../js/seichiModel.js";
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import { assertEqual } from "./test-utils.js";

const spot = (id) => SEICHI_SPOTS.find((item) => item.spotId === id);
const app = (id) => SEICHI_APPEARANCES.find((item) => item.appearanceId === id);
const ask = (question) => answerQuestion(question, { today: "2026-12-15", conversation: createQaConversation() });

function runSpotTests() {
  console.log("--- v451 seichi2 聖地：ゼロイチの川越氷川神社（推定） ---");
  const shrine = spot("kawagoe-hikawa-shrine");
  assertEqual(
    [shrine?.status, shrine?.confirmScope, shrine?.category, shrine?.visit, shrine?.precision, Number.isFinite(shrine?.lat)],
    ["fan-probable", "fan-estimate", "tv-location", "ok", "facility", true],
    "川越氷川神社：推定・番組ロケ地・訪問してよい公開の場所・座標あり",
  );
  assertEqual(
    [shrine?.sources.some((source) => source.kind === "official" && source.url === "https://equal-love.jp/schedule/detail/4077"), shrine?.cautions.some((text) => /推定/.test(text)), shrine?.cautions.some((text) => /人を写さない/.test(text))],
    [true, true, true],
    "川越氷川神社：公式の出演告知が情報源にあり、注意書きに「推定」と「人を写さない」",
  );
  const zeroichi = app("kawagoe-hikawa-shrine--zeroichi-2021-05-15");
  assertEqual(
    [zeroichi?.kind, zeroichi?.status, zeroichi?.evidenceKind, zeroichi?.date, zeroichi?.memberIds],
    ["tv", "fan-probable", "fan-research", "2021-05-15", ["otani-emiri", "saito-nagisa"]],
    "ゼロイチの登場：テレビ・推定・2021-05-15・大谷映美里と齊藤なぎさ（卒業メンバー）",
  );
  // 【レビューの直し】出典で確かめられない同行者の名前は書かない
  assertEqual(/森田/.test(`${zeroichi?.scene} ${zeroichi?.evidence}`), false, "ゼロイチの登場：出典で確かめられない同行者（森田哲矢）の名前を書かない");
  // 番組ロケ地に入り、本人SNS・訪問地には入らない
  const index = buildSeichiIndex({ spots: SEICHI_SPOTS, appearances: SEICHI_APPEARANCES, songs: SONGS, members: MEMBERS, lives: LIVE_EVENTS });
  const entry = index.entries.find((item) => item.id === "kawagoe-hikawa-shrine");
  assertEqual([Boolean(entry), sectionIdsOf(entry).includes("media"), sectionIdsOf(entry).includes("sns")], [true, true, false], "川越氷川神社は「番組・YouTubeロケ地」に入り、「本人SNS・訪問地」には入らない");
  // 写真：Commons の CC BY-SA 3.0・作者とライセンスと元のページ
  const photo = SEICHI_SPOT_PHOTOS.find((item) => item.spotId === "kawagoe-hikawa-shrine");
  assertEqual(
    [photo?.license, photo?.author, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/.test(photo?.sourceUrl ?? ""), photo?.file, photo?.subject],
    ["CC BY-SA 3.0", "Twilight2640", true, "assets/seichi-photos/kawagoe-hikawa-shrine.webp", "exterior"],
    "川越氷川神社の写真：Commons・CC BY-SA 3.0・作者 Twilight2640・外観（場所そのものの写真）",
  );
  // 【レビューの直し】表示は「外観の写真（alt）。」と組み立てるので、alt に括弧を入れない（括弧の入れ子にしない）
  assertEqual(/[（）()]/.test(photo?.alt ?? ""), false, "川越氷川神社の写真：alt に括弧が無い（説明文の括弧が入れ子にならない）");
  const result = validateSeichiData({ spots: SEICHI_SPOTS, appearances: SEICHI_APPEARANCES, songs: SONGS, members: MEMBERS, lives: LIVE_EVENTS });
  assertEqual(result.errors.filter((text) => /kawagoe-hikawa-shrine/.test(text)), [], "川越氷川神社：聖地のデータの検証でエラーなし");
}

function runTvTests() {
  console.log("--- v451 seichi2 テレビ出演：#オルガン坂生徒会は生出演ではない ---");
  const organ = TV_VARIETY_RECORDS.find((record) => record.id === "tv-2019-08-06-1966");
  assertEqual(organ?.roles, ["ロケ出演"], "#オルガン坂生徒会（2019-08-06）：公式の告知どおり「ロケ出演」だけ（生出演はない）");
}

const NEW_EPISODES = ["ep-sagase-choreography", "ep-cameo-mv-set", "ep-kimi-to-watashi-greenback", "ep-be-selfish-korea-mv"];

function runEpisodeTests() {
  console.log("--- v451 seichi2 グループの歴史：制作のエピソード（公式ブログの裏話・インタビュー） ---");
  const episodes = NEW_EPISODES.map((id) => HISTORY_EPISODES.find((episode) => episode.id === id));
  assertEqual(episodes.every(Boolean), true, "制作のエピソード 4件がある");
  const songIds = new Set(SONGS.map((song) => song.id));
  const memberIds = new Set(MEMBERS.map((member) => member.id));
  assertEqual(
    episodes.every((episode) => episode.sources.length > 0 && episode.songIds.every((id) => songIds.has(id)) && episode.memberIds.every((id) => memberIds.has(id)) && /^\d{4}-\d{2}-\d{2}$/.test(episode.date)),
    true,
    "制作のエピソード：出典つき・曲とメンバーは既存のデータにある・日付は YYYY-MM-DD",
  );
  // 公式ブログの話は公式の出典、記事の話は2つの報道（本人の文は写さず要約）
  const blogOnes = episodes.filter((episode) => episode.id !== "ep-be-selfish-korea-mv");
  assertEqual(blogOnes.every((episode) => episode.sources.every((source) => source.basis === "official" && /^https:\/\/ameblo\.jp\/equal-love\/entry-\d+\.html$/.test(source.url))), true, "公式ブログの裏話のエピソードは、＝LOVE 公式ブログの記事が出典");
  const korea = episodes.find((episode) => episode.id === "ep-be-selfish-korea-mv");
  // 【レビューの直し】ブログに書かれていない「小物まで手作り」とは言わない
  const cameoEpisode = episodes.find((episode) => episode.id === "ep-cameo-mv-set");
  assertEqual(/小物まで/.test(`${cameoEpisode.short} ${cameoEpisode.fact}`), false, "CAMEO のセット：「小物まで手作り」と言い切らない");
  assertEqual([korea.sources.filter((source) => source.basis === "press").length, /記事に出ていません/.test(korea.fact)], [2, true], "「Be Selfish」の韓国の MV：2つの報道が出典で、撮影した街は書かない");

  // 質問AI：「〜の裏話」「〜の MV の撮影秘話」でエピソードが出る
  const cameo = ask("CAMEOのMVの裏話を教えて");
  assertEqual([cameo.status, (cameo.episodeIds ?? cameo.display?.episodeIds ?? []).includes("ep-cameo-mv-set") || /手作り/.test(cameo.text)], ["answer", true], "質問AI：「CAMEOのMVの裏話」に手作りのセットの話が出る");
  const greenback = ask("君と私の歌のMVの撮影秘話は？");
  assertEqual([greenback.status, /グリーンバック/.test(greenback.text)], ["answer", true], "質問AI：「君と私の歌のMVの撮影秘話」にグリーンバックの話が出る");
  const selfish = ask("Be SelfishのMVの撮影エピソード");
  assertEqual([selfish.status, /韓国/.test(selfish.text)], ["answer", true], "質問AI：「Be SelfishのMVの撮影エピソード」に韓国で撮った話が出る");
}

export async function runSeichiV451Tests() {
  runSpotTests();
  runTvTests();
  runEpisodeTests();
}

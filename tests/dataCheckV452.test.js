// 【v452 data 新設】＝LOVE の情報の整合性（本人の指示 §14・§20・§21。2026-12-15）。
//   1. tools/data-check/checks.mjs の点検：error が 0 件（新曲・ライブ・セトリ・聖地を足したときの書き漏れ・食い違いで落ちる）
//   2. 質問AIの個別の直し：「〇〇が歌った曲は？」・メンバーのソロ公演のセトリ・「センターで歌った曲」・「センターを務めたメンバーは誰？」
//   3. 音声入力の説明：1台で対戦の音声回答も、声が外部の音声認識のサービスに送られることがあると書く
// データは読むだけ。Firebase・端末の保存場所には触れない。
import { runDataChecks, looseTitleKey, KNOWN_EXCEPTIONS } from "../tools/data-check/checks.mjs";
import { answerQuestion, createQaConversation } from "../js/qaEngine.js";
import { SONGS } from "../js/data/songs.js";
import { MEMBERS } from "../js/data/members.js";
import { MEMBER_SOLO_SETLISTS } from "../js/data/setlists.js";
import { getMemberUnitSongs, getMemberSoloSongs } from "../js/memberUtils.js";
import { GAME_GUIDE_MODES } from "../js/data/gameGuideContent.js";
import { QA_FEATURE_FACTS } from "../js/data/qaFeatureIndex.js";
import { assertEqual } from "./test-utils.js";

const TODAY = "2026-12-15";
const ask = (question) => answerQuestion(question, { today: TODAY, conversation: createQaConversation() });

async function loadCalendar() {
  try {
    const response = await fetch("./data/calendar/official-schedule-seed.json");
    return response.ok ? await response.json() : null;
  } catch {
    return null; // node で流すときなど（カレンダーの比べ方だけ飛ばす）
  }
}

export async function runDataCheckV452Tests() {
  // 1. データの点検
  const calendar = await loadCalendar();
  const result = runDataChecks({ today: TODAY, calendar });
  assertEqual(result.errors.map((finding) => `[${finding.area}] ${finding.id}：${finding.message}`), [], "D-1 ＝LOVE の情報の点検（tools/data-check）で error が 0 件");
  assertEqual(result.findings.every((finding) => ["error", "warn"].includes(finding.level) && finding.area && finding.id && finding.message), true, "D-2 点検の結果は level・area・id・message の形");
  assertEqual([looseTitleKey("Want you ! Want you !"), looseTitleKey("Want you！Want you！")], ["wantyouwantyou", "wantyouwantyou"], "D-3 曲名の表記の差（全角・半角・空白・記号）を消して比べる");
  assertEqual(KNOWN_EXCEPTIONS.releasedAfterGraduation.every((id) => SONGS.some((song) => song.id === id)), true, "D-4 分かっている例外の曲 ID は実在する");

  // 2. 質問AI：「〇〇が歌った曲は？」は個人ページと同じ数え方（ユニット曲・ソロ曲）で答える（前は「その公演のセットリストは登録されていません」）
  ["野口衣織", "髙松瞳", "齊藤なぎさ"].forEach((name, index) => {
    const member = MEMBERS.find((entry) => entry.name === name);
    const expected = [...getMemberUnitSongs(SONGS, MEMBERS, member.id), ...getMemberSoloSongs(SONGS, MEMBERS, member.id)].map((song) => song.id).sort();
    const answer = ask(`${name}が${index === 1 ? "歌っている" : "歌った"}曲は？`);
    assertEqual([answer.status, answer.intent, (answer.resultSet?.items ?? []).map((item) => item.id).sort(), answer.text.includes("全員で歌っています")], ["answer", "memberSungSongs", expected, true], `Q-1 「${name}が歌った曲は？」＝個人ページのユニット曲・ソロ曲`);
  });
  const graduated = ask("齊藤なぎさが歌った曲は？");
  assertEqual(graduated.text.includes("在籍中（〜2023年1月13日）"), true, "Q-2 卒業したメンバーは「在籍中の」表題曲・全員曲と書く");
  const live = ask("野口衣織がライブで歌った曲は？");
  assertEqual(live.intent === "memberSungSongs", false, "Q-3 ライブの言葉がある質問は、今までどおりセトリの答え方に任せる");

  // メンバーのソロ公演のセトリ（【ライブ】の画面と同じ MEMBER_SOLO_SETLISTS）
  const second = MEMBER_SOLO_SETLISTS.find((setlist) => /2nd/.test(setlist.title));
  const serenade = ask("諸橋沙夏の2ndソロコンサートのセトリは？");
  assertEqual([serenade.status, serenade.intent, serenade.text.includes(`${second.items.filter((item) => item.order > 0).length}曲`)], ["answer", "memberSoloSetlist", true], "Q-4 ソロ公演のセトリを答える（前は「登録されていません」）");
  const both = ask("諸橋沙夏のソロコンサートのセトリは？");
  assertEqual([both.status, both.candidates.length], ["candidates", 2], "Q-5 ソロ公演が2つあるときは選んでもらう");
  const picked = ask(both.candidates[0].question);
  assertEqual(picked.status, "answer", "Q-6 候補を選んだ聞き直しで、その公演に決まる（候補を繰り返さない）");
  const first = ask("諸橋沙夏の2ndソロコンの1曲目は？");
  assertEqual(first.text.includes(`「${second.items.find((item) => item.order === 1).title}」`), true, "Q-7 ソロ公演の何曲目");

  // 「センター」を会場の名前（さいたま市文化センター）に当てない
  const centerSung = ask("野口衣織がセンターで歌った曲は？");
  assertEqual([centerSung.intent, centerSung.text.includes("佐竹のん乃卒業コンサート")], ["songsCenteredBy", false], "Q-8 「センターで歌った曲」は曲のセンターの答え（前は佐竹のん乃卒業コンサートのセトリ）");
  const inConcert = ask("佐竹のん乃卒業コンサートで野口衣織がセンターで歌った曲は？");
  assertEqual([inConcert.status, inConcert.text.includes("センター 野口衣織」")], ["answer", true], "Q-9 卒業コンサートの題名の人をセンターの条件に入れない");
  const centerWho = ask("「呪って呪って」でセンターを務めたメンバーは誰？");
  assertEqual([centerWho.intent, centerWho.text.includes("野口衣織")], ["centerOfSong", true], "Q-10 「センターを務めたメンバーは誰？」は歌っている人の答えにしない");
  const venue = ask("さいたま市文化センターのセトリは？");
  assertEqual(venue.status, "answer", "Q-11 会場の名前（〜センター）では今までどおり公演を探す");

  // 3. 音声入力の説明（1台で対戦の音声回答）
  const party = GAME_GUIDE_MODES.find((mode) => (mode.items?.rules ?? []).some((rule) => /音声回答/.test(rule)))?.items;
  assertEqual(party.rules.some((rule) => /外部の音声認識のサービス/.test(rule)), true, "V-1 遊び方：音声回答は声を外部の音声認識のサービスに送ることがある");
  const partyFact = QA_FEATURE_FACTS.find((fact) => fact.id === "party-rule");
  assertEqual(/外部の音声認識のサービス/.test(partyFact.a), true, "V-2 質問AIの機能の答え（1台で対戦）も同じ");
  const genai = QA_FEATURE_FACTS.find((fact) => fact.id === "qa-genai");
  assertEqual([/質問は外に送らず、保存もしません）。$/.test(genai.a), /声が外部のサービスに送られることがあります/.test(genai.a)], [false, true], "V-3 質問AIの「外に送らない」は、マイク入力の声の例外を書く");
}

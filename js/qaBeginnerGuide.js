// 質問AI：はじめての人の「何から？」に、アプリにあるデータと画面で道案内する（2026-12-15 v451 guide 新設・本人の指示 §7）。DOM に触れない。
//
// 対象の質問（言い方の例）：
//   listen   …「初心者は何から聴けばいい？」「まず聴くべき曲は？」「おすすめの曲は？」
//   noAudio  …「音源がなくても何ができる？」
//   live     …「ライブに初めて行くけど何をすればいい？」
//   oshi     …「推しメンの曲を覚えたい」
//   start    …「はじめて使うけど何から始めればいい？」
// 【決まり】
//   ・おすすめは「決まった正解」として言わない。「おすすめです」と言うときは、データで確かめられる理由（表題曲の数・公式 MV がある、など）を添える。
//   ・好みや推測（人気・売れた順・名曲）では答えない。曲・人の名前が入った質問は、その曲・人を答える今までの答え方に任せる（null）。
//   ・数はデータから数える（js/data/songs.js・js/data/gameGuideContent.js）。曲が増えても古い数が残らない。
//   ・ボタンは使い方の索引（js/data/qaAppGuide.js）の機能だけ（行き先は今までの使い方の案内と同じ）。
// js/qaGuideRequest.js が、ふつうの答えが答えを出せなかった（または好みの質問として断った）ときだけ使う。
import { SONGS, CATEGORY } from "./data/songs.js";
import { GAME_GUIDE_MODES } from "./data/gameGuideContent.js";
import { QA_APP_GUIDE_BY_ID } from "./qaAppGuide.js";

const norm = (text) => String(text ?? "").normalize("NFKC").replace(/[\s　]/g, "").replace(/[？?！!。．.]+$/, "");

// はじめての人を表す言い方
const BEGINNER = /初心者|ビギナー|入門|新規|新参|にわか|最近(好きに|ファンに|知った|ハマった|はまった)|ファンになった(ばかり|ところ)|これから(ファン|好き)|(はじめて|初めて)(聴|聞)く/;
// 曲を聴く・選ぶことを聞く言い方。「おすすめ」は、近くに曲・楽曲・聴・聞があるときだけ（「初心者におすすめの聖地」「新規におすすめのグッズ」には当てない：レビューの指摘）
const LISTEN_ASK = /(何|なに|どれ|どの曲|どんな曲|曲).{0,8}(聴|聞)|(聴|聞)くべき|(おすすめ|オススメ|お勧め).{0,4}(曲|楽曲|聴|聞)|(曲|楽曲|聴|聞).{0,6}(おすすめ|オススメ|お勧め)|(向け|向き)の?(曲|楽曲)/;
// 曲を聴くこと以外の話題（聖地・グッズ・ゲーム・アルバム・ライブ・メンバー・写真・MV・番組など）が入った質問は、表題曲の案内を出さない
// （「初心者におすすめのライブは？」「おすすめのMVは？」「おすすめのカップリング曲は？」は、それぞれの今までの答え方に任せる）
const OTHER_TOPIC = /聖地|巡礼|スポット|場所|グッズ|ゲーム|クイズ|アルバム|ライブ|公演|現場|メンバー|推し|写真|撮り方|MV|ＭＶ|番組|映像|動画|ペンライト|歌詞|カップリング/;
// 「最近好きになったんだけど何を聴けばいい？」は、前置き（〜んだけど）を外した「何を聴けばいい？」で届くので、それだけでも当てる
const LISTEN_DIRECT = /^(何|なに|どれ|どの曲|どんな曲)(を)?(聴|聞)(けば|いたら|くと|くのが)(いい|良い)|(何|なに|どれ|どの曲)から(聴|聞)|(まず|最初に|はじめに|初めに)(聴|聞)(く|いた)(べき|といい|と良い|ほうがいい|方がいい)|^(おすすめ|オススメ|お勧め)(の)?(曲|楽曲)(は|って|を教えて|ある|ありますか)?$|入門(的な|の|向けの?)?曲/;
// 「定番曲」は「ライブでよく歌われる曲」の意味でも使うので、はじめての人の案内には当てない（レビューの指摘。今までの答え方のまま）
const NO_AUDIO = /音源(が|を|は)?(ない|無い|なく|なし|無し|入れてない|入っていない|入ってない|持ってない|持っていない).{0,12}(何|なに|でき|使え|遊べ|楽しめ|見れ|見られ)|音源なしで(も)?(何|なに|でき|使え|遊べ|楽しめ)|(曲|音楽|音源)のデータ(を|が|は)?(入れてない|入れていない|入れてなく|入ってない|入っていない|無い|ない|なく|なし).{0,8}(何|なに|でき|使え|遊べ|楽しめ)/;
const LIVE_FIRST = /(はじめて|初めて|初)(の)?(ライブ|参戦|現場)|ライブ(に|へ)?(はじめて|初めて)|(ライブ|現場)(初心者|デビュー)|初参戦/;
// 自分がライブに行く話か（「初めてのライブはいつ？」＝グループの初ステージの質問と分ける）
export const LIVE_GOING = /(行く|行き|行こう|行って|参加|参戦する|準備|持ち物|当日)/;
// 自分のライブの準備を聞く言い方（「何をすればいい？」「気をつけることは？」）
const LIVE_ASK = /準備|持ち物|必要|気をつけ|注意|マナー|(何|なに)(を|か)?(すれば|したら|すると|しておけば|しておく|用意|持って)|どうすれば|どうしたら|教えて/;
// 事実を聞く言い方（「そこで初めてライブしたのは何年？」「初めてのライブはいつ？」）は、グループの歴史の質問なので当てない
// 行ってきたライブの話（「この前はじめてライブ行ってきたんだけど…一曲目なんだっけ」）・会場の名前・曲順の質問も、その公演の質問なので当てない
const FACT_ASK = /何年|いつ|どこ|何月|何日|何回|何曲|曲目|セトリ|セットリスト|曲順|誰|だれ|(した|やった|開いた|行われた)の(は|って)|行ってきた|行った|参戦した|参加した|ドーム|アリーナ|スタジアム|ホール|会館|劇場|競技場/;
const OSHI_SONGS = /推し(メン)?(の|が|がセンターの|のセンター)(曲|歌|楽曲).{0,10}(覚え|知りたい|知る|聴き|聞き|練習|探|調べ|分かる|わかる)/;
const START = /(何|なに)から(始め|はじめ|使え|やれ|やれば|すれば|すれ)|どこから(始め|はじめ|見れ|見れば|使え)|(はじめて|初めて)(使う|開いた|入れた|使った).{0,14}(何|なに|どう|使い方|できる)|初心者.{0,12}(使い方|何から|どう使)/;

// 質問の種類（純粋関数）。当たらなければ null
export function readBeginnerAsk(rawText, { hasNamedEntity = false } = {}) {
  const text = norm(rawText);
  if (!text || text.length > 60) return null;
  if (NO_AUDIO.test(text)) return "noAudio";
  if (LIVE_FIRST.test(text) && (LIVE_ASK.test(text) || LIVE_GOING.test(text)) && !FACT_ASK.test(text)) return hasNamedEntity ? null : "live";
  if (OSHI_SONGS.test(text)) return hasNamedEntity ? null : "oshi";
  if (hasNamedEntity) return null;
  if (((BEGINNER.test(text) && LISTEN_ASK.test(text)) || LISTEN_DIRECT.test(text)) && !OTHER_TOPIC.test(text)) return "listen";
  if (START.test(text)) return "start";
  return null;
}

const formatDate = (iso) => {
  const [y, m, d] = String(iso ?? "").split("-").map(Number);
  return y && m && d ? `${y}年${m}月${d}日` : "";
};

// 表題曲の事実（純粋関数）：数・公式 MV のある数・いちばん古い／新しい曲
export function titleTrackFacts(songs = SONGS) {
  const titles = songs.filter((song) => song.category === CATEGORY.TITLE_TRACK).slice().sort((a, b) => String(a.releaseDate).localeCompare(String(b.releaseDate)));
  const withMv = titles.filter((song) => song.youtubeUrl && !song.youtubeKind).length;
  return { count: titles.length, withMv, first: titles[0] ?? null, latest: titles[titles.length - 1] ?? null };
}

// 遊ぶのに音源・歌詞が要るゲーム（純粋関数。js/data/gameGuideContent.js の needs から）
export function gamesByNeeds(modes = GAME_GUIDE_MODES) {
  return {
    audio: modes.filter((mode) => mode.needs?.includes("audio")).map((mode) => mode.title),
    lyricsOnly: modes.filter((mode) => mode.needs?.length === 1 && mode.needs[0] === "lyrics").map((mode) => mode.title),
    // 音源と歌詞のどちらでも遊べる（出題の種類で変わる）ゲーム。コールが要るもの（コールを覚える）は別に書く
    lyricsOption: modes.filter((mode) => mode.needs?.includes("audio") && mode.needs.includes("lyrics") && !mode.needs.includes("calls")).map((mode) => mode.title),
  };
}

function action(entryId, label = null) {
  const entry = QA_APP_GUIDE_BY_ID.get(entryId);
  if (!entry) return null;
  return { type: "open", screen: "appFeature", params: { featureId: entryId }, label: label ?? entry.openLabel ?? `${entry.name.replace(/（.*?）$/, "")}を開く` };
}

const EVIDENCE = { label: "アプリの楽曲データ・ゲームの説明データ・機能の索引（このアプリに今ある画面だけ）", checkedAt: null, urls: [] };
const RECOMMEND_NOTE = "おすすめは、アプリが事実をもとに出す入口の案内です。決まった正解ではありません。";

function make(kind, fields) {
  return {
    status: "answer",
    intent: "appGuideBeginner",
    beginnerKind: kind,
    details: [],
    evidence: [EVIDENCE],
    links: [],
    candidates: [],
    related: [],
    note: null,
    leadSentences: 1,
    ...fields,
    actions: (fields.actions ?? []).filter(Boolean),
  };
}

function answerListen() {
  const facts = titleTrackFacts();
  const mvText = facts.withMv === facts.count ? `${facts.count}曲すべてに公式 MV があります` : `うち${facts.withMv}曲に公式 MV があります`;
  return make("listen", {
    text: `決まった正解はありませんが、はじめは表題曲（シングルの表題の曲）${facts.count}曲から聴くのがおすすめです。`,
    details: [
      `おすすめの理由：表題曲はシングルの顔になる曲で、${mvText}（アプリの楽曲データ）。`,
      facts.first && facts.latest ? `いちばん古い表題曲はデビュー曲「${facts.first.title}」（${formatDate(facts.first.releaseDate)}）、いちばん新しいのは「${facts.latest.title}」（${formatDate(facts.latest.releaseDate)}）です。` : null,
      `［楽曲一覧］で曲の情報と MV が見られます。イントロクイズの「表題曲のみ」も同じ${facts.count}曲です。`,
      "気に入った曲は♡でお気に入りにまとめられます。",
    ].filter(Boolean),
    notes: [RECOMMEND_NOTE],
    actions: [action("songlist"), action("intro-quiz")],
    appGuideId: "songlist",
  });
}

function answerNoAudio() {
  const games = gamesByNeeds();
  return make("noAudio", {
    text: "音源が無くても、曲の情報・歌詞を読む（歌詞のデータがあれば）・メンバー・ライブ履歴とセトリ・カレンダー・最新情報・聖地巡礼・思い出の写真・質問AI が使えます。",
    details: [
      `音源を入れると遊べるゲーム（${games.audio.length}種類）：${games.audio.join("・")}`,
      `歌詞のデータがあれば、音源が無くても遊べる：${[...games.lyricsOnly, "カラオケ（時刻つきの歌詞）"].join("・")}。${games.lyricsOption.join("・")}も、歌詞の問題なら音源なしで遊べます。`,
      "音源・歌詞は、ホームの「マイページ・データ」の［データを追加・更新］から、あとで入れられます。",
    ],
    actions: [action("audio-import"), action("guide", "遊び方・機能ガイドを開く")],
    appGuideId: "audio-import",
  });
}

function answerLive() {
  return make("live", {
    text: "はじめてのライブなら、まず［ライブ初心者ガイド］で準備・持ち物・ペンライト・マナーを確かめるのがおすすめです。",
    details: [
      "コール：［コールを覚える］で、曲ごとにコール表・ライブコール・カラオケで練習できます（コールのデータが要ります）。",
      "予習：［ライブ履歴・セトリ］で、過去の公演のセットリストが見られます（次のライブの曲順の予想ではありません）。",
      "日程：［＝LOVEカレンダー］で、これからの予定を確かめられます。",
    ],
    notes: [RECOMMEND_NOTE],
    actions: [action("live-guide"), action("call")],
    appGuideId: "live-guide",
  });
}

function answerOshi() {
  return make("oshi", {
    text: "推しメンの曲を覚えるなら、［問題をつくる］で好きな曲だけのクイズを作って遊ぶのがおすすめです。",
    details: [
      "推しメンがセンターの曲は、ホームの「＝LOVEをもっと知る」の［歴代センター］で、メンバーで絞り込んで見られます。",
      "何度か遊ぶと、よく間違える曲（3回以上答えて正答率75％未満）を［苦手曲を練習］で集中して練習できます。",
      "歌詞は［楽曲一覧］の曲から、コールは［コールを覚える］で覚えられます（歌詞・コールのデータが要ります）。",
    ],
    notes: [RECOMMEND_NOTE],
    actions: [action("original-quiz"), action("weak-songs")],
    appGuideId: "original-quiz",
  });
}

function answerStart() {
  return make("start", {
    text: "登録しなくても、そのまま使えます。音源があればホームの［イントロクイズ］から、まだ無ければ［楽曲一覧］や［メンバーを知る］から見てみるのがおすすめです。",
    details: [
      "名前・推しメンは、ホームのいちばん上から、いつでも登録・変更できます。",
      "音源・歌詞は、ホームの「マイページ・データ」の［データを追加・更新］から入れます。",
      "使い方は［遊び方・機能ガイド］の「はじめての人へ」にまとめています。",
    ],
    notes: [RECOMMEND_NOTE],
    actions: [action("guide", "遊び方・機能ガイドを開く"), action("audio-import")],
    appGuideId: "guide",
  });
}

const ANSWERS = { listen: answerListen, noAudio: answerNoAudio, live: answerLive, oshi: answerOshi, start: answerStart };

// はじめての人の質問の答え。当たらなければ null
export function answerBeginnerGuide(rawText, options = {}) {
  const kind = readBeginnerAsk(rawText, options);
  return kind ? ANSWERS[kind]() : null;
}

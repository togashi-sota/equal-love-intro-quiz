// 質問AIの答えが、データ（songs.js・members.js）と画面（個人ページ・歴代センター）と同じかを確かめる（2026-12-15 v452 data 新設）。
// node tools/data-check/run.mjs --qa から呼ぶ（node 専用。ブラウザの部品は小さなにせもので置きかえる）。
//
// 確かめること：
//   ・全曲 × 発売日・センター・収録（Type-〇 も）・歌唱メンバー
//   ・メンバー全員 × センター曲の数（個人ページ・歴代センターと同じ summarizeMemberCenters）・誕生日・身長・メンバーカラー・歌った曲
//   ・アプリの中で「こう聞けます」と見せている質問の例（質問の例・入力欄の例・お知らせ・説明の例）が、答えを返すこと
import path from "node:path";
import { pathToFileURL } from "node:url";

// ---- ブラウザの部品のにせもの（質問AIのモジュールを node で読むためだけ） ----
function installBrowserShim() {
  if (globalThis.document) return;
  const noop = () => {};
  const fakeEl = () => new Proxy(function () {}, { get: (target, key) => (key === Symbol.toPrimitive ? () => "" : fakeEl()), apply: () => fakeEl(), set: () => true });
  const store = new Map();
  globalThis.window = globalThis;
  globalThis.document = { addEventListener: noop, removeEventListener: noop, visibilityState: "visible", createElement: () => fakeEl(), getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], body: fakeEl(), documentElement: fakeEl() };
  globalThis.localStorage = { getItem: (key) => (store.has(key) ? store.get(key) : null), setItem: (key, value) => store.set(key, String(value)), removeItem: (key) => store.delete(key) };
  globalThis.sessionStorage = globalThis.localStorage;
  globalThis.matchMedia = () => ({ matches: false, addEventListener: noop });
  globalThis.addEventListener = noop;
}

// アプリの中に書いてある質問の例（ここに足したら、答えを返すかを確かめる）
export const ADVERTISED_QUESTIONS = [
  "みりにゃ何歳？", // js/qaScreen.js の入力欄の例
  "呪って呪っては何枚目のシングル？", // 同上
  "ズルいよ ズルいねのMVは？", // js/qaMv.js の案内
  "『虹の素』を歌っている2人は、それぞれどこの出身？", // js/qaR30Hop.js
  "藻岩山の聖地の情報って確定？それとも推定？", // js/data/qaSeichiFacts.js
  "写真をいっぱい保存したい", // js/qaAppGuide.js の案内
  "友達と対戦したい", // 同上
  "2024年に発売したCDは？", // js/qaScreen.js の「できること」
  "野口衣織と佐々木舞香どっちが年上？", // 同上
  "ズルいよ ズルいねのMVのロケ地は？", // js/data/appNews.js（「〇〇の MV のロケ地は？」）
  "近くの聖地は？", // 同上
  "野口衣織のセンターは？", // js/data/appNews.js（「〇〇のセンターは？」）
  "野口衣織が歌った曲は？", // js/data/appNews.js（「〇〇が歌った曲は？」）
  "野口衣織のメンバーカラーは？", // js/data/qaGlossary.js
  "齊藤なぎさの卒業コンサートはいつ？", // 同上
  "＝LOVEの冠番組は？", // 同上
];

export async function runQaChecks({ repo, today }) {
  installBrowserShim();
  const load = (file) => import(pathToFileURL(path.join(repo, file)).href);
  const engine = await load("js/qaEngine.js");
  const { SONGS } = await load("js/data/songs.js");
  const { MEMBERS } = await load("js/data/members.js");
  const { QA_SUGGESTION_CATEGORIES } = await load("js/data/qaSuggestions.js");
  const { summarizeMemberCenters } = await load("js/centerChart.js");
  const errors = [];
  let checked = 0;
  const ask = (question) => {
    checked += 1;
    const answer = engine.answerQuestion(question, { today, conversation: engine.createQaConversation() });
    return { ...answer, all: [answer.text, ...(answer.details ?? [])].join(" ") };
  };
  const ng = (id, message) => errors.push({ id, message });
  const jp = (date) => { const [y, m, d] = date.split("-").map(Number); return `${y}年${m}月${d}日`; };

  SONGS.forEach((song) => {
    const release = ask(`${song.title}の発売日は？`);
    if (!release.text.includes(jp(song.releaseDate))) ng(song.id, `発売日 ${song.releaseDate}：${release.text.slice(0, 120)}`);
    const type = /（Type-([^）〈]*)/.exec(song.single)?.[1];
    if (type && !release.all.includes(`Type-${type}`)) ng(song.id, `発売日の答えに収録の Type-${type} が無い`);
    if (song.center?.length && song.center[0] !== "全員") {
      const center = ask(`${song.title}のセンターは？`);
      if (!song.center.every((name) => center.text.includes(name))) ng(song.id, `センター ${song.center.join("・")}：${center.text.slice(0, 120)}`);
      const extra = MEMBERS.filter((member) => !song.center.includes(member.name) && center.text.includes(member.name)).map((member) => member.name);
      if (extra.length) ng(song.id, `センターの答えにセンターでない名前 ${extra.join("・")}`);
    }
    if (song.members?.length) {
      const singers = ask(`${song.title}を歌っているのは誰？`);
      if (!song.members.every((name) => singers.all.includes(name))) ng(song.id, `歌唱 ${song.members.join("・")}：${singers.text.slice(0, 120)}`);
    }
  });

  MEMBERS.forEach((member) => {
    const summary = summarizeMemberCenters(member.name, SONGS);
    const count = ask(`${member.name}のセンター曲は何曲？`);
    if (!count.text.includes(`${summary.total}曲`)) ng(member.id, `センター曲 ${summary.total}曲（個人ページ・歴代センター）：${count.text.slice(0, 120)}`);
    const birthday = ask(`${member.name}の誕生日は？`);
    if (!birthday.text.includes(jp(member.birthday))) ng(member.id, `誕生日 ${member.birthday}：${birthday.text.slice(0, 120)}`);
    if (member.heightCm) {
      const height = ask(`${member.name}の身長は？`);
      if (!height.text.includes(`${member.heightCm}cm`)) ng(member.id, `身長 ${member.heightCm}cm：${height.text.slice(0, 120)}`);
    }
    const color = ask(`${member.name}のメンバーカラーは？`);
    if (member.memberColor?.name && !color.text.includes(member.memberColor.name)) ng(member.id, `メンバーカラー ${member.memberColor.name}：${color.text.slice(0, 120)}`);
    const sung = ask(`${member.name}が歌った曲は？`);
    if (sung.status !== "answer") ng(member.id, `「歌った曲は？」に答えない：${sung.text.slice(0, 120)}`);
  });

  const examples = [...ADVERTISED_QUESTIONS, ...QA_SUGGESTION_CATEGORIES.flatMap((category) => [...(category.questions ?? []), ...(category.dialogs ?? []).map((dialog) => dialog.q)])];
  [...new Set(examples)].forEach((question) => {
    const answer = ask(question);
    // 予定・YouTube の読み込みが要る例は、node では読み込まないので「答えを返す」ことまでは求めない（tests/qaSuggestions.test.js が確かめる）
    if (answer.status === "unknown") ng(`例：${question}`, `アプリで見せている質問の例に答えられない：${answer.text.slice(0, 120)}`);
  });
  return { checked, errors };
}

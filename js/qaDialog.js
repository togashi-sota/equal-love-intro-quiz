// 質問AI：会話の状態と、確かめる流れ（2026-12-03新設・R18 本人の依頼「会話状態の再設計」「確認質問を本当の対話として完成」）。DOM に触れない。
//
// 【会話の状態】conversation.dialog に、答えた1ターンずつを構造で残す（新しい順・最大8ターン）。
//   1ターン：{ question, effectiveQuestion, status, intent, frame（構造の答え）, conditions（使った条件）, period（期間）, sort（並び順）,
//             basis（使った資料）, followUp（前の答えをどう使ったか）}
//   frame（構造の答え）：{ kind（答えの種類）, ids（答えの id）, picked（一覧から1つ選んだ項目）, list（答えの一覧の種類・id・並び順）,
//                        byKind（種類ごとの id）, value（日付・数）, asOf（基準日）}
//   ※ 参照の層（js/qaRefs.js の refTurns）は、指示語のために今までどおり残す。frame は「何を答えたか」の記録で、採点と次の質問に使う。
//
// 【確かめる流れ】
//   1. 候補を出して確かめた答え（status "candidates"）のとき、元の質問と候補（名前・id・日付・日目など）を conversation.dialog.clarify に残す
//   2. 次の返事を、候補の名前・「2番目」・「夜公演」「2日目」・「去年の方」「新しい方」・「年上の方」・「両方」で読み取る
//   3. 選んだ候補で、元の質問をもう一度、ふつうの質問と同じ流れで答える（返事だけで終わらせない）
//   4. 選んだあとも少しの間（2ターン）残し、「違う、もう1つの方」で、選ばなかった候補に言い直せるようにする
//   読み取れない返事のときは、候補をもう一度見せる（勝手に1つに決めない）。
//
// 【プライバシー】会話は画面を開いている間だけ端末のメモリーに置く（保存しない・外に送らない）。

import { MEMBERS } from "./data/members.js";

const MAX_TURNS = 8;
const CLARIFY_LIFETIME = 2; // 選んだあと、言い直しを受け付けるターン数

// ---- 会話の状態 ----
export function ensureDialog(conversation) {
  if (!conversation) return null;
  conversation.dialog ??= { turns: [], clarify: null, turnCount: 0 };
  return conversation.dialog;
}

const FRAME_KIND_OF_TYPE = { member: "members", song: "songs", work: "works", live: "lives", performance: "performances", event: "events", video: "videos", tv: "tv", commercial: "commercials", activity: "activities", stage: "stages" };

// 答えから、構造の答え（frame）を作る。answer の id の欄（答えを作ったときに書いたもの）だけを使い、本文の文字からは推測しない
export function buildAnswerFrame(answer, today) {
  const byKind = {};
  const add = (kind, id) => {
    if (!kind || !id) return;
    byKind[kind] ??= [];
    if (!byKind[kind].includes(id)) byKind[kind].push(id);
  };
  const memberIds = answer?.answerMemberIds?.length ? answer.answerMemberIds : [answer?.answerMemberId ?? answer?.pickedMemberId].filter(Boolean);
  memberIds.forEach((id) => add("members", id));
  const picked = answer?.pickedItem ? { type: answer.pickedItem.type, id: answer.pickedItem.id } : null;
  if (picked) add(FRAME_KIND_OF_TYPE[picked.type], picked.id);
  const set = answer?.resultSet;
  const list = set?.items?.length ? { type: set.type, kind: FRAME_KIND_OF_TYPE[set.type] ?? set.type, ids: set.items.map((item) => item.songId ?? item.id), order: set.order ?? "given", label: set.label ?? null } : null;
  if (list && !picked) list.ids.forEach((id) => add(list.kind, id));
  if (answer?.answerSongId) add("songs", answer.answerSongId);
  (answer?.refs ?? []).forEach((ref) => add({ activity: "activities", stage: "stages", voice: "stages", commercial: "commercials", tv: "tv", live: "lives", performance: "performances", song: "songs", member: "members", work: "works" }[ref.type], ref.id));
  if (answer?.subjectWorkId) add("works", answer.subjectWorkId);
  if (answer?.selectedLiveId) add("lives", answer.selectedLiveId);
  if (answer?.subjectPerfId) add("performances", answer.subjectPerfId);
  // 答えの種類：はっきり書いた答えの人 → 選んだ項目 → 一覧 → 曲 → CD → ライブ
  const kind = memberIds.length ? "members" : picked ? FRAME_KIND_OF_TYPE[picked.type] ?? picked.type : list ? list.kind : answer?.answerSongId ? "songs" : answer?.subjectWorkId ? "works" : answer?.selectedLiveId ? "lives" : null;
  return {
    status: answer?.status ?? null,
    intent: answer?.intent ?? null,
    kind,
    ids: kind ? byKind[kind] ?? [] : [],
    picked,
    list,
    byKind,
    value: { date: answer?.subjectDate ?? null, range: answer?.range ?? null },
    // 【R21】話の中の人（答えではないが、答えと一緒に話に出た人。「ほかに誰？」で除いた人）
    context: { members: answer?.contextMemberIds ?? [] },
    asOf: today ?? null,
  };
}

// 答えたあとに1ターン残す
export function recordDialogTurn(conversation, turn) {
  const dialog = ensureDialog(conversation);
  if (!dialog) return;
  dialog.turnCount += 1;
  dialog.turns = [{ ...turn, index: dialog.turnCount }, ...dialog.turns].slice(0, MAX_TURNS);
  // 確かめた候補：新しく候補を出したら入れ替える。選んだあと、決まったターン数を過ぎたら消す
  // 読み取れない返事に候補をもう一度見せたとき（clarifyAgain）は、元の質問のまま残す
  if (turn.clarifyAgain && dialog.clarify) {
    dialog.clarify.askedAt = dialog.turnCount;
  } else if (turn.status === "candidates" && turn.clarifyCandidates?.length >= 2) {
    dialog.clarify = { original: turn.question, candidates: turn.clarifyCandidates, chosen: null, confirmed: false, askedAt: dialog.turnCount, chosenAt: null };
  } else if (dialog.clarify && !turn.usedClarify) {
    const age = dialog.turnCount - (dialog.clarify.chosenAt ?? dialog.clarify.askedAt);
    if (dialog.clarify.chosen === null || age > CLARIFY_LIFETIME) dialog.clarify = null;
  }
}

// ---- 候補の手がかり（名前・日付・日目・昼夜） ----
function candidateAttrs(candidate) {
  const label = String(candidate.label ?? "").normalize("NFKC");
  const date = candidate.date ?? (/(\d{4})年(\d{1,2})月(\d{1,2})日/.exec(label) ? (([, y, m, d]) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`)(/(\d{4})年(\d{1,2})月(\d{1,2})日/.exec(label)) : null);
  const year = date ? date.slice(0, 4) : /(\d{4})年/.exec(label)?.[1] ?? null;
  const day = /DAY\s*(\d)/i.exec(label)?.[1] ?? /(\d)日目/.exec(label)?.[1] ?? null;
  const time = /昼/.test(label) ? "昼" : /夜/.test(label) ? "夜" : /第?1部/.test(label) ? "1部" : /第?2部/.test(label) ? "2部" : null;
  // 【R18】ライブの候補は、公演の日を全部持つ（「2021年1月17日の方」「2021年の方」でも選べるように）
  const dates = [...new Set([date, ...(candidate.dates ?? candidate.attrs?.dates ?? [])].filter(Boolean))];
  // 【R18】場所（「東京の方」「名古屋の方」）：候補の会場・都市の言葉
  const place = candidate.place ?? candidate.attrs?.place ?? null;
  return { date, year, years: [...new Set([year, ...dates.map((value) => value.slice(0, 4))].filter(Boolean))], dates, day: day ? Number(day) : null, time, place };
}

// 候補を出した答えから、残す形にする（候補の質問・id があれば一緒に）
export function clarifyCandidatesOf(answer) {
  return (answer?.candidates ?? []).filter((candidate) => candidate.question || candidate.rerun).map((candidate) => ({
    label: candidate.label,
    question: candidate.question ?? null,
    rerun: candidate.rerun ?? null,
    bind: candidate.bind ?? null,
    memberId: candidate.memberId ?? candidate.bind?.memberId ?? MEMBERS.find((member) => String(candidate.label ?? "").startsWith(member.name))?.id ?? null,
    songId: candidate.songId ?? null,
    attrs: candidateAttrs(candidate),
    dates: candidate.dates ?? candidate.attrs?.dates ?? null,
  }));
}

// ---- 返事を読む ----
const LEAD = /^((じゃあ|じゃ|えっと|えーと|うーん|あ、|あっ|うん|はい|そう|あの|ごめん|ごめんなさい|すみません|やっぱり|やっぱ)[、,\s]*)+/;
const ORDINAL = [
  [/^(1|一|ひと)(番目|つ目|個目|こ目|コ目)|^最初の?(方|ほう|やつ|候補)?$|^一番上|^上の|^上$|^前者|^左/, 0],
  [/^(2|二|ふた)(番目|つ目|個目|こ目|コ目)|^下の|^下$|^後者|^右/, 1],
  [/^(3|三|みっ)(番目|つ目|個目)/, 2],
  [/^(4|四|よっ)(番目|つ目|個目)/, 3],
  [/^最後|^一番下/, -1],
];
const CORRECTION = /^(違う|ちがう|違った|ちがった|違います|ちがいます|間違えた|まちがえた|いや|いや、|そっちじゃな|そうじゃな|それじゃな|じゃなくて)|もう(1|一|ひと)(つ|人|り|個|方|日|公演|曲)|もう片方|もう一方|他の方|ほかの方|他のほう|ほかのほう|別の方|別のほう|反対の方/;
// 【R22】「全員で歌うヒロインズのほうで」の「全員」は両方ではない（両方の言葉だけの返事のときだけ）
const BOTH = /^(両方|どっちも|どちらも|2つとも|二つとも|2人とも|二人とも|ふたりとも|全部|ぜんぶ|全員)(とも)?(で|が)?$/;
// 【R21】返事の終わりの頼み方（「〜のほうが聞きたい」「〜にして」「〜でいいよ」「〜を見せて」）。選ぶ言葉ではないので外す
const REQUEST_TAIL = /(が|を|は)?(聞きたい|聞きたかった|ききたい|ききたかった|知りたい|知りたかった|しりたい|見たい|見たかった|みたい|見せて|みせて|お願い|おねがい)(です|ください|下さい|な|んだけど|んですけど)?$|(に|で)して(ください|下さい|ほしい|欲しい)?$|でいい(よ|です)?$/;
// 【R21】見せた候補の並び（「上に出てた方」「下に書いてある方」「最初に出てきた方」「後に出た方」）
const POSITION = [
  [/^(一番|いちばん)?(上|うえ)(に|の|側|で)?(出|書|あ|表示|並|載|の(方|ほう))|^(最初|先|さき)に(出|書|挙|言|表示|並|載)|^(前|まえ)(に|の|側)(出|書|表示|並|載)/, 0],
  [/^(一番|いちばん)(下|した)|^(最後|後|あと)に(出|書|挙|言|表示|並|載)|^(後ろ|うしろ)(に|の|側)?(出|書|表示|並|載|の(方|ほう))/, -1],
  [/^(下|した)(に|の|側|で)?(出|書|あ|表示|並|載|の(方|ほう))/, "below"],
  // 【R23】「（いま）2番目に書いてくれた日のほう」「3番目に出てた公演」
  [/^(いま|今|さっき)?[、,\s]*(2|二)番目に(出|書|挙|言|表示|並|載)/, 1],
  [/^(いま|今|さっき)?[、,\s]*(3|三)番目に(出|書|挙|言|表示|並|載)/, 2],
  [/^(いま|今|さっき)?[、,\s]*(1|一)番目に(出|書|挙|言|表示|並|載)/, 0],
];
const RECENT = /新しい(方|ほう)|最近の(方|ほう)|後の(方|ほう)|あとの(方|ほう)|最新の?(方|ほう)?$|新しいの/;
const OLD = /古い(方|ほう)|昔の(方|ほう)|前の(方|ほう)|先の(方|ほう)|初めての(方|ほう)|最初にやった|古いの/;

function relativeYear(text, today) {
  const year = Number(String(today ?? "").slice(0, 4));
  if (/(20\d{2})年/.test(text)) return /(20\d{2})年/.exec(text)[1];
  if (!year) return null;
  if (/今年/.test(text)) return String(year);
  if (/去年|昨年/.test(text)) return String(year - 1);
  if (/一昨年|おととし/.test(text)) return String(year - 2);
  return null;
}

// options：{ today, parseQuestion, pickMemberByWord（qaRefs）, memberNameOf }
// 戻り値：null（返事ではない）／{ kind: "choose", index, candidate, note, correction }／{ kind: "both", candidates, note }／{ kind: "again", candidates, text }
export function resolveClarifyReply(rawText, conversation, options = {}) {
  const dialog = conversation?.dialog;
  const clarify = dialog?.clarify;
  if (!clarify?.candidates?.length) return null;
  const pending = clarify.chosen === null;
  // 選んだ後は、言い直しだけを受け付ける（それ以外の質問はふつうに答える）
  const rawReply = String(rawText ?? "").normalize("NFKC").trim();
  // 【R18】「やっぱり名古屋の方を教えて」：頭の「やっぱり」は言い直し
  // 【R26】選んだあとの「ごめん、〜のほうだった」も言い直し
  const changedMind = /^(やっぱり|やっぱ)/.test(rawReply.replace(/^(じゃあ|じゃ|えっと|うーん|あ、|あっ|ごめん)[、,\s]*/, "")) || /^(ごめん|ごめんなさい|すみません)[、,\s]*.{1,24}(だった|でした)[。！!]*$/.test(rawReply.replace(/^(あ|あっ|えっと|えーと|うーん|あの)[、,\s]*/, ""))
    // 【v445】選んだあとの「19日の方だった」「DAY2のほうでした」：「〜の方だった」で終わる返事も言い直し
    || (!pending && /^.{1,20}(の方|のほう)(だった|でした)[。！!]*$/.test(rawReply.replace(/^(あ|あっ|えっと|えーと|うーん|あの)[、,\s]*/, "")));
  let text = rawReply.replace(LEAD, "").replace(/[。！!？?]+$/, "").replace(/(を)?(教えて|おしえて)(ください|下さい)?$/, "").replace(REQUEST_TAIL, "");
  // 【R21】「やっぱり2曲とも知りたい。それぞれのセンターを教えて」：両方の言葉で始まる返事は、続きの言葉（元の質問の言い直し）があっても両方
  const bothLead = /^(両方|どっちも|どちらも|2つとも|二つとも|2曲とも|二曲とも|2人とも|二人とも|ふたりとも|全部)(とも)?(知りたい|教えて|お願い|で)?/.exec(text);
  if (bothLead && (pending || changedMind) && text.length <= 40) return { kind: "both", candidates: clarify.candidates, note: `前に確かめた候補の全部（${clarify.candidates.map((candidate) => candidate.label).join("・")}）について、元の質問（${clarify.original}）に答えています。` };
  // 【R26】言い直しの返事（「そっちじゃなくてもう1人の斎藤さんのほうだった」）は、名前がかなになって長くなるので少し長くまで読む
  if (!text || text.length > (CORRECTION.test(text) ? 32 : 24)) return null;
  const correction = CORRECTION.test(text) || changedMind;
  if (!pending && !correction) return null;
  const candidates = clarify.candidates;
  // 言い直しのときは、選んだ候補を除いた残りから選ぶ
  const pool = correction && !pending ? candidates.map((candidate, index) => ({ candidate, index })).filter((entry) => entry.index !== clarify.chosen) : candidates.map((candidate, index) => ({ candidate, index }));
  text = text.replace(CORRECTION, " ").replace(/^[、,\s]+/, "").trim();
  const core = text.replace(/(だった|でした|だよ|です)$/, "").replace(/(のほう|の方|ほう|方|で|です|でお願い|をお願い|がいい|かな|のやつ|のこと|の)$/g, "").trim();
  const choose = (entry, how) => ({ kind: "choose", index: entry.index, candidate: entry.candidate, correction: correction && !pending, note: `${correction && !pending ? "言い直しを受けて、" : "前に確かめた候補から"}「${entry.candidate.label}」を選んだとして、元の質問（${clarify.original}）に答えています（${how}）。` });
  // 両方
  if ((BOTH.test(core) || BOTH.test(text)) && pending) return { kind: "both", candidates: pool.map((entry) => entry.candidate), note: `前に確かめた候補の全部（${pool.map((entry) => entry.candidate.label).join("・")}）について、元の質問（${clarify.original}）に答えています。` };
  // 言い直しで、残りが1つ：その候補（返事に別の日付・名前があっても、候補は1つしか残っていない）
  if (correction && !pending && pool.length === 1) return choose(pool[0], "残りの候補");
  if (!core) return correction && !pending ? { kind: "again", candidates: pool.map((entry) => entry.candidate), text: `どれのことですか？（前に選んだ「${candidates[clarify.chosen].label}」以外の候補です）` } : null;
  const key = (value) => String(value ?? "").normalize("NFKC").replace(/[「」『』（）()\s"]/g, "").toLowerCase();
  // 0. 「3周年のほう」：候補の名前の「3rd ANNIVERSARY」「3周年」
  const anniversary = /(\d{1,2})周年/.exec(core);
  if (anniversary) {
    const n = Number(anniversary[1]);
    const hit = pool.filter((entry) => new RegExp(`(^|[^0-9])${n}(st|nd|rd|th)[ ]*ANNIVERSARY|${n}周年`, "i").test(String(entry.candidate.label ?? "")));
    if (hit.length === 1) return choose(hit[0], "周年");
  }
  // 1. 名前（候補の名前の一部・候補の名前を含む返事）
  const byLabel = pool.filter((entry) => core.length >= 2 && (key(entry.candidate.label).includes(key(core)) || key(core).includes(key(entry.candidate.label))));
  if (byLabel.length === 1) return choose(byLabel[0], "名前");
  // 1a. 【R21】返事の言葉のかたまり（「ロッキンのやつ」「Timeless Talesのツアーの時のほう」）：正規化と略称の言いかえ（options.normalizeLabel）をして、
  //     ちょうど1つの候補の名前にだけ入っているかたまりがあれば、その候補（全部の候補に入っている言葉・年・数字は手がかりにしない）
  if (options.normalizeLabel) {
    const labels = pool.map((entry) => options.normalizeLabel(entry.candidate.label));
    const chunks = core.split(/[のでがをはと、,\s]|やつ|とき|時|ほう|方/).map((chunk) => chunk.trim()).filter((chunk) => chunk.length >= 2 && !/^\d+$|^(20\d{2})年?$|^\d+日目?$|^(初日|最終日|昼|夜|ツアー|公演|ライブ|コンサート)$/.test(chunk));
    const singles = new Set();
    chunks.forEach((chunk) => {
      const norm = options.normalizeLabel(chunk);
      if (norm.length < 2 || (norm.length < 3 && !/[一-龯]/.test(norm))) return;
      const hits = labels.map((label, index) => (label.includes(norm) ? index : -1)).filter((index) => index >= 0);
      if (hits.length === 1) singles.add(hits[0]);
    });
    if (singles.size === 1) return choose(pool[[...singles][0]], "名前");
  }
  // 1b. 場所（「東京の方」「名古屋の方」）：候補の会場・都市の言葉
  const byPlace = pool.filter((entry) => core.length >= 2 && entry.candidate.attrs?.place && key(entry.candidate.attrs.place).includes(key(core)));
  if (byPlace.length === 1) return choose(byPlace[0], "場所");
  // 1c. 【R18】選ぶ言葉のあとに別の聞き方が続く（「東京の方まであと何日？」）：場所で選んで、その聞き方で聞き直す
  const withTail = pending ? /^(.{1,12}?)(の方|のほう|の公演)(まで|は|の|って|で)?(.{2,})$/.exec(text) : null;
  if (withTail) {
    const hits = pool.filter((entry) => entry.candidate.attrs?.place && key(entry.candidate.attrs.place).includes(key(withTail[1])));
    if (hits.length === 1) {
      const name = String(hits[0].candidate.attrs.place).split(" ")[0];
      return { ...choose(hits[0], "場所"), candidate: { ...hits[0].candidate, question: `${name}${withTail[3] ?? "の"}${withTail[4]}`, rerun: null } };
    }
  }
  // 2. メンバーの名前・愛称（「樹愛羅のほう」）
  const memberIds = options.parseQuestion ? options.parseQuestion(core).memberIds ?? [] : [];
  if (memberIds.length === 1) {
    const hit = pool.filter((entry) => entry.candidate.memberId === memberIds[0] || (options.memberNameOf && String(entry.candidate.label).startsWith(options.memberNameOf(memberIds[0]))));
    if (hit.length === 1) return choose(hit[0], "名前");
    // 【R21】メンバーではない候補（卒業コンサートなど）：候補の名前にその人の名前が入っているもの（「なぎさちゃんの卒コンのほう」）
    if (options.memberNameOf && !pool.some((entry) => entry.candidate.memberId)) {
      const name = options.memberNameOf(memberIds[0]);
      const byName = name ? pool.filter((entry) => String(entry.candidate.label ?? "").normalize("NFKC").includes(name)) : [];
      if (byName.length === 1) return choose(byName[0], "名前");
    }
  }
  // 3a. 【R21】候補の並びの言い方（「上に出てた方」「下に書いてある方」）。「下の方」は2つのときだけ2つ目（3つ以上なら、どれかを確かめる）
  // 【R25】「今の答えで後ろに並んでた日のほう」：前の答え・候補を指す言葉（今の答えで・さっきの候補の）は外して読む
  const positionCore = core.replace(/^(いま|今|さっき)の(答え|回答|候補|一覧|リスト|話)(で|の|に|では)?[、,\s]*/, "");
  for (const [pattern, index] of POSITION) {
    if (!pattern.test(positionCore)) continue;
    const entry = index === "below" ? (pool.length === 2 ? pool[1] : null) : index === -1 ? pool.at(-1) : pool[index];
    if (entry) return choose(entry, "順番");
    return { kind: "again", candidates: pool.map((item) => item.candidate), text: `候補は${pool.length}つです。どれのことですか？` };
  }
  // 3. 順番（「2番目」「下の方」）：見せた候補の並びで
  for (const [pattern, index] of ORDINAL) {
    if (!pattern.test(core)) continue;
    const entry = index === -1 ? pool.at(-1) : pool[index];
    if (entry) return choose(entry, "順番");
    return { kind: "again", candidates: pool.map((item) => item.candidate), text: `候補は${pool.length}つです。どれのことですか？` };
  }
  // 3b. 【v445】見せた並びを、前置き（「いま挙がった中の」「2つ挙がったうちの」「リストの」「一覧の」）のあとで言う返事
  //     （「いま挙がった中の2番目の曲で」「リストの2つ目に出てきた方」「一覧の頭に書いてあったほう」「先に名前が出てきたほう」「いま出た中で最後に挙がったやつ」）
  const shown = readShownPosition(core, pool.length);
  if (shown !== null) {
    const entry = shown < 0 ? pool.at(shown) : pool[shown];
    if (entry) return choose(entry, "順番");
    return { kind: "again", candidates: pool.map((item) => item.candidate), text: `候補は${pool.length}つです。どれのことですか？` };
  }
  // 4. 日目・昼夜（「2日目」「夜公演」）
  const day = /(\d)日目|DAY\s*(\d)/i.exec(core);
  if (day || /初日|最終日|千秋楽/.test(core)) {
    const n = day ? Number(day[1] ?? day[2]) : null;
    let hit = n ? pool.filter((entry) => entry.candidate.attrs.day === n) : [];
    if (!hit.length && /初日/.test(core)) hit = pool.slice().sort((a, b) => String(a.candidate.attrs.date).localeCompare(String(b.candidate.attrs.date))).slice(0, 1);
    if (!hit.length && /最終日|千秋楽/.test(core)) hit = pool.slice().sort((a, b) => String(b.candidate.attrs.date).localeCompare(String(a.candidate.attrs.date))).slice(0, 1);
    if (hit.length === 1) return choose(hit[0], "日目");
  }
  const time = /昼/.test(core) ? "昼" : /夜/.test(core) ? "夜" : /第?1部/.test(core) ? "1部" : /第?2部/.test(core) ? "2部" : null;
  if (time) {
    const hit = pool.filter((entry) => entry.candidate.attrs.time === time);
    if (hit.length === 1) return choose(hit[0], "昼夜");
  }
  // 4b. 【R21】日にち（「18日のほう」「10月19日の方」）：候補の公演の日と合うもの（年の無い書き方）
  const monthDay = /(?:^|[^0-9年])(?:(\d{1,2})月)?(\d{1,2})日(?!目)/.exec(core);
  if (monthDay && !/(20\d{2})年/.test(core)) {
    const tail = `${monthDay[1] ? `-${String(monthDay[1]).padStart(2, "0")}` : ""}-${String(monthDay[2]).padStart(2, "0")}`;
    const hit = pool.filter((entry) => (entry.candidate.attrs.dates?.length ? entry.candidate.attrs.dates : [entry.candidate.attrs.date]).some((date) => String(date ?? "").endsWith(tail)));
    if (hit.length === 1) return choose(hit[0], "日にち");
  }
  // 5. 日付（「2021年1月17日の方」）・年（「去年の方」「2023年のほう」）
  const fullDate = /(20\d{2})年(\d{1,2})月(\d{1,2})日/.exec(core);
  if (fullDate) {
    const iso = `${fullDate[1]}-${String(fullDate[2]).padStart(2, "0")}-${String(fullDate[3]).padStart(2, "0")}`;
    const hit = pool.filter((entry) => (entry.candidate.attrs.dates ?? [entry.candidate.attrs.date]).includes(iso));
    if (hit.length === 1) return choose(hit[0], "日付");
  }
  const year = relativeYear(core, options.today);
  if (year) {
    const hit = pool.filter((entry) => (entry.candidate.attrs.years ?? [entry.candidate.attrs.year]).includes(year));
    if (hit.length === 1) return choose(hit[0], "年");
    if (!hit.length) return { kind: "again", candidates: pool.map((entry) => entry.candidate), text: `候補に${year}年のものはありません。どれのことですか？` };
  }
  // 6. 新しい方・古い方
  if (RECENT.test(core) || OLD.test(core)) {
    // 【R24】曲の候補は、曲の発売日で比べる（候補に日付が無いとき）
    const dateOf = (entry) => entry.candidate.attrs.date ?? (entry.candidate.songId && options.songOf ? options.songOf(entry.candidate.songId)?.releaseDate ?? null : null);
    pool.forEach((entry) => { if (!entry.candidate.attrs.date && dateOf(entry)) entry.candidate = { ...entry.candidate, attrs: { ...entry.candidate.attrs, date: dateOf(entry) } }; });
    const dated = pool.filter((entry) => entry.candidate.attrs.date);
    if (dated.length === pool.length && dated.length >= 2) {
      const sorted = dated.slice().sort((a, b) => a.candidate.attrs.date.localeCompare(b.candidate.attrs.date));
      return choose(RECENT.test(core) ? sorted.at(-1) : sorted[0], RECENT.test(core) ? "新しい方" : "古い方");
    }
  }
  // 6b. 【R21】曲の候補の性質（「ソロで歌ってる方」「ユニット曲のほう」「表題曲のほう」）：候補の曲の登録（歌唱メンバーの数・曲の種類）で選ぶ
  if (options.songOf && pool.every((entry) => entry.candidate.songId)) {
    const songTest = /ソロ|1人で|一人で|ひとりで/.test(core) ? (song) => (song.members ?? []).length === 1 : /ユニット/.test(core) ? (song) => song.category === "ユニット曲" : /表題曲|タイトル曲/.test(core) ? (song) => song.category === "表題曲" : /全員|みんな(で|が)/.test(core) ? (song) => song.category === "全員曲" : null;
    if (songTest) {
      const hit = pool.filter((entry) => {
        const song = options.songOf(entry.candidate.songId);
        return song && songTest(song);
      });
      if (hit.length === 1) return choose(hit[0], "曲の種類");
    }
  }
  // 7. 今もいる方・卒業した方（メンバーの候補）
  const statusWord = /今も|いまも|現役|在籍|今いる|いまいる|残って/.test(core) ? "active" : /卒業|元メンバー|やめた|辞めた|抜けた/.test(core) ? "graduated" : null;
  if (statusWord) {
    const hit = pool.filter((entry) => MEMBERS.find((member) => member.id === entry.candidate.memberId)?.status === statusWord);
    if (hit.length === 1) return choose(hit[0], statusWord === "active" ? "今もいる方" : "卒業した方");
  }
  // 8. メンバーの候補の比べ方（「年上の方」「背が高い方」）
  if (options.pickMemberByWord) {
    const ids = pool.map((entry) => entry.candidate.memberId).filter(Boolean);
    if (ids.length === pool.length && ids.length >= 2) {
      const picked = options.pickMemberByWord(ids, core);
      if (picked?.length === 1) {
        const entry = pool.find((item) => item.candidate.memberId === picked[0].id);
        if (entry) return choose(entry, "比べ方");
      }
    }
  }
  return null;
}

// 【v445】見せた候補の並びの言い方を、前置きを外して読む。戻り値：0 から数えた番号（-1 は最後）／null（並びの言い方ではない）
const SHOWN_PREFIX = /^(いま|今|さっき)?[、,\s]*((\d|[一二三四])つ)?(挙が|あが|出てき|出|挙げてくれ|書いてくれ|並ん|表示され|見せてくれ)(った|た|てた|ていた)?(中|なか|うち)(で|の|から)?[、,\s]*|^(いま|今|さっき)?[、,\s]*(の)?(リスト|一覧|候補|答え|回答)(の|で|に|では|から)?[、,\s]*/;
const SHOWN_VERB = "(に|の)?(名前が)?(出|書|挙|あが|言|表示|並|載|あっ|あった)";
function readShownPosition(core, size) {
  let text = String(core ?? "");
  for (let i = 0; i < 2; i += 1) text = text.replace(SHOWN_PREFIX, "").replace(/^(いま|今|さっき)[、,\s]*/, "");
  if (!text || text === core && !new RegExp(SHOWN_VERB).test(text) && !/^(上から|下から)/.test(text)) {
    // 前置きが無いときは、並びの動詞（出た・書いた・挙がった）か「上から・下から」があるときだけ（「2番目に背が高い」などと取り違えない）
    if (!/^(上から|下から)/.test(text)) return null;
  }
  const number = /^(上から|下から)?(\d|[一二三四])(番目|つ目|個目|こ目)/.exec(text);
  if (number) {
    const n = { 一: 1, 二: 2, 三: 3, 四: 4 }[number[2]] ?? Number(number[2]);
    return number[1] === "下から" ? -n : n - 1;
  }
  if (new RegExp(`^((一番|いちばん)?(上|うえ|頭|あたま|先頭)|(最初|先|さき|前|まえ))${SHOWN_VERB}|^(一番|いちばん)(上|うえ)|^(頭|先頭)`).test(text)) return 0;
  if (new RegExp(`^((一番|いちばん)?(下|した)|最後|後ろ|うしろ|後|あと)${SHOWN_VERB}|^(一番|いちばん)(下|した)|^(後ろ|うしろ)$`).test(text)) return size >= 2 ? -1 : null;
  return null;
}

// 【R21】選ぶ言葉のあとに、続けて聞くことがある返事（「18日のほうの2人で、年下なのは？」「夜公演のほうの1曲目のセンターは？」）を、
// 選ぶ部分（head）と続きの質問（tail。「その〜」を付けて前の答えを指す）に分ける。選ぶ部分だけで候補が1つに決まるときだけ
export function splitClarifyReplyTail(rawText, conversation, options = {}) {
  const clarify = conversation?.dialog?.clarify;
  if (!clarify?.candidates?.length || clarify.chosen !== null) return null;
  const raw = String(rawText ?? "").normalize("NFKC").trim();
  const match = /^(.{1,16}?)(のほう|の方|の日|の公演|の回)(の|で|は|が|って)?[、,\s]*(.{3,30})$/.exec(raw);
  if (!match) return null;
  // 返事全体を今までの読み方で読めるとき（「東京の方まであと何日？」）は分けない。続きが助詞で始まるときも分けない
  const whole = resolveClarifyReply(raw, conversation, options);
  if (/（場所）/.test(whole?.note ?? "") || /^(まで|から|に|へ|より)/.test(match[4])) return null;
  const head = `${match[1]}${match[2]}`;
  const reply = resolveClarifyReply(head, conversation, options);
  if (reply?.kind !== "choose") return null;
  const rest = match[4].replace(/^(その|この)/, "");
  if (!/[？?]$|(は|って|なの|どっち|誰|何|いつ|どこ)[？?]?$/.test(rest)) return null;
  // 「その2人で、年下なのは？」は、前の答えの2人から選ぶ質問（「その2人のうち、〜」）
  return { head, tail: `その${rest}`.replace(/^その((\d|二|三|四)(人|曲|つ))で[、,]?/, "その$1のうち、") };
}

// 【R18】「その2曲、どっちが新しい？」「その2人が一緒に歌ってる曲」：確かめたときの候補（曲・人）を指す言葉を、候補の名前に置きかえる
// 確かめたあとの答えに、同じ種類の2つ以上の答えが出ていたら（そちらを指している）、使わない
export function rewriteCandidateSet(rawText, conversation, { latestCount = 0 } = {}) {
  const clarify = conversation?.dialog?.clarify;
  if (!clarify?.candidates?.length || clarify.candidates.length < 2 || latestCount >= 2) return null;
  const raw = String(rawText ?? "").normalize("NFKC");
  const phrase = /(その|この)(2|二|3|三|4|四)(曲|人|つ|作品)(の(うち|中で))?|候補の(うち|中で)?/.exec(raw);
  const which = phrase ? null : /(どっち|どちら)(が|の方が|のほうが)/.exec(raw);
  if (!phrase && !which) return null;
  const songs = clarify.candidates.every((candidate) => candidate.songId);
  const members = clarify.candidates.every((candidate) => candidate.memberId);
  if (!songs && !members) return null;
  const names = clarify.candidates.map((candidate) => (members ? MEMBERS.find((member) => member.id === candidate.memberId)?.name : String(candidate.label).replace(/^「|」$/g, ""))).filter(Boolean);
  const joined = songs ? names.map((name) => `「${name}」`).join("と") : names.join("と");
  const text = phrase ? raw.replace(phrase[0], `${joined}${phrase[4] ? phrase[4] : members ? "が" : "の"}`).replace(/(が|の)(が|の)/, "$1") : `${joined}、${raw}`;
  return { text, note: `前に確かめた候補（${names.join("・")}）について答えています。` };
}

// 【R18】「さっきの曲」「さっき最初に聞いた曲」「さっきの東京出身の2人」：前のターン（直前より前も）の答えを、種類と手がかりの言葉で探す
// 戻り値：null／{ phrase（置きかえる言葉）, turn（見つけたターン）, kind（songs・members・works・lives）}
const BACK_KINDS = [
  [/ラジオ|番組|ドラマ|映画|連載|YouTube|チャンネル|活動/i, "activities"],
  [/CM|コマーシャル/i, "commercials"],
  [/舞台|ミュージカル|朗読劇|アニメ|ゲーム/, "stages"],
  [/曲|歌|ソロ曲|ユニット曲|表題曲/, "songs"],
  [/人|メンバー|子|2人|二人|3人|三人/, "members"],
  [/CD|シングル|アルバム/, "works"],
  [/ライブ|公演|コンサート/, "lives"],
];
export function findBackReference(rawText, conversation, normalize = (text) => text) {
  const turns = conversation?.dialog?.turns ?? [];
  if (!turns.length) return null;
  const raw = String(rawText ?? "").normalize("NFKC");
  // 【R18】「最初に聞いた曲」「一番最初に聞いた人」（「さっき」が無くても、最初に聞いたもの）
  const match = /(?:さっき|(?=(?:一番|いちばん)?最初に聞いた))(?:一番|いちばん)?(の|最初に聞いた|最初の|聞いた|話した|言った|出てきた|出た)?(.{0,14}?)(曲|歌|ソロ曲|ユニット曲|表題曲|人|メンバー|子|2人|二人|3人|三人|CD|シングル|アルバム|ライブ|公演|コンサート|ラジオ|番組|ドラマ|映画|連載|CM|舞台|ミュージカル|朗読劇|アニメ|ゲーム)(たち)?/i.exec(raw);
  if (!match) return null;
  const kind = BACK_KINDS.find(([pattern]) => pattern.test(match[3]))?.[1];
  const descriptor = normalize(String(match[2] ?? "").replace(/^(の|に)|の$/g, ""));
  const first = /最初/.test(match[1] ?? "");
  // 直前のターンより前（直前を指すなら「その」を使うはず）。答えたターンで、その種類の答えがあるもの
  const hasKind = (turn) => turn.status === "answer" && (turn.frame?.byKind?.[kind]?.length || turn.frame?.kind === kind);
  let pool = turns.slice(1).filter(hasKind);
  // 【R18】前のターンより前に無ければ、直前のターン（「さっきのソロ曲」が直前の答えを指すこともある）
  if (!pool.length && turns.length === 1) pool = turns.slice(0, 1).filter(hasKind);
  if (!pool.length) return null;
  const byDescriptor = descriptor ? pool.filter((turn) => normalize(`${turn.question} ${turn.effectiveQuestion ?? ""}`).includes(descriptor)) : [];
  const chosen = (byDescriptor.length ? byDescriptor : pool);
  const turn = first ? chosen.at(-1) : chosen[0];
  return { phrase: match[0], turn, kind, ids: turn.frame?.byKind?.[kind] ?? turn.frame?.ids ?? [] };
}

// 選んだことを残す
export function markClarifyChosen(conversation, index) {
  const dialog = ensureDialog(conversation);
  if (!dialog?.clarify) return;
  dialog.clarify.chosen = index;
  dialog.clarify.confirmed = true;
  dialog.clarify.chosenAt = dialog.turnCount + 1;
}

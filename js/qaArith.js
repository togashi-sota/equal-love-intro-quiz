// 質問AI：日付の計算と、2つの値の差（演算の型）（R21・2026-12-03新設）。DOM に触れない。
//
// 質問を「演算」と「演算に使う値の取り方」に分けて答える：
//   曜日（〜は何曜日）／経った日数（〜から今日まで何日）／あと何日（〜まであと何日）／2つの日の間（AからBまで何日）／
//   そのときの年齢（〜のとき何歳）／2つの値の差（AはBより何枚多い・AとBは何日早い・何歳差・身長差）
// 値は、ふつうの質問として答えた答え（tools.ask）から取る：「Xはいつ？」の答えの日付・「Xの初週売上は？」の答えの数。
//   答えの日付・数がちょうど1つに決まるときだけ使う（2つ以上・無いときは計算しない＝推測で確定しない）。
//   人の誕生日・身長は、メンバーのデータ（tools.memberOf）から直接取る（構造の値）。
// 「その日」「その放送日」「その2人」のように前の答えを指すときは、会話の状態（tools.lastDate・tools.lastPair）を使う。
// 計算した答えには、何から計算したか（使った値と、その値を出した答え）を詳細に書く。

const DAY_MS = 86400000;
const WEEKDAYS = "日月火水木金土";

export function isoOf(y, m, d) {
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}
export function jpDate(iso) {
  const [y, m, d] = String(iso).split("-").map(Number);
  return `${y}年${m}月${d}日`;
}
export function daysBetween(from, to) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}
export function weekdayOf(iso) {
  return WEEKDAYS[new Date(`${iso}T00:00:00Z`).getUTCDay()];
}
function ageOn(birthday, date) {
  const years = Number(date.slice(0, 4)) - Number(birthday.slice(0, 4));
  return date.slice(5) < birthday.slice(5) ? years - 1 : years;
}

// 答えの本文の日付（ちょうど1つのときだけ）
export function singleDateOf(answer) {
  if (answer?.status !== "answer") return null;
  if (answer.subjectDate && /^\d{4}-\d{2}-\d{2}$/.test(answer.subjectDate)) return answer.subjectDate;
  const dates = [...new Set([...String(answer.text ?? "").matchAll(/((?:19|20)\d{2})年(\d{1,2})月(\d{1,2})日/g)].map((m) => isoOf(m[1], m[2], m[3])))];
  return dates.length === 1 ? dates[0] : null;
}

// 答えの本文の数（単位つき。ちょうど1つのときだけ）。「33万枚」は 330000（man：万で書かれていたか）
export function singleNumberOf(answer, unit) {
  if (answer?.status !== "answer") return null;
  const re = new RegExp(`([0-9][0-9,]*(?:\\.[0-9]+)?)(万)?${unit}`, "g");
  const found = [...String(answer.text ?? "").normalize("NFKC").matchAll(re)].map((m) => ({ value: Math.round(Number(m[1].replace(/,/g, "")) * (m[2] ? 10000 : 1)), man: Boolean(m[2]) }));
  const values = [...new Set(found.map((entry) => entry.value))];
  return values.length === 1 ? { value: values[0], man: found[0].man } : null;
}

// 「Xが発表されてから」の「発表」のような出来事の言葉：値を取った答えにも、同じ言葉が出ているか（別の日を答えた答えを使わない）
const EVENT_WORDS = ["発表", "発売", "デビュー", "結成", "卒業", "加入", "開催", "放送", "配信", "公開", "始ま", "開始", "就任", "誕生", "初披露", "初めて", "最初", "決定", "解禁", "オープン"];
function eventWordsOk(target, answerText) {
  const words = EVENT_WORDS.filter((word) => target.includes(word));
  return words.every((word) => answerText.includes(word) || (word === "発売" && /に出た|発売/.test(answerText)) || ((word === "初めて" || word === "最初") && /初めて|最初|初|一番古い|いちばん古い|最も古い/.test(answerText)) || (word === "始ま" && /から|開始|始/.test(answerText)));
}

// ---- 質問を演算の型に読む ----
const DIFF_UNIT = /何(万)?(枚|日|歳|cm|センチ|回|曲|人|年)|いくつ/;
export function readArithFrame(rawText) {
  const raw = String(rawText ?? "").normalize("NFKC").trim().replace(/[？?]+$/, "");
  // 2つの値の差（「AはBより何枚多い」「AとB、どっちが先で何日早い」「何歳差」「身長差」「いくつ離れてる」「何万枚増えた」）
  if (/(何(万)?(枚|日|歳|cm|センチ|回|曲|人|年)(の)?(差|多|少な|早|遅|高|低|上|下|増え|減っ|離れ|違))|差(は|って|が)?(何|いくつ|どれ)|(何|いくつ)(の)?差|いくつ離れ|身長差|年の差|歳の差/.test(raw)) {
    const unit = /身長|背|cm|センチ/.test(raw) ? "cm" : /枚/.test(raw) ? "枚" : /何日|日早|日遅/.test(raw) ? "日" : /歳|年の差|いくつ離れ|年上|年下/.test(raw) ? "歳" : /回/.test(raw) ? "回" : /曲/.test(raw) ? "曲" : null;
    if (unit) return { op: "diff", unit, raw };
  }
  // 曜日
  if (/何曜/.test(raw) && !/毎週|放送は何曜|放送って何曜|何曜日に(やって|放送|配信)|ラジオ|番組って何曜/.test(raw)) {
    const target = raw.replace(/(って|は|が|の)?(何曜日?|何曜)(だった|でした|ですか|になる|だっけ)?.*$/, "").trim();
    if (target) return { op: "weekday", target, raw };
  }
  // 2つの日の間（「AからBまで何日」「AとBの発売日は何日離れてる」）
  const between = /^(.+?)(から|より)(.+?)(の(発売|日))?まで(の)?(、)?(何日|何日間)/.exec(raw);
  if (between && !/^(今日|いま|今|現在)$/.test(between[3].replace(/(で|は)$/, ""))) return { op: "daysBetween", a: between[1], b: `${between[3]}${between[4] ?? ""}`, raw };
  // 経った日数（「Xから今日まで何日たった」「Xから今日で何日」）
  const since = /^(.+?)(から|より)[、,\s]*(今日|いま|今|現在)(まで|で)?(で)?(、)?(何日|何日間)/.exec(raw);
  if (since) return { op: "daysSince", target: since[1], raw };
  // 【R27】「Xから何日たった？」（今日の言葉が無い言い方）
  const sinceBare = /^(.+?)(から|より)[、,\s]*何日(たった|経った|経過した|経過|たつ|経つ)/.exec(raw);
  if (sinceBare && !/まで/.test(sinceBare[1])) return { op: "daysSince", target: sinceBare[1], raw };
  // 【R27】「Xの誕生日が次に来るのは、あと何日先？」「Xが来るまであと何日？」：「X まであと何日」と同じ
  const comes = /^(.+?)(が|は)(次に|今度)?(来る|くる|やってくる)(のは|まで)?[、,\s]*(今日から)?(あと)?何日(先|後)?/.exec(raw);
  if (comes) return { op: "daysUntil", target: comes[1].replace(/お誕生日/g, "誕生日"), raw };
  // あと何日（「Xまで今日からあと何日」「今日からXまで何日」）
  const until = /^(?:今日から)?(.+?)まで[、,\s]*(今日から)?(あと)?(何日|何日間)/.exec(raw);
  if (until && !/から/.test(until[1].replace(/^今日から/, ""))) return { op: "daysUntil", target: until[1].replace(/^今日から/, ""), raw };
  // そのときの年齢（「Xとき何歳」「その日でその人は何歳」）
  const ageAt = /^(.+?)(とき|時|当時|その日|の日)(、|に|で|は)?[、,\s]*(.{0,12}?)(は)?(何歳|いくつ)/.exec(raw);
  if (ageAt && !/今|現在|今日/.test(ageAt[1].slice(-3))) return { op: "ageAt", event: `${ageAt[1]}${ageAt[2] === "その日" || ageAt[2] === "の日" ? ageAt[2] : ""}`, person: ageAt[4], raw };
  return null;
}

// ---- 値を取る ----
// 「その日」「その放送日」「その発売日」「その初日」：前の答えの日付
const DATE_REF = /^(じゃあ|では)?[、,\s]*(その|この|同じ)(日|放送日|日付|発売日|初日|最終日|公演の日|放送|回|とき|時)$/;

function stripTail(text) {
  return String(text ?? "").replace(/^(じゃあ|では|ちなみに|あと)[、,\s]*/, "").replace(/[、,\s]+$/, "").replace(/(が|は|の|を|って|で|に)$/, "").trim();
}

// X の日付：前の答え → 名前の言い方（「Xはいつ？」などをふつうの質問として答える）
function dateOfTarget(targetText, tools) {
  const target = stripTail(targetText);
  if (!target) return null;
  // 【R27】日付そのもの（「2026年10月15日から何日たった？」）
  const literal = /^(20\d{2}|19\d{2})年(\d{1,2})月(\d{1,2})日(の公演|のライブ|の放送)?$/.exec(target);
  if (literal) return { date: isoOf(Number(literal[1]), Number(literal[2]), Number(literal[3])), from: "質問の日付" };
  if (DATE_REF.test(target) || /^(その|この)(日|放送日|日付|発売日)/.test(target)) {
    const date = tools.lastDate?.();
    return date ? { date, from: "前の答えの日付" } : null;
  }
  const verbal = target.replace(/(されて|して)$/, (m) => (m === "されて" ? "された" : "した")).replace(/([^さし])て$/, "$1た");
  const tries = [`${target}はいつ？`, `${verbal}のはいつ？`, `${target.replace(/(が|を)(発売|発表|開催|放送|配信|公開|結成|卒業|加入|デビュー)(されて|して|された|した)?$/, "の$2日")}は？`];
  for (const question of [...new Set(tries)]) {
    const answer = tools.ask(question);
    const date = singleDateOf(answer);
    // 【R22】一覧から一番古いものを選んだ答え（「〜が初めて出たのはいつ？」）は、「初めて」を答えたことにする
    const pickedOldest = answer.intent === "resultPick" && answer.resultSet?.order === "asc" ? " 一番古い" : "";
    if (date && !eventWordsOk(target, `${answer.text ?? ""} ${answer.contextNote ?? ""}${pickedOldest}`)) continue;
    if (date) return { date, from: `「${question}」の答え（${String(answer.text ?? "").slice(0, 80)}）`, songId: answer.answerSongId ?? null };
  }
  return null;
}

// ---- 演算ごとに答える ----
// tools：{ ask(text), today, lastDate(), lastMembers(), lastPair(), memberOf(id), membersIn(text), nameOf(id) }
// 戻り値：null（この型では答えない）／{ text, details, value, answerDate, answerMemberId }
export function answerArithFrame(frame, tools) {
  if (!frame) return null;
  const today = tools.today;
  if (frame.op === "weekday") {
    const found = dateOfTarget(frame.target, tools);
    if (!found) return null;
    return { text: `${jpDate(found.date)}は${weekdayOf(found.date)}曜日です。`, details: [`日付は${found.from}から取りました。`], answerDate: found.date };
  }
  if (frame.op === "daysSince") {
    const found = dateOfTarget(frame.target, tools);
    if (!found || found.date > today) return null;
    const days = daysBetween(found.date, today);
    return { text: `${jpDate(found.date)}から今日（${jpDate(today)}）までで、${days}日たちました。`, details: [`日付は${found.from}から取りました。`, "日数は日付の引き算です（始まりの日を数えない数え方）。"], answerDate: found.date, value: days };
  }
  if (frame.op === "daysUntil") {
    const found = dateOfTarget(/誕生日|バースデー/.test(frame.target) ? frame.target.replace(/バースデー/g, "誕生日").replace(/(次の)?誕生日/, "次の誕生日") : frame.target, tools);
    if (!found || found.date < today) return null;
    const days = daysBetween(today, found.date);
    return { text: `${jpDate(found.date)}まで、今日（${jpDate(today)}）からあと${days}日です。`, details: [`日付は${found.from}から取りました。`], answerDate: found.date, value: days };
  }
  if (frame.op === "daysBetween") {
    const a = dateOfTarget(frame.a, tools);
    const b = a ? dateOfTarget(frame.b, tools) : null;
    if (!a || !b || a.date === b.date) return null;
    const [from, to] = a.date < b.date ? [a, b] : [b, a];
    const days = daysBetween(from.date, to.date);
    return { text: `${jpDate(from.date)}から${jpDate(to.date)}までは${days}日です。`, details: [`1つ目の日付：${a.from}`, `2つ目の日付：${b.from}`], value: days };
  }
  if (frame.op === "ageAt") {
    const people = tools.membersIn(frame.person) ?? [];
    const ids = people.length ? people : tools.membersIn(frame.raw)?.length ? tools.membersIn(frame.raw) : /その人|その子|センター|その方|彼女/.test(frame.raw) ? tools.lastMembers() : [];
    if (ids.length !== 1) return null;
    const member = tools.memberOf(ids[0]);
    if (!member?.birthday) return null;
    const found = dateOfTarget(frame.event, tools);
    if (!found || found.date < member.birthday) return null;
    const age = ageOn(member.birthday, found.date);
    return { text: `${jpDate(found.date)}の時点で、${member.name}は${age}歳です（${jpDate(member.birthday)}生まれ）。`, details: [`日付は${found.from}から取りました。`], answerMemberId: member.id, value: age };
  }
  if (frame.op === "diff") return answerDiff(frame, tools);
  return null;
}

// 2つの値の差：比べる2つ（名前で書いた2つ／前の答えの2つ）と、比べる性質（誕生日・身長・数）
function answerDiff(frame, tools) {
  // 「」『』の中（曲名の読点など）は、2つに分けるときに切らない（印に置きかえて、あとで戻す）
  const quoted = [];
  const raw = frame.raw.replace(/[「『][^」』]{1,40}[」』]/g, (whole) => `${quoted.push(whole) - 1}`);
  const restore = (text) => String(text ?? "").replace(/(\d+)/g, (whole, index) => quoted[Number(index)]);
  // 比べる2つ：「AはBより」「AとB」／前の答えの2つ（「その2人」「その2作」「2人は」）
  let pair = null;
  let attrText = raw;
  const than = /^(.*?)([^、,\s]{1,24}?)は([^、,\s]{1,24}?)より(.*)$/.exec(raw);
  const and = /^([^、,\s]{1,24}?)と([^、,\s]{1,24}?)(、|,|で|の|は|って)(.*)$/.exec(raw);
  if (than) {
    pair = [than[2], than[3]].map(restore);
    attrText = restore(`${than[1]}${than[4]}`);
  } else if (and && !/^(その|この)/.test(and[1])) {
    pair = [and[1], and[2]].map(restore);
    attrText = restore(and[4]);
  } else if (/^(じゃあ|では)?[、,\s]*(その|この|さっきの)(2|二|ふた)(作|枚|曲|つ|公演)/.test(raw)) {
    // 前の答えの一覧の2つ（「その2作のBillboard初週の差は？」）
    const last = tools.lastPair?.() ?? null;
    if (last?.length === 2) {
      pair = last;
      attrText = restore(raw.replace(/^(じゃあ|では)?[、,\s]*(その|この|さっきの)(2|二|ふた)(作|枚|曲|つ|公演)(の|で|は)?/, ""));
    }
  }
  const people = pair ? pair.map((text) => tools.membersIn(text)) : null;
  let memberIds = people && people.every((ids) => ids?.length === 1) ? people.map((ids) => ids[0]) : null;
  if (!pair && /(その|この|さっきの)?(2|二|ふた)(人|り)|2人|二人/.test(raw)) {
    const last = tools.lastMembers();
    if (last.length === 2) memberIds = last;
  }
  // 人の誕生日・身長（構造の値）
  if (memberIds && memberIds[0] !== memberIds[1]) {
    const [a, b] = memberIds.map((id) => tools.memberOf(id));
    if (!a || !b) return null;
    if (frame.unit === "cm") {
      if (!Number.isFinite(a.heightCm) || !Number.isFinite(b.heightCm)) return null;
      const [hi, lo] = a.heightCm >= b.heightCm ? [a, b] : [b, a];
      const diff = Math.round((hi.heightCm - lo.heightCm) * 10) / 10;
      return { text: diff === 0 ? `${a.name}と${b.name}の身長は同じ（${a.heightCm}cm）です。` : `${hi.name}のほうが${diff}cm高いです（${hi.name} ${hi.heightCm}cm・${lo.name} ${lo.heightCm}cm）。`, details: ["身長はメンバーの登録のデータです。"], value: diff, answerMemberIds: [a.id, b.id] };
    }
    if (frame.unit === "日" || frame.unit === "歳") {
      if (!a.birthday || !b.birthday || a.birthday === b.birthday) return null;
      const [older, younger] = a.birthday < b.birthday ? [a, b] : [b, a];
      const days = daysBetween(older.birthday, younger.birthday);
      const yearsText = `${older.name}が${jpDate(older.birthday)}生まれ、${younger.name}が${jpDate(younger.birthday)}生まれ`;
      if (frame.unit === "日") return { text: `生まれたのは${older.name}のほうが先で、${days}日早いです（${yearsText}）。`, details: ["誕生日はメンバーの登録のデータです。日数は誕生日の引き算です。"], value: days, answerMemberIds: [older.id, younger.id] };
      const ageA = ageOn(older.birthday, tools.today);
      const ageB = ageOn(younger.birthday, tools.today);
      return { text: `${older.name}のほうが年上で、今の年齢は${ageA}歳と${ageB}歳なので${ageA - ageB}歳差です（${yearsText}。生まれた日の差は${days}日）。`, details: ["誕生日はメンバーの登録のデータです。"], value: ageA - ageB, answerMemberIds: [older.id, younger.id] };
    }
    return null;
  }
  if (!pair) return null;
  const label = (text) => tools.workTitle?.(text) ?? (/^\d+(st|nd|rd|th)$/i.test(text) ? `${text}シングル` : text);
  // 日の差（「AとBの発売日は何日離れてる」）：それぞれの日付を取って引き算
  if (frame.unit === "日") {
    const attrDate = attrText.replace(/(は|って|が)?(何日|いくつ).*$/, "").replace(/^[、,\s]+|[、,\s]+$/g, "").replace(/^の/, "").trim();
    const dates = pair.map((text) => dateOfTarget(`${label(text)}${attrDate ? `の${attrDate}` : ""}`, tools) ?? dateOfTarget(label(text), tools));
    if (dates.some((entry) => !entry) || dates[0].date === dates[1].date) return null;
    const days = Math.abs(daysBetween(dates[0].date, dates[1].date));
    const [first, second] = dates[0].date < dates[1].date ? [0, 1] : [1, 0];
    return { text: `${label(pair[first])}（${jpDate(dates[first].date)}）のほうが${days}日早いです（${label(pair[second])}は${jpDate(dates[second].date)}）。`, details: dates.map((entry, index) => `${label(pair[index])}：${entry.from}`), value: days };
  }
  // 数（売上の枚数など）：それぞれを「Xの（性質）は？」として答えて、答えの数の差を取る
  if (frame.unit !== "枚") return null;
  const attr = attrText.replace(DIFF_UNIT, "").replace(/(の)?(差|多い|少ない|多く|少なく|増えた|減った|違う)(の|か)?(は|って|が)?.*$/, "").replace(/^[、,\s]+|[、,\s]+$/g, "").replace(/(で|は|が|の)$/, "").trim();
  if (!attr || attr.length < 2) return null;
  const values = pair.map((text) => {
    const question = `${label(text)}の${attr}は？`;
    const answer = tools.ask(question);
    const number = singleNumberOf(answer, "枚");
    return { text: label(text), value: number?.value ?? null, man: number?.man ?? false, from: String(answer?.text ?? "").slice(0, 90) };
  });
  if (values.some((entry) => entry.value === null)) return null;
  const [a, b] = values;
  const diff = Math.abs(a.value - b.value);
  const more = a.value >= b.value ? a : b;
  const less = more === a ? b : a;
  // 元の値が「万枚」で書かれていれば、差も万枚で書く（「15.5万枚」）
  const show = (value) => (a.man && b.man ? `${Math.round(value / 1000) / 10}万枚` : `${value.toLocaleString("ja-JP")}枚`);
  return { text: `${attr}は、${more.text}のほうが${show(diff)}多いです（${more.text} ${show(more.value)}・${less.text} ${show(less.value)}）。`, details: values.map((entry) => `${entry.text}：${entry.from}`), value: diff };
}

// ---- 「Xした年の〜」「Xした年に出た〜」：X の年を先に答えてから、その年に置きかえて聞き直す（2段の質問） ----
// 戻り値：null／{ text（年に置きかえた質問）, note }
// 【R22】動詞を足した（卒業した・加入した・生まれた・デビューした・初披露された・センターを務めた など）
const YEAR_HOP = /^(.{3,40}?)(が|を|に)?(始まった|始まる|出た|出演した|発売された|開かれた|開催された|あった|就任した|なった|就いた|選ばれた|決まった|発表された|発表した|始めた|開催した|公開した|リリースした|放送された|公開された|配信された|配信が始まった|卒業した|加入した|生まれた|デビューした|結成された|リリースされた|行われた|披露された|初披露された|センターを(?:務めた|やった)|ライブをした|ライブをやった)(年)(の|に|で)[、,\s]*(.{2,})$/;
export function rewriteYearHop(rawText, tools) {
  const raw = String(rawText ?? "").normalize("NFKC").trim();
  const match = YEAR_HOP.exec(raw);
  if (!match || /^(今|去|来|昨|一昨)$/.test(match[1].slice(-1))) return null;
  // 【R22】「初めて出た」「最初に開かれた」のように、名前のあとが副詞なら「が」を足さない
  const event = `${match[1]}${match[2] ?? (/(初めて|はじめて|最初に|最後に|一番|いちばん|やっと|ついに|[でにとをがはも])$/.test(match[1]) ? "" : "が")}${match[3]}`;
  const found = dateOfTarget(event.replace(/た$/, "て"), tools) ?? dateOfTarget(event, tools);
  if (!found) return null;
  const year = found.date.slice(0, 4);
  // 【R27】「その年に、ほかに出た表題曲」：1段目の答えの曲を除く
  const otherTitle = /ほかに|他に|ほかの|他の/.test(match[6]) && found.songId ? tools.songTitle?.(found.songId) : null;
  if (otherTitle) return { text: `${year}年${match[5] === "に" ? "に" : "の"}${match[6].replace(/ほかに|他に|ほかの|他の/, "").replace(/(は|って)?[？?！!]*$/, "")}で、「${otherTitle}」以外は？`, note: `「${event}」のは${year}年（${found.from}）なので、${year}年で、「${otherTitle}」を除いて答えています。` };
  return { text: `${year}年${match[5] === "に" ? "に" : "の"}${match[6]}`, note: `「${event}」のは${year}年（${found.from}）なので、${year}年で答えています。` };
}

// ---- 人の集まりの年齢・身長の合計・平均（「現役メンバー10人の年齢を合計すると何歳？」「平均身長は？」） ----
// 戻り値：null／{ attr: "age"|"height", op: "sum"|"avg", scope: "active"|"graduated"|"all"|"last" }
export function readAggregate(rawText) {
  const raw = String(rawText ?? "").normalize("NFKC");
  const match = /(年齢|歳|身長|背)(を|の)?(全部)?(合計|合わせ|足す|足し|足すと|平均)|(合計|平均)(の)?(年齢|身長)/.exec(raw);
  if (!match) return null;
  const attr = /身長|背/.test(match[0]) ? "height" : "age";
  const op = /平均/.test(match[0]) ? "avg" : "sum";
  const scope = /(その|この|さっきの)(\d|二|三|四|五|六)?(人|り)(たち)?/.test(raw) ? "last" : /卒業/.test(raw) ? "graduated" : /全員|歴代|卒業生も|元メンバーも/.test(raw) ? "all" : "active";
  return { attr, op, scope };
}
// tools：{ members(scope)：その集まりの人, today, ageOf(birthday, today) }
export function answerAggregate(frame, tools) {
  const people = tools.members(frame.scope);
  if (people.length < 2) return null;
  const values = people.map((member) => ({ member, value: frame.attr === "height" ? member.heightCm : member.birthday ? tools.ageOf(member.birthday, tools.today) : null }));
  if (values.some((entry) => !Number.isFinite(entry.value))) return null;
  const total = values.reduce((sum, entry) => sum + entry.value, 0);
  const unit = frame.attr === "height" ? "cm" : "歳";
  const shown = frame.op === "sum" ? Math.round(total * 10) / 10 : Math.round((total / values.length) * 10) / 10;
  const scopeLabel = { active: "今のメンバー", graduated: "卒業したメンバー", all: "これまでのメンバー全員", last: "前の答えの人" }[frame.scope];
  return {
    text: `${scopeLabel}${values.length}人の${frame.attr === "height" ? "身長" : "年齢"}の${frame.op === "sum" ? "合計" : "平均"}は${shown}${unit}です${frame.attr === "age" ? `（${jpDate(tools.today)}の時点の満年齢）` : ""}。`,
    details: values.map((entry) => `${entry.member.name}：${entry.value}${unit}`),
    value: shown,
    answerMemberIds: values.map((entry) => entry.member.id),
  };
}

// 質問AI：集合の質問（AかB・AとBの両方・A以外）を、1つずつの質問に分けて答え、集合の演算でまとめる（R21・2026-12-03新設）。DOM に触れない。
//
//   または（和）：「おうし座か、いて座のメンバー」「1月生まれと2月生まれを全員」（同時に当てはまらない値の「と」も和）・「齋藤樹愛羅か齊藤なぎさがセンターの曲」
//   両方（積）：「大谷映美里と野口衣織が両方出てるCM」「その2人がどちらも出ているCM」
//   以外（差）：「諸橋沙夏以外で朗読劇に出たメンバー」
// 1つずつの質問は、ふつうの質問として答える（tools.ask）。どれも答え（一覧・人）が出て、答えの種類が同じときだけまとめる。
// 1つでも答えが出なければ、まとめない（条件の一部だけを使った「それらしい」答えを返さない）。

// 同時に当てはまらない値（月・星座・血液型・「」の言葉）の2つ：「と」も「か」も和
const VALUE_PAIRS = [
  /(\d{1,2})月(生まれ)?(か|と|や|または|もしくは)[、,\s]*(\d{1,2})月(生まれ)?/,
  /([^\s、,のがはをと]{2,4}座)(か|と|や|または|もしくは)[、,\s]*([^\s、,のがはを]{2,4}座)/,
  /(AB|A|B|O)型(か|と|や|または|もしくは)[、,\s]*(AB|A|B|O)型/,
  /([『「][^』」]{1,16}[』」])(か|や|または|もしくは)[、,\s]*([『「][^』」]{1,16}[』」])/,
];
const BOTH_WORDS = /両方|どちらも|どっちも|2人とも|二人とも|ふたりとも|ともに|一緒に|共通|(2人|二人|ふたり)?(そろって|揃って)|2曲とも|二曲とも/;
// 【R22】積の言葉を外す（「2人そろって」「両方で」）
const stripBoth = (text) => text.replace(/(両方|どちらも|どっちも|2人とも|二人とも|ふたりとも|ともに|2曲とも|二曲とも)(で|が)?|(2人|二人|ふたり)?(そろって|揃って)/, "").replace(/一緒に/, "").replace(/[（(]両方でも[）)]/, "");

// 戻り値：null／{ op: "or"|"and"|"except", texts: [質問…], label, exceptId }
export function readSetOp(rawText, tools) {
  const raw = String(rawText ?? "").normalize("NFKC").trim();
  // 値の2つ（和）
  for (const pattern of VALUE_PAIRS) {
    const match = pattern.exec(raw);
    if (!match) continue;
    const whole = match[0];
    // 「1月か2月生まれ」：片方にだけ書いた「生まれ」は両方に付ける
    const born = match[2] ?? match[5] ?? "";
    const [left, right] = pattern === VALUE_PAIRS[0] ? [`${match[1]}月${born}`, `${match[4]}月${born}`] : pattern === VALUE_PAIRS[2] ? [`${match[1]}型`, `${match[3]}型`] : [match[1], match[3]];
    if (left === right) return null;
    // 「〜のどちらか」「（両方でも）」は外す
    const base = raw.replace(/の?(どちらか|どっちか)(一方)?/, "").replace(/[（(]両方でも[）)]/, "");
    return { op: "or", texts: [base.replace(whole, left), base.replace(whole, right)], label: `${left}か${right}`, values: [left, right].map((value) => value.replace(/[『』「」]|生まれ$/g, "")) };
  }
  // 人の2人（和・積）／人の1人（差）
  const ids = tools.memberIdsIn(raw);
  if (ids.length === 2) {
    const [a, b] = ids.map((id) => tools.surfaceOf(raw, id));
    if (!a || !b) return null;
    const pair = new RegExp(`${escape(a)}(と|か|や|、)[、,\\s]*${escape(b)}(の|が|は|で)?(どちらか|どっちか)?(が|の|は)?[、,\\s]*`);
    const match = pair.exec(raw);
    if (!match) return null;
    const isOr = match[1] === "か" || Boolean(match[3]) || /どちらか|どっちか|どちらでも/.test(raw);
    const isAnd = !isOr && BOTH_WORDS.test(raw);
    if (!isOr && !isAnd) return null;
    const particle = match[4] ?? match[2] ?? "が";
    const texts = ids.map((id) => stripBoth(raw.replace(match[0], `${tools.nameOf(id)}${particle}`)));
    return { op: isOr ? "or" : "and", texts, label: `${tools.nameOf(ids[0])}${isOr ? "か" : "と"}${tools.nameOf(ids[1])}${isOr ? "" : "の両方"}`, values: ids.map((id) => tools.nameOf(id)) };
  }
  // 【R22】曲の2つ（「虹の素か知らんけど、どっちかを歌ってるメンバー」「AとBの両方に参加している人」）
  const songIds = ids.length ? [] : (tools.songIdsIn?.() ?? []);
  if (songIds.length === 2) {
    const [a, b] = songIds.map((id) => tools.songSurfaceOf(raw, id));
    if (!a || !b) return null;
    const pair = new RegExp(`[『「]?${escape(a)}[』」]?(と|か|や|、)[、,\s]*[『「]?${escape(b)}[』」]?(の|が|は|で|に|を)?[、,\s]*`);
    const match = pair.exec(raw);
    if (!match) return null;
    const isOr = match[1] === "か" || /どちらか|どっちか|どちらでも|いずれか|片方/.test(raw);
    const isAnd = !isOr && BOTH_WORDS.test(raw);
    if (!isOr && !isAnd) return null;
    const rest = (text) => stripBoth(text.replace(/(どちらか|どっちか|いずれか)(一方|片方)?(に|を|で|が)?(でも|だけでも)?/, "$3"));
    const texts = songIds.map((id) => rest(raw.replace(match[0], `「${tools.songTitle(id)}」${match[2] ?? ""}`)));
    return { op: isOr ? "or" : "and", texts, label: `「${tools.songTitle(songIds[0])}」${isOr ? "か" : "と"}「${tools.songTitle(songIds[1])}」${isOr ? "" : "の両方"}`, values: songIds.map((id) => tools.songTitle(id)) };
  }
  // 【R22】曲の1つを除く（「その子がセンターの曲、とくべチュ以外だと何がある？」）
  if (songIds.length === 1) {
    const surface = tools.songSurfaceOf(raw, songIds[0]);
    const except = surface ? new RegExp(`[『「]?${escape(surface)}[』」]?(以外|を除いた|を除く|を除いて|は除いて|は除く|を抜いて|は抜きで|抜きで)(だと|で|の|に|は)?[、,\s]*`).exec(raw) : null;
    if (except) return { op: "except", exceptType: "song", texts: [raw.replace(except[0], "")], exceptId: songIds[0], label: `「${tools.songTitle(songIds[0])}」以外` };
  }
  if (ids.length === 1) {
    const surface = tools.surfaceOf(raw, ids[0]);
    const except = surface ? new RegExp(`${escape(surface)}(さん|ちゃん)?(以外|を除いた|を除く|を除いて|じゃない)(で|の|に|は)?[、,\\s]*`).exec(raw) : null;
    if (except) return { op: "except", texts: [raw.replace(except[0], "")], exceptId: ids[0], label: `${tools.nameOf(ids[0])}以外` };
  }
  // 前の答えの2人（「その2人がどちらも出ているCM」）
  if (!ids.length && BOTH_WORDS.test(raw)) {
    const match = /^(じゃあ|では)?[、,\s]*(その|この|さっきの)(2|二|ふた)(人|り)(が|の|は|で)?[、,\s]*/.exec(raw);
    const last = match ? tools.lastMembers() : [];
    if (match && last.length === 2) {
      const strip = (text) => text.replace(/(両方|どちらも|どっちも|2人とも|二人とも|ふたりとも|ともに)(で|が)?/, "").replace(/一緒に/, "");
      return { op: "and", texts: last.map((id) => strip(raw.replace(match[0], `${tools.nameOf(id)}${match[5] ?? "が"}`))), label: `${tools.nameOf(last[0])}と${tools.nameOf(last[1])}の両方` };
    }
  }
  return null;
}

// ---- 【R23】歌っている関係（曲 ⇔ 人）の集合：2曲の「両方に入っている人・片方だけの人・どちらにも入っていない人」、
// 2人の「Aは入っていてBは入っていない曲・どちらかが歌っている曲」。1つずつの質問は決まった言い方で作る（元の文を切り貼りしない）
// 戻り値：null／{ op: "or"|"and"|"diff"|"neither", texts, label, values, universe?: "members"|"activeMembers", membership: true }
const NOT_IN = /(入って|参加して|歌って)(い)?(ない|なくて|ません)|参加してない|入ってない|歌ってない/;
export function readMembershipSetOp(rawText, tools) {
  const raw = String(rawText ?? "").normalize("NFKC").trim();
  const memberIds = tools.memberIdsIn();
  const songIds = memberIds.length ? [] : (tools.songIdsIn?.() ?? []);
  // 2曲 → 人
  if (songIds.length === 2 && /メンバー|人|誰|だれ|子|(入って|参加して)(い)?る(の)?(は|って)/.test(raw)) {
    const surfaces = songIds.map((id) => tools.songSurfaceOf(raw, id));
    if (surfaces.some((surface) => !surface)) return null;
    const order = surfaces.map((surface) => raw.indexOf(surface));
    const [first, second] = order[0] <= order[1] ? songIds : [songIds[1], songIds[0]];
    const titles = [first, second].map((id) => tools.songTitle(id));
    const texts = [first, second].map((id) => `「${tools.songTitle(id)}」を歌っているメンバーは？`);
    const between = raw.slice(Math.min(...order), Math.max(...order) + 2);
    const after = raw.slice(Math.max(...order));
    let op = null;
    // 【R24】「AとBのうち、Aにだけ参加している人」：片方の曲の名前のすぐ後ろが「だけ・のみ」なら、その曲から、もう1つの曲を引く（差）
    const onlyIndex = [first, second].findIndex((id) => {
      const surface = tools.songSurfaceOf(raw, id);
      const at = raw.lastIndexOf(surface);
      return at >= 0 && /^[」』"]?(に|で)?(だけ|のみ)/.test(raw.slice(at + surface.length));
    });
    // 【R24】「AかBに参加した」：2つの曲の名前の間が「か・または」だけなら、どちらか（和）
    const firstEnd = Math.min(...order) + surfaces[order[0] <= order[1] ? 0 : 1].length;
    const gap = raw.slice(firstEnd, Math.max(...order));
    if (onlyIndex >= 0 && !NOT_IN.test(raw)) {
      const [a, b] = onlyIndex === 0 ? [first, second] : [second, first];
      const onlyTitles = [a, b].map((id) => tools.songTitle(id));
      return { op: "diff", texts: [a, b].map((id) => `「${tools.songTitle(id)}」を歌っているメンバーは？`), label: `「${onlyTitles[0]}」に入っていて「${onlyTitles[1]}」に入っていない`, values: onlyTitles, universe: "members", membership: true };
    }
    if (/^[」』"\s]*(か|または|もしくは)[「『"\s]*$/.test(gap)) op = "or";
    else if (/(にも|も)[^、,]{0,24}(にも|も)/.test(raw) && NOT_IN.test(after)) op = "neither";
    else if (/どちらにも|どっちにも|両方(に|と|とも)?/.test(raw) && NOT_IN.test(after)) op = "neither";
    else if (/(なのに|けど|だけど|のに|が|で|のうち|の中で|の中から|から)[、,\s]*/.test(raw.slice(order[0] <= order[1] ? order[0] : order[1])) && NOT_IN.test(after) && !NOT_IN.test(between.slice(0, -2))) op = "diff";
    else if (/どちらか|どっちか|少なくとも|いずれか|片方/.test(raw)) op = "or";
    else if (/両方|どちらにも|どっちにも|(どっち|どちら)の.{0,8}にも|にも.{0,24}にも|2曲とも|ふたつとも|共通/.test(raw)) op = "and";
    if (!op) return null;
    const label = op === "neither" ? `「${titles[0]}」にも「${titles[1]}」にも入っていない` : op === "diff" ? `「${titles[0]}」に入っていて「${titles[1]}」に入っていない` : op === "or" ? `「${titles[0]}」か「${titles[1]}」` : `「${titles[0]}」と「${titles[1]}」の両方`;
    return { op, texts, label, values: titles, universe: /卒業(生|メンバー)?も|元メンバーも|全員/.test(raw) || op !== "neither" ? "members" : "activeMembers", membership: true };
  }
  // 2人 → 曲
  if (memberIds.length === 2 && /曲/.test(raw) && !/センター/.test(raw)) {
    const surfaces = memberIds.map((id) => tools.surfaceOf(raw, id));
    if (surfaces.some((surface) => !surface)) return null;
    const order = surfaces.map((surface) => raw.indexOf(surface));
    const [first, second] = order[0] <= order[1] ? memberIds : [memberIds[1], memberIds[0]];
    const noun = /ユニット曲/.test(raw) ? "ユニット曲" : "曲";
    const names = [first, second].map((id) => tools.nameOf(id));
    const texts = names.map((name) => `${name}が歌っている${noun}は？`);
    const afterSecond = raw.slice(Math.max(...order));
    const between = raw.slice(Math.min(...order), Math.max(...order));
    let op = null;
    if (/(どちらも|どっちも|2人とも|二人とも|ふたりとも)/.test(raw) && NOT_IN.test(raw)) op = "neither";
    else if (/(入って|参加して|歌って)(い)?(る|て)/.test(between) && NOT_IN.test(afterSecond) && !NOT_IN.test(between)) op = "diff";
    else if (/少なくとも|どちらか|どっちか|いずれか|片方/.test(raw) && !/(どちらか|どっちか)だけ/.test(raw)) op = "or";
    if (!op || op === "neither") return null;
    const label = op === "diff" ? `${names[0]}は歌っていて${names[1]}は歌っていない${noun}` : `${names[0]}か${names[1]}（少なくともどちらか）が歌っている${noun}`;
    return { op, texts, label, values: names, membership: true };
  }
  return null;
}

// ---- 【R23】公演（ライブ・フェス）の曲の集合：「AでもBでも歌った曲」「Aのセトリにあって、Bには無い曲」「AかB、どちらかで歌われた曲」
// 「AとB、歌った曲の数が多かったのは」「2日間のうち片方の日にしか歌われなかった曲」
// 1つずつは「（公演の言い方）のセトリ」として答える（呼ぶ側が、答えが曲順の答えかを確かめる）。rest：後ろに残った曲の条件（「ユニット曲は？」）
// 戻り値：null／{ op, texts, label, values, live: true, rest }
const LIVE_HINT = /セトリ|セットリスト|曲順|ライブ|公演|コンサート|フェス|周年|ステージ|TIF|LuckyFes|ロッキン|ROCK IN JAPAN|STARフェス|DAY\s*\d|[12]部/i;
export function readLiveSetOp(rawText) {
  const raw = String(rawText ?? "").normalize("NFKC").trim().replace(/[？?。]+$/, "");
  if (!LIVE_HINT.test(raw)) return null;
  const clean = (text) => String(text ?? "").replace(/^(じゃあ|では|ねえ)?[、,\s]*/, "").replace(/(の(セトリ|セットリスト|曲順)|のほう|の方)$/, "").replace(/[、,\s]+$/, "").trim();
  const pair = (op, a, b, rest, extra = {}) => {
    const [left, right] = [clean(a), clean(b)];
    if (left.length < 2 || right.length < 2 || left === right || !LIVE_HINT.test(`${left} ${right}`)) return null;
    const label = op === "and" ? `${left}と${right}の両方で歌った曲` : op === "diff" ? `${left}にあって${right}に無い曲` : op === "count" ? `${left}と${right}の曲数` : `${left}か${right}のどちらかで歌った曲`;
    return { op, texts: [`${left}のセトリ`, `${right}のセトリ`], label, values: [left, right], live: true, rest: String(rest ?? "").replace(/^[、,\s]*(の|で|は|って)?[、,\s]*/, ""), ...extra };
  };
  let m = /^(.{2,30}?)(で|の)[、,\s]*(2日間|両日|2日)(のうち|の中で)?[、,\s]*(片方|どちらか一方|どっちか一方|一方)(の日)?(に|で)?(しか|だけ)(歌われ|歌っ|披露され|やっ)[^、,曲]*(曲)?(.*)$/.exec(raw);
  if (m) {
    const show = clean(m[1]);
    return { op: "or", texts: [`${show} DAY1だけで歌われた曲`, `${show} DAY2だけで歌われた曲`], label: `${show}の2日間のうち片方の日だけで歌われた曲`, values: [], live: true, rest: m[11] ?? "" };
  }
  m = /^(.{2,30}?)と(.{2,30}?)[、,][、,\s]*.{0,16}(曲の数|曲数|何曲).{0,12}(多|少)(かった|い)(の|ほう|方)?/.exec(raw);
  if (m) return pair("count", m[1], m[2], "", { fewer: m[4] === "少" });
  m = /^(.{2,30}?)でも[、,\s]*(.{2,30}?)でも(歌った|歌われた|披露した|披露された|やった)(曲)?(.*)$/.exec(raw);
  if (m) return pair("and", m[1], m[2], m[5]);
  m = /^(.{2,30}?)と(.{2,30}?)(の(セトリ|セットリスト|曲順))?(を並べた(とき|ら)|で|の)?[、,\s]*(両方|どちらにも|どっちにも|共通|2つとも)(に|で)?(入って(い)?る|歌った|歌われた|ある|出てくる)(曲)?(.*)$/.exec(raw);
  if (m) return pair("and", m[1], m[2], m[13]);
  m = /^(.{2,30}?)(の(セトリ|セットリスト|曲順))?(に|では)(は)?(あって|入ってて|入っていて|歌って|歌われて)[、,\s]*(.{2,30}?)(の(セトリ|セットリスト|曲順))?(に|では)(は)?(無い|ない|入ってない|入っていない|歌ってない|歌われてない)(曲)?(.*)$/.exec(raw);
  if (m) return pair("diff", m[1], m[7], m[14]);
  m = /^(.{2,30}?)(の(セトリ|セットリスト|曲順))?(に|で)(は)?(入って(い)?なくて|無くて|なくて|歌われてなくて)[、,\s]*(.{2,30}?)(のほう|の方)?で(だけ|しか)(披露された|歌われた|歌った|やった)(曲)?(.*)$/.exec(raw);
  if (m) return pair("diff", m[8], m[1], m[14]);
  m = /^(.{2,20}?)か(.{2,20}?)[、,\s]*(どちらか|どっちか|いずれか)(の)?([^、,で]{0,10}?)(で)(歌われた|歌った|披露された|やった)(.*)$/.exec(raw);
  if (m) return pair("or", m[1] + (m[5] ? `の${m[5]}` : ""), m[2] + (m[5] ? `の${m[5]}` : ""), m[8]);
  return null;
}

function escape(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// 答えから、集合の要素（種類・id・名前）を取る。一覧が無ければ答えの人・曲
function elementsOf(answer, tools) {
  if (answer?.status !== "answer") return null;
  const set = answer.resultSet;
  if (set?.items?.length) return { type: set.type, items: set.items.map((item) => ({ id: item.songId ?? item.id, label: item.label ?? String(item.id), raw: item })) };
  const memberIds = (answer.answerMemberIds ?? []).length ? answer.answerMemberIds : [answer.answerMemberId].filter(Boolean);
  if (memberIds.length) return { type: "member", items: memberIds.map((id) => ({ id, label: tools.nameOf(id) })) };
  if (answer.answerSongId) return { type: "song", items: [{ id: answer.answerSongId, label: tools.songTitle(answer.answerSongId) }] };
  return null;
}

// 集合の演算をして、答えの形（本文・詳細・一覧）にする。まとめられなければ null
export function answerSetOp(setOp, tools) {
  const answers = setOp.texts.map((text) => tools.ask(text));
  // 【R23】公演の曲の集合：1つずつの答えが曲順の答え（曲の一覧）で、2つが別の公演のときだけ
  if (setOp.live) {
    const ok = answers.every((answer) => answer?.status === "answer" && /^setlist/.test(answer.intent ?? "") && answer.resultSet?.type === "song");
    const places = answers.map((answer) => answer?.subjectPerfId ?? answer?.selectedLiveId ?? null);
    if (!ok || (setOp.op !== "or" && places[0] && places[0] === places[1])) return null;
  }
  const sets = answers.map((answer) => elementsOf(answer, tools));
  // 【R23】2つの公演の曲数を比べる
  if (setOp.op === "count") {
    if (sets.some((entry) => !entry)) return null;
    const counts = sets.map((entry) => new Set(entry.items.map((item) => String(item.id))).size);
    const names = setOp.values;
    const details = answers.map((answer) => `参考（分けて聞いた答え）：${String(answer?.text ?? "").slice(0, 100)}`);
    if (counts[0] === counts[1]) return { type: null, items: [], text: `${names[0]}と${names[1]}は、どちらも${counts[0]}曲で同じです（曲順の記録）。`, details };
    const pick = (counts[0] > counts[1]) !== Boolean(setOp.fewer) ? 0 : 1;
    return { type: null, items: [], text: `${names[pick]}のほうが${setOp.fewer ? "少ない" : "多い"}です（${names[0]} ${counts[0]}曲・${names[1]} ${counts[1]}曲。曲順の記録）。`, details };
  }
  // 分けて聞いた1つずつの答えは「参考」として詳しくに出す（答えそのものではない）
  const details = answers.map((answer, index) => `参考（分けて聞いた答え）「${setOp.texts[index]}」：${String(answer?.text ?? "").slice(0, 100)}`);
  // 【R23】差（Aにあって、Bに無い）・どちらにも無い（全体からAとBの和を除く）
  if (setOp.op === "diff" || setOp.op === "neither") {
    if (sets.some((entry) => !entry) || sets[0].type !== sets[1].type) return null;
    const right = new Set(sets[1].items.map((item) => String(item.id)));
    const left = new Set(sets[0].items.map((item) => String(item.id)));
    const universe = setOp.op === "neither" ? tools.universe?.(setOp.universe, sets[0].type) : null;
    if (setOp.op === "neither" && !universe?.length) return null;
    const kept = setOp.op === "diff" ? sets[0].items.filter((item) => !right.has(String(item.id))) : universe.filter((item) => !left.has(String(item.id)) && !right.has(String(item.id)));
    const show = (item) => (sets[0].type === "song" ? `「${item.label}」` : item.label);
    return { type: sets[0].type, items: kept, text: kept.length ? `${setOp.label}${/曲$/.test(setOp.label) ? "" : "の"}は、${kept.length}件：${kept.map(show).join("・")}です。` : `${setOp.label}${/曲$/.test(setOp.label) ? "" : "もの"}は、ありません（登録上）。`, details };
  }
  if (setOp.op === "except") {
    if (!sets[0]) return null;
    const kept = sets[0].items.filter((item) => item.id !== setOp.exceptId);
    if (kept.length === sets[0].items.length) return null;
    return { type: sets[0].type, items: kept, text: kept.length ? `${setOp.label}で当てはまるのは、${kept.map((item) => (sets[0].type === "song" ? `「${item.label}」` : item.label)).join("・")}です。` : `${setOp.label}で当てはまるものはありません（登録上）。`, details };
  }
  // 和・積は、2つとも答え（同じ種類の一覧・人）が出たときだけ。積で片方が「無い」と分かったときは「無い」
  if (setOp.op === "and" && answers.some((answer) => answer?.status === "notFound" && answer.reason === "noData") && answers.every((answer) => ["answer", "notFound"].includes(answer?.status))) {
    return { type: null, items: [], text: `${setOp.label}に当てはまるものは、登録されていません。`, details };
  }
  if (sets.some((entry) => !entry) || sets[0].type !== sets[1].type) return null;
  const key = (item) => String(item.id);
  let items;
  if (setOp.op === "or") {
    const seen = new Set();
    items = [...sets[0].items, ...sets[1].items].filter((item) => (seen.has(key(item)) ? false : seen.add(key(item))));
  } else {
    const right = new Set(sets[1].items.map(key));
    items = sets[0].items.filter((item) => right.has(key(item)));
  }
  // 【R23】後ろに残った曲の条件（「ユニット曲は？」）で絞る（呼ぶ側が条件を読めたときだけ keep がある）
  if (setOp.keep) items = items.filter((item) => setOp.keep(item.id));
  const text = items.length ? `${setOp.label}${setOp.op === "or" ? "に当てはまるのは" : "に当てはまるのは"}、${items.length}件：${items.map((item) => (sets[0].type === "song" ? `「${item.label}」` : item.label)).join("・")}です。` : `${setOp.label}に当てはまるものは、登録されていません。`;
  return { type: sets[0].type, items, text, details };
}

// ---- 【R22】曲を基準にした発売の前後（「絶対アイドル辞めないでよりあとに発売された表題曲をすべて」「とくべチュ、してより前に出たもの」） ----
// 基準の曲の言い方を外した質問（「表題曲をすべて」）をふつうに答え、答えの曲の一覧を、基準の曲の発売日より前・あとで絞る。
// 戻り値：null／{ songId, dir: "after"|"before", text（基準を外した質問） }
export function readRelativeRelease(rawText, tools) {
  const raw = String(rawText ?? "").normalize("NFKC").trim();
  const songIds = tools.songIdsIn?.() ?? [];
  if (songIds.length !== 1 || (tools.memberIdsIn?.() ?? []).length > 1) return null;
  const surface = tools.songSurfaceOf(raw, songIds[0]);
  if (!surface) return null;
  const clause = new RegExp(`[『「]?${escape(surface)}[』」]?(より|よりも)(あと|後|前|先)(に|で)?((発売|リリース|配信)(され|し)?た|出た|出て(る|いる))(もの|曲|やつ|の)?`).exec(raw);
  if (!clause) return null;
  let text = raw.replace(clause[0], "").replace(/^[、,\s]+/, "").trim();
  // 「〜の表題曲で、（基準）より前に出たものは？」→「〜の表題曲は？」
  text = text.replace(/(で|の)?[、,\s]*(は|を)?([？?]*)$/, (whole, _p, particle, mark) => (whole.trim() ? `は${mark || "?"}` : whole));
  if (text.length < 2) return null;
  return { songId: songIds[0], dir: /前|先/.test(clause[2]) ? "before" : "after", text };
}

// 基準を外した質問の答え（曲の一覧）を、基準の曲の発売日で絞る。曲の一覧でなければ null
export function answerRelativeRelease(frame, tools) {
  const base = tools.songById(frame.songId);
  if (!base?.releaseDate) return null;
  let answer = tools.ask(frame.text);
  // 条件が曲の種類だけ（「表題曲をすべて」）で一覧が出ないときは、基準の曲の年で区切ってから聞く（そのあと日付で絞る）
  if (answer?.status !== "answer" || answer.resultSet?.type !== "song") {
    const year = base.releaseDate.slice(0, 4);
    answer = tools.ask(`${year}年${frame.dir === "after" ? "以降" : "以前"}に発売された${frame.text}`);
  }
  if (answer?.status !== "answer" || answer.resultSet?.type !== "song") return null;
  const songs = answer.resultSet.items.map((item) => tools.songById(item.songId ?? item.id)).filter((song) => song?.releaseDate);
  if (!songs.length) return null;
  const kept = songs.filter((song) => song.id !== base.id && (frame.dir === "after" ? song.releaseDate > base.releaseDate : song.releaseDate < base.releaseDate)).sort((a, b) => a.releaseDate.localeCompare(b.releaseDate));
  const where = `「${base.title}」（${tools.dateText(base.releaseDate)}発売）より${frame.dir === "after" ? "あと" : "前"}に出た`;
  const label = answer.resultSet.label ?? "曲";
  return {
    items: kept,
    text: kept.length ? `${label}のうち、${where}のは${kept.length}曲：${kept.map((song) => `「${song.title}」`).join("・")}です。` : `${label}のうち、${where}ものはありません。`,
    details: kept.map((song) => `「${song.title}」：${tools.dateText(song.releaseDate)}発売`),
    label: `${label}（${where}）`,
  };
}

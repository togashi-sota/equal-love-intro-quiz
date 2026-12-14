// 質問AI：会話の「式」（2026-12-05新設・R26）。DOM に触れない。
// 前のターンの答え（一覧・人・値）を、「どの質問から始めて、どう絞ったか」の流れ（式）として残し、
// 次のターンの「年を2024年に変えて同じように」「メンバーを佐々木舞香に変えたら？」「じゃなくてA型で」「やっぱり2023年に出たのだけで」を、
// 式の中の同じ種類の値（年・人・人数・血液型・日・曲の種類…）だけを入れかえて、もう一度その流れで答え直す。
//
// 【式の形】steps：[{ text（それだけで読める質問の文。最初の1つ）}, { text（前の一覧への操作「その中で表題曲だけ」）, op: true }, …]
// 【決まり】
//  - 入れかえる値の種類が、式の中に1つも無ければ使わない（新しい質問として今までどおり答える）
//  - 「（種類）を〜に変えて」と種類を言ったときは、その種類の値を入れかえる（「センターを」はセンターの人だけ）。
//    どの種類も、いちばん新しい段から探す（いちばん最後に足した条件を入れかえる）
//  - 年は「年の言い方ごと」入れかえる（「2024年以降」を「2023年に出た」に言い直したら「以降」も外す。「年を〜に変えて」だけなら「以降」は残す）
//  - 入れかえたあと、前の一覧の数を指す言い方（「その3曲のうち」）は、数が変わるので「その中で」にする
//  - 答え直しは、新しい会話の中で式を1段ずつ答える（途中の段が答えられなければ使わない）
import { normalizeTerm } from "./qaText.js";

const MAX_STEPS = 6;
// 前の一覧への操作を指す言葉（この言葉で始まる・含む質問は、式の「操作」の段として残す）
const LIST_POINTER = /その中|そのうち|この中|その一覧|そのリスト|その([0-9]+|[二三四五六七八九十])(曲|人|件|作|つ|本|公演|枚|回)|([0-9]+)(曲|人|件|つ|公演)の(中|うち)|残った|残り|さらに|そこから|そっから|それらの|並んだ中/;
// 前の答えを指す言葉で始まる質問（それだけでは読めない）
const POINTER_LEAD = /^(じゃあ|では|で|あと|ちなみに)?[、,\s]*(その|この|それ|そこ|あの|あれ|さっきの|前の|今の)/;
// 一覧の操作として残す答えの道筋
// 【R26】会話の前の答え（選んだライブ・一覧・人）を使って答えた続きの質問（followUp:show など）も、それだけでは読めないので操作の段にする
const OP_ROUTES = /^(followUp:(resultOp|map|memberChoice|show|showDetail|answerText|eventDetail|anchor|nextAfter|rangeKind|nextRange|setlistSinger)|listOp|frame:(pick|each|sort|ordinal|sameDay)|listThenFilter)/;

// 言い直しの言葉
// 【R27】「条件を変えて、〜だと？」も言い直しの頭
const RETRY_LEAD = /^((あー|あ|ああ|えっと|うーん|ん|んー)?[、,\s]*(やっぱり|やっぱ|じゃなくて|そうじゃなくて|そっちじゃなくて|ごめん|ごめんなさい|いや|違う|ちがう|違った|訂正(して)?|条件を?(変えて|かえて|変更して|入れ替えて|入れかえて)|今度は)[、,\s]*)+/;
const CHANGE_VERB = /(に|へ)(変え|かえ|替え|変更し|入れ替え|入れかえ|差し替え|差しかえ|置き換え|置きかえ)(て|たら|ると|た場合|てみて|てみたら|れば)?/;
// 「じゃあ2023年だとどうなる？」：値だけを言って、前の流れで答え直してほしい言い方
const VALUE_ONLY_TAIL = /^(じゃあ|では|なら|それなら)?[、,\s]*(.{2,12}?)(だと|だったら|なら|の場合)(どうなる|どう|は)?[？?]?$/;
const SAME_WAY = /同じ(ように|条件|く|やり方|感じ|内容)/;
// 種類を言った言い方（「年は2024年に変えて」「センターを佐々木舞香に変えて」）
const EXPLICIT_SLOT = /(発売年|年|メンバー|人数|人|センター|歌唱メンバー|歌う人|日にち|日|血液型|星座|月|曲|シングル|種類)(を|は|の方を|のほうを)[、,\s]*(.{1,20}?)(に|へ)(変え|かえ|替え|変更|入れ替え|入れかえ|差し替え|差しかえ|置き換え|置きかえ|して|すると|したら)/;
const SLOT_OF_WORD = { 発売年: "year", 年: "year", メンバー: "member", 人: "member", 歌唱メンバー: "member", 歌う人: "member", センター: "center", 人数: "count", 日にち: "day", 日: "day", 血液型: "blood", 星座: "zodiac", 月: "month", 曲: "song", シングル: "song", 種類: "category" };

const KANJI_NUM = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10, ひと: 1, ふた: 2 };
// 値の種類（読み方）。year は「年の言い方」（2024年以降・2020年代）ごと
const VALUE_TYPES = [
  // 【R27】生まれ年（1990年代）も年の値
  { type: "year", re: /((?:19|20)\d{2})年(代|以降|以前|から|まで|より前|より後|より後ろ)?|今年|去年|昨年|おととし|来年/ },
  { type: "count", re: /([0-9]+|[一二三四五六七八九十]|ふた|ひと)(人|り)(?!目|め|組)/ },
  { type: "blood", re: /(AB|A|B|O)型/ },
  { type: "day", re: /DAY\s*[0-9]|[0-9]日目|初日|最終日|千秋楽/i },
  { type: "part", re: /第?[12]部|昼公演|夜公演|昼の部|夜の部/ },
  { type: "category", re: /(表題曲|カップリング曲?|ユニット曲|全員曲|ソロ曲)(以外|じゃない|ではない|を除く|は除く)?/ },
  { type: "zodiac", re: /(おひつじ|おうし|ふたご|かに|しし|おとめ|てんびん|さそり|いて|やぎ|みずがめ|うお)座/ },
];

// 名前の言葉を、元の文の中で探す（parseQuestion の言葉は異体字・かなをそろえてあるので、同じ長さのままそろえて探す）
const FOLD_CHARS = { 髙: "高", 齋: "斎", 齊: "斎", 斉: "斎", 瀧: "滝", 﨑: "崎", 邊: "辺", 邉: "辺", 嶋: "島" };
function fold(text) {
  return String(text ?? "").replace(/[髙齋齊斉瀧﨑邊邉嶋]/g, (char) => FOLD_CHARS[char]).replace(/[ァ-ヶ]/g, (char) => String.fromCharCode(char.charCodeAt(0) - 0x60)).toLowerCase();
}
function locate(text, term) {
  const direct = text.indexOf(term);
  return direct >= 0 ? direct : fold(text).indexOf(fold(term));
}

function countOf(token) {
  const match = /([0-9]+|[一二三四五六七八九十]|ふた|ひと)/.exec(token ?? "");
  if (!match) return null;
  return /^[0-9]+$/.test(match[1]) ? Number(match[1]) : KANJI_NUM[match[1]] ?? null;
}

// 年の言い方を「年」と「後ろの言葉（以降・代…）」に分ける。今年・去年は today の年にそろえる
function yearParts(token, today) {
  const thisYear = Number(String(today ?? "").slice(0, 4)) || null;
  if (/今年/.test(token)) return { year: thisYear, tail: "" };
  if (/去年|昨年/.test(token)) return { year: thisYear ? thisYear - 1 : null, tail: "" };
  if (/おととし/.test(token)) return { year: thisYear ? thisYear - 2 : null, tail: "" };
  if (/来年/.test(token)) return { year: thisYear ? thisYear + 1 : null, tail: "" };
  const match = /((?:19|20)\d{2})年(.*)$/.exec(token);
  return match ? { year: Number(match[1]), tail: match[2] ?? "" } : { year: null, tail: "" };
}

// 文の中の、その種類の値（最初の1つ）。{ type, token, index }
function findTyped(text, type, tools) {
  if (type === "member" || type === "center") {
    const entity = (tools.parseQuestion(text).entities ?? []).find((entry) => entry.kind === "member" && (entry.ids ?? []).length === 1);
    if (!entity) return null;
    const index = locate(text, entity.term);
    return index >= 0 ? { type, token: text.slice(index, index + entity.term.length), index, id: entity.ids[0] } : null;
  }
  if (type === "song") {
    const entity = (tools.parseQuestion(text).entities ?? []).find((entry) => entry.kind === "song" && (entry.ids ?? []).length === 1);
    if (!entity) return null;
    const index = locate(text, entity.term);
    return index >= 0 ? { type, token: text.slice(index, index + entity.term.length), index, id: entity.ids[0] } : null;
  }
  const entry = VALUE_TYPES.find((item) => item.type === type);
  const match = entry ? entry.re.exec(text) : null;
  return match ? { type, token: match[0], index: match.index } : null;
}

// 文の中の人の名前（全部）。{ token, index, id }
function membersIn(text, tools) {
  return (tools.parseQuestion(text).entities ?? []).filter((entry) => entry.kind === "member" && (entry.ids ?? []).length === 1).map((entry) => ({ index: locate(text, entry.term), length: entry.term.length, id: entry.ids[0] })).filter((entry) => entry.index >= 0).map((entry) => ({ token: text.slice(entry.index, entry.index + entry.length), index: entry.index, id: entry.id }));
}

// ---- 式を作る・のばす（答えたあとに呼ぶ） ----
// turn：{ raw（聞かれたままの文）, effective（実際に答えた文）, status, route, rebuilt（作り直した式）}
export function nextExprChain(chain, turn) {
  if (turn.rebuilt) return turn.rebuilt.slice(-MAX_STEPS);
  if (!["answer", "notFound"].includes(turn.status)) return chain ?? null;
  const raw = String(turn.raw ?? "").normalize("NFKC").trim();
  const effective = String(turn.effective ?? raw).normalize("NFKC").trim();
  const isOp = OP_ROUTES.test(turn.route ?? "") || LIST_POINTER.test(raw);
  if (isOp && chain?.length) return [...chain, { text: raw, op: true }].slice(-MAX_STEPS);
  // それだけで読める質問（前の答えを指す言葉で始まらない）だけを、式の最初の段にする
  if (POINTER_LEAD.test(effective)) return chain?.length ? [...chain, { text: raw, op: true }].slice(-MAX_STEPS) : null;
  return [{ text: effective }];
}

// ---- 条件を変える言い方を読む ----
// 戻り値：null／{ steps（入れかえた式）, note }
export function readRebuildRequest(rawText, chain, tools) {
  if (!chain?.length) return null;
  const raw = String(rawText ?? "").normalize("NFKC").trim();
  const explicit = EXPLICIT_SLOT.exec(raw);
  const hasLead = RETRY_LEAD.test(raw);
  const hasVerb = CHANGE_VERB.test(raw);
  const sameWay = SAME_WAY.test(raw);
  const valueOnly = VALUE_ONLY_TAIL.exec(raw);
  if (!explicit && !hasLead && !hasVerb && !sameWay && !valueOnly) return null;
  // 前の一覧を指す言葉がある質問は、操作として今までの読み方に任せる（「その中でA型は？」）
  if (LIST_POINTER.test(raw) && !explicit) return null;
  let core;
  let slot = null;
  if (explicit) {
    slot = SLOT_OF_WORD[explicit[1]] ?? null;
    core = explicit[3];
  } else {
    core = raw.replace(RETRY_LEAD, "");
    // 後ろの言い方（で同じ条件だと？・のほうだと？・だけで・にして・に変えたら）を外す
    let previous = null;
    while (previous !== core) {
      previous = core;
      core = core
        .replace(/[？?。！!、,\s]+$/, "")
        .replace(/(で|に|を|は)?同じ(ように|条件|く|やり方|感じ|内容)(で|に|だと|なら|は)?(出して|教えて|やって|並べて|見せて|お願い|して)?(ください)?$/, "")
        .replace(/(に|へ)(変え|かえ|替え|変更し|入れ替え|入れかえ|差し替え|差しかえ|置き換え|置きかえ)(て|たら|ると|た場合|てみて|てみたら|れば)?(どうなる|どう|は)?$/, "")
        .replace(/^(じゃあ|では|なら|それなら)[、,\s]*/, "")
        .replace(/(どうなる|どう|だと|なら|だったら|の場合(は)?|にして(ください)?|にすると|にしたら|でお願い|で)$/, "")
        .replace(/(だと|だったら|なら|の場合)$/, "")
        .replace(/(のほう|の方|ほう|方)$/, "");
    }
  }
  core = String(core ?? "").trim();
  if (!core || core.length > 24) return null;
  // 入れかえる値（種類を言ったときはその種類だけ。言わないときは、読める種類を順に）
  const types = slot ? [slot] : ["member", "year", "count", "blood", "day", "part", "category", "zodiac", "song"];
  let value = null;
  for (const type of types) {
    value = findTyped(core, type === "center" ? "member" : type, tools);
    if (value) {
      value = { ...value, type };
      break;
    }
  }
  if (!value) return null;
  // 種類を言わないとき：値のほかに、知らない名前（曲・ライブなど）が残る質問は新しい質問（「じゃなくて東京ドームの1曲目は？」）
  if (!slot) {
    const others = (tools.parseQuestion(core).entities ?? []).filter((entry) => !(entry.term && value.token.includes(entry.term)) && entry.kind !== "member");
    if (others.length && value.type !== "song") return null;
    if (/[？?]/.test(raw) && /(誰|だれ|いつ|どこ|何|なに|どれ|どっち|どちら|いくつ|何曲|何人)/.test(core)) return null;
  }
  // 式の中から、同じ種類の値がある段を探す
  const steps = chain.map((step) => ({ ...step }));
  // いちばん新しい段から探す（「メンバーを〜に変えて」も、いちばん最後に足した人の条件を入れかえる）
  const order = steps.map((_, index) => steps.length - 1 - index);
  let target = null;
  for (const index of order) {
    const text = steps[index].text;
    if (value.type === "center") {
      // センターの人：名前のすぐ後ろ（がセンター・センターの）か、すぐ前（センターに・センターは）にセンターがある人
      const found = membersIn(text, tools).find((entry) => /^(が|の|は)?(W|ダブル)?センター/.test(text.slice(entry.index + entry.token.length)) || /センター(が|は|に|の)?$/.test(text.slice(0, entry.index)));
      if (found) {
        target = { index, old: found };
        break;
      }
      continue;
    }
    const old = findTyped(text, value.type, tools);
    if (old) {
      target = { index, old };
      break;
    }
  }
  if (!target) return null;
  const step = steps[target.index];
  let replacement = value.token;
  if (value.type === "member" || value.type === "center") {
    if (target.old.id === value.id) return null;
    replacement = tools.nameOf(value.id);
  } else if (value.type === "year") {
    const before = yearParts(target.old.token, tools.today);
    const after = yearParts(value.token, tools.today);
    if (!after.year) return null;
    // 種類を言っただけ（「年を2024年に」）のときは、元の後ろの言葉（以降・代）を残す
    replacement = `${after.year}年${explicit && !after.tail ? before.tail : after.tail}`;
    if (replacement === target.old.token) return null;
  } else if (value.type === "count") {
    if (countOf(target.old.token) === countOf(value.token)) return null;
    replacement = `${countOf(value.token)}人`;
  } else if (target.old.token === value.token) return null;
  step.text = `${step.text.slice(0, target.old.index)}${replacement}${step.text.slice(target.old.index + target.old.token.length)}`;
  // 前の一覧の数を指す言い方は、数が変わるので「その中」にする（「その3曲のうち」「15曲の中から」）
  for (const later of steps.slice(target.index + 1)) {
    later.text = later.text
      .replace(/その([0-9]+|[二三四五六七八九十])(曲|人|件|作|つ|本|公演|枚|回)(の中|のうち|で|から|の)?/, (whole, n, unit, particle) => (particle === "で" || particle === "から" || particle === "の" ? `その中${particle}` : "その中"))
      .replace(/^(じゃあ|では)?[、,\s]*([0-9]+)(曲|人|件|つ|公演)の(中|うち)/, "その中");
  }
  // 【R27】「表題曲を出し直して」「一覧で出して」：一覧を求めているときは、最後の「1つ選ぶ」段（一番早い・どっち）は答え直さない（入れかえた段より後ろだけ）
  if (/出し直|並べ直|一覧|リスト|全部|ぜんぶ|全て|すべて/.test(raw)) {
    while (steps.length - 1 > target.index && steps[steps.length - 1].op && /一番|いちばん|最も|もっとも|どっち|どちら|早い|遅い|早かった|遅かった|最初に|最後に|先に|多い|少ない/.test(steps[steps.length - 1].text)) steps.pop();
  }
  const changed = `「${target.old.token}」を「${replacement}」`;
  const flow = steps.map((entry) => entry.text.replace(/[？?]$/, "")).join("」→「");
  return { steps, note: `前の流れ（「${flow}」）の${changed}に変えて、同じ流れでもう一度答えています。`, changed: { from: target.old.token, to: replacement, step: target.index } };
}

// 式の文を、点検などで比べるための形に
export function exprChainKey(chain) {
  return (chain ?? []).map((step) => normalizeTerm(step.text)).join(" / ");
}

// ---- 【R26】前の答えが曲の一覧のときの「あの曲って何曲目？」「それ、センターは誰？」（1曲を指す言葉）：どの曲か確かめる ----
// 前の一覧が2〜10曲で、1曲について聞く言い方のときだけ。一覧全体を指す言葉（その中で・それぞれ・全部・どれ・一番）があれば使わない。
// 戻り値：null ／ { candidates: [{ label, question, songId }] , pointer }
const SINGLE_POINTER = /^((じゃあ|では|で|ちなみに|ねえ|ほら)[、,\s]*)?(あの曲|その曲|この曲|あの歌|その歌(?!詞)|それ|あれ)(って|は|の|、|が|を|も|,)?[、,\s]*/;
// 一覧全体を指す・まとめて扱う言い方（「それを歌ってる人たち」「それを古い順に並べて」）は、1曲を指していない
const WHOLE_LIST = /その中|そのうち|この中|それぞれ|それら|全部|全曲|どれ|どっち|どちら|一番|いちばん|最も|何曲(?!目)|何件|両方|みんな|全員|ほかに|他に|以外|([0-9]+|[二三四五六七八九十])曲|たち|並べ|順に|順番|まとめ|共通|合計/;
const ASKS_ONE_SONG = /何曲目|何番目|センター|誰|だれ|MV|PV|発売|何枚目|収録|作詞|作曲|振付|振り付け|歌って|歌った|披露|テレビ|何回|いつ|どこ|タイトル/i;
export function readSingularPointerOnList(rawText, songIds, titleOf) {
  const raw = String(rawText ?? "").normalize("NFKC").trim();
  const ids = [...new Set(songIds ?? [])];
  if (ids.length < 2 || ids.length > 10) return null;
  const pointer = SINGLE_POINTER.exec(raw);
  if (!pointer || WHOLE_LIST.test(raw) || !ASKS_ONE_SONG.test(raw.slice(pointer[0].length))) return null;
  const rest = raw.slice(pointer[0].length);
  if (!rest) return null;
  const joint = /^(が|は|の|を|って|で|に|も)/.test(rest) ? "" : "の";
  return { pointer: pointer[3], candidates: ids.map((id) => ({ label: `「${titleOf(id)}」`, question: `${titleOf(id)}${joint}${rest}`, songId: id })) };
}

// ---- 【R26】前の質問が「どのライブか」決まらずに答えられなかったあとの、名前だけの返事（「国立競技場のやつ」「IGアリーナのとき」「5周年の方」） ----
// 前の質問の「あの・その（ライブ・公演）」をその名前に置きかえる（無ければ頭に足す）。返事が短く、名前（ライブ・会場・人・曲）を含むときだけ。
// previous：{ question, status, intent } ／ tools：{ parseQuestion, matchLiveShows } ／ 戻り値：null ／ { text, note }
const FRAGMENT_TAIL = /(でやった|でやってた|でやってる|であった)?(やつ|ほう|方|とき|時|こと|とこ|ところ|公演|ライブ|の)?(で|だよ|です|だった|かな|ね|のほうで|の方で)?[。！!？?]*$/;
const ASKS_IN_REPLY = /何|なに|誰|だれ|いつ|どこ|どれ|どっち|どちら|教えて|知りたい|ある[？?]?$|[？?]$/;
const LIVE_POINTER = /(ほらあれ|あれ|ほら)?[、,\s]*(あの|その|この)(ライブ|公演|コンサート|ステージ|ツアー|イベント|フェス)/;
// 【v450 polish2】返事そのものが「何を知りたいか」を言っている（「9th ANNIVERSARYのセトリは？」「〜のセンター」）なら、
// 名前だけの返事ではなく、それ自体で完結した新しい質問として読む（前の質問の言い直しにしない）。
// 名前だけの返事（「国立競技場のやつ」「IGアリーナのとき」「5周年の方」）には、これらの言葉は入らない。
const SELF_CONTAINED_ASK = /セトリ|セットリスト|曲順|センター|撮影地|発売|何曲目|何枚目|歌詞|MV|PV/i;
export function readFragmentCompletion(rawText, previous, tools) {
  if (!previous || !["unknown", "notFound"].includes(previous.status)) return null;
  const raw = String(rawText ?? "").normalize("NFKC").trim();
  if (raw.length > 24 || ASKS_IN_REPLY.test(raw.replace(/[？?]$/, "")) || /^(その|この|あの|それ|そこ|じゃあ|では)/.test(raw)) return null;
  if (SELF_CONTAINED_ASK.test(raw)) return null;
  const core = raw.replace(FRAGMENT_TAIL, "").replace(/(の|で)$/, "").trim();
  if (core.length < 2) return null;
  const parsed = tools.parseQuestion(core);
  const liveHit = tools.matchLiveShows(core).shows.length > 0;
  if (!liveHit && !(parsed.entities ?? []).length && !/\d{1,2}周年/.test(core)) return null;
  const before = String(previous.question ?? "").normalize("NFKC").trim();
  // 前の質問が「それだけでは決まらない」言い方（あの・その・ほら・日だけ・位置だけ）のときだけ
  if (before.length < 6 || !(/あの|その|ほら|あれ/.test(before) || previous.status === "unknown" || /[0-9]日目|初日|最終日|最後|1曲目|アンコール/.test(before))) return null;
  const pointer = LIVE_POINTER.exec(before);
  const text = pointer
    ? `${before.slice(0, pointer.index)}${core}の${pointer[3]}${before.slice(pointer.index + pointer[0].length)}`
    : `${core}の${before.replace(/^(ほらあれ|あれ|ほら|えっと|あのさ)[、,\s]*/, "")}`;
  return { text, note: `前の質問（${before}）を「${core}」のこととして答えています。` };
}

// ---- 【R26】1つの文の中の言い直し（「しゅきぴのセンター じゃなくて 祝祭のセンター教えて」「7周年の1日目 じゃなくて2日目の6曲目って何」） ----
// 「A じゃなくて B」で、B の最初の値（人・曲・年・日…）と同じ種類の値が A にあるときだけ、A のその値から先を B に置きかえる。
// （「センターが瞳じゃなくて、2023年に出た表題曲」のように、種類が違えば条件の否定なので変えない）。戻り値：null ／ { text, note }
const INLINE_CORRECTION = /^(.{2,24}?)[、,\s]*(じゃなくて|じゃなく|ではなくて|ではなく)[、,\s]*(.{2,40})$/;
export function resolveInlineCorrection(rawText, tools) {
  const raw = String(rawText ?? "").normalize("NFKC").trim();
  const match = INLINE_CORRECTION.exec(raw);
  if (!match) return null;
  const [, before, , after] = match;
  if (/^(ごめん|いや|あ|やっぱり|そっち|そう)/.test(before) || /(でも|も)$/.test(before)) return null;
  for (const type of ["member", "song", "year", "day", "part", "count"]) {
    const value = findTyped(after, type, tools);
    if (!value || value.index > 2) continue;
    const old = findTyped(before, type, tools);
    if (!old) return null;
    if ((type === "member" || type === "song") && old.id === value.id) return null;
    const text = `${before.slice(0, old.index)}${after.slice(value.index)}`;
    return { text, note: `「${before}」ではなく「${after}」として答えています。` };
  }
  return null;
}

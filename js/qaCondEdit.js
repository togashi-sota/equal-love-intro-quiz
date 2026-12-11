// 質問AI v445：前の質問の条件を入れかえる・外す（2026-12-11 新設）。DOM に触れない。
//
// 長い会話で「同じことを2020年で聞いたら？」「A型で同じことを聞いたら？」「さっきの県を栃木県に変えると？」
// 「表題曲じゃなくて全員曲で」「年の条件をなしにしたら？」のように、前の質問の条件だけを変える続きが読めなかった
// （v444 までの評価集の会話の外れで 130 ターンほど）。人・曲・作品の名前の入れかえ（js/qaSlotFrame.js）と、
// 聖地の場所の入れかえ（js/qaFollowOps.js）はあったが、年・日目・昼夜・県・血液型・テレビ局・曲の種類・人数・周年は無かった。
//
// しくみ（一般の決まり。質問の例ごとの答えは持たない）：
//   1. 今の文に「変える言葉」（〜に変えて・〜にしたら・〜で同じことを・同じ条件で・A じゃなくて B・条件をなしに）があるか読む
//   2. 今の文の中の条件の値を、種類（年・日目・部・都道府県・血液型・テレビ局・曲の種類・人数・周年・枚数・人・曲・作品）ごとに拾う
//   3. 前の質問（1問として読める形）の中の、同じ種類の値を入れかえる（同じ種類の値が前の質問に無ければ入れかえない）
//      「A じゃなくて B」で、A が前の質問の文にそのままあれば、A を B に置きかえる（種類の分からない言葉でも）
//   4. 入れかえた1問で答え直す（答えるのは今までの仕組み）。答えにならなければ使わない
// 今の文に、変える言葉と値のほかに新しく聞くこと（「〜に変えて、一番最後に歌った曲は？」）があるときは扱わない（取り違えないため）。
import { scanSlotEntities, swapSlotEntity, stripSlotEntities } from "./qaSlotFrame.js";

const PREFS = ["北海道", "青森", "岩手", "宮城", "秋田", "山形", "福島", "茨城", "栃木", "群馬", "埼玉", "千葉", "東京", "神奈川", "新潟", "富山", "石川", "福井", "山梨", "長野", "岐阜", "静岡", "愛知", "三重", "滋賀", "京都", "大阪", "兵庫", "奈良", "和歌山", "鳥取", "島根", "岡山", "広島", "山口", "徳島", "香川", "愛媛", "高知", "福岡", "佐賀", "長崎", "熊本", "大分", "宮崎", "鹿児島", "沖縄"];
const PREF_RE = new RegExp(`(${PREFS.join("|")})(都|府|県)?`);

// 値の種類と、文の中の書き方
const VALUE_TYPES = [
  // 年は、範囲の言葉（以降・以前・から・まで）ごと入れかえる（「2024年以降じゃなくて2023年のもの」は 2023年だけ）
  { type: "year", re: /(20\d{2})年(度)?(以降|以前|から(?!の)|まで|に入ってから|より(前|後|あと))?/ },
  { type: "anniversary", re: /(\d{1,2})周年/ },
  { type: "day", re: /DAY\s*\d|[1-9一二三]日目|初日|最終日|千秋楽/i },
  { type: "part", re: /(昼|夜)(の部|公演)|第?[12一二]部(?!分)/ },
  { type: "pref", re: PREF_RE },
  { type: "blood", re: /(AB|A|B|O)型/ },
  { type: "station", re: /(NHK|TBS|フジテレビ|日本テレビ|日テレ|テレビ朝日|テレ朝|テレビ東京|テレ東)(系)?/ },
  { type: "category", re: /表題曲|全員曲|ユニット曲|ソロ曲|カップリング曲?/ },
  { type: "people", re: /(\d|[二三四五六])人(?!気)/ },
  { type: "copies", re: /\d+万枚/ },
];
const ENTITY_TYPES = ["member", "song", "work"];

// 変える言葉
const STRONG_EDIT = /(に|へ)(変えて|変えると|変えたら|変えた|かえて|かえると|かえたら|変更して|変更したら|変更すると|して|したら|すると|すれば|絞り直)|で(同じ|聞いたら|聞くと|きいたら)|同じ条件|同じこと|同じように|同じく|じゃなくて|ではなくて|条件を(なし|外|はず|抜)|をなしにし/;
const WEAK_EDIT = /(だったら|だと|なら|のほうで|の方で)[？?。]*$/;
// 変える言葉・値のほかに残ってもよい言葉（これ以外が残れば、新しく聞くことがあるとみなす）
const FILLER = /やっぱり|やっぱ|じゃあ|では|それなら|さらに|あと|あ、|ごめん|いや|違う|ちがう|同じ条件の?(曲|人|もの)?|同じこと|同じように|同じく|同じ|条件|聞いたら|聞くと|聞きたい|きいたら|知りたい|どうなる|どう|どれ|変えて|変えると|変えたら|変えた|かえて|変更して|変更したら|して|したら|すると|すれば|絞り直して|絞り直す|じゃなくて|ではなくて|だったら|だと|なら|のほう|の方|ほう|方|だけ|のまま|まま|を|に|で|は|の|が|も|て|と|年|最初の質問|さっき|前の|今度は|今度|関係なく|関係なしに|問わず|気にせず|曲|もの|やつ|教えて|お願い|リリース|発売|放送|公開|開催|[、,。？?！!（）()\s]/g;

const REMOVE_YEAR = /(年|期間|日付)の(条件|しばり|縛り)を?(なし|外|はず|抜|消)|(年|期間)(は|に|を)?(関係なく|関係なしに|問わず|気にせず)/;
function findValues(text) {
  const out = [];
  let rest = String(text ?? "");
  for (const { type, re } of VALUE_TYPES) {
    const m = re.exec(rest);
    if (!m) continue;
    out.push({ type, text: m[0] });
    rest = rest.replace(m[0], " ");
  }
  return { values: out, rest };
}

// 今の文を読む。戻り値：null／{ strong, values, entities, literal, removeYear }
export function readConditionEdit(rawText, { force = false } = {}) {
  const text = String(rawText ?? "").normalize("NFKC").trim();
  if (!text || text.length > 60) return null;
  const strong = force || STRONG_EDIT.test(text) || REMOVE_YEAR.test(text);
  const weak = !strong && WEAK_EDIT.test(text);
  if (!strong && !weak) return null;
  // 「A じゃなくて B」
  const swap = /(?:^|[、,\s])([^、,\s]{1,16}?)(?:じゃなくて|ではなくて)[、,\s]*([^、,\s]{1,20}?)(?:で|に|のほう|の方|の曲)?(?:同じ|聞|して|[、,。？?]|$)/.exec(text);
  const literal = swap ? { from: swap[1].replace(/^(あ|やっぱり|いや|ごめん|違う|そっち)/, ""), to: swap[2].replace(/(の|を|が|は|で|に|って)+$/, "") } : null;
  const target = swap ? text.slice(text.indexOf(swap[2]) - 0) : text;
  const { values, rest } = findValues(target);
  const entities = scanSlotEntities(target);
  const removeYear = REMOVE_YEAR.test(text);
  // 新しく聞くことが残っていないか（名前・値・変える言葉を除いた残り）
  let leftover = rest;
  if (literal) leftover = leftover.split(literal.to).join(" ").split(literal.from).join(" ");
  leftover = stripSlotEntities(leftover).replace(/(さん|ちゃん)/g, " ");
  leftover = leftover.replace(/(去年|今年|翌年|次の年|前の年|昨年)/g, " ").replace(FILLER, "");
  const bare = leftover.length <= 2;
  if (!bare) return null;
  const relativeYear = /(翌年|次の年)/.test(text) ? 1 : /(前の年|前年)/.test(text) ? -1 : 0;
  if (!values.length && !ENTITY_TYPES.some((type) => entities[type].length) && !literal && !removeYear && !relativeYear) return null;
  // 「A じゃなくて B」の A に書かれた値・名前（前の質問に同じものがあるときだけ入れかえる）
  const fromValues = literal ? findValues(literal.from).values : [];
  const fromEntities = literal ? scanSlotEntities(literal.from) : null;
  return { strong, values, entities, literal, removeYear, relativeYear, fromValues, fromEntities };
}

// 前の質問に当てる。戻り値：入れかえた1問／null
export function applyConditionEdit(previousQuestion, edit) {
  let q = String(previousQuestion ?? "").normalize("NFKC");
  if (!q || !edit) return null;
  const before = q;
  let changed = 0;
  // A じゃなくて B（A が前の質問にそのままあるとき）
  if (edit.literal?.from && edit.literal.from.length >= 2 && q.includes(edit.literal.from) && edit.literal.to) {
    q = q.replace(edit.literal.from, edit.literal.to);
    changed++;
  }
  for (const value of edit.values) {
    const re = VALUE_TYPES.find((entry) => entry.type === value.type).re;
    // A じゃなくて B の A に同じ種類の値があるのに、前の質問にその値が無い：別のものを指しているので入れかえない
    const fromValue = (edit.fromValues ?? []).find((entry) => entry.type === value.type);
    if (fromValue && !before.includes(fromValue.text.replace(/(以降|以前|から|まで|に入ってから)$/, ""))) return null;
    const m = re.exec(q);
    // 曲の種類が前の質問に無いとき：「〜の曲」を「〜の表題曲」にする（種類を足す）
    if (!m && value.type === "category") {
      const plain = /(の|な|た|る)曲(?!目|数|順)/.exec(q);
      if (plain) { q = `${q.slice(0, plain.index)}${plain[1]}${value.text.endsWith("曲") ? value.text : `${value.text}曲`}${q.slice(plain.index + plain[0].length)}`; changed++; }
      continue;
    }
    // 放送局が前の質問に無いとき：条件として後ろに足す（「年を2025年にしたらTBS系の回は？」）
    if (!m && value.type === "station") {
      q = `${q.replace(/[？?。]+$/, "")}（${value.text}）`;
      changed++;
      continue;
    }
    if (!m || m[0] === value.text) continue;
    // 都道府県は「県」の有無を前の書き方に合わせる
    let replacement = value.type === "pref" ? value.text.replace(/(都|府|県)$/, "") + (m[2] ?? "") : value.text;
    // 「2024年に入ってから発売」→「2023年発売」にならないよう、すぐ後ろが言葉なら「に」をつなぐ
    const next = q.charAt(m.index + m[0].length);
    if (value.type === "year" && /[一-龯ぁ-んァ-ヶ]/.test(next) && !/[にのでとはがもへや以かま]/.test(next) && !/[にの]$/.test(replacement)) replacement += "に";
    q = q.slice(0, m.index) + replacement + q.slice(m.index + m[0].length);
    changed++;
  }
  if (edit.relativeYear) {
    const m = /(20\d{2})年/.exec(q);
    if (m) { q = q.replace(m[0], `${Number(m[1]) + edit.relativeYear}年`); changed++; }
  }
  for (const type of ENTITY_TYPES) {
    const id = edit.entities[type]?.[0];
    if (!id) continue;
    const oldWanted = edit.fromEntities?.[type]?.[0] ?? null;
    if (oldWanted && !scanSlotEntities(before)[type]?.includes(oldWanted)) return null;
    const swapped = swapSlotEntity(q, type, id, oldWanted);
    if (swapped) { q = swapped; changed++; }
    else if (oldWanted) return null;
  }
  if (edit.removeYear) {
    const removed = q.replace(/(20\d{2})年(以降|以前|から|まで)?(に)?(発売|リリース|出た|放送|開催|公開)?(の|された|した)?/, "").replace(/^[、,\s]+/, "");
    if (removed !== q) { q = removed; changed++; }
  }
  return changed && q !== before ? q : null;
}

// 前の話題に戻る（「さっきの舞香のセンター曲に戻って、今度は表題曲だけで」）：戻る先の説明の言葉と、そのあとの変える言葉に分ける
export function readTopicReturn(rawText) {
  const text = String(rawText ?? "").normalize("NFKC").trim();
  const m = /^(?:.*?)(?:さっき|前|最初)の(.{2,20}?)(?:の話|の質問)?に(?:話を)?戻(?:って|ると|るけど|るね|り)[、,\s]*(.+)$/.exec(text)
    ?? /^(?:話を|話は)?[、,\s]*(.{2,16}?)の(?:話|質問)に(?:話を)?戻(?:って|ると|るけど|るね|り)[、,\s]*(.+)$/.exec(text);
  if (!m) return null;
  const words = m[1].split(/の|が|で|に|を|は/).map((word) => word.replace(/(曲|人|話)$/, "")).filter((word) => word.length >= 2);
  return words.length ? { words, rest: m[2] } : null;
}

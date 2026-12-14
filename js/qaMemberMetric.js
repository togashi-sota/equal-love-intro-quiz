// 質問AI v447：メンバーの数値の項目を、共通の処理で並べる・一番を選ぶ・平均する・絞り込む・数える（2026-12-14 新設・struct 係）。DOM に触れない。
//
// 本人の指示（12/14 夜 §7・§8）：「身長順教えて」「背が高い順は？」「年上から順番に」「誕生日順にして」「平均年齢は？」
//   「160cm以上のメンバーは？」「その中で一番年上なのは？」「卒業メンバーも含めて」「今のメンバーだけで」に、
//   例の言い方を覚えるのではなく、質問を「項目・操作・向き・対象・条件・前の答えへの参照」に分けて、同じ処理で答える。
//
// 【しくみ】
//  1. readMemberMetricFrame：質問を要素に分ける。読めない言葉（曲・ライブ・血液型・出身など、ここで扱わない言葉）が残ったら null
//     （ほかの答え方に任せる。読み違えて別の質問に答えないため）
//  2. answerMemberMetric：データ（js/data/members.js）から、その場で計算して答える（値を書き写さない）
//     - 年齢は今日の日付から計算（memberAge.js）。固定の年齢は使わない
//     - 同じ値は同じ順位（例：3位が2人なら次は5位）
//     - 値が登録されていない人は推測せず「登録なし」として分けて出す
//     - ふつうは今のメンバー。「卒業メンバーも含めて」なら卒業したメンバーも、「卒業メンバーだけ」なら卒業したメンバーだけ
//  3. 答えに display（COMMON_RULES §8 の答えの形）を付ける：順＝ranking、一番・平均・件数＝single、絞り込み＝list、比べ＝table
//     文（text）は読み上げ・コピー・テスト用にそのまま残す。順を聞いたら文も順位の一覧から始める（「一番は〜」から始めない）
import { MEMBERS, MEMBER_STATUS } from "./data/members.js";
import { birthdayInYear, computeAge, isValidIsoDate } from "./memberAge.js";
import { makeResultSet, memberItems } from "./qaResultSet.js";

const MEMBER_BY_ID = new Map(MEMBERS.map((member) => [member.id, member]));
const PROFILE_EVIDENCE = { label: "メンバーのプロフィール（公式サイト）", checkedAt: null, urls: [] };
const PROFILE_SOURCE = { file: "js/data/members.js", label: "メンバーのプロフィール" };

const jpDate = (iso) => {
  const [y, m, d] = String(iso ?? "").split("-").map(Number);
  return y && m && d ? `${y}年${m}月${d}日` : "";
};
const jpMonthDay = (iso) => {
  const [, m, d] = String(iso ?? "").split("-").map(Number);
  return m && d ? `${m}月${d}日` : "";
};
const round1 = (value) => Math.round(value * 10) / 10;

// ---- 項目（データにあるものだけ） ----
// value：比べる値（無ければ null）。show：文に出す形。hi / lo：大きい値・小さい値の側の言い方
// sortValue：並べるときの値（年齢は同じ年齢の中で生年月日の早い順に並べるため、別に持つ）
const METRICS = {
  height: {
    label: "身長", unit: "cm", num: true,
    value: (member) => (Number.isFinite(member.heightCm) ? member.heightCm : null),
    show: (value) => `${value}cm`,
    hi: { order: "背の高い順", top: "一番背が高い" }, lo: { order: "背の低い順", top: "一番背が低い" },
    defaultHi: true,
  },
  age: {
    label: "年齢", unit: "歳", num: true,
    value: (member, today) => (isValidIsoDate(member.birthday ?? "") ? computeAge(member.birthday, today) : null),
    show: (value) => `${value}歳`,
    // 同じ年齢の中は、生年月日の早い（年上の）順
    tieBreak: (a, b) => String(a.birthday).localeCompare(String(b.birthday)),
    hi: { order: "年齢の高い順", top: "一番年上" }, lo: { order: "年齢の低い順", top: "一番年下" },
    defaultHi: true,
  },
  birthdate: {
    label: "生年月日", unit: "", num: false,
    // 生年月日が早い＝年上。値は「早いほど大きい」に向きをそろえる（並べる・一番を選ぶの向きを年齢と同じにする）
    value: (member) => (isValidIsoDate(member.birthday ?? "") ? member.birthday : null),
    show: (value) => `${jpDate(value)}生まれ`,
    hi: { order: "年上の順（生年月日の早い順）", top: "一番年上（最年長）" }, lo: { order: "若い順（生年月日の遅い順）", top: "一番年下（最年少）" },
    defaultHi: true, earlierIsHi: true,
  },
  birthday: {
    label: "誕生日（月日）", unit: "", num: false,
    value: (member) => (isValidIsoDate(member.birthday ?? "") ? member.birthday.slice(5) : null),
    show: (value) => jpMonthDay(`2000-${value}`),
    hi: { order: "誕生日の早い順（1月から）", top: "1年の中で誕生日が一番早い" }, lo: { order: "誕生日の遅い順（12月から）", top: "1年の中で誕生日が一番遅い" },
    defaultHi: true, earlierIsHi: true,
  },
  joinDate: {
    label: "加入日", unit: "", num: false,
    value: (member) => (isValidIsoDate(member.joinDate ?? "") ? member.joinDate : null),
    show: (value) => `${jpDate(value)}加入`,
    hi: { order: "加入の早い順", top: "加入が一番早い" }, lo: { order: "加入の遅い順", top: "加入が一番遅い" },
    defaultHi: true, earlierIsHi: true,
  },
  attendanceNumber: {
    label: "出席番号", unit: "番", num: true,
    value: (member) => (Number.isFinite(member.attendanceNumber) ? member.attendanceNumber : null),
    show: (value) => `${value}番`,
    hi: { order: "出席番号の小さい順", top: "出席番号が一番小さい" }, lo: { order: "出席番号の大きい順", top: "出席番号が一番大きい" },
    defaultHi: true, earlierIsHi: true,
  },
};

// 「hi 側が先」の比べ方（数値は大きいほど先、日付・出席番号は小さいほど先）
function compareHi(metric, a, b) {
  if (a === b) return 0;
  const asc = typeof a === "string" ? a.localeCompare(b) : a - b;
  return metric.earlierIsHi ? asc : -asc;
}

// ---- 言葉 ----
const N = "(\\d+(?:\\.\\d+)?)";
const KANJI_NUM = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
const toNumber = (text) => (KANJI_NUM[text] ?? Number(text));

// 項目の言葉（上から順に。生年月日・誕生日の月日・年齢を分ける）
const METRIC_WORDS = [
  ["attendanceNumber", /出席番号/],
  ["joinDate", /加入(日|した日|の日|が早|が遅|順)?/],
  ["birthdate", /生年月日|生まれ(た|の)?(年|順)|生まれた(の|日)?が(早|遅|先|後)|生まれが(早|遅|先|後)|生まれた順/],
  ["birthday", /誕生日|お誕生日|バースデー|月日/],
  ["age", /年齢|歳|才|年上|年下|年長|年少|最年長|最年少|若い|わかい|お姉さん|年が上|年が下|年の順|年順/],
  ["height", /身長|背|せたけ|センチ|cm|ｃｍ|高身長|低身長|のっぽ|小柄|ちび/i],
];
// 向き（hi＝大きい値・年上・早い側が先、lo＝その逆）
const HI_WORDS = /高い|高く|たかい|高さ|(身長|背)が上|大きい|大きく|でかい|高身長|のっぽ|年上|年長|最年長|年齢(が|の)(高|上)|年が上|上から|お姉さん|早い|早く|はやい|古い|多い順|大きい順|降順|1月から|一月から/;
const LO_WORDS = /低い|低く|ひくい|低さ|小さい|小さく|ちっちゃ|小柄|低身長|ちび|年下|年少|最年少|若い|わかい|年齢(が|の)(低|下)|年が下|下から|遅い|遅く|おそい|新しい|少ない順|小さい順|昇順|12月から|十二月から/;
// 操作
const ORDER_WORDS = /順番|順位|順に|順で|の順|ランキング|並べ|ならべ|並び|並ん|ソート|[高低若早遅大小上下]い?順|年齢順|身長順|背の順|誕生日順|生年月日順|加入順|番号順|順\s*(は|を|に|で|って|教|から|[(（、,?？]|$)|[たい]順/;
const TOP_WORDS = /一番|いちばん|1番(?!目)|最も|もっとも|最年長|最年少|トップ|先頭|最高|最大|最小|(?:^|[^0-9])1位|一位/;
const LAST_WORDS = /最後に(来る|くる|なる)|最後尾|一番後ろ|いちばん後ろ|ビリ|しんがり/;
// 並べた先頭を聞く（「背の順に並べたら先頭に来るのは誰？」）
const HEAD_WORDS = /(先頭|一番前|いちばん前|1番前|最初)に?(来る|くる|なる)|先頭(は|って|の人)|一番上(に来る|は)/;
const NTH_WORDS = /(\d+|[一二三四五六七八九十])番目/;
const POSITION_WORDS = /何番目|なんばんめ|何位|なんい|順位は|何番(?!号)/;
const AVG_WORDS = /平均|へいきん/;
const COUNT_WORDS = /何人|なんにん|何名|人数/;
const LIMIT_WORDS = /(?:上位|上から|トップ|先頭から|下位|下から)\s*(\d+|[一二三四五六七八九十])\s*人|(\d+|[一二三四五六七八九十])\s*人(まで|だけ)/;
// 対象
const ALL_SCOPE = /卒業(した)?(メンバー|生|した人|組)?(も|を)?(含|入れ|いれ|込み|こみ)|卒業(した)?(メンバー|生)?(と|も)(合わせ|あわせ|一緒)|元メンバー(も|を)?(含|入れ|いれ)|歴代(の)?(全)?メンバー|歴代/;
const GRAD_ONLY = /卒業(した)?(メンバー|生|した人)(だけ|のみ|の中|で|は|の)|元メンバー(だけ|のみ|の中|で)/;
const ACTIVE_SCOPE = /今の|今いる|いまの|現役|現メンバー|現在の/;
// 前の答えの一覧への参照（「今の10人」はここに入れない＝今のメンバー）
const REF_WORDS = /^さらに|その中|そこから|そっから|に絞って|絞り込んで|そのなか|そのうち|この中|このなか|このうち|その(\d+|[二三四五六七八九十])人|この(\d+|[二三四五六七八九十])人|その(人|子)たち|そのメンバー(の中|のうち|で)|その2人|そのふたり|その二人|さっきの(\d+|[二三四五六七八九十])?人|さっきのメンバー|(^|[^以])上の(人|メンバー)|今の一覧|前の(答え|一覧)/;
// 差・合計・違い・近い（ここでは答えない。今までの答え方に任せる）
const OUT_OF_SCOPE = /条件|変えて|変えたら|同じこと|やっぱ|じゃなくて|ではなくて|間違え|訂正|ではない|でない|ない人|ないメンバー|差|違う|違い|ちがう|離れ|合計|足す|足した|足すと|中央値|近い|次に|つぎに|もうすぐ|来る誕生日|何日後|あと何日|何センチ高|何センチ低|何歳上|何歳下|同じ|同い年|一緒|より|以外|除いて|除く|じゃない/;
// 差を聞く言い方（2人の差・両端の差）と、確かめのときに外す言葉
const DIFF_WORDS = /(何|なん)\s*(歳|才|センチ|cm|ｃｍ)\s*(差|違|ちが|離|はな|の差|上|下|高|低)|(何|なん)\s*(歳|才)?\s*(離れ|はなれ)|(いくつ|どれくらい|どのくらい|どれだけ|どれぐらい)\s*(離|はな|違|ちが|差)|差(は|って|が|を|[?？]|$)|離れて/;
const DIFF_STRIP = /何|なん|いくつ|どれくらい|どのくらい|どれだけ|どれぐらい|差|違う|違い|違っ|ちがう|ちがい|離れ|はなれ/g;
// 2つから選ぶ言い方（名前を2人言ったときは今までの比べの答え方。前の答えの人・条件の中からなら「一番」と同じ）
const CHOOSE_WORDS = /どっち|どちら|比べ/;

// 読める言葉（ここに無い漢字・カタカナ・英字が残れば、別の種類の質問として null）
const ALLOWED_WORDS = [
  // 対象
  "メンバー", "イコラブ", "いこらぶ", "＝LOVE", "=LOVE", "イコールラブ", "グループ", "現役", "現メンバー", "卒業", "元", "歴代", "全員", "全体", "全部", "今", "現在", "人", "子", "名", "生", "組", "誰", "だれ", "方",
  // 項目
  "身長", "背", "高身長", "低身長", "年齢", "歳", "才", "年上", "年下", "年長", "年少", "最年長", "最年少", "若", "誕生日", "誕生", "生年月日", "生", "年", "月", "日", "月日", "加入", "加入日", "出席番号", "番号", "センチ", "cm", "CM", "ｃｍ",
  // 操作・向き
  "順", "順番", "順位", "並", "一番", "番", "番目", "最", "最高", "最大", "最小", "平均", "人数", "何人", "何名", "何番目", "何位", "位", "上位", "下位", "上", "下", "先頭", "最後", "後", "後ろ", "高", "低", "大", "小", "早", "遅", "先", "古", "新", "多", "少", "昇順", "降順", "以上", "以下", "未満", "超", "超え", "以降", "以前", "前", "代", "トップ", "ランキング", "ソート", "教", "知", "見", "出", "来", "答", "表", "一覧", "リスト", "逆", "逆順", "中", "内", "含", "込", "入", "合", "一緒", "外", "除", "抜", "数", "何", "計算", "単位",
  // 会話のつなぎ
  "姉", "妹", "話", "変", "別", "関係", "全然", "今度", "ポジション", "次", "本当", "結局", "私", "僕", "俺", "質問", "聞", "確認", "大体", "大事", "順序", "番号順",
];
const ALLOWED = new Set(ALLOWED_WORDS);

// 漢字・カタカナ・英字のかたまりを、読める言葉で全部覆えるか（長い言葉から当てる）
const ALLOWED_SORTED = [...ALLOWED].sort((a, b) => b.length - a.length);
function chunkCovered(chunk) {
  let rest = chunk;
  for (let guard = 0; rest && guard < 40; guard += 1) {
    const hit = ALLOWED_SORTED.find((word) => rest.startsWith(word));
    if (!hit) return false;
    rest = rest.slice(hit.length);
  }
  return !rest;
}
// 名前・数字・単位を取ったあと、読めない言葉が残っていないか
function residueOk(text) {
  const chunks = text.match(/[一-鿿々々ァ-ヶーA-Za-zＡ-Ｚａ-ｚ＝=]+/g) ?? [];
  return chunks.every((chunk) => chunkCovered(chunk) || chunkCovered(chunk.replace(/^ー+|ー+$/g, "")));
}

// 数値の条件（以上・以下・未満・より大きい…）。{ metric, op: ">="|"<="|">"|"<"|"==", value, label }
const OP_WORD = { ">=": "以上", "<=": "以下", "<": "未満", ">": "超" };
const ZODIAC = "おひつじ|おうし|ふたご|かに|しし|おとめ|てんびん|さそり|いて|やぎ|みずがめ|うお";
export const BARE_COUNT_REF = /(^|[^\dメ今バー])(\d+|[二三四五六七八九十])\s*人\s*(の中|のなか|のうち|の間|で一番|でいちばん|で最も|で一番)/;
const PREF = "北海道|青森|岩手|宮城|秋田|山形|福島|茨城|栃木|群馬|埼玉|千葉|東京|神奈川|新潟|富山|石川|福井|山梨|長野|岐阜|静岡|愛知|三重|滋賀|京都|大阪|兵庫|奈良|和歌山|鳥取|島根|岡山|広島|山口|徳島|香川|愛媛|高知|福岡|佐賀|長崎|熊本|大分|宮崎|鹿児島|沖縄";
function readFilters(raw) {
  const filters = [];
  let text = raw;
  const take = (re, build) => {
    text = text.replace(re, (...m) => {
      const made = build(m);
      if (made) filters.push(made);
      return made ? " " : m[0];
    });
  };
  const cmp = (word) => (/以上|から(?!.*まで)/.test(word) ? ">=" : /以下|まで/.test(word) ? "<=" : /未満|より(低|小|下|若)|を?下回/.test(word) ? "<" : /超|より(高|大|上)|を?上回|を?超え/.test(word) ? ">" : null);
  // 身長：「160cm以上」「155センチ未満」「158cmより高い」
  take(new RegExp(`(?:身長|背丈|背)?(?:が|は|の)?\\s*${N}\\s*(?:cm|ｃｍ|センチ)(?:メートル)?\\s*(以上|以下|未満|超え?|より(?:高|大き|低|小さ)(?:い|く)?|を(?:超え|上回|下回)(?:る|た)?|ある|ない)`, "gi"), (m) => {
    let op = /^ある$/.test(m[2]) ? ">=" : /^ない$/.test(m[2]) ? "<" : cmp(m[2]);
    // 「160センチを超えてる（160ちょうども入れて）」は以上
    if (op === ">" && /ちょうど(も|を)?(入れ|含め|いれ)/.test(raw)) op = ">=";
    return op ? { metric: "height", op, value: Number(m[1]), label: `身長${m[1]}cm${OP_WORD[op]}` } : null;
  });
  // 年齢：「25歳以上29歳以下」「30歳未満」「20代」
  take(new RegExp(`(?:年齢|今の年齢)?(?:が|は)?\\s*${N}\\s*(?:歳|才)\\s*(以上|以下|未満|超え?|より(?:上|下|年上|年下|若い))`, "g"), (m) => {
    const op = /より(上|年上)/.test(m[2]) ? ">" : /より(下|年下|若い)/.test(m[2]) ? "<" : cmp(m[2]);
    return op ? { metric: "age", op, value: Number(m[1]), label: `${m[1]}歳${OP_WORD[op]}` } : null;
  });
  take(/(\d{1,2})0\s*代(前半|後半)?/g, (m) => {
    const base = Number(m[1]) * 10;
    const [lo, hi] = m[2] === "前半" ? [base, base + 4] : m[2] === "後半" ? [base + 5, base + 9] : [base, base + 9];
    return { metric: "age", op: "between", value: [lo, hi], label: `${base}代${m[2] ?? ""}` };
  });
  // 生まれた年：「2000年以降生まれ」「1999年より前に生まれた」「2000年生まれ」
  take(/(\d{4})\s*年\s*(以降|以前|より前|より後|より後ろ|から|まで)?\s*(?:に)?\s*生まれ/g, (m) => {
    const year = Number(m[1]);
    const op = !m[2] ? "year" : /以降|より後|から/.test(m[2]) ? ">=y" : /以前|まで/.test(m[2]) ? "<=y" : "<y";
    return { metric: "birthdate", op, value: year, label: `${year}年${m[2] ?? ""}生まれ` };
  });
  // 誕生日の月を2つ以上：「1月か2月生まれ」「1〜3月生まれ」「1月から3月に生まれた」
  take(/(\d{1,2})\s*月?\s*(?:(か|と|、|・|や|または)|(〜|~|から|－|-))\s*(\d{1,2})\s*月\s*(?:に)?\s*(?:生まれ|が誕生日|誕生日)/g, (m) => {
    const a = Number(m[1]);
    const b = Number(m[4]);
    if (!(a >= 1 && a <= 12 && b >= 1 && b <= 12)) return null;
    const months = m[3] ? Array.from({ length: ((b - a + 12) % 12) + 1 }, (_, i) => ((a - 1 + i) % 12) + 1) : [a, b];
    return { metric: "birthday", op: "months", value: months, label: m[3] ? `${a}月から${b}月生まれ` : `${a}月か${b}月生まれ` };
  });
  // 誕生日の月：「1月生まれ」「上半期生まれ」（月は今までの答え方にもあるので、並べる・数えると組むときだけ使う）
  take(/(\d{1,2})\s*月\s*(?:に)?\s*(?:生まれ|が誕生日|誕生日)/g, (m) => {
    const month = Number(m[1]);
    return month >= 1 && month <= 12 ? { metric: "birthday", op: "month", value: month, label: `${month}月生まれ` } : null;
  });
  // プロフィールの条件（数値の項目と組むときだけ使う）：血液型（「AかB」も）・出身の都道府県・星座
  take(/血液型(?:が|は)?\s*((?:AB|A|B|O)(?:型)?(?:\s*(?:か|と|または|や|、|・)\s*(?:AB|A|B|O)(?:型)?)*)型?|((?:AB|A|B|O)(?:型)?(?:\s*(?:か|と|または|や|、|・)\s*(?:AB|A|B|O)(?:型)?)*)型/g, (m) => {
    m[1] = m[1] ?? m[2];
    const types = [...m[1].matchAll(/AB|A|B|O/g)].map((x) => `${x[0]}型`);
    return types.length ? { metric: "bloodType", op: "in", value: types, label: types.join("か") } : null;
  });
  take(new RegExp(`(${PREF})(?:都|府|県)?\\s*(?:の)?\\s*(?:出身|生まれ)`, "g"), (m) => ({ metric: "birthplace", op: "prefix", value: m[1], label: `${m[1]}出身` }));
  take(new RegExp(`(${ZODIAC})座`, "g"), (m) => ({ metric: "zodiacSign", op: "in", value: [`${m[1]}座`], label: `${m[1]}座` }));
  return { filters, rest: text };
}

// 前の読みの条件のうち、同じ種類（誕生日の月・血液型・星座）のものに、新しい値を足した読み。当てはまらなければ null
const MONTHS_OF = (filter) => (filter.op === "months" ? filter.value : filter.op === "month" ? [filter.value] : null);
function widenPreviousFilter(previous, filters, rest) {
  if (!previous || filters.length !== 1 || !(previous.filters ?? []).length) return null;
  if (!/^(そこに|それに|そこへ|さらに)?\s*(も|も\s*)?\s*(入れ|いれ|含め|ふくめ|足し|たし|加え|くわえ)(たら|ると|て|てみて|てください)?\s*(は|だと|どう)?[?？]?$/.test(rest.trim())) return null;
  const added = filters[0];
  const index = previous.filters.findIndex((filter) => filter.metric === added.metric);
  if (index < 0) return null;
  const old = previous.filters[index];
  let merged = null;
  if (added.metric === "birthday" && MONTHS_OF(old) && MONTHS_OF(added)) {
    const months = [...new Set([...MONTHS_OF(old), ...MONTHS_OF(added)])].sort((a, b) => a - b);
    merged = { metric: "birthday", op: "months", value: months, label: `${months.map((month) => `${month}月`).join("か")}生まれ` };
  } else if ((added.metric === "bloodType" || added.metric === "zodiacSign") && old.op === "in" && added.op === "in") {
    const values = [...new Set([...old.value, ...added.value])];
    merged = { ...old, value: values, label: values.join("か") };
  }
  if (!merged) return null;
  const nextFilters = previous.filters.slice();
  nextFilters[index] = merged;
  return { ...previous, filters: nextFilters, inherited: true, memberIds: [] };
}

function passFilter(member, filter, today) {
  if (filter.metric === "bloodType" || filter.metric === "zodiacSign") return member[filter.metric] ? filter.value.includes(member[filter.metric]) : null;
  if (filter.metric === "birthplace") return member.birthplace ? member.birthplace.startsWith(filter.value) : null;
  if (filter.op === "months") return isValidIsoDate(member.birthday ?? "") && filter.value.includes(Number(member.birthday.slice(5, 7)));
  if (filter.op === "month") return isValidIsoDate(member.birthday ?? "") && Number(member.birthday.slice(5, 7)) === filter.value;
  if (/y$/.test(filter.op) || filter.op === "year") {
    if (!isValidIsoDate(member.birthday ?? "")) return null;
    const year = Number(member.birthday.slice(0, 4));
    return filter.op === "year" ? year === filter.value : filter.op === ">=y" ? year >= filter.value : filter.op === "<=y" ? year <= filter.value : year < filter.value;
  }
  const value = METRICS[filter.metric].value(member, today);
  if (value == null) return null;
  if (filter.op === "between") return value >= filter.value[0] && value <= filter.value[1];
  return filter.op === ">=" ? value >= filter.value : filter.op === "<=" ? value <= filter.value : filter.op === ">" ? value > filter.value : filter.op === "<" ? value < filter.value : value === filter.value;
}

// 質問を要素に分ける。
// options：{ memberIds（質問の中の人）, previous（前のターンのこの部品の読み）, hasPrevMembers（前の答えに人の一覧があるか） }
// 戻り値：{ metric, op: "order"|"top"|"nth"|"avg"|"count"|"filter"|"position", hi, limit, nth, filters, scope, ref, memberIds, inherited, explicitDirection } または null
export function readMemberMetricFrame(rawText, { memberIds = [], memberTerms = [], previous = null, hasPrevMembers = false } = {}) {
  let raw = String(rawText ?? "").normalize("NFKC").trim();
  if (!raw || raw.length > 80) return null;
  // 頭の話題の切り替え・つなぎの言葉（「話を変えて」「じゃあ」）は、要素にしない
  raw = raw.replace(/^(?:(?:まったく|全然|全く)?別の(?:話|質問)(?:で|だけど|なんだけど)?|話(?:を|は)?変え(?:て|るけど)|話(?:は)?変わる(?:けど|んだけど)|全然関係ないんだけど|ところで|ちなみに|じゃあ|では|なら|あと|それと|あ|ねえ|えっと)[、,\s]*/u, "");
  // 人の名前が2人以上で「どっち」「比べ」：今までの比べの答え方に任せる（答えの形だけを足す）
  if (memberIds.length >= 2 && CHOOSE_WORDS.test(raw)) return null;
  // ≠ME・≒JOY などほかのグループ
  if (/≠|≒|ノイミー|ニアジョイ|ME\b|JOY/i.test(raw)) return null;
  // 【v448 age】誕生日が近い順・次に誕生日が来る人・誕生日まであと何日（年をまたぐ・2月29日も memberAge の決まりで数える）
  const upcoming = readUpcomingBirthdayFrame(raw, { memberIds, memberTerms, hasPrevMembers });
  if (upcoming !== undefined) return upcoming;
  const { filters, rest: afterFilters } = readFilters(raw);
  // 前の条件に「〜も」を足す（「そこに2月生まれも入れたら？」「B型も含めて」）：同じ種類の条件を「どちらか」にまとめる
  const widened = widenPreviousFilter(previous, filters, afterFilters);
  if (widened) return finishFrame(widened, raw);
  // 差（「何歳離れてる？」「身長は何センチ違う？」）：差の言葉を外してから、ほかの言葉を確かめる
  const diffAsked = DIFF_WORDS.test(afterFilters);
  if (diffAsked && CHOOSE_WORDS.test(raw)) return null;
  const checkText = diffAsked ? afterFilters.replace(DIFF_STRIP, " ") : afterFilters;
  if (OUT_OF_SCOPE.test(checkText)) return null;
  // 読めない言葉が残る質問は扱わない（例：「AOKIのCMの5人で一番年下」「2024年のライブで〜」）
  let residue = checkText.replace(/[0-9０-９.]+/g, " ");
  for (const id of memberIds) {
    const member = MEMBER_BY_ID.get(id);
    if (member) residue = residue.split(member.name).join(" ");
  }
  // 名字だけ・愛称（「齋藤・髙松・山本の3人」「ひとみん」）：質問から読んだ人の言葉も外す（字の違い 齋・齊・斎、髙・高 はそろえて）
  const fold = (text) => String(text).replace(/[齋齊]/g, "斎").replace(/髙/g, "高");
  if (memberTerms.length) {
    residue = fold(residue);
    for (const term of [...memberTerms].map(fold).sort((a, b) => b.length - a.length)) if (term) residue = residue.split(term).join(" ");
  }
  if (memberIds.length) residue = residue.replace(/[一-鿿ぁ-んァ-ヶー]{1,6}(ちゃん|さん|くん|たん)/g, " ");
  if (!residueOk(residue)) return null;
  // 項目は1つだけ（「身長と年齢」のように2つあれば、今までの答え方に任せる）
  const hits = METRIC_WORDS.filter(([, re]) => re.test(afterFilters)).map(([key]) => key);
  const kinds = new Set(hits.map((key) => (key === "height" || key === "attendanceNumber" || key === "joinDate" ? key : "birth")));
  if (kinds.size > 1) return null;
  let metric = hits[0] ?? null;
  const hasOrder = ORDER_WORDS.test(raw);
  const hasHead = HEAD_WORDS.test(raw);
  const lastAsked = LAST_WORDS.test(raw);
  const hasTop = TOP_WORDS.test(raw) || lastAsked || hasHead;
  const nthMatch = NTH_WORDS.exec(raw);
  const hasPosition = POSITION_WORDS.test(raw);
  const hasAvg = AVG_WORDS.test(raw);
  const hasCount = COUNT_WORDS.test(raw);
  const limitMatch = LIMIT_WORDS.exec(raw);
  const hi = HI_WORDS.test(afterFilters);
  const lo = LO_WORDS.test(afterFilters);
  // 両端（「一番背が高い人と一番低い人は？」「最年少と最年長」）
  const topCount = (raw.match(/一番|いちばん|最年長|最年少|最も|もっとも/g) ?? []).length;
  const extremes = topCount >= 2 && ((hi && lo) || (/最年長|年上|年長/.test(afterFilters) && /最年少|年下|若い/.test(afterFilters)));
  if (hi && lo && !extremes && !diffAsked && !/年上|年下|若い|わかい/.test(afterFilters)) return null;
  const scope = GRAD_ONLY.test(raw) && !ALL_SCOPE.test(raw) ? "graduated" : ALL_SCOPE.test(raw) ? "all" : ACTIVE_SCOPE.test(raw) ? "active" : null;
  // 「3人の中で」（その・さっきの を付けない人数）：前の答えの、人数が合う一覧を指す（合う一覧が無ければ答えない）
  let ref = (REF_WORDS.test(raw) || BARE_COUNT_REF.test(raw)) && !/^今の\d+人/.test(raw);
  // 「並べて」だけ（だれを並べるか言わない）で、前の答えに人の一覧があるときは、その一覧を並べる（「発売順に並べて」と同じ決まり）
  const namesSubject = /メンバー|全員|みんな|今の|今いる|現役|現メンバー|卒業|元メンバー|歴代|イコラブ|いこらぶ|LOVE|グループ|\d+人/.test(raw);
  const bareOrder = !ref && !namesSubject && hasPrevMembers && ORDER_WORDS.test(raw) && !TOP_WORDS.test(raw) && !HEAD_WORDS.test(raw) && !LAST_WORDS.test(raw) && !AVG_WORDS.test(raw) && !NTH_WORDS.test(raw) && !POSITION_WORDS.test(raw);
  if (bareOrder) ref = true;
  // 「どっち」「比べ」：前の答えの人の中から選ぶ（名前を言わないとき）。前の答えも条件も無ければ扱わない
  const choose = CHOOSE_WORDS.test(raw);
  if (choose && !memberIds.length) {
    if (hasPrevMembers) ref = true;
    else if (!filters.length) return null;
  }
  // 1人の名前があるときは、その人の順位（「野口衣織は何番目に背が高い？」）だけ
  if (memberIds.length === 1 && !hasPosition) return null;
  // 差の2人：名前を2人／両端（一番年上と一番年下）／前の答えの2人
  const diffEnds = diffAsked && memberIds.length < 2 && !ref && ((hi && lo) || (/最年長|年上|年長/.test(afterFilters) && /最年少|年下|若い/.test(afterFilters)));
  if (diffAsked && memberIds.length < 2 && !diffEnds && !ref) {
    if (!hasPrevMembers) return null;
    ref = true;
  }
  if (diffAsked && memberIds.length > 2) return null;
  let op = null;
  if (diffAsked) op = "diff";
  else if (memberIds.length === 1) op = "position";
  else if (extremes) op = "extremes";
  else if (choose && !hasOrder) op = "top";
  else if (hasAvg) op = "avg";
  else if (nthMatch && !hasPosition) op = "nth";
  else if (hasTop && !limitMatch && (hasHead || lastAsked || !/順に|順番に|順で|並べ/.test(raw))) op = "top";
  else if (hasOrder || limitMatch) op = "order";
  else if (hasCount && filters.length) op = "count";
  else if (filters.length) op = "filter";
  // 前の質問の続き（「低い順は？」「卒業メンバーも含めて」「平均は？」「逆は？」）：足りない要素を前の読みから補う
  let inherited = false;
  if (!metric && previous && !filters.length) {
    const reverse = /^(逆|ぎゃく)(の順|順|から)?(は|に|で|にして|にして並べて|で並べて|にして)?[?？]?$/.test(raw);
    const onlyScope = scope && !op;
    // 【v449 qa2】平均・人数のあとの「逆の順は？」は、平均をもう一度答えず、同じ対象・条件を逆の向きに並べる
    if (reverse) return finishFrame({ ...previous, op: ["avg", "count"].includes(previous.op) ? "order" : previous.op, hi: !previous.hi, explicitDirection: true, inherited: true, memberIds: [] }, raw);
    if (onlyScope) return finishFrame({ ...previous, scope, ref: null, refIds: null, inherited: true, memberIds: [] }, raw);
    if (op || hi || lo) {
      metric = previous.askedMetric ?? previous.metric;
      inherited = true;
    }
  }
  // 条件が2つ以上の種類で「か」「または」（どちらかに当てはまる）は扱わない（ここの条件は全部「かつ」）
  if (new Set(filters.map((filter) => filter.metric)).size >= 2 && /(以上|以下|未満|超|型|出身|座|生まれ)か[、,\s]|または|どちらか|いずれか/.test(raw)) return null;
  const numericFilter = filters.find((filter) => METRICS[filter.metric] || filter.metric === "birthdate");
  if (!metric && numericFilter) metric = numericFilter.metric === "birthdate" ? "age" : numericFilter.metric;
  // 項目の言葉が無く、大きさの言葉だけ（「ちっちゃい順」「誰が一番大きい？」）は身長
  if (!metric && /高い|低い|大きい|小さい|ちっちゃ|ちっこ|でかい|小柄|のっぽ/.test(afterFilters)) metric = "height";
  if (!metric || !op) return null;
  // 「誕生日が一番早い」：月日か生年月日か決まらない言い方は、今までの答え方に任せる（「1年の中で」「月日」とあれば月日）
  if (metric === "birthday" && (op === "top" || op === "nth") && !/月日|1年の中|一年の中|カレンダー|年の初め|年明け/.test(raw)) return null;
  if (metric === "birthday" && op === "avg") return null;
  const explicitDirection = hi || lo;
  const isHi = ["age", "birthdate"].includes(metric) && /若い|わかい|年下|年少|最年少/.test(afterFilters) ? false
    : ["age", "birthdate"].includes(metric) && /年上|年長|最年長|お姉さん/.test(afterFilters) ? true
    : explicitDirection ? hi && !lo : inherited ? previous.hi : METRICS[metric].defaultHi;
  // 【v449 qa2】項目の言葉はあるが、だれのことかを言わない短い続き（「平均年齢は？」「一番年下は？」）は、
  // 前の答えの対象（卒業込み・卒業メンバーだけ）を引き継ぐ。向きは引き継がない（項目が変わるため）。
  // 前の答えの一覧の中（「その中で」）の絞り込みは、「その中で」と言ったとき・項目を言わない続き（「平均は？」「何人？」）だけ（v447 の決まり：言わなければ全体）
  const carryScope = !inherited && Boolean(previous) && !namesSubject && !scope && !ref && !memberIds.length && !filters.length
    && ["all", "graduated"].includes(previous.scope) && previous.ref !== "prev" && raw.replace(/\s/g, "").length <= 20;
  const frame = {
    metric, askedMetric: metric, op, hi: lastAsked ? !isHi : isHi, explicitDirection: explicitDirection || lastAsked,
    limit: limitMatch ? toNumber(limitMatch[1] ?? limitMatch[2]) : null,
    limitFromBottom: Boolean(limitMatch && /下位|下から/.test(limitMatch[0])),
    nth: nthMatch ? toNumber(nthMatch[1]) : null,
    filters: filters.length ? filters : inherited ? previous.filters ?? [] : [],
    scope: scope ?? (inherited || carryScope ? previous.scope : null),
    ref: ref ? (hasPrevMembers ? "prev" : "missing") : inherited ? previous.ref : null,
    refIds: inherited && !ref ? previous.refIds ?? null : null,
    memberIds: memberIds.length === 1 ? memberIds.slice() : [],
    // 名前を2人以上言った（「齋藤・髙松・山本の3人だと最年少は？」）：その人たちの中で
    namedIds: memberIds.length >= 2 ? memberIds.slice() : null,
    diffEnds,
    inherited: inherited || carryScope,
  };
  return finishFrame(frame, raw);
}
// 【v448 age】誕生日が近い順（次の誕生日までの日数）。この種類の質問でなければ undefined、読めない言葉が残れば null
const UPCOMING_WORDS = /(誕生日|バースデー)(が|の)?\s*(近い|ちかい|もうすぐ|次に(来る|くる)|早く(来る|くる))|次に(来る|くる)?誕生日|次の誕生日|もうすぐ誕生日|誕生日まで(あと)?\s*(何|なん)日|誕生日(が|の)?(来る|くる)順|近い誕生日/;
function readUpcomingBirthdayFrame(raw, { memberIds = [], memberTerms = [], hasPrevMembers = false } = {}) {
  if (!UPCOMING_WORDS.test(raw)) return undefined;
  // 1人の誕生日まであと何日は、今までの答え方（birthdayDays）が答える
  if (memberIds.length) return null;
  // 「その中で」「さっきの4人」：前の答えの人の中で
  let ref = REF_WORDS.test(raw) || BARE_COUNT_REF.test(raw);
  if (ref && !hasPrevMembers) return null;
  // だれを並べるか言わない「誕生日が近い順は？」は、前の答えの一覧を並べる（「〜順に並べて」と同じ決まり）
  const namesSubject = /メンバー|全員|みんな|今の|今いる|現役|現メンバー|卒業|元メンバー|歴代|イコラブ|いこらぶ|LOVE|グループ|\d+人/.test(raw);
  if (!ref && !namesSubject && hasPrevMembers && /順|並べ|ならべ/.test(raw)) ref = true;
  let residue = raw.replace(UPCOMING_WORDS, " ").replace(/あと|何日|なん日|まで|来る|くる|次|近い|ちかい|もうすぐ|順番?|並べ|ならべ|教え|知り|は|誰|だれ/g, " ").replace(/[0-9０-９.]+/g, " ");
  for (const id of memberIds) {
    const member = MEMBER_BY_ID.get(id);
    if (member) residue = residue.split(member.name).join(" ");
  }
  const fold = (text) => String(text).replace(/[齋齊]/g, "斎").replace(/髙/g, "高");
  if (memberTerms.length) {
    residue = fold(residue);
    for (const term of [...memberTerms].map(fold).sort((a, b) => b.length - a.length)) if (term) residue = residue.split(term).join(" ");
  }
  if (memberIds.length) residue = residue.replace(/[一-鿿ぁ-んァ-ヶー]{1,6}(ちゃん|さん|くん|たん)/g, " ");
  if (!residueOk(residue)) return null;
  const scope = GRAD_ONLY.test(raw) && !ALL_SCOPE.test(raw) ? "graduated" : ALL_SCOPE.test(raw) ? "all" : ACTIVE_SCOPE.test(raw) ? "active" : null;
  // 「次に誕生日が来るのは誰？」＝1つの答え（ふつうはカレンダーの答え方が先に答える。「その中で」のときなど）。「近い順」「並べて」＝一覧
  const op = /順|並べ|ならべ|一覧|みんな|全員/.test(raw) ? "upcoming" : "upcomingTop";
  return finishFrame({ metric: "birthday", askedMetric: "birthday", op, hi: true, explicitDirection: true, limit: null, limitFromBottom: false, nth: null, filters: [], scope, ref: ref ? "prev" : null, refIds: null, memberIds: memberIds.slice(), namedIds: null, diffEnds: false, inherited: false }, raw);
}

function finishFrame(frame, raw) {
  if (frame.ref === "missing") return null;
  // 一番・N番目の年上・年下は、生年月日で選ぶ（同じ年齢の人でも1人に決まる）
  if ((frame.op === "top" || frame.op === "nth" || frame.op === "extremes") && frame.metric === "age") frame.metric = "birthdate";
  // 「年上の順」「若い順」「年上から」は、年上・年下の関係（生年月日）で並べる。「年齢順」「年齢の高い順」は年齢の数（同じ年齢は同じ順位）
  if (frame.op === "order" && frame.metric === "age" && /年上|年下|若い|わかい|年長|年少|お姉さん/.test(String(raw ?? ""))) frame.metric = "birthdate";
  if (frame.op === "diff" && frame.metric === "birthdate") frame.metric = "age";
  if ((frame.op === "avg" || frame.op === "filter" || frame.op === "count") && frame.metric === "birthdate" && frame.askedMetric === "age") frame.metric = "age";
  frame.raw = raw;
  return frame;
}

// ---- 答える ----
const nameOf = (member) => member.name;
const memberLink = (member) => ({ label: `${member.name}の個人ページ`, target: { kind: member.status === MEMBER_STATUS.GRADUATED ? "membersList" : "member", memberId: member.id } });

// 対象のメンバー（前の答えの一覧／今のメンバー／卒業を含む／卒業メンバーだけ）。short：文の中の呼び方
function universeOf(frame, prevMemberIds) {
  if (frame.namedIds?.length >= 2) {
    const members = frame.namedIds.map((id) => MEMBER_BY_ID.get(id)).filter(Boolean);
    return { members, short: `挙げた${members.length}人`, scopeLabel: `名前を挙げた${members.length}人（${members.map(nameOf).join("・")}）`, ref: true };
  }
  if (frame.ref === "prev") {
    const members = prevMemberIds.map((id) => MEMBER_BY_ID.get(id)).filter(Boolean);
    return { members, short: `前の答えの${members.length}人`, scopeLabel: `前の答えの${members.length}人`, ref: true };
  }
  if (frame.scope === "all") return { members: MEMBERS.slice(), short: "卒業したメンバーも含めた全員", scopeLabel: "卒業したメンバーも含む" };
  if (frame.scope === "graduated") return { members: MEMBERS.filter((member) => member.status === MEMBER_STATUS.GRADUATED), short: "卒業したメンバー", scopeLabel: "卒業したメンバーだけ" };
  return { members: MEMBERS.filter((member) => member.status === MEMBER_STATUS.ACTIVE), short: "今のメンバー", scopeLabel: frame.scope === "active" ? "今のメンバーだけ" : "今のメンバー（卒業したメンバーは入れていません）" };
}

// 順位（同じ値は同じ順位）。ranked：[{ member, value, rank, tie }]、missing：値が登録されていない人
function rankRows(metric, members, today, hi) {
  const rows = members.map((member) => ({ member, value: metric.value(member, today) }));
  const withValue = rows.filter((row) => row.value != null);
  const missing = rows.filter((row) => row.value == null).map((row) => row.member);
  withValue.sort((a, b) => {
    const main = compareHi(metric, a.value, b.value) * (hi ? 1 : -1);
    if (main) return main;
    // 同じ値の中の並び：年齢は生年月日（向きに合わせる）、ほかは出席番号
    if (metric.tieBreak) return metric.tieBreak(a.member, b.member) * (hi ? 1 : -1);
    return (a.member.attendanceNumber ?? 99) - (b.member.attendanceNumber ?? 99);
  });
  withValue.forEach((row, index) => {
    row.rank = index > 0 && withValue[index - 1].value === row.value ? withValue[index - 1].rank : index + 1;
  });
  withValue.forEach((row) => {
    row.tie = withValue.filter((other) => other.rank === row.rank).length > 1;
  });
  return { ranked: withValue, missing };
}

function displayValueOf(metricKey, member, today) {
  if (metricKey === "age" || metricKey === "birthdate") {
    const age = METRICS.age.value(member, today);
    return age == null ? null : { age, birthday: jpDate(member.birthday) };
  }
  const value = METRICS[metricKey].value(member, today);
  return value == null ? null : { value: metricKey === "birthday" ? jpMonthDay(`2000-${value}`) : metricKey === "joinDate" ? jpDate(value) : value };
}
function columnsOf(metricKey) {
  if (metricKey === "age" || metricKey === "birthdate") return [{ key: "age", label: "年齢", unit: "歳", num: true }, { key: "birthday", label: "生年月日" }];
  const metric = METRICS[metricKey];
  return [{ key: "value", label: metric.label, ...(metric.unit && metric.num ? { unit: metric.unit, num: true } : {}) }];
}
function rowOf(metricKey, row, today, extra = {}) {
  return { ...(row.rank != null ? { rank: row.rank } : {}), name: row.member.name, memberId: row.member.id, values: displayValueOf(metricKey, row.member, today) ?? {}, ...(row.tie ? { tie: true, note: "同じ順位" } : {}), ...extra };
}
const missingRows = (missing) => missing.map((member) => ({ name: member.name, memberId: member.id, values: {}, note: "登録なし" }));
function showRow(metricKey, row, today) {
  if (metricKey === "age") return `${row.value}歳`;
  if (metricKey === "birthdate") return `${jpDate(row.value)}生まれ・${METRICS.age.value(row.member, today)}歳`;
  return METRICS[metricKey].show(row.value);
}
// 「3位 大場花菜・音嶋莉沙（どちらも160cm）」：同じ順位はまとめる
function rankedSentence(metricKey, ranked, today) {
  const groups = [];
  ranked.forEach((row) => {
    const last = groups.at(-1);
    if (last && last.rank === row.rank) last.rows.push(row);
    else groups.push({ rank: row.rank, rows: [row] });
  });
  return groups.map((group) => {
    const first = group.rows[0];
    if (group.rows.length === 1) return `${group.rank}位 ${first.member.name}（${metricKey === "age" ? `${first.value}歳・${jpDate(first.member.birthday)}生まれ` : showRow(metricKey, first, today)}）`;
    return `${group.rank}位 ${group.rows.map((row) => row.member.name).join("・")}（${group.rows.length === 2 ? "どちらも" : "全員"}${showRow(metricKey, first, today)}）`;
  }).join("、");
}
const rankedNames = (metricKey, ranked, today) => ranked.map((row) => `${row.member.name}（${showRow(metricKey, row, today)}）`).join("・");
// 【v448 age】値が無い人は「データ未確認」。平均の答えでは「平均に入れていません」（0 として数えない）、ほかは「順位に入れていません」
const missingNote = (metricKey, missing, op = "order") => (missing.length ? `${METRICS[metricKey].label}のデータが未確認の人（${missing.map(nameOf).join("・")}）は、${op === "avg" ? "平均に入れていません（0 としては数えません）" : "順位に入れていません"}。` : null);
const filterLabel = (filters) => filters.map((filter) => filter.label).join("・");
const baseAnswer = (intent, text, fields) => ({ status: "answer", intent, text, details: [], evidence: [PROFILE_EVIDENCE], links: [], sources: [PROFILE_SOURCE], ...fields });
// 根拠：比べたメンバーの記録（答えた人を先に）
const sourcesOf = (picked, members) => [...new Set([...picked, ...members].map((member) => member.id))].map((id) => ({ ...PROFILE_SOURCE, key: id }));
const noteOf = (notes) => (notes.length ? notes.join(" ") : undefined);

// frame を答える。context：{ today, prevMemberIds（前の答えの人。frame.ref が "prev" のとき使う） }
export function answerMemberMetric(frame, { today, prevMemberIds = [] } = {}) {
  if (!frame || !METRICS[frame.metric]) return null;
  const metric = METRICS[frame.metric];
  const universe = universeOf(frame, frame.refIds ?? prevMemberIds);
  if (!universe.members.length) return null;
  // 条件で絞る（値が無い人は条件に当てはまるか分からないので、別に分ける）
  let members = universe.members;
  const unknownByFilter = [];
  if (frame.filters.length) {
    members = members.filter((member) => {
      const results = frame.filters.map((filter) => passFilter(member, filter, today));
      if (results.some((result) => result === null)) {
        unknownByFilter.push(member);
        return false;
      }
      return results.every(Boolean);
    });
  }
  if (/^upcoming/.test(frame.op)) return answerUpcomingBirthday(frame, universe, today);
  const filterText = frame.filters.length ? filterLabel(frame.filters) : null;
  const usesAge = ["age", "birthdate"].includes(frame.metric) || frame.filters.some((filter) => filter.metric === "age");
  const ageNote = usesAge ? `年齢は今日（${jpDate(today)}）の時点で計算しています。` : null;
  const understood = [`対象：${universe.scopeLabel}`, `項目：${metric.label}`, ...(filterText ? [`条件：${filterText}`] : [])];
  const structure = { kind: "memberMetric", metric: frame.metric, op: frame.op, hi: frame.hi, scope: frame.ref === "prev" ? "previousAnswer" : frame.scope ?? "active", filters: frame.filters.map((filter) => filter.label), limit: frame.limit ?? null, inherited: Boolean(frame.inherited) };
  const pickedFor = (rows) => rows.map((row) => row.member);
  const common = { sources: sourcesOf([], universe.members), understood, structure, metricFrame: { ...frame, refIds: frame.ref === "prev" ? universe.members.map((member) => member.id) : null } };
  const { ranked, missing } = rankRows(metric, members, today, frame.hi);
  const allMissing = [...missing, ...unknownByFilter.filter((member) => !missing.includes(member))];
  const unknownNote = unknownByFilter.length ? `条件の値が登録されていない人（${unknownByFilter.map(nameOf).join("・")}）は、当てはまるか分からないので入れていません。` : null;
  const notes = [missingNote(frame.metric, missing, frame.op), unknownNote, ageNote].filter(Boolean);
  const orderLabel = frame.hi ? metric.hi.order : metric.lo.order;
  // 「今のメンバー10人」「卒業したメンバーも含めた全員12人のうち身長が確認できた11人」「前の答えの4人」
  // 【v449 qa2】値が確認できない人がいるときは「12人のうち、身長が確認できた11人」と、全体の人数と確認できた人数を両方出す（本人の指示 1）
  const confirmedOf = (count) => `${metric.label}が確認できた${count}人`;
  const subjectOf = (count) => {
    if (filterText) return `${universe.short}のうち${filterText}の${count}人`;
    if (!missing.length) return universe.ref ? universe.short : `${universe.short}${count}人`;
    return universe.ref ? `${universe.short}のうち${confirmedOf(count)}` : `${universe.short}${universe.members.length}人のうち${confirmedOf(count)}`;
  };

  if (!ranked.length) {
    if (frame.filters.length && !allMissing.length) {
      return baseAnswer("memberMetricFilter", `${universe.short}${universe.ref ? "のうち" : "で"}${filterText}に当てはまる人はいません（0人）。`, { ...common, details: notes, display: { type: "single", title: `${filterText}のメンバー`, rows: [{ name: "0人" }], note: noteOf(notes) } });
    }
    return { status: "notFound", intent: "memberMetricNoData", text: `${universe.short}の${metric.label}は、アプリに登録されていません（推測では答えません）。`, details: notes, evidence: [PROFILE_EVIDENCE], links: [], sources: [PROFILE_SOURCE], ...common, display: { type: "list", title: `${universe.short}の${metric.label}`, columns: columnsOf(frame.metric), rows: missingRows(allMissing) } };
  }

  // ---- 差（2人の値の差） ----
  if (frame.op === "diff") {
    if (!metric.num) return null;
    let pair;
    if (frame.diffEnds) {
      if (ranked.length < 2 || ranked[0].value === ranked.at(-1).value) return null;
      pair = frame.hi ? [ranked[0], ranked.at(-1)] : [ranked.at(-1), ranked[0]];
    } else {
      if (universe.members.length !== 2) return null;
      if (missing.length) {
        return { status: "notFound", intent: "memberMetricNoData", text: `${missing.map(nameOf).join("・")}の${metric.label}がアプリに登録されていないため、差は出せません（推測では答えません）。`, details: notes, evidence: [PROFILE_EVIDENCE], links: [], sources: sourcesOf(missing, universe.members), ...common, display: { type: "table", title: `${universe.members.map(nameOf).join("と")}の${metric.label}`, columns: columnsOf(frame.metric), rows: [...ranked.map((row) => rowOf(frame.metric, { ...row, rank: null, tie: false }, today)), ...missingRows(missing)] } };
      }
      pair = ranked;
    }
    const gap = round1(Math.abs(pair[0].value - pair[1].value));
    const ageLike = frame.metric === "age";
    const shownOf = (row) => `${row.member.name}（${ageLike ? `${row.value}歳・${jpDate(row.member.birthday)}生まれ` : showRow(frame.metric, row, today)}）`;
    const ends = frame.diffEnds ? [metric.hi.top, metric.lo.top] : null;
    const endWord = (word) => `${word}${/い$/.test(word) ? "" : "の"}`;
    const lead = frame.diffEnds ? `${universe.short}${filterText ? `のうち${filterText}の人` : ""}で、${endWord(ends[0])}${shownOf(pair[0])}と${endWord(ends[1])}${shownOf(pair[1])}` : universe.ref && !frame.namedIds ? `前の答えの2人、${shownOf(pair[0])}と${shownOf(pair[1])}` : `${shownOf(pair[0])}と${shownOf(pair[1])}`;
    const text = ageLike
      ? (gap === 0 ? `${lead}は、今日の年齢ではどちらも${pair[0].value}歳です（差は0歳。生まれたのは${(pair[0].member.birthday <= pair[1].member.birthday ? pair[0] : pair[1]).member.name}が先）。` : `${lead}は、今日（${jpDate(today)}）の年齢で${gap}歳離れています。`)
      : `${lead}の${metric.label}の差は${gap}${metric.unit}です。`;
    return baseAnswer("memberMetricDiff", text, {
      ...common,
      sources: sourcesOf(pickedFor(pair), universe.members),
      answerMemberIds: pair.map((row) => row.member.id),
      details: notes,
      links: pair.map((row) => memberLink(row.member)),
      display: {
        type: "table", title: `${pair.map((row) => row.member.name).join("と")}の${metric.label}の差`,
        columns: columnsOf(frame.metric),
        rows: pair.map((row, index) => rowOf(frame.metric, { ...row, rank: null, tie: false }, today, ends ? { note: ends[index] } : {})),
        note: noteOf([`差：${gap}${metric.unit}`, ...notes]),
      },
    });
  }

  // ---- 平均 ----
  if (frame.op === "avg") {
    if (!metric.num || frame.metric === "attendanceNumber") return null;
    const average = round1(ranked.reduce((sum, row) => sum + row.value, 0) / ranked.length);
    const subject = subjectOf(ranked.length);
    // 主語に「身長が確認できた11人」があるときは「身長の平均」と重ねず「の平均」だけ
    const word = frame.metric === "age" ? "平均年齢" : missing.length && !filterText ? "平均" : `${metric.label}の平均`;
    const text = `${subject}の${word}は${average}${metric.unit}です${frame.metric === "age" ? `（${jpDate(today)}の年齢で計算）` : ""}。`;
    return baseAnswer(frame.metric === "age" ? "memberMetricAvgAge" : "memberMetricAvg", text, {
      ...common,
      details: [`参考：内訳（${ranked.length}人）は ${ranked.map((row) => `${row.member.name} ${showRow(frame.metric, row, today)}`).join("・")}`, ...notes],
      answerMemberIds: ranked.map((row) => row.member.id),
      display: {
        type: "single", title: `${subject}の${word}`,
        columns: [{ key: "count", label: "人数" }],
        rows: [{ name: `${average}${metric.unit}`, values: { count: `${ranked.length}人` } }],
        note: noteOf(notes),
        breakdown: { type: "table", title: "内訳", columns: columnsOf(frame.metric), rows: [...ranked.map((row) => rowOf(frame.metric, row, today)), ...missingRows(allMissing)] },
      },
    });
  }

  // ---- 1人の順位（「野口衣織は何番目に背が高い？」） ----
  if (frame.op === "position") {
    const target = MEMBER_BY_ID.get(frame.memberIds[0]);
    const row = ranked.find((entry) => entry.member.id === target?.id);
    if (!target || !row) return null;
    const text = `${target.name}は、${subjectOf(ranked.length)}の中で${orderLabel}に並べると${row.rank}位です（${showRow(frame.metric, row, today)}${row.tie ? "・同じ順位の人がいます" : ""}）。`;
    return baseAnswer("memberMetricPosition", text, {
      ...common,
      sources: sourcesOf([target], universe.members),
      answerMemberId: target.id, answerMemberIds: [target.id],
      details: notes,
      links: [memberLink(target)],
      display: { type: "ranking", title: `${subjectOf(ranked.length)}・${orderLabel}`, columns: columnsOf(frame.metric), rows: [...ranked.map((entry) => rowOf(frame.metric, entry, today, entry.member.id === target.id ? { highlight: true } : {})), ...missingRows(allMissing)], note: noteOf(notes) },
    });
  }

  // ---- 両端（一番と、その反対の一番） ----
  if (frame.op === "extremes") {
    const topRank = ranked.filter((row) => row.rank === 1);
    const lastRank = ranked.filter((row) => row.rank === ranked.at(-1).rank);
    if (!topRank.length || topRank.includes(lastRank[0])) return null;
    const where = universe.ref && !filterText ? `${universe.short}のうち、` : `${universe.short}${filterText ? `のうち${filterText}の人` : ""}で`;
    const names = (rows) => `${rows.map((row) => row.member.name).join("と")}（${showRow(frame.metric, rows[0], today)}）`;
    const nano = (head) => `${head}${/い$/.test(head) ? "" : "な"}のは`;
    const text = `${where}${nano(metric.hi.top)}${names(frame.hi ? topRank : lastRank)}、${nano(metric.lo.top)}${names(frame.hi ? lastRank : topRank)}です。`;
    const picked = [...(frame.hi ? topRank : lastRank), ...(frame.hi ? lastRank : topRank)];
    return baseAnswer("memberMetricExtremes", text, {
      ...common,
      sources: sourcesOf(pickedFor(picked), universe.members),
      answerMemberIds: picked.map((row) => row.member.id),
      details: notes,
      links: picked.map((row) => memberLink(row.member)),
      display: {
        type: "table", title: `${universe.short}の両端（${metric.label}）`,
        columns: columnsOf(frame.metric),
        rows: picked.map((row) => ({ ...rowOf(frame.metric, { ...row, tie: false }, today), note: topRank.includes(row) === frame.hi ? metric.hi.top : metric.lo.top })),
        note: noteOf(notes),
        breakdown: { type: "ranking", title: `${subjectOf(ranked.length)}・${orderLabel}`, columns: columnsOf(frame.metric), rows: [...ranked.map((row) => rowOf(frame.metric, row, today, picked.includes(row) ? { highlight: true } : {})), ...missingRows(allMissing)] },
      },
    });
  }

  // ---- 一番・N番目 ----
  if (frame.op === "top" || frame.op === "nth") {
    const wanted = frame.op === "nth" ? frame.nth : 1;
    const ties = ranked.filter((row) => row.rank === wanted);
    const where = universe.ref && !filterText ? `${universe.short}のうち、` : `${universe.short}${filterText ? `のうち${filterText}の人` : ""}で`;
    const word = (frame.hi ? metric.hi.top : metric.lo.top);
    const nthWord = orderLabel.replace(/（.*$/, "").replace(/の?順$/, "").replace(/^背の/, "背が");
    if (!ties.length) {
      if (wanted > ranked.length) return { status: "notFound", intent: "memberMetricNth", text: `${subjectOf(ranked.length)}なので、${wanted}番目はいません。`, details: notes, evidence: [PROFILE_EVIDENCE], links: [], sources: [PROFILE_SOURCE], ...common };
      // 同じ順位の人がいて、その番目が飛んだとき（3位が2人なら4位はいない）
      const before = [...ranked].reverse().find((row) => row.rank < wanted);
      const same = ranked.filter((row) => row.rank === before.rank);
      return baseAnswer("memberMetricNth", `${where}${wanted}番目に${nthWord}人は、いません（${same.map((row) => row.member.name).join("・")}が同じ値で${before.rank}位のため、次は${before.rank + same.length}位です）。`, { ...common, details: notes });
    }
    const head = frame.op === "nth" ? `${wanted}番目に${nthWord}` : word;
    const shown = ties.length > 1 ? `${ties.map((row) => row.member.name).join("と")}（${ties.length === 2 ? "どちらも" : "全員"}${showRow(frame.metric, ties[0], today)}）` : `${ties[0].member.name}（${showRow(frame.metric, ties[0], today)}）`;
    const text = `${where}${head}${/い$/.test(head) ? "" : "な"}のは${shown}です。`;
    return baseAnswer(frame.op === "nth" ? "memberMetricNth" : "memberMetricTop", text, {
      ...common,
      sources: sourcesOf(pickedFor(ties), universe.members),
      ...(ties.length === 1 ? { answerMemberId: ties[0].member.id } : {}),
      answerMemberIds: ties.map((row) => row.member.id),
      details: notes,
      links: ties.map((row) => memberLink(row.member)),
      display: {
        type: "single", title: `${universe.short}で${head}`,
        columns: columnsOf(frame.metric),
        rows: ties.map((row) => rowOf(frame.metric, { ...row, tie: false }, today)),
        note: noteOf(notes),
        breakdown: { type: "ranking", title: `${subjectOf(ranked.length)}・${orderLabel}`, columns: columnsOf(frame.metric), rows: [...ranked.map((row) => rowOf(frame.metric, row, today, ties.includes(row) ? { highlight: true } : {})), ...missingRows(allMissing)] },
      },
    });
  }

  // ---- 何人・絞り込み（一覧） ----
  if (frame.op === "count" || frame.op === "filter") {
    const counting = frame.op === "count";
    const where = `${universe.short}${universe.ref ? "のうち" : "で"}`;
    const text = counting
      ? `${where}${filterText}に当てはまるのは${ranked.length}人です（${rankedNames(frame.metric, ranked, today)}）。`
      : `${where}${filterText}なのは、${ranked.length}人：${rankedNames(frame.metric, ranked, today)}です。`;
    const listDisplay = { type: "list", title: `${filterText}のメンバー（${ranked.length}人・${orderLabel}）`, lead: `${where}${filterText}${counting ? "に当てはまるの" : "なの"}は${ranked.length}人です。`, columns: columnsOf(frame.metric), rows: ranked.map((row) => rowOf(frame.metric, { ...row, rank: null, tie: false }, today)), note: noteOf(notes) };
    return baseAnswer(counting ? "memberMetricCount" : "memberMetricFilter", text, {
      ...common,
      answerMemberIds: ranked.map((row) => row.member.id),
      resultSet: makeResultSet("member", `${filterText}のメンバー`, memberItems(ranked.map((row) => row.member)), "given"),
      details: notes,
      display: counting ? { type: "single", title: `${filterText}のメンバーの人数`, rows: [{ name: `${ranked.length}人` }], note: noteOf(notes), breakdown: { ...listDisplay, note: undefined } } : listDisplay,
    });
  }

  // ---- 並べる（順位つきの一覧） ----
  let shownRows = ranked;
  if (frame.limit) {
    // 上位 N 人（同じ順位の人は入れる）／下位 N 人
    if (frame.limitFromBottom) {
      const border = ranked[Math.max(0, ranked.length - frame.limit)].rank;
      shownRows = ranked.filter((row) => row.rank >= border);
    } else {
      const border = ranked[Math.min(ranked.length, frame.limit) - 1].rank;
      shownRows = ranked.filter((row) => row.rank <= border);
    }
  }
  const defaultNote = !frame.explicitDirection && !frame.inherited ? `向きの指定が無いので、${orderLabel}にしています。` : null;
  // 【v448 age】年齢順・生年月日順は、順位・タイを付けない時系列の一覧（年齢は競うものではない：本人の指示 B-1）。
  // 名前・生年月日（小さく）・右に今の年齢。同じ年齢は生年月日の順（rankRows の tieBreak）。基準日は注記に1回だけ。
  // 誕生日（月日）・加入日・出席番号の順も、競う値ではないので同じく順位なし（全員が同じ加入日で「1位タイ」が10人並ぶ、などを出さない）。
  // 順位を付けるのは身長だけ（同じ身長は同じ順位）
  if (frame.metric !== "height") {
    const ageLike = frame.metric === "age" || frame.metric === "birthdate";
    const subjectT = subjectOf(ranked.length);
    const limitedT = frame.limit && shownRows.length < ranked.length ? `（${frame.limitFromBottom ? "下" : "上"}から${frame.limit}人）` : "";
    const missingT = allMissing.length && !frame.limit ? `${ageLike ? "生年月日" : metric.label}のデータが未確認：${allMissing.map(nameOf).join("・")}（並びには入れていません）。` : "";
    const people = shownRows.map((row) => `${row.member.name}（${ageLike ? `${METRICS.age.value(row.member, today)}歳・${jpDate(row.member.birthday)}生まれ` : showRow(frame.metric, row, today)}）`).join("、");
    const timelineNotes = [defaultNote, ageNote, unknownNote].filter(Boolean);
    return baseAnswer("memberMetricOrder", `${subjectT}を${orderLabel}に並べると、${people}です${limitedT}。${missingT}`, {
      ...common,
      answerMemberIds: shownRows.map((row) => row.member.id),
      // 【v448 age】一覧に出した人（値が未確認で下に分けた人も）を、次の「その中で」の対象にする（未確認の人が続きの質問で消えないように）
      resultSet: makeResultSet("member", `${subjectT}（${orderLabel}）`, memberItems([...shownRows.map((row) => row.member), ...(frame.limit ? [] : allMissing)]), "given"),
      details: timelineNotes,
      display: {
        // 【v448 age】一覧の題は並べ方だけ（だれを並べたかは、すぐ上の短い1文 lead に書いてあるので重ねない）
        type: "ranking", ranked: false, title: `${orderLabel}${limitedT}`,
        lead: `${subjectT}を${orderLabel}に並べました${limitedT}。`,
        columns: ageLike ? [{ key: "age", label: "年齢", unit: "歳", num: true }, { key: "birthday", label: "生年月日", bare: true }] : columnsOf(frame.metric),
        rows: [
          ...shownRows.map((row) => ({ name: row.member.name, memberId: row.member.id, values: ageLike ? { age: METRICS.age.value(row.member, today), birthday: `${jpDate(row.member.birthday)}生まれ` } : displayValueOf(frame.metric, row.member, today) ?? {} })),
          ...(frame.limit ? [] : missingRows(allMissing)),
        ],
        note: noteOf(timelineNotes),
      },
    });
  }
  const tieNote = shownRows.some((row) => row.tie) ? (frame.metric === "age" ? "同じ年齢の人は同じ順位です（並びは生年月日の順）。" : "同じ値の人は同じ順位です。") : null;
  const subject = subjectOf(ranked.length);
  const limited = frame.limit && shownRows.length < ranked.length ? `（${frame.limitFromBottom ? "下" : "上"}から${frame.limit}人）` : "";
  const missingText = allMissing.length && !frame.limit ? `${metric.label}のデータが未確認：${allMissing.map(nameOf).join("・")}（順位には入れていません）。` : "";
  const lead = `${subject}を${orderLabel}に並べると、${rankedSentence(frame.metric, shownRows, today)}です${limited}。${missingText}`;
  const allNotes = [defaultNote, tieNote, ...notes].filter(Boolean);
  return baseAnswer("memberMetricOrder", lead, {
    ...common,
    answerMemberIds: shownRows.map((row) => row.member.id),
    resultSet: makeResultSet("member", `${subject}（${orderLabel}）`, memberItems([...shownRows.map((row) => row.member), ...(frame.limit ? [] : allMissing)]), "given"),
    details: allNotes,
    display: {
      // 【v448 age】一覧の題は並べ方だけ（だれを並べたかは、すぐ上の短い1文 lead に書いてあるので重ねない）
      type: "ranking", title: `${orderLabel}${limited}`,
      // 画面の一番上の短い1文（全員を書き並べた文は、下の順位表と同じ中身なので画面には出さない：ui 係）
      lead: `${subject}を${orderLabel}に並べました${limited}。`,
      columns: columnsOf(frame.metric),
      rows: [...shownRows.map((row) => rowOf(frame.metric, row, today)), ...(frame.limit ? [] : missingRows(allMissing))],
      // 【v448 age】未確認の人は一覧の下に「データ未確認：〜」と出るので、注記では同じことを繰り返さない（文・details には残す）
      note: noteOf(allNotes.filter((line) => frame.limit || line !== missingNote(frame.metric, missing, frame.op))),
    },
  });
}

// ---- 【v448 age】誕生日が近い順（次の誕生日まで何日か） ----
// 次の誕生日：今年の誕生日（2月29日生まれは平年は3月1日＝memberAge.birthdayInYear・カレンダーと同じ）が今日より前なら来年。今日なら 0日
const dayNumber = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / 86400000;
};
export function nextBirthdayOf(birthday, today) {
  if (!isValidIsoDate(birthday ?? "") || !isValidIsoDate(today ?? "")) return null;
  const year = Number(today.slice(0, 4));
  let next = birthdayInYear(birthday, year);
  if (next < today) next = birthdayInYear(birthday, year + 1);
  return { date: next, days: dayNumber(next) - dayNumber(today), turning: computeAge(birthday, next) };
}
function answerUpcomingBirthday(frame, universe, today) {
  const rows = universe.members.map((member) => ({ member, next: nextBirthdayOf(member.birthday, today) }));
  const known = rows.filter((row) => row.next).sort((a, b) => a.next.days - b.next.days || String(a.member.birthday).localeCompare(String(b.member.birthday)));
  const missing = rows.filter((row) => !row.next).map((row) => row.member);
  const daysText = (next) => (next.days === 0 ? "今日" : `あと${next.days}日`);
  const dateText = (next) => `${jpMonthDay(next.date)}${next.days === 0 ? `（${next.turning}歳になりました）` : `（${next.turning}歳になる）`}`;
  const baseNote = `今日（${jpDate(today)}）から数えています。`;
  const missingT = missing.length ? `生年月日のデータが未確認：${missing.map(nameOf).join("・")}。` : "";
  const common = { understood: [`対象：${universe.scopeLabel}`, "項目：次の誕生日までの日数"], structure: { kind: "memberMetric", metric: "birthday", op: frame.op, scope: frame.ref === "prev" ? "previousAnswer" : frame.scope ?? "active", filters: [], limit: null, inherited: Boolean(frame.inherited) }, metricFrame: { ...frame, refIds: frame.ref === "prev" ? universe.members.map((member) => member.id) : null }, sources: sourcesOf([], universe.members) };
  if (!known.length) return { status: "notFound", intent: "memberMetricNoData", text: `${universe.short}の生年月日は、アプリに登録されていません（推測では答えません）。`, details: [], evidence: [PROFILE_EVIDENCE], links: [], sources: [PROFILE_SOURCE], ...common };
  const subject = universe.ref ? universe.short : `${universe.short}${known.length}人`;
  if (frame.op === "upcomingTop") {
    const first = known.filter((row) => row.next.days === known[0].next.days);
    const names = first.map((row) => row.member.name).join("と");
    const text = known[0].next.days === 0 ? `今日（${jpMonthDay(first[0].next.date)}）は${names}の誕生日です。` : `${subject}で次に誕生日が来るのは${names}です（${jpMonthDay(first[0].next.date)}・あと${first[0].next.days}日）。`;
    return baseAnswer("memberBirthdayNext", text, { ...common, sources: sourcesOf(first.map((row) => row.member), universe.members), ...(first.length === 1 ? { answerMemberId: first[0].member.id } : {}), answerMemberIds: first.map((row) => row.member.id), links: first.map((row) => memberLink(row.member)), details: [baseNote],
      display: { type: "single", title: `${subject}で次に誕生日が来る人`, columns: [{ key: "days", label: "誕生日まで" }, { key: "date", label: "誕生日", bare: true }], rows: first.map((row) => ({ name: row.member.name, memberId: row.member.id, values: { days: daysText(row.next), date: dateText(row.next) } })), note: baseNote,
        breakdown: { type: "ranking", ranked: false, title: `${subject}・誕生日が近い順`, columns: [{ key: "days", label: "誕生日まで" }, { key: "date", label: "誕生日", bare: true }], rows: [...known.map((row) => ({ name: row.member.name, memberId: row.member.id, values: { days: daysText(row.next), date: dateText(row.next) } })), ...missingRows(missing)] } } });
  }
  const text = `${subject}を誕生日が近い順に並べると、${known.map((row) => `${row.member.name}（${jpMonthDay(row.next.date)}・${daysText(row.next)}）`).join("、")}です。${missingT}`;
  return baseAnswer("memberBirthdayUpcoming", text, {
    ...common,
    answerMemberIds: known.map((row) => row.member.id),
    resultSet: makeResultSet("member", `${subject}（誕生日が近い順）`, memberItems([...known.map((row) => row.member), ...missing]), "given"),
    details: [baseNote],
    display: {
      type: "ranking", ranked: false, title: "誕生日が近い順",
      lead: `${subject}を誕生日が近い順に並べました。`,
      columns: [{ key: "days", label: "誕生日まで" }, { key: "date", label: "誕生日", bare: true }],
      rows: [...known.map((row) => ({ name: row.member.name, memberId: row.member.id, values: { days: daysText(row.next), date: dateText(row.next) } })), ...missingRows(missing)],
      note: baseNote,
    },
  });
}

// 2人以上の名前を比べた答え（今までの答え方の文）に、項目ごとの表を付ける（列は3つまで）
const COMPARE_INTENTS = new Set(["heightCompare", "ageCompare", "compareTwo", "memberAttributes", "memberChoice"]);
export function compareDisplayFor(answer, memberIds, rawText, today) {
  if (!answer || answer.display || answer.status !== "answer" || !COMPARE_INTENTS.has(answer.intent)) return null;
  const members = [...new Set(memberIds)].map((id) => MEMBER_BY_ID.get(id)).filter(Boolean);
  if (members.length < 2 || members.length > 6) return null;
  const raw = String(rawText ?? "").normalize("NFKC");
  const keys = [];
  if (/身長|背|cm|センチ|高い|低い|大きい|小さい/.test(raw)) keys.push("height");
  if (/年上|年下|年齢|歳|若い|年長|年少|生まれ|誕生日|生年月日/.test(raw)) keys.push("age");
  if (!keys.length) return null;
  const columns = [];
  if (keys.includes("height")) columns.push({ key: "height", label: "身長", unit: "cm", num: true });
  if (keys.includes("age")) columns.push({ key: "age", label: "年齢", unit: "歳", num: true }, { key: "birthday", label: "生年月日" });
  const rows = members.map((member) => {
    const values = {};
    if (keys.includes("height")) values.height = Number.isFinite(member.heightCm) ? member.heightCm : "登録なし";
    if (keys.includes("age")) {
      const age = isValidIsoDate(member.birthday ?? "") ? computeAge(member.birthday, today) : null;
      values.age = age ?? "登録なし";
      values.birthday = age == null ? "登録なし" : jpDate(member.birthday);
    }
    const picked = answer.answerMemberId === member.id || (answer.answerMemberIds ?? []).length < members.length && (answer.answerMemberIds ?? []).includes(member.id);
    return { name: member.name, memberId: member.id, values, ...(picked ? { highlight: true } : {}) };
  });
  return { type: "table", title: `${members.map(nameOf).join("・")}の比較`, columns: columns.slice(0, 3), rows };
}

export const MEMBER_METRIC_KEYS = Object.keys(METRICS);

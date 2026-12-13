// 質問AI v447：質問を共通の要素に分ける（2026-12-14 新設・struct 係、本人の指示 §3-A）。DOM に触れない・データを書き写さない。
//
// 要素：対象（target）・人（people）・曲（songs）・作品（works）・公演（performance）・場所（places）・項目（attribute）・
//       条件（conditions）・日時（datetime）・並べかえ（order）・比較（compare）・件数（count）・集計（aggregate）・
//       集合（set：今のメンバー／卒業も含む／前の答えの中）・前の答えへの参照（ref）
// 今までの部品（qaEngine.parseQuestion の人・曲・作品・年、qaMemberMetric の項目・操作・条件）をつないで1つの形にする。
// 使い道：
//   1. メンバーの数値の項目の質問（並べかえ・一番・平均・以上以下・件数）を共通の処理（js/qaMemberMetric.js）に渡す
//   2. 答えの「読み取った条件」（answer.understood）と、試験・調査用の answer.structure に残す（取り違えに気づけるように）
// ここは読むだけで、答えは作らない。
import { readMemberMetricFrame } from "./qaMemberMetric.js";

const PREFECTURES = /北海道|青森|岩手|宮城|秋田|山形|福島|茨城|栃木|群馬|埼玉|千葉|東京|神奈川|新潟|富山|石川|福井|山梨|長野|岐阜|静岡|愛知|三重|滋賀|京都|大阪|兵庫|奈良|和歌山|鳥取|島根|岡山|広島|山口|徳島|香川|愛媛|高知|福岡|佐賀|長崎|熊本|大分|宮崎|鹿児島|沖縄/g;
const TARGETS = [
  ["app", /使い方|どうやって|どこから|設定|画面|ボタン|バックアップ|機種変更|アプリ/],
  ["setlist", /セトリ|セットリスト|曲順|何曲目|アンコール/],
  ["live", /ライブ|公演|コンサート|ツアー|フェス|卒コン/],
  ["event", /予定|スケジュール|出演|番組|テレビ|ラジオ|配信/],
  ["spot", /聖地|ロケ地|撮影地|撮影場所|行き方/],
  ["work", /シングル|アルバム|CD|作品|特典/i],
  ["song", /曲|歌|MV|ミュージックビデオ|センター|歌詞|コール/i],
  ["member", /メンバー|誰|だれ|身長|背|年齢|年上|年下|最年|誕生日|生年月日|出身|血液型|星座|メンバーカラー|加入/],
];
const ATTRIBUTES = [
  ["height", /身長|背が|背の|センチ|cm/i], ["age", /年齢|歳|年上|年下|最年|若い/], ["birthday", /誕生日|生年月日|生まれ/],
  ["birthplace", /出身|地元/], ["bloodType", /血液型/], ["zodiac", /星座|何座/], ["color", /メンバーカラー|イメージカラー|ペンライト/],
  ["center", /センター/], ["releaseDate", /発売|リリース/], ["sales", /売上|売れ|枚数/], ["location", /撮影地|ロケ地/], ["time", /何時|時間/],
];
const COMPARE = /どっち|どちら|比べ|比較|違い|差|より(高|低|上|下|早|遅|多|少|新|古)/;
const COUNT = /何人|何曲|何回|何件|何枚|何公演|いくつ|何個|何本|人数|全部で/;
const REF = /その中|そのうち|この中|このうち|その(\d+|[二三四五六七八九十])(人|曲|件|つ|公演|枚)|その(人|子|曲|ライブ|公演|日|場所)|それ|さっき|前の(答え|質問)|最初に聞いた|同じ/;
const DAY = /DAY\s*(\d)|([1-9１-９一二三])日目|初日|最終日|千秋楽|昼(の部|公演)|夜(の部|公演)/i;
const YEAR = /(20\d\d|19\d\d)年|今年|去年|昨年|来年/;
const PERIOD = /今日|明日|昨日|今週|来週|先週|今月|来月|先月|最近|これから|今後/;
const ORDER = /順|並べ|ランキング|順位|一番|いちばん|最も|最新|最初|最後|何番目/;

// 質問の構造。parsed：qaEngine.parseQuestion の結果（無ければ人・曲は空）。previous：前のターンの数値の項目の読み。hasPrevMembers：前の答えに人の一覧があるか
export function readQuestionStructure(rawText, { parsed = null, previous = null, hasPrevMembers = false } = {}) {
  const raw = String(rawText ?? "").normalize("NFKC");
  const people = parsed?.memberIds ?? [];
  const memberTerms = (parsed?.entities ?? []).filter((entity) => entity.kind === "member").map((entity) => entity.term).filter(Boolean);
  const memberMetric = readMemberMetricFrame(raw, { memberIds: people, memberTerms, previous, hasPrevMembers });
  const target = memberMetric ? "member" : TARGETS.find(([, re]) => re.test(raw))?.[0] ?? (people.length ? "member" : null);
  const attribute = memberMetric ? memberMetric.metric : ATTRIBUTES.find(([, re]) => re.test(raw))?.[0] ?? null;
  const conditions = memberMetric ? memberMetric.filters.map((filter) => filter.label) : [];
  const day = DAY.exec(raw);
  return {
    target,
    people,
    songs: parsed?.songIds ?? [],
    works: parsed?.workIds ?? [],
    performance: day ? day[0] : null,
    places: [...new Set(raw.match(PREFECTURES) ?? [])],
    attribute,
    conditions,
    datetime: { year: parsed?.year ?? (YEAR.exec(raw)?.[0] ?? null), period: PERIOD.exec(raw)?.[0] ?? null },
    order: memberMetric && ["order", "top", "nth", "position"].includes(memberMetric.op) ? { key: memberMetric.metric, dir: memberMetric.hi ? "hi" : "lo", op: memberMetric.op } : ORDER.test(raw) ? { key: attribute, dir: null, op: "order" } : null,
    compare: COMPARE.test(raw) || people.length >= 2,
    count: COUNT.test(raw),
    aggregate: memberMetric?.op === "avg" ? "avg" : /平均/.test(raw) ? "avg" : /合計/.test(raw) ? "sum" : null,
    set: memberMetric ? (memberMetric.ref === "prev" ? "previousAnswer" : memberMetric.scope ?? "active") : null,
    ref: memberMetric?.ref === "prev" || REF.test(raw) ? "previous" : null,
    memberMetric,
  };
}

// 試験・調査用に答えへ残す小さい形（人・曲は id、値は短く）
export function compactStructure(structure) {
  if (!structure) return null;
  const { memberMetric, ...rest } = structure;
  return { ...rest, memberMetric: memberMetric ? { metric: memberMetric.metric, op: memberMetric.op, hi: memberMetric.hi, scope: memberMetric.scope ?? null, ref: memberMetric.ref ?? null, filters: memberMetric.filters.map((filter) => filter.label), limit: memberMetric.limit ?? null, inherited: memberMetric.inherited } : null };
}

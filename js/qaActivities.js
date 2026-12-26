// 質問AI：メンバーの個人活動を、種類・役割・始まった月・何回目で探す（2026-12-03新設・R18）。DOM に触れない。
//   「大場花菜が11月から始めたラジオ番組は？」「佐々木舞香がナビゲーターをしていた番組は？」「諸橋沙夏の2回目のソロコンサートはいつ？」
// データ：js/data/memberActivities.js（MEMBER_ACTIVITIES）。答えの記録は参照（refs）にして、次の「会場は？」「何曜日？」に使う。
import { MEMBER_ACTIVITIES, ACTIVITY_TYPE } from "./data/memberActivities.js";
import { MEMBERS } from "./data/members.js";
import { activityRefs } from "./qaRefs.js";

const make = (status, intent, fields = {}) => ({ status, intent, text: "", details: [], evidence: [], links: [], candidates: [], related: [], ...fields });
const EVIDENCE = { label: "メンバーの個人活動の記録", checkedAt: null, urls: [] };
const fmt = (dateText) => {
  const [y, m, d] = String(dateText ?? "").split("-").map(Number);
  return d ? `${y}年${m}月${d}日` : "";
};
// 質問の言葉 → 活動の種類・言葉
const KINDS = [
  { ask: /ラジオ/, test: (activity) => activity.type === ACTIVITY_TYPE.RADIO || /ラジオ/.test(activity.title) },
  { ask: /ソロコンサート|ソロコン|ソロライブ/, test: (activity) => /ソロコンサート|Solo concert|ソロライブ/i.test(`${activity.title} ${activity.description ?? ""}`) },
  { ask: /YouTube|ユーチューブ|チャンネル/i, test: (activity) => activity.type === ACTIVITY_TYPE.YOUTUBE },
  { ask: /舞台|ミュージカル/, test: (activity) => activity.type === ACTIVITY_TYPE.STAGE },
  { ask: /モデル|雑誌/, test: (activity) => activity.type === ACTIVITY_TYPE.MODEL },
  { ask: /大使|アンバサダー/, test: (activity) => activity.type === ACTIVITY_TYPE.AMBASSADOR || /大使|アンバサダー/.test(activity.title) },
  // 【R18】ブランド（「みりにゃのアパレルブランド」「プロデュースしてるカラコンのブランド」）：説明に「ブランド」と、聞かれた種類の言葉がある活動
  { ask: /ブランド|アパレル|カラコン|カラーコンタクト|コスメ/, test: (activity) => /ブランド/.test(`${activity.title} ${activity.description ?? ""}`) },
  // 【v466 info13】ドラマ（ACTIVITY_TYPE.DRAMA）。「テレビ・番組」と聞かれたときも、今までどおりテレビのドラマを含める（前は TV の種類で代用していたため）
  { ask: /ドラマ/, test: (activity) => activity.type === ACTIVITY_TYPE.DRAMA || /ドラマ/.test(activity.title) },
  { ask: /番組|テレビ/, test: (activity) => [ACTIVITY_TYPE.TV, ACTIVITY_TYPE.RADIO, ACTIVITY_TYPE.DRAMA].includes(activity.type) || /番組/.test(activity.title) },
  { ask: /連載|コラム/, test: (activity) => /連載|コラム/.test(`${activity.title} ${activity.description ?? ""}`) },
];
const ROLES = ["ナビゲーター", "MC", "パーソナリティ", "アシスタント", "レギュラー", "キャスター", "リポーター", "ナレーション"];

export function answerMemberActivityQuestion(parsed, today) {
  const raw = parsed.raw.normalize("NFKC");
  if (!parsed.memberIds.length || parsed.memberIds.length > 2 || parsed.songIds.length) return null;
  const memberId = parsed.memberIds[0];
  const pair = parsed.memberIds.length === 2 ? parsed.memberIds[1] : null;
  const kind = KINDS.find((entry) => entry.ask.test(raw));
  const role = ROLES.find((word) => raw.toUpperCase().includes(word.toUpperCase()));
  const month = /(\d{1,2})月(から|に)(始め|始ま|スタート|開始)/.exec(raw);
  const ordinal = /(\d+|初めて|最初)(回目|の)?(の)?(ソロコンサート|ソロコン|ソロライブ)/.exec(raw);
  // 種類か役割と、絞る手がかり（月・何回目・役割）が無ければ、ほかの答え方に任せる
  if (!kind && !role) return null;
  // 2人が一緒にやっている（いた）活動、大使（種類だけで決まる）は、ほかの手がかりが無くても
  const together = pair && /一緒|2人で|二人で|ふたりで|共演/.test(raw);
  const specificKind = kind && /大使|アンバサダー|ブランド|アパレル|カラコン|カラーコンタクト|コスメ/.test(raw);
  if (!month && !ordinal && !role && !together && !specificKind) return null;
  const asksPlace = /どこ|会場|場所/.test(raw);
  const involves = (activity, id) => activity.memberId === id || (activity.relatedMemberIds ?? []).includes(id);
  let list = MEMBER_ACTIVITIES.filter((activity) => involves(activity, memberId) && (!pair || involves(activity, pair)));
  if (kind) list = list.filter(kind.test);
  // 【R18】ブランドの種類（アパレル・カラコン・コスメ）と「プロデュース」：説明の言葉で絞る
  const brandWords = [[/アパレル/, /アパレル/], [/カラコン|カラーコンタクト/, /カラコン|カラーコンタクト/], [/コスメ|化粧品/, /コスメ|化粧品/], [/プロデュース/, /プロデュース/]];
  if (kind && /ブランド|アパレル|カラコン|カラーコンタクト|コスメ/.test(kind.ask.source)) {
    brandWords.filter(([ask]) => ask.test(raw)).forEach(([, test]) => (list = list.filter((activity) => test.test(`${activity.title} ${activity.description ?? ""}`))));
    // 「アパレルブランド」とそのまま書いた記録があれば、それを先に（モデルをした別の会社のブランドと分ける）
    const compound = /(アパレル|コスメ|カラコン)ブランド/.exec(raw)?.[0];
    const exact = compound ? list.filter((activity) => `${activity.title} ${activity.description ?? ""}`.includes(compound)) : [];
    if (exact.length) list = exact;
    // 「（人）のブランド」：モデルをしたブランドより、本人がプロデュース・立ち上げたブランドを先に
    const own = /モデル|アンバサダー/.test(raw) ? [] : list.filter((activity) => /(自身|本人)が?(プロデュース|立ち上げ)|プロデュースする|立ち上げた/.test(`${activity.title} ${activity.description ?? ""}`));
    if (own.length) list = own;
  }
  // 「今」「いま」「現在」：続いているものだけ
  if (/いま|今(の|も|は|、|$|やって|して)|現在/.test(raw)) list = list.filter((activity) => activity.status === "ongoing");
  // 役割の言葉（ナビゲーターなど）。ラジオのパーソナリティのように、種類で決まる言葉では絞らない
  const generic = role === "パーソナリティ" && kind && /ラジオ/.test(raw);
  // 絞る手がかりが、種類で決まる役割の言葉だけなら、今までの答え方（メンバーのラジオの一覧など）に任せる
  if (generic && !month && !ordinal) return null;
  if (role && !generic) list = list.filter((activity) => `${activity.title} ${activity.description ?? ""}`.toUpperCase().includes(role.toUpperCase()));
  if (month) list = list.filter((activity) => Number(String(activity.startDate ?? "").slice(5, 7)) === Number(month[1]));
  list = list.sort((a, b) => String(a.startDate ?? "").localeCompare(String(b.startDate ?? "")));
  if (ordinal && list.length) {
    const n = /初めて|最初/.test(ordinal[1]) ? 1 : Number(ordinal[1]);
    const byText = list.filter((activity) => new RegExp(`${n === 1 ? "(初|1回目|1st)" : `(${n}回目|${n}nd|${n}rd|${n}th)`}`, "i").test(`${activity.title} ${activity.description ?? ""}`));
    list = byText.length ? byText : list[n - 1] ? [list[n - 1]] : [];
  }
  const name = [memberId, pair].filter(Boolean).map((id) => MEMBERS.find((member) => member.id === id)?.name ?? "").join("と");
  const what = [month ? `${month[1]}月に始まった` : null, ordinal ? `${ordinal[1]}${ordinal[2] ?? ""}の` : null, role ?? null, kind ? raw.match(kind.ask)?.[0] : null].filter(Boolean).join("・");
  // 2人の活動・種類だけの質問で、個人活動の記録に無ければ、ほかの答え方（テレビ・予定・YouTube の記録）に任せる
  if (!list.length && (pair || together || specificKind)) return null;
  if (!list.length) return make("notFound", "memberActivityLookup", { reason: "noData", text: `${name}の個人活動の記録に、「${what}」に当てはまるものは登録されていません。`, evidence: [EVIDENCE] });
  const line = (activity) => `「${activity.title}」（${activity.startDate ? fmt(activity.startDate) : ""}${activity.endDate && activity.endDate !== activity.startDate ? `〜${fmt(activity.endDate)}` : activity.status === "ongoing" ? "〜" : ""}）`;
  return make("answer", "memberActivityLookup", {
    text: `${name}の個人活動で「${what}」に当てはまるのは、${list.map(line).join("・")}です。${asksPlace ? list.map((activity) => (String(activity.description ?? "").match(/[^。]*。|[^。]+$/g) ?? []).find((part) => /で開催|会場|ホール|劇場|アリーナ|スタジアム|センター|ボール|ドーム/.test(part)) ?? "").filter(Boolean).join("") || "会場は登録されていません。" : ""}`,
    details: list.map((activity) => String(activity.description ?? "").split("。")[0]).filter(Boolean).slice(0, 3),
    refs: activityRefs(list),
    answerMemberId: memberId,
    evidence: [EVIDENCE],
  });
}

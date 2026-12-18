// 質問AI v444：一般的な「並べかえ」「場所の入れかえ・絞り込み」「メンバーを年齢順に」（2026-12-08 v444 qa 新設）。DOM に触れない。
//
// 質問の例に合わせた個別の答えではなく、どの一覧の答えにも使える決まりとして作る：
//  1) 並べかえ：答えの一覧（曲・作品・ライブ・公演・予定など、日付のあるもの）を「発売順に」「古い順に」「新しい順に」並べる。
//     同じ文の中（「衣織がセンターの曲を発売順に教えて」）でも、前の答えの続き（「発売順に並べて」「それを新しい順に」）でも。
//  2) メンバーを年齢順・誕生日順に並べる（今のメンバー。生年月日の登録から計算する）。
//  3) 場所の入れかえ・絞り込み：前の質問が場所（海外・国・都道府県）の聖地・MV の撮影地を聞いたとき、
//     「その中で韓国は？」「千葉県は？」を、前の質問の場所だけを入れかえた1問にする（答えられたときだけ使う）。
import { MEMBERS } from "./data/members.js";
import { GROUP_INFO } from "./data/groupInfo.js";
import { itemLine } from "./qaResultSet.js";

const n = (text) => String(text ?? "").normalize("NFKC");

// ---- 1. 並べかえ ----
const ORDER_ASC = /発売順|リリース順|発売日順|古い順|古いもの?から|昔から|昔の順|年代順|時系列|日付順|日にち順|順番に並べ|順に並べ(?!かえ)|出た順/;
const ORDER_DESC = /新しい順|新しいもの?から|最近の順|最近から|最新から|新しい方から|新しいほうから|逆順|新しい順番/;
export function readDateOrder(rawText) {
  const text = n(rawText);
  if (ORDER_DESC.test(text)) return "desc";
  if (ORDER_ASC.test(text)) return "asc";
  return null;
}
// 並べかえだけの質問（「発売順に並べて」「それを新しい順に」）：並べかえの言葉とつなぎの言葉しか無い
export function isBareOrderRequest(rawText) {
  const text = n(rawText);
  if (!readDateOrder(text)) return false;
  const rest = text
    .replace(ORDER_ASC, " ")
    .replace(ORDER_DESC, " ")
    .replace(/それ|これ|その|今の|いまの|さっきの|前の|上の|一覧|リスト|全部|曲|作品|順番|順|並べ(て|かえて|替えて|直して)?|ならべ(て)?|にして|して|教えて|見せて|出して|ください|くれる|ほしい|欲しい|もう一度|もういちど|じゃあ|では|なら|で|を|に|は|の|と|も|って|[？?！!。、,\s]/g, "");
  return rest.length === 0;
}
const ITEM_TYPES_WITH_DATE = new Set(["song", "work", "live", "performance", "event", "video", "tv", "activity", "commercial"]);
// 一覧（resultSet）を日付で並べた答え。並べられないとき（日付の無いものが多い・2件未満）は null
export function answerOrderedResultSet(resultSet, order, { question = "", contextNote = null } = {}) {
  if (!resultSet || !order || !ITEM_TYPES_WITH_DATE.has(resultSet.type)) return null;
  const items = (resultSet.items ?? []).filter(Boolean);
  if (items.length < 2) return null;
  const dated = items.filter((item) => /^\d{4}-\d{2}-\d{2}/.test(String(item.date ?? "")));
  if (dated.length < items.length) return null;
  const sorted = [...items].sort((a, b) => (order === "asc" ? 1 : -1) * String(a.date).localeCompare(String(b.date)) || String(a.label).localeCompare(String(b.label)));
  const orderLabel = order === "asc" ? "古い順" : "新しい順";
  const label = resultSet.label ?? "一覧";
  const first = sorted[0];
  return {
    status: "answer",
    intent: "orderedList",
    text: `${label}を${orderLabel}に並べると、${sorted.length}件です。${order === "asc" ? "いちばん古い" : "いちばん新しい"}のは「${first.label}」です。`,
    details: sorted.slice(0, 40).map((item, index) => itemLine(item, index)),
    resultSet: { ...resultSet, items: sorted, order: order === "asc" ? "date-asc" : "date-desc" },
    evidence: [],
    links: [],
    candidates: [],
    related: [],
    handled: ["order"],
    question,
    contextNote,
  };
}

// ---- 2. メンバーを年齢順・誕生日順に ----
const MEMBER_WORDS = /メンバー|みんな|全員|10人|イコラブ|＝LOVE|=LOVE/;
export function readMemberOrder(rawText) {
  const text = n(rawText);
  if (!MEMBER_WORDS.test(text)) return null;
  if (!/順|並べ|ならべ|ランキング|順番/.test(text)) return null;
  if (/若い順|年下順|年下から|若い人から|若いほうから|若い方から/.test(text)) return { key: "age", order: "young" };
  if (/年齢順|年上順|年上から|年長順|年齢の順|歳の順|年の順|生まれた順|生年月日順/.test(text)) return { key: "age", order: "old" };
  if (/誕生日順|誕生日の順|お誕生日順|誕生月順|生まれ月順/.test(text)) return { key: "birthday" };
  return null;
}
function ageOn(birthday, today) {
  const [y, m, d] = birthday.split("-").map(Number);
  const [ty, tm, td] = today.split("-").map(Number);
  return ty - y - (tm < m || (tm === m && td < d) ? 1 : 0);
}
const formatBirthday = (iso) => `${Number(iso.slice(0, 4))}年${Number(iso.slice(5, 7))}月${Number(iso.slice(8, 10))}日`;
export function answerMemberOrder(rawText, today) {
  const ask = readMemberOrder(rawText);
  if (!ask) return null;
  const members = MEMBERS.filter((member) => member.status === "active" && /^\d{4}-\d{2}-\d{2}$/.test(member.birthday ?? ""));
  if (members.length < 2) return null;
  let sorted;
  let text;
  let lines;
  if (ask.key === "age") {
    sorted = [...members].sort((a, b) => a.birthday.localeCompare(b.birthday));
    if (ask.order === "young") sorted.reverse();
    lines = sorted.map((member, index) => `${index + 1}. ${member.name}（${formatBirthday(member.birthday)}生まれ・${ageOn(member.birthday, today)}歳）`);
    text = `今のメンバー${sorted.length}人を${ask.order === "young" ? "若い順" : "年上の順"}に並べると、${sorted[0].name}・${sorted[1].name}・${sorted[2]?.name ?? ""}…の順です（${today.slice(0, 4)}年${Number(today.slice(5, 7))}月${Number(today.slice(8, 10))}日の年齢）。`;
  } else {
    sorted = [...members].sort((a, b) => a.birthday.slice(5).localeCompare(b.birthday.slice(5)));
    lines = sorted.map((member, index) => `${index + 1}. ${member.name}（${Number(member.birthday.slice(5, 7))}月${Number(member.birthday.slice(8, 10))}日）`);
    text = `今のメンバー${sorted.length}人を誕生日（1月から）の順に並べると、${sorted[0].name}・${sorted[1].name}・${sorted[2]?.name ?? ""}…の順です。`;
  }
  return {
    status: "answer",
    intent: "memberOrder",
    text,
    details: lines,
    resultSet: { type: "member", label: ask.key === "age" ? "今のメンバー（年齢順）" : "今のメンバー（誕生日順）", items: sorted.map((member) => ({ type: "member", id: member.id, label: member.name, date: member.birthday })), order: "given" },
    answerMemberIds: sorted.map((member) => member.id),
    evidence: [{ label: "メンバーのプロフィール（生年月日）", checkedAt: null, urls: [] }],
    links: [],
    candidates: [],
    related: [],
    handled: ["memberOrder"],
  };
}

// ---- 3. 場所の入れかえ・絞り込み ----
const PREFS = ["北海道", "青森県", "岩手県", "宮城県", "秋田県", "山形県", "福島県", "茨城県", "栃木県", "群馬県", "埼玉県", "千葉県", "東京都", "神奈川県", "新潟県", "富山県", "石川県", "福井県", "山梨県", "長野県", "岐阜県", "静岡県", "愛知県", "三重県", "滋賀県", "京都府", "大阪府", "兵庫県", "奈良県", "和歌山県", "鳥取県", "島根県", "岡山県", "広島県", "山口県", "徳島県", "香川県", "愛媛県", "高知県", "福岡県", "佐賀県", "長崎県", "熊本県", "大分県", "宮崎県", "鹿児島県", "沖縄県"];
const COUNTRIES = ["韓国", "台湾", "中国", "香港", "フィリピン", "アメリカ", "フランス", "タイ", "シンガポール", "イギリス", "ハワイ", "グアム", "ベトナム", "マレーシア", "インドネシア", "オーストラリア", "イタリア", "スペイン", "ドイツ"];
const PREF_SHORT = PREFS.map((pref) => [pref, pref === "北海道" ? pref : pref.replace(/[都府県]$/, "")]);
const PLACE_PATTERN = new RegExp(`(${["海外", "国内", ...COUNTRIES, ...PREFS, ...PREF_SHORT.map(([, short]) => short)].sort((a, b) => b.length - a.length).join("|")})`);
// 場所の言葉だけの続き（「その中で韓国は？」「じゃあ千葉は？」「韓国のだけ」）から場所を読む
export function readBarePlace(rawText) {
  const text = n(rawText).trim();
  const m = new RegExp(`^(その中で|そのうち|その中の|中でも|じゃあ|では|なら|それで|あと)?\\s*${PLACE_PATTERN.source}(県|都|府)?\\s*(の|にある)?\\s*(もの|の|やつ|ところ|場所)?\\s*(は|だけ|だけは|に絞ると|に絞って|で絞ると|限定|のみ)?\\s*(どこ|ある|あるの|ありますか|は)?\\s*[？?。!！]*$`).exec(text);
  if (!m) return null;
  const word = m[2];
  const pref = PREF_SHORT.find(([full, short]) => word === full || word === short);
  return pref ? pref[0] : word;
}
// 前の質問の場所の言葉を入れかえる。前の質問が場所を聞いていなければ null
export function swapPlaceInQuestion(previousQuestion, place) {
  const prev = n(previousQuestion);
  if (!/聖地|撮影地|ロケ地|ロケ|撮影|スポット|MV/.test(prev)) return null;
  const m = PLACE_PATTERN.exec(prev);
  if (m) {
    const after = prev.slice(m.index + m[0].length);
    const tail = /^(県|都|府)/.test(after) ? after.slice(1) : after;
    return `${prev.slice(0, m.index)}${place}${tail}`;
  }
  return null;
}
// 「千葉県のMV撮影地は？」「千葉にあるMVのロケ地」「韓国のMVの撮影場所」→「千葉県で撮影されたMVは？」（場所で MV を探す言い方をそろえる）
export function canonicalPlaceMvQuestion(rawText) {
  const text = n(rawText).trim();
  const m = new RegExp(`^${PLACE_PATTERN.source}(県|都|府)?(にある|の|内の|で)(MV|ＭＶ|ミュージックビデオ)(の)?(撮影地|ロケ地|撮影場所|ロケ|聖地)(は|って|を教えて|教えて|ある|どこ)?[？?。]*$`, "i").exec(text);
  if (!m) return null;
  const pref = PREF_SHORT.find(([full, short]) => m[1] === full || m[1] === short);
  return `${pref ? pref[0] : m[1]}で撮影されたMVは？`;
}

// ---- 4. メンバーの公式 SNS アカウント（メンバーのデータの公式リンクから）----
// 「野口衣織のXは？」「みりにゃのインスタ」「メンバーのTikTok」：登録された公式リンクだけを答える（無いものは「登録なし」）
const SNS_KINDS = [
  { key: "x", label: "X（旧Twitter）", words: /(^|[^A-Za-z])X(?![A-Za-z])|エックス|Twitter|ツイッター|ツイッタ/i },
  { key: "instagram", label: "Instagram", words: /Instagram|インスタ|いんすた/i },
  { key: "tiktok", label: "TikTok", words: /TikTok|ティックトック|ティクトク/i },
  { key: "showroom", label: "SHOWROOM", words: /SHOWROOM|ショールーム/i },
  // 【v456 qa5】ブログ（メンバーの公式リンクの others に「Blog」があるときだけ。今は大場花菜の Ameba Blog）
  { key: "blog", label: "ブログ", words: /ブログ|blog|アメブロ/i, onlyAsked: true },
];
// 【v456 qa5】グループ（＝LOVE）の公式リンク（groupInfo.js の officialLinks）。メンバーの名前が無く、グループ・公式を聞いたとき
const GROUP_LINK_KINDS = [
  { key: "website", label: "Webサイト", words: /公式サイト|公式HP|ホームページ|公式ページ|オフィシャルサイト|サイトのURL|webサイト|ウェブサイト/i },
  { key: "x", label: "X（旧Twitter）", words: SNS_KINDS[0].words },
  { key: "instagram", label: "Instagram", words: SNS_KINDS[1].words },
  { key: "tiktok", label: "TikTok", words: SNS_KINDS[2].words },
  { key: "youtube", label: "YouTube チャンネル", words: /YouTube|ユーチューブ|ようつべ/i },
  { key: "blog", label: "ブログ", words: /ブログ|blog|アメブロ/i },
];
const SNS_ANY = /SNS|エスエヌエス|アカウント|公式リンク/i;
export function readSnsAsk(rawText) {
  const text = n(rawText);
  // 投稿・ライブ配信の中身や、聖地・CM の話は、アカウントの質問ではない
  if (/投稿|載せた|紹介した|聖地|撮影|CM|コラボ|フォロワー|何人|いつから|始めた|企画|番組|配信|名前|タイトル|内容|何を|なにを|いつ|どんな|ライブ配信|インスタライブ|写真|動画/.test(text)) return null;
  const kinds = SNS_KINDS.filter((kind) => kind.words.test(text));
  if (!kinds.length && !SNS_ANY.test(text)) return null;
  return { kinds: kinds.length ? kinds : SNS_KINDS.filter((kind) => !kind.onlyAsked).slice(0, 3) };
}
function linkOf(member, key) {
  const links = member.officialLinks ?? {};
  if (key === "showroom") return (links.others ?? []).find((entry) => /SHOWROOM/i.test(entry.label))?.url ?? null;
  if (key === "blog") return (links.others ?? []).find((entry) => /blog|ブログ/i.test(entry.label))?.url ?? null;
  return links[key] ?? null;
}
function singleSnsText(member, kinds) {
  const have = kinds.filter((kind) => linkOf(member, kind.key)).map((kind) => kind.label);
  const missing = kinds.filter((kind) => !linkOf(member, kind.key)).map((kind) => kind.label);
  return `${member.name}の公式アカウントは、${have.join("・")}が登録されています${missing.length ? `（${missing.join("・")}は登録なし）` : ""}。下のボタンで開けます。`;
}
// memberIds：質問に出た人（無ければ、メンバー全員を聞いたときだけ今のメンバー全員）
export function answerMemberSns(rawText, memberIds = []) {
  const ask = readSnsAsk(rawText);
  if (!ask) return null;
  const text = n(rawText);
  let members = memberIds.map((id) => MEMBERS.find((member) => member.id === id)).filter(Boolean);
  if (!members.length) {
    // ブログは、メンバー全員を聞いたら「登録がある人だけ」を答える
    if (/ブログ|blog|アメブロ/i.test(text) && /メンバー|全員|みんな|誰|だれ/.test(text)) {
      const bloggers = MEMBERS.filter((member) => member.status === "active" && linkOf(member, "blog"));
      return {
        status: bloggers.length ? "answer" : "notFound", intent: "memberSns", reason: bloggers.length ? undefined : "noData",
        text: bloggers.length ? `公式リンクにブログが登録されているメンバーは、${bloggers.map((member) => member.name).join("・")}です。` : "ブログが登録されているメンバーはいません。",
        details: bloggers.map((member) => `${member.name}：${linkOf(member, "blog")}`),
        links: bloggers.slice(0, 3).map((member) => ({ label: `${member.name}のブログ`, url: linkOf(member, "blog") })),
        answerMemberIds: bloggers.map((member) => member.id),
        evidence: [{ label: "メンバーのプロフィール（公式リンク）", checkedAt: null, urls: [] }], candidates: [], related: [], handled: ["memberSns"],
      };
    }
    // 【v457 qa7】プロデューサー（指原莉乃）の公式アカウント（groupInfo.js の producer.officialLinks）
    const producer = GROUP_INFO.producer;
    if (producer?.officialLinks && /指原|さしはら|さっしー|サッシー|プロデューサー/i.test(text)) {
      const kinds = ask.kinds.filter((kind) => producer.officialLinks[kind.key]);
      if (!kinds.length) return { status: "notFound", intent: "producerSns", reason: "noData", text: `${producer.name}（プロデューサー）の公式の${ask.kinds.map((kind) => kind.label).join("・")}は、アプリに登録されていません。`, details: [], links: [], evidence: [{ label: "＝LOVE の基本情報（プロデューサー）", checkedAt: null, urls: [] }], candidates: [], related: [], handled: ["memberSns"] };
      return {
        status: "answer", intent: "producerSns",
        text: `${producer.name}（プロデューサー）の公式の${kinds.map((kind) => kind.label).join("・")}は、${kinds.map((kind) => producer.officialLinks[kind.key]).join("・")} です。下のボタンで開けます。`,
        details: [], links: kinds.map((kind) => ({ label: `${producer.name}の${kind.label}`, url: producer.officialLinks[kind.key] })),
        evidence: [{ label: "＝LOVE の基本情報（プロデューサー）", checkedAt: null, urls: [] }], candidates: [], related: [], handled: ["memberSns"],
      };
    }
    if (!/メンバー|全員|みんな|各メンバー|それぞれ/.test(text)) return null;
    members = MEMBERS.filter((member) => member.status === "active");
  }
  const rows = [];
  const links = [];
  members.forEach((member) => {
    const parts = ask.kinds.map((kind) => {
      const url = linkOf(member, kind.key);
      if (url && members.length <= 3) links.push({ label: `${member.name}の${kind.label}`, url });
      return `${kind.label}：${url ?? "登録なし"}`;
    });
    rows.push(`${member.name}：${parts.join("／")}`);
  });
  const found = members.some((member) => ask.kinds.some((kind) => linkOf(member, kind.key)));
  const kindLabel = ask.kinds.map((kind) => kind.label).join("・");
  // 【v457 qa7】1つの種類（「TikTokやってるメンバーは？」）で、登録がある人と無い人がいるとき：登録がある人だけを名前で答える
  // （前は「10人の公式のTikTokです」と、登録の無い人まで数えていた）
  const holders = ask.kinds.length === 1 ? members.filter((member) => linkOf(member, ask.kinds[0].key)) : members;
  if (members.length > 1 && holders.length && holders.length < members.length) {
    return {
      status: "answer", intent: "memberSns",
      text: `公式の${kindLabel}が登録されているメンバーは、${holders.map((member) => member.name).join("・")}です（${holders.length}人。ほかの${members.length - holders.length}人は登録なし）。`,
      details: holders.map((member) => `${member.name}：${linkOf(member, ask.kinds[0].key)}`),
      links: holders.slice(0, 3).map((member) => ({ label: `${member.name}の${kindLabel}`, url: linkOf(member, ask.kinds[0].key) })),
      answerMemberIds: holders.map((member) => member.id),
      evidence: [{ label: "メンバーのプロフィール（公式リンク）", checkedAt: null, urls: [] }], candidates: [], related: [], handled: ["memberSns"],
    };
  }
  return {
    status: found ? "answer" : "notFound",
    intent: "memberSns",
    reason: found ? undefined : "noData",
    text: found
      ? members.length === 1
        ? singleSnsText(members[0], ask.kinds)
        : `${members.length}人の公式の${kindLabel}です（メンバーのプロフィールに登録された公式リンク）。`
      : `${members.map((member) => member.name).join("・")}の公式の${kindLabel}は、アプリに登録されていません。`,
    details: rows,
    links: links.slice(0, 6),
    answerMemberIds: members.length <= 3 ? members.map((member) => member.id) : undefined,
    evidence: [{ label: "メンバーのプロフィール（公式リンク）", checkedAt: null, urls: [] }],
    candidates: [],
    related: [],
    handled: ["memberSns"],
  };
}

// 【v456 qa5】グループ（＝LOVE）の公式サイト・SNS・YouTube（groupInfo.js の officialLinks）。
// 「イコラブのインスタ」「＝LOVEの公式Xは？」「公式サイトのURL」。メンバーの名前がある質問・メンバー全員を聞いた質問は answerMemberSns
const GROUP_WORD = /イコラブ|＝LOVE|=LOVE|イコールラブ|グループ|公式/i;
export function answerGroupLinks(rawText) {
  const text = n(rawText);
  if (!GROUP_WORD.test(text) || /メンバー|全員|みんな|それぞれ|個人/.test(text)) return null;
  // リンクではない質問（投稿・配信の中身、チケット・ファンクラブ・お知らせ・予定・アプリの使い方）
  if (/投稿|載せた|紹介した|フォロワー|何人|いつから|始めた|企画|内容|何を|なにを|どんな|ライブ配信|インスタライブ|写真|動画|チケット|ファンクラブ|FC|ニュース|お知らせ|スケジュール|予定|ショップ|グッズ|アプリ|聖地|撮影|MV|再生/i.test(text)) return null;
  const kinds = GROUP_LINK_KINDS.filter((kind) => kind.words.test(text));
  if (!kinds.length) {
    if (!SNS_ANY.test(text)) return null;
    kinds.push(...GROUP_LINK_KINDS.filter((kind) => ["x", "instagram", "tiktok", "youtube"].includes(kind.key)));
  }
  const links = GROUP_INFO.officialLinks ?? {};
  const rows = kinds.map((kind) => `${kind.label}：${links[kind.key] ?? "登録なし"}`);
  const found = kinds.filter((kind) => links[kind.key]);
  const missing = kinds.filter((kind) => !links[kind.key]);
  const blogNote = missing.some((kind) => kind.key === "blog")
    ? `メンバーのブログは、${MEMBERS.filter((member) => member.status === "active" && linkOf(member, "blog")).map((member) => `${member.name}（${linkOf(member, "blog")}）`).join("・") || "登録なし"}が登録されています。`
    : null;
  return {
    status: found.length ? "answer" : "notFound",
    intent: "groupLinks",
    reason: found.length ? undefined : "noData",
    text: found.length
      ? `＝LOVE の公式の${found.map((kind) => kind.label).join("・")}は、${found.map((kind) => links[kind.key]).join("・")} です${missing.length ? `（${missing.map((kind) => kind.label).join("・")}は登録なし）` : ""}。下のボタンで開けます。`
      : `＝LOVE（グループ）の公式の${missing.map((kind) => kind.label).join("・")}は、アプリに登録されていません。${blogNote ?? ""}`,
    details: found.length > 1 ? rows : blogNote ? [blogNote] : [],
    links: found.map((kind) => ({ label: `＝LOVE 公式の${kind.label}`, url: links[kind.key] })),
    evidence: [{ label: "＝LOVE の公式リンク（公式サイトに載っているもの）", checkedAt: null, urls: [] }],
    candidates: [],
    related: [],
    handled: ["groupLinks"],
  };
}

// ---- 5. 「推し」を、この端末で登録された推しメンの名前に置きかえる（推しメンが1人に決まるときだけ）----
// 「推しの誕生日は？」「推しがセンターの曲は？」。曲名（推しのいる世界）・推し活・推しカラー・推しメンの聖地（別の答え方がある）は置きかえない
export function rewriteOshiQuestion(rawText, device) {
  const id = device?.mostOshiMemberId ?? (device?.oshiMemberIds?.length === 1 ? device.oshiMemberIds[0] : null);
  const member = id ? MEMBERS.find((entry) => entry.id === id) : null;
  if (!member) return null;
  const text = n(rawText);
  if (/推しのいる世界|推しの子|推しのこ|推し活|推しカラー|推しフォト|推しメンを(登録|設定|変更)|推し(メン)?の聖地|推しを(登録|設定)/.test(text)) return null;
  const m = /(私の|わたしの|僕の|ぼくの|自分の|うちの)?推し(メン)?(ちゃん)?(?=の|が|は|って|と|に|で|も|[？?]|$)/.exec(text);
  if (!m) return null;
  return `${text.slice(0, m.index)}${member.name}${text.slice(m.index + m[0].length)}`;
}

// 【R23・2026-12-04新設】質問AI：1つの文で続けて聞く質問（2段の質問・音声入力の「？あと〜」）を、会話の2ターンとして読む部品。DOM に触れない・データを持たない。
//
// 【しくみ】次の形の文を「前の部分（1段目）」と「後ろの部分（2段目）」に分ける。
//   1. 指す言葉でつなぐ形：「9周年コンサート1日目の最後の曲、そのMVが公開された日は？」「サムライマックのCMに出たメンバー、その子の地元は？」
//   2. 名前のあとに続ける形：「齋藤樹愛羅が初めて表題曲センターを務めた曲、テレビで最初に歌った番組は？」（後ろに「その曲の」を足す）
//   3. 2つの文：「絶アイのセンターだれ？あとその人どこ出身」「メンバーで一番背高いの誰？何センチ」（音声入力で多い）
// 呼ぶ側（qaEngine.js）が、1段目を会話の1ターンとして答え、答えが1つに決まったときだけ、2段目をその続きとして答える
// （会話の「その曲」「その人」の読み方をそのまま使う）。ふつうの答えがすでに全体に答えていれば、そちらを使う。

// 1段目が名前で終わる言葉（曲・人・作品・公演など。2段目が指す先になる）
// 【R26】「（公演）の1曲目、その曲の〜」：「N曲目」も曲で終わる言葉
const HEAD_NOUN = /(曲|曲目|歌|ナンバー|メンバー|人|子|シングル|アルバム|作品|CD|公演|ライブ|コンサート|番組|CM|やつ|もの|日|年)$/;
// 名前のあとに続ける形（2段目に指す言葉が無い）で、2段目の頭に足す言葉
const POINTER_FOR = [
  [/(曲|曲目|歌|ナンバー|やつ|もの)$/, "その曲の"],
  [/(メンバー|人|子)$/, "その人の"],
  [/(シングル|CD)$/, "そのシングルの"],
];
// 2段目の頭の指す言葉
const TAIL_POINTER = /^(その|それ|そこ|あの|彼女|この)/;
// 2つの文の2段目の頭の、つなぎの言葉（外す）
const TAIL_LEAD = /^(あと|それと|ついでに|それから|あとは|で|じゃあ)[、,\s]*/;

function clean(text) {
  return String(text ?? "").normalize("NFKC").replace(/\s+/g, " ").trim();
}

// 1段目の文：名前で終わっていれば「〜は？」にする
function headQuestion(head) {
  const body = head.replace(/(は|って|が|を)$/, "");
  return HEAD_NOUN.test(body) ? `${body}は？` : head;
}

// 分け方（分けられなければ null）。{ kind: "chain"（2段目が1段目の答えを指す）|"pair"（2つの質問）, head, tail }
export function splitChainQuestion(rawText) {
  const text = clean(rawText);
  if (text.length < 8 || text.length > 90) return null;
  // 3. 2つの文（「〜？あと〜」「〜？何センチ」）。1段目は疑問の形で終わること
  const pair = /^(.{4,50}?)[？?]\s*(.{2,40}?)[？?。]?$/.exec(text);
  if (pair && !/[？?]/.test(pair[2])) {
    const tail = pair[2].replace(TAIL_LEAD, "");
    // 2段目は、それだけで聞く形（指す言葉で始まる・聞く言葉がある・「身長も」のような「〜も」）のときだけ。
    // 「（Wセンターも含めて）」「（これからのものは除く）」のような条件の付け足しは分けない
    const asksAlone = TAIL_POINTER.test(tail) || /何|誰|だれ|どこ|いつ|いくつ|どっち|どれ/.test(tail) || /^[^\s、,（(]{1,8}も$/.test(tail);
    const addsCondition = /^[（(]|含め|入れ|除|抜き|以外|だけ|限定|教えて|お願い/.test(tail);
    if (tail.length >= 2 && asksAlone && !addsCondition && !/^(ね|よ|な|か|かな|かも|だよね|でしょ|知ってる|教えて|わかる)[？?]?$/.test(tail)) {
      return { kind: TAIL_POINTER.test(tail) ? "chain" : "pair", head: `${pair[1]}？`, tail: `${tail}？` };
    }
  }
  // 1. 2. 読点で分ける（1段目は名前で終わる）
  const comma = /^(.{4,60}?)[、,]\s*(.{3,45})$/.exec(text);
  if (!comma) return null;
  // 「〜は、」「〜って、」は話題を先に言っただけ（1つの質問）。「AとB、」は2つを並べた質問（比べる・両方）なので分けない
  // 【v445】ただし「AとBの2人だけで歌っている曲、」のように、AとB のあとに動きの言葉が続いて名前で終わるものは、1つの曲などを指す1段目（分ける）
  const pairInClause = /[^ぁ-ゖ]と(?!同じ)[^ぁ-ゖ].*(で|が)(歌|出|務め|センター)/.test(comma[1]);
  if (/(は|って)$/.test(comma[1]) || (/[^ぁ-ゖ]と(?!同じ)[^ぁ-ゖ]/.test(comma[1]) && !pairInClause)) return null;
  const head = comma[1];
  if (!HEAD_NOUN.test(head) || /^(その|それ|この)/.test(head) || /(の中で|のうち|の中から|だけど|けど|ので|から)$/.test(head)) return null;
  // 1段目に「どっち・何曲」などの聞き方の言葉があれば分けない（1つの質問の前置き）
  if (/どっち|どちら|何曲|何人|いくつ|何回/.test(head)) return null;
  const tail = comma[2];
  if (TAIL_POINTER.test(tail)) return { kind: "chain", head: headQuestion(head), tail };
  const pointer = POINTER_FOR.find(([pattern]) => pattern.test(head));
  // 2段目が聞き方の言葉で終わる質問のときだけ（「〜は？」「〜いつ？」「〜誰？」）
  if (pointer && (/(は|いつ|誰|だれ|何|なに|どこ|何日|何曜日|何枚)[？?]?$|[？?]$/.test(tail) || /いくつ|何歳|何センチ|何型|どこ|いつ|誰|だれ/.test(tail)) && !/^(と|も|や|か)/.test(tail)) {
    return { kind: "chain", head: headQuestion(head), tail: `${pointer[1]}${tail}` };
  }
  return null;
}

// 1段目の答えが1つに決まったか（曲・人・作品・公演が1つ）
export function chainAnchorOf(answer) {
  if (!answer || answer.status !== "answer") return null;
  const members = [...new Set([...(answer.answerMemberIds ?? []), answer.answerMemberId].filter(Boolean))];
  if (answer.answerSongId) return { kind: "song", id: answer.answerSongId };
  if (members.length === 1) return { kind: "member", id: members[0] };
  if (answer.subjectWorkId) return { kind: "work", id: answer.subjectWorkId };
  if (answer.subjectPerfId || answer.selectedLiveId) return { kind: "live", id: answer.subjectPerfId ?? answer.selectedLiveId };
  if (answer.resultSet?.items?.length === 1) return { kind: answer.resultSet.type, id: answer.resultSet.items[0].id };
  if (answer.subjectDate || answer.answerDate) return { kind: "date", id: answer.subjectDate ?? answer.answerDate };
  return null;
}

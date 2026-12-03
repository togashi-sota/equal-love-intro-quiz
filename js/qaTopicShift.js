// 【2026-12-03新設・R22】質問AI：話題の切り替えの言い方（「話を変えて」「さっきの話はなし」「別の質問だけど」「全然関係ないけど」）を読む。
//   「話を変えて、ラストノートしか知らないとズルいよ ズルいねは、どっちが先に出た？」で、前の答えの人（齋藤樹愛羅）を引き継いで
//   「齋藤樹愛羅がセンターの…」と読んでしまうことがあった。はっきり話題を変えると言ったときは、前の人・曲・一覧を引き継がずに1問として答える。
//
// 【しくみ】質問の頭（「じゃあ」「あ、」などの前置きのあと）にある切り替えの言い方だけを読む（質問の途中の「関係ない」などは読まない）。
//   切り替えの言い方を外した残りに「その・それ・さっきの」などの指す言葉があれば、引き継ぎは止めない（言い方だけ外す）。
//   「さっきの〜」で前の話題に戻れるように、会話の記録（dialog の turns）は消さない。呼ぶ側（js/qaEngine.js の answerQuestion）が状態を扱う。
// 【古い iPhone】後ろを見る正規表現は使わない。

// 前置き（切り替えの言い方の前に付くことがある言葉）
const LEAD = /^(?:じゃあ|では|それでは|えっと|えーと|あの|あ|あと|で|そうだ|そういえば)?[、,\s]*/;

// 切り替えの言い方（頭から読む）。後ろの「、」「。」「けど」などは BODY_GAP で外す
const SHIFT_PATTERNS = [
  /^(?:ちょっと|ちょい|いったん|一旦)?話(?:題)?(?:は|を|が)?(?:変え|かえ|替え)(?:て|るけど|るね|るよ|ます(?:が|けど)?|ましょう|よう)/,
  /^(?:ちょっと|ちょい|がらっと|ガラッと)?話(?:題)?(?:は|が)?(?:変わ|かわ)(?:る|り|って)(?:んだ|んです)?(?:けど|けれど|が|ます(?:が|けど)?)?/,
  /^(?:さっき|今|いま|前)の(?:話|質問|話題)?は?(?:なし|ナシ|無し|いいや|もういい|忘れて|置いといて|おいといて|置いておいて)(?:で|て)?/,
  /^(?:それは|それ)(?:もう)?いいや/,
  /^(?:別|べつ)の(?:質問|話|話題|こと)(?:なん)?(?:だけど|ですが|ですけど|で|ね|を聞くけど|聞くけど|を聞きたいんだけど|聞きたいんだけど)?/,
  /^別件(?:なん)?(?:だけど|ですが|ですけど|で)?/,
  /^(?:全然|全く|まったく|ぜんぜん)?(?:関係|かんけい)(?:ない|無い|ないんだ)(?:話|質問)?(?:だ|なん)?(?:けど|けれど|が|ですが|ですけど|で)/,
];
// 弱い切り替え（「ところで」）：言い方だけ外し、前の話題は消さない（あとで「あと何日？」と前の話題に続けることが多いため）
const WEAK_SHIFT = /^(?:ところで|それはそうと|それはさておき)/;
const BODY_GAP = /^[、,。.!！\s]*(?:けど|ですが)?[、,。.!！\s]*/;
// 残りに指す言葉があれば、前の話題を使う質問（切り替えの言い方だけ外す）
const POINTER = /その|それ|そっち|あの(?:子|人|曲|ライブ)|この(?:子|人|曲)|さっき|前の|今の|彼女|同じ/;

// 切り替えの言い方があれば { rest, phrase, keepContext } を返す。無ければ null
export function readTopicShift(rawText) {
  const raw = String(rawText ?? "").normalize("NFKC").trim();
  const lead = raw.match(LEAD)?.[0] ?? "";
  const body = raw.slice(lead.length);
  for (const pattern of [...SHIFT_PATTERNS, WEAK_SHIFT]) {
    const match = body.match(pattern);
    if (!match) continue;
    const after = body.slice(match[0].length);
    const gap = after.match(BODY_GAP)?.[0] ?? "";
    const rest = after.slice(gap.length).trim();
    // 残りが短すぎる（切り替えの言い方だけ）ときは読まない（今までの答え方に任せる）
    if (rest.length < 3) return null;
    return { rest, phrase: (lead + match[0]).trim(), keepContext: pattern === WEAK_SHIFT || POINTER.test(rest) };
  }
  return null;
}

// ---- 【R22】答えが決まらなかった質問のあとの「その人・その曲」：前の話題の人・曲で推測して続けない ----
//   「ナツマトペの MV の監督は？」（答えが無い）→「その人の出身は？」で、前の話題の人（センターの佐々木舞香）の出身を答えていた。
//   直前の質問が「人（誰・監督・作詞…）」「曲（何の曲・最後の曲…）」を答えとして聞いていて、答えが決まらなかったときは、
//   次の「その人」「その曲」が指すものも決まっていない。名前を入れて聞き直してもらう。
const POINTER_PERSON = /(その|この|あの)(人|子|方|かた|人物|ひと|監督|作詞家|作曲家|メンバー)|彼女/;
const POINTER_SONG = /(その|この|あの)(曲|歌)/;
const ASKED_PERSON = /(誰|だれ|どの人|どのメンバー|どの子|監督|作詞|作曲|編曲|振付|振り付け|撮った人|撮影した人|ディレクター|プロデューサー|共演者|共演した人|相手)(は|って|が|なの)?(誰|だれ)?[？?。]*$/;
const ASKED_SONG = /(曲|歌)(は|って|なの)?(何|なに|どれ)?[？?。]*$|何の曲|どの曲|曲名|何て曲|なんて曲|何を歌|何歌/;
const UNRESOLVED = new Set(["notFound", "unknown"]);
export function readUnresolvedPointer(rawText, conversation) {
  const raw = String(rawText ?? "").normalize("NFKC");
  const previous = conversation?.dialog?.turns?.[0];
  if (!previous || !UNRESOLVED.has(previous.status)) return null;
  const asked = String(previous.effectiveQuestion ?? previous.question ?? "").normalize("NFKC");
  const byKind = previous.frame?.byKind ?? {};
  // 前のターンも「決められない」だったら、続けて指す言葉（その人・その曲）も決まらない（「その曲のセンター」→「その人の出身」）
  if (previous.intent === "unresolvedReference" && (POINTER_PERSON.test(raw) || POINTER_SONG.test(raw))) {
    const word = (raw.match(POINTER_PERSON) ?? raw.match(POINTER_SONG))[0];
    return { kind: "chain", text: `前の質問の答えが決まっていないため、「${word}」が指すものも決められません。名前を入れて聞き直してください。` };
  }
  if (POINTER_PERSON.test(raw) && ASKED_PERSON.test(asked) && !(byKind.members ?? []).length) {
    return { kind: "person", text: `前の質問（${asked.slice(0, 40)}）の答えの人が分からなかったため、「${raw.match(POINTER_PERSON)[0]}」が誰のことか決められません。名前を入れて聞き直してください。` };
  }
  if (POINTER_SONG.test(raw) && ASKED_SONG.test(asked) && !(byKind.songs ?? []).length) {
    return { kind: "song", text: `前の質問（${asked.slice(0, 40)}）の答えの曲が分からなかったため、「${raw.match(POINTER_SONG)[0]}」がどの曲か決められません。曲名を入れて聞き直してください。` };
  }
  return null;
}

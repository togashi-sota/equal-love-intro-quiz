// 【2026-12-05新設・R28】質問AI：答える前に、答えが質問の条件を使ったかを確かめる（根拠を確かめてから答える）。
//
// 【しくみ】質問に「条件の言葉」（最後に・直近／以降・以前・より前・より後・までに／フルサイズ／韓国の番組）があるのに、
//   答え（本文・詳しく・注・聞き直した文）のどこにもその条件の跡が無いときは、条件を落として別のことを答えた疑いが強いので、
//   答えを確定しないで「確かめられなかった」と返す（間違った答えより、答えない方がよい）。
// 【試作して比べた結果（C:\EqualLove-ai-lab\r28\R28_NOTES.md）】条件の言葉を10種類（公式・推定／初めて／県／年／名前…）で試すと、
//   正しい答えまで止める数が多かった（直す集で 正→保留 60・誤→保留 37）。止めすぎない4種類だけを使う（直す集で 正→保留 2・誤→保留 10・誤→正 1）。
// 古い iPhone の Safari のため、後ろを見る正規表現・replaceAll・.at() は使わない。
const CONDITIONS = [
  // 「いちばん最近の〜」は、答えが日付だけで選んだことを示すことが多い（「最近」と書かない）ので、条件にしない
  { id: "recent", label: "最後", ask: /最後に|直近/, used: /最後|最近|直近|新しい|ラスト/ },
  // 時期の範囲だけ（「3回以上」「プラチナ以上」のような数・段階の下限は答えの中で言いかえられることが多いので見ない）。
  // 「いつまで（に）」は終わりの日を、「これまでに・今までに」は全部を聞いている（範囲の条件ではない）ので、先に外してから見る
  { id: "range", label: "以降・以前などの時期の範囲", ask: /以降|以前|より前|より後|までに/, used: /以降|以前|より前|より後|まで|前|後|から|〜|～/, strip: /いつまで|これまで|今まで|いままで/g },
  { id: "full", label: "フルサイズ", ask: /フルサイズ|フル尺|フルで/, used: /フル/ },
  { id: "korea", label: "韓国の番組", ask: /韓国|人気歌謡|Mカウントダウン|ミュージックバンク/, used: /韓国|人気歌謡|Mカウントダウン|ミュージックバンク|SBS|KBS|Mnet/ },
];

function answerHaystack(answer) {
  return [answer.text, ...(answer.details ?? []), answer.contextNote ?? "", answer.effectiveQuestion ?? "", ...(answer.candidates ?? []).map((c) => c?.label ?? "")]
    .join("\n").normalize("NFKC");
}

// 質問の条件のうち、答えに跡の無いもの（無ければ null）
export function findUnusedCondition(question, answer) {
  if (!answer || answer.status !== "answer") return null;
  const q = String(question ?? "").normalize("NFKC");
  const hay = answerHaystack(answer);
  return CONDITIONS.find((c) => c.ask.test(c.strip ? q.replace(c.strip, "") : q) && !c.used.test(hay)) ?? null;
}

// 条件を落とした疑いのある答えを「確定しない」答えに置きかえる（置きかえないときは null）
export function holdUnusedCondition(question, answer) {
  const c = findUnusedCondition(question, answer);
  if (!c) return null;
  return {
    ...answer,
    status: "notFound",
    intent: "uncheckedCondition",
    text: `質問の「${c.label}」の条件を答えに使えたか確かめられなかったため、答えを確定しません。条件を分けて聞き直すと答えられることがあります。`,
    details: [],
    candidates: [],
    actions: [],
    answerMemberIds: [],
    answerMemberId: null,
    answerSongId: null,
    resultSet: null,
    pickedItem: null,
    uncheckedCondition: c.id,
    trace: { ...(answer.trace ?? {}), guard: `verify:${c.id}` },
  };
}

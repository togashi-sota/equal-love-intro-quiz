// 「MV再生回数 TOP30」の画面（2026-12-27 v468 g15・本人の追加の依頼【3】【4】【5】。記録：C:\EqualLove-ai-lab\v468\g15\NOTES.md）。
// MV ギャラリーの中の画面（上の帯の［‹ ギャラリーへ］・端末の戻るで戻る）。開いたときに js/mvGalleryScreen.js から import() で読む。
//
// 【決まり】
//   - 順位は js/mvViewTop30.js の mvViewTop30() の答えをそのまま出す（ここで並べ直さない・数を足したり丸めたりしない）
//   - 各行：順位・サムネイル（同意のあとだけ）・曲名・今の再生回数（正確な数「12,345,678回」）。押すと曲のページのその MV
//     （［YouTube で開く］は曲のページの今の導線のまま）
//   - 1〜3位は金・銀・銅に近い色。4〜30位は同じ形
//   - いつも最後の取得の日時を出す。数を出せない状態（読み込み中・オフライン・古い・期限切れなど）は、順位を出さずに短い説明だけ
//   - 数が取れていない MV（excluded）が1本以上あれば、上の取得日時のすぐ下に「78本の取得データに基づく」と、その理由を短く書く
//     （v469・本人の依頼。全部取れているときは出さない。0回として順位に入れない）
//   - 31位より下・メンバー別の順位は作らない。順位や数の履歴は残さない（何も保存しない）
// 部品（el・行の作り方・状態の言葉）は呼ぶ側（mvGalleryScreen.js）から受け取る（同じものを2つ持たない・読み込みを循環させない）

export function renderMvTop30Page(ctx, now, parts) {
  const { el, buildTop30Row, describeTop30Status, mvViewTop30, formatFetchedAtJst, top30BasisText, title } = parts;
  const top = mvViewTop30({ now });
  const page = el("section", "mvg-page mvg-page--top30");
  page.dataset.gallerySection = "top30";
  page.dataset.top30Status = top.status;
  page.append(el("h3", "mvg-page-title", title));
  // 取得の日時（出典 YouTube）。数を出していない状態でも、最後の取得が分かれば添える
  const when = top.fetchedAt ? formatFetchedAtJst(top.fetchedAt) : null;
  if (top.status === "ok") {
    page.append(el("p", "mvg-stats mvg-top30-when", `再生回数は ${when} 時点・YouTube`));
    const basis = top30BasisText(top);
    if (basis) {
      page.append(el("p", "mvg-top30-basis", `${basis}順位です（全${top.total}本のうち${top.excluded}本は再生回数を取得できていないため、入れていません）。`));
      page.append(el("p", "mvg-note", "＝LOVE 公式 MV の今の再生回数が多い順に、30位まで。"));
    } else {
      page.append(el("p", "mvg-note", `＝LOVE 公式 MV（${top.total}本）の今の再生回数が多い順に、30位まで。`));
    }
    const list = el("ol", "mvg-top30-list");
    list.setAttribute("aria-label", `${title}（${top.items.length}本）`);
    top.items.forEach((item) => list.append(buildTop30Row(item, ctx)));
    page.append(list);
    return page;
  }
  if (when && top.status !== "stale") page.append(el("p", "mvg-stats mvg-top30-when", `最後の取得：${when}・YouTube`));
  page.append(el("p", "mvg-note mvg-note--box mvg-top30-status", describeTop30Status(top)));
  return page;
}

// 【v447 ui】質問AI の答えの「形」（answer.display）を描く部品。答えの中身（どの形にするか・何を入れるか）はエンジン（struct 係）が決め、
// ここは描くだけ。display が無い・形が分からない答えは null を返し、今までどおり文で描く（js/qaScreen.js）。
//
// 形（COMMON_RULES §8）：
//   display = { type: "single"|"ranking"|"table"|"list"|"steps", title?, columns?: [{ key, label, unit?, num? }],
//               rows: [{ rank?, name, values?: { key: value }, note?, href? }], bar?: { key, max? }, note? }
//   ・single ：1人・1つの答えを大きく（名前と値）
//   ・ranking：順位つきの縦の一覧。値は右にそろえる。同じ順位は同じ数字（「3位」が2行。v449 qa2 で「タイ」の札をやめた）
//   ・table  ：名前＋値の列（見える列は名前を入れて3つまで。スマホで横スクロールしない。入りきらない列は行の下に小さく）
//   ・list   ：縦の一覧（名前＋短い値・注記）
//   ・steps  ：手順（番号つき）。href がある手順には［開く →］
//   ・bar    ：ranking の値に細い横棒を付ける。値の差が見て分かるとき（いちばん小さい値が、いちばん大きい値の 80% 以下）だけ
//              （例：身長 149.5〜163cm は差が 10% ほどで、棒はほぼ同じ長さ＝読みやすくならないので付けない）
//   ・href   ：http(s) の URL＝外のページ（新しいタブ）／{ screen, params }＝アプリの画面（js/qaActions.js の案内と同じ形）／
//              { kind, ... }＝全体検索と同じ開く先。どれでもなければリンクにしない
// 【v447 struct 係の形（COMMON_RULES §8 の追記）にも合わせた】
//   ・rows[].tie（同じ順位）があればそれを使う（無ければ同じ rank の数で決める）。note「同じ順位」は同じ数字で分かるので行には出さない（下の注記「同じ値の人は同じ順位です」で伝える）
//   ・rows[].highlight（質問の人・選ばれた人）は行の背景を変える
//   ・rows[].memberId・songId・spotId：一覧（list）では名前を押すとその画面（個人ページ・曲・聖地）を開く。順位・表の名前はリンクにしない（線だらけにしない）
//   ・値が無い人（values 空・note「登録なし」・値が "登録なし"）は「登録なし」を小さく薄く1回だけ
//   ・display.numbered：番号つきの一覧（セトリの曲順。番号は rank）。note（アンコールなど）は右の札
//   ・display.breakdown：single・table・ranking の下の［内訳を見る］（はじめは閉じている。中身は同じ形）
// 【v448 age】
//   ・display.ranked === false：順位を付けない並び（年齢順・生年月日順・誕生日が近い順）。ranking と同じ描き方で、順位の列・タイ・上位の色だけ出さない
//   ・columns[].bare：見出しを付けずに値だけ（例「1998年11月6日生まれ」）
//   ・順位の付いていない行で、主な値が無い行（「登録なし」）は順位の一覧に入れず、一覧の下に「データ未確認：名前・名前」と1行で分ける
//     （rank の無い行に並び順の番号を付けて 11位・12位 と描いていた不具合の直し）
// 【v448 center の追記】一覧（list）の行と答えの形に、小さな札と切り替えを足せる（センター曲の答え。ほかの答えは今までどおり）：
//   ・rows[].tags：曲名の横の小さな札（［Wセンター］［初センター］など。5つまで）
//   ・rows[].sub：行の下の短い補足（「センター：野口衣織・諸橋沙夏」）
//   ・rows[].groups ＋ display.filters [{ key, label, count }] ＋ display.filter：一覧の上の切り替え（［すべて］［単独センター］…）。
//     key "all" はすべての行、ほかは groups にその key がある行だけを見せる（答えの中だけで切り替え、質問はし直さない）
//   ・display.history [{ label, value }]：一覧の上の小さな行（「初センター　「記憶のどこかで」（2017年・Wセンター）」）
// 文字はすべて textContent で入れる（HTML として解釈しない）。数値は推測で埋めない（値が無い行は「登録なし」）。

export const QA_DISPLAY_TYPES = Object.freeze(["single", "ranking", "table", "list", "steps"]);
// 一覧の最初に見せる行の数（これを超えたら［すべて見る］でたたむ）。手順はたたまない
export const QA_DISPLAY_VISIBLE_ROWS = 10;
// table で見せる値の列の数（名前の列と合わせて3列）
export const QA_DISPLAY_MAX_VALUE_COLUMNS = 2;
// 棒を付けるのは、いちばん小さい値がいちばん大きい値のこの割合以下のときだけ
export const QA_DISPLAY_BAR_MIN_RATIO = 0.8;

const MAX_ROWS = 200; // 壊れたデータで画面を重くしない

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

const isText = (value) => typeof value === "string" && value.trim() !== "";
const isNumber = (value) => typeof value === "number" && Number.isFinite(value);
const isMissing = (value) => value === null || value === undefined || value === "" || value === "登録なし";
const isId = (value) => typeof value === "string" && value.trim() !== "";

// 形を確かめて、描ける形にそろえる（分からないものは捨てる）。描けないときは null
export function normalizeQaDisplay(display, depth = 0) {
  if (!display || typeof display !== "object") return null;
  const type = QA_DISPLAY_TYPES.includes(display.type) ? display.type : null;
  if (!type) return null;
  const columns = (Array.isArray(display.columns) ? display.columns : [])
    .filter((column) => column && isText(column.key) && column.key !== "name")
    .map((column) => ({ key: column.key, label: isText(column.label) ? column.label : column.key, unit: isText(column.unit) ? column.unit : "", num: Boolean(column.num), bare: column.bare === true }));
  const rows = (Array.isArray(display.rows) ? display.rows : [])
    .filter((row) => row && (isText(row.name) || isNumber(row.name)))
    .slice(0, MAX_ROWS)
    .map((row) => ({
      rank: isNumber(row.rank) ? row.rank : null,
      name: String(row.name),
      values: row.values && typeof row.values === "object" ? row.values : {},
      note: isText(row.note) ? row.note : "",
      href: row.href ?? null,
      tie: typeof row.tie === "boolean" ? row.tie : null,
      highlight: row.highlight === true,
      memberId: isId(row.memberId) ? row.memberId : null,
      songId: isId(row.songId) ? row.songId : null,
      spotId: isId(row.spotId) ? row.spotId : null,
      tags: (Array.isArray(row.tags) ? row.tags : []).filter(isText).slice(0, 5),
      sub: isText(row.sub) ? row.sub : "",
      groups: (Array.isArray(row.groups) ? row.groups : []).filter(isText),
    }));
  if (!rows.length) return null;
  const bar = display.bar && isText(display.bar.key) ? { key: display.bar.key, max: isNumber(display.bar.max) ? display.bar.max : null } : null;
  // 内訳は1段だけ（内訳の中の内訳は描かない）
  const breakdown = depth === 0 && display.breakdown ? normalizeQaDisplay(display.breakdown, 1) : null;
  // lead：画面の一番上に出す短い1文（一覧の形のとき。全員を書き並べた答えの文の代わり）
  const history = (Array.isArray(display.history) ? display.history : []).filter((line) => line && isText(line.label) && isText(line.value)).slice(0, 4).map((line) => ({ label: line.label, value: line.value }));
  // 切り替えは一覧（list）で、2つ以上のときだけ
  const filters = type === "list" ? (Array.isArray(display.filters) ? display.filters : []).filter((entry) => entry && isText(entry.key) && isText(entry.label)).slice(0, 5).map((entry) => ({ key: entry.key, label: entry.label, count: isNumber(entry.count) ? entry.count : null })) : [];
  const usableFilters = filters.length >= 2 ? filters : [];
  const filter = usableFilters.some((entry) => entry.key === display.filter) ? display.filter : usableFilters[0]?.key ?? null;
  return { type, title: isText(display.title) ? display.title : "", lead: isText(display.lead) ? display.lead : "", columns, rows, bar, note: isText(display.note) ? display.note : "", numbered: display.numbered === true, ranked: display.ranked !== false, breakdown, history, filters: usableFilters, filter };
}

// 値を文字にする（数値に単位を付ける。値が無いときは「登録なし」＝推測で埋めない）
export function formatQaDisplayValue(value, column) {
  if (value === null || value === undefined || value === "") return "登録なし";
  if (isNumber(value)) return `${value}${column?.unit ?? ""}`;
  return String(value);
}

// 順位の札（「1位」「2位」）。rank が無い行は並び順。同じ順位の行が2つ以上あれば tie（画面では読み上げの「同じ順位」だけ）
export function rankLabels(rows) {
  const ranks = rows.map((row, index) => (isNumber(row.rank) ? row.rank : index + 1));
  const counts = new Map();
  ranks.forEach((rank) => counts.set(rank, (counts.get(rank) ?? 0) + 1));
  return ranks.map((rank, index) => ({ rank, label: `${rank}位`, tie: typeof rows[index].tie === "boolean" ? rows[index].tie : counts.get(rank) > 1 }));
}

// ranking のいちばん大事な値の列（bar の列 → 数値の列 → 最初の列）
function primaryColumn(display) {
  if (display.bar) return display.columns.find((column) => column.key === display.bar.key) ?? { key: display.bar.key, label: "", unit: "", num: true };
  return display.columns.find((column) => column.num) ?? display.columns[0] ?? null;
}

// 棒を付けるか（読みやすくなるときだけ）。付けるときは { key, max } を返す
export function decideQaDisplayBar(display) {
  if (!display?.bar || display.type !== "ranking") return null;
  const values = display.rows.map((row) => row.values?.[display.bar.key]).filter(isNumber);
  if (values.length < 2 || values.some((value) => value < 0)) return null;
  const max = display.bar.max ?? Math.max(...values);
  if (!(max > 0)) return null;
  const min = Math.min(...values);
  if (min / max > QA_DISPLAY_BAR_MIN_RATIO) return null;
  return { key: display.bar.key, max };
}

// 行の注記から、別の印で見せているもの（タイ・登録なし）を外す
function rowNote(row, { tieShown = false, missingShown = false } = {}) {
  if (!row.note) return "";
  if (tieShown && row.note === "同じ順位") return "";
  if (missingShown && row.note === "登録なし") return "";
  return row.note;
}

// 行の開く先：href → 無ければ（linkIds のときだけ）memberId・songId・spotId を画面の案内の形にする
function rowHref(row, linkIds) {
  if (row.href) return row.href;
  if (!linkIds) return null;
  if (row.spotId) return { screen: "seichiSpot", params: { spotId: row.spotId } };
  if (row.songId) return { screen: "song", params: { songId: row.songId } };
  if (row.memberId) return { screen: "member", params: { memberId: row.memberId } };
  return null;
}

// 行の名前（開く先があればボタン・リンク）
function nameNode(row, className, options, linkIds = false) {
  const href = rowHref(row, linkIds);
  if (typeof href === "string" && /^https?:\/\//.test(href)) {
    const link = el("a", `${className} is-link is-external`, row.name);
    link.href = href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    return link;
  }
  const target = href && typeof href === "object" ? options.toTarget?.(href) ?? null : null;
  if (target) {
    const button = el("button", `${className} is-link`, row.name);
    button.type = "button";
    button.addEventListener("click", () => options.onOpenTarget?.(target));
    return button;
  }
  return el("span", className, row.name);
}

// 見せない列（table の3列目から・ranking の2つ目からの値）を「見出し 値」で並べる
function extraValuesText(row, columns) {
  return columns
    .filter((column) => !isMissing(row.values[column.key]))
    .map((column) => (column.bare ? formatQaDisplayValue(row.values[column.key], column) : `${column.label} ${formatQaDisplayValue(row.values[column.key], column)}`))
    .join("・");
}

// 行の数え方（曲・人・か所。混ざっていれば件）。セトリは知らない曲（id の無い行）が少し混ざっても「曲」
function rowsUnit(rows, fallback = "件") {
  if (rows.filter((row) => row.songId).length * 2 >= rows.length && rows.every((row) => !row.memberId && !row.spotId)) return "曲";
  if (rows.every((row) => row.memberId)) return "人";
  if (rows.every((row) => row.spotId)) return "か所";
  return fallback;
}

// 長い一覧は最初の数行＋［すべて見る（あと N件）］
function withMore(container, makeList, rows, unit = rowsUnit(rows)) {
  if (rows.length <= QA_DISPLAY_VISIBLE_ROWS + 2) {
    container.appendChild(makeList(rows, 0));
    return;
  }
  container.appendChild(makeList(rows.slice(0, QA_DISPLAY_VISIBLE_ROWS), 0));
  const more = el("details", "qa-more qa-display-more");
  more.appendChild(el("summary", null, `すべて見る（あと ${rows.length - QA_DISPLAY_VISIBLE_ROWS}${unit}）`));
  more.appendChild(makeList(rows.slice(QA_DISPLAY_VISIBLE_ROWS), QA_DISPLAY_VISIBLE_ROWS));
  container.appendChild(more);
}

function renderSingle(display, options) {
  const box = el("div", "qa-display-single");
  // 1つの答えが何人か（「一番背が高い」が2人など）のときは、全員を同じ大きさで
  display.rows.slice(0, 4).forEach((row) => {
    const column = primaryColumn(display);
    const main = el("p", "qa-display-single-main");
    main.appendChild(nameNode(row, "qa-display-single-name", options));
    const missing = column ? isMissing(row.values[column.key]) : false;
    if (column && row.values[column.key] !== undefined) main.appendChild(el("span", missing ? "qa-display-single-value is-missing" : "qa-display-single-value", formatQaDisplayValue(row.values[column.key], column)));
    box.appendChild(main);
    const extra = extraValuesText(row, display.columns.filter((entry) => entry !== column));
    const sub = [extra, rowNote(row, { missingShown: missing })].filter(Boolean).join("／");
    if (sub) box.appendChild(el("p", "qa-display-row-note", sub));
  });
  return box;
}

// 順位の一覧に入れない行：順位が無く、主な値も無い行（データ未確認）
export function splitUnknownRankingRows(display, column = primaryColumn(display)) {
  const unknown = display.rows.filter((row) => !isNumber(row.rank) && column && isMissing(row.values?.[column.key]));
  return { rows: display.rows.filter((row) => !unknown.includes(row)), unknown };
}

function renderRanking(display, options) {
  const column = primaryColumn(display);
  const others = display.columns.filter((entry) => entry !== column);
  const split = splitUnknownRankingRows(display, column);
  // 主な値が無い行は、順位の一覧の下に「データ未確認」として分ける（全員が無いときは今までどおり一覧に描く）
  const unknownRows = split.rows.length ? split.unknown : [];
  const shownRows = split.rows.length ? split.rows : display.rows;
  const ranked = display.ranked;
  const bar = decideQaDisplayBar({ ...display, rows: shownRows });
  const labels = rankLabels(shownRows);
  const box = el("div", ranked ? "qa-display-ranking-box" : "qa-display-ranking-box is-unranked");
  if (column?.label) {
    // 値の列の見出し（右にそろえる）。読み上げでは各行の文で分かるので隠す
    const head = el("p", "qa-display-ranking-head", column.label);
    head.setAttribute("aria-hidden", "true");
    box.appendChild(head);
  }
  const makeList = (rows, offset) => {
    const list = el(ranked ? "ol" : "ul", ["qa-display-ranking", bar ? "has-bar" : "", ranked ? "" : "is-unranked"].filter(Boolean).join(" "));
    rows.forEach((row, index) => {
      const info = ranked ? labels[offset + index] : { rank: null, label: "", tie: false };
      // 上位3位（同じ順位も含む）は色を変える（順位を付けない並びには付けない）
      const item = el("li", ["qa-display-rank-row", info.tie ? "is-tie" : "", ranked && info.rank <= 3 ? "is-top" : "", row.highlight ? "is-highlight" : ""].filter(Boolean).join(" "));
      if (ranked) {
        // 【v449 qa2】同じ順位は、同じ数字（「3位」「3位」）だけで見せる。「タイ」の札を2行目に出すと行が高くなり、
        // 並びの一覧が読みにくかった（SE・iPhone 13 で比べて採用。本人の指示 1）。読み上げには「同じ順位」を残す
        const rank = el("span", "qa-display-rank", info.label);
        if (info.tie) rank.setAttribute("aria-label", `${info.label}（同じ順位）`);
        item.appendChild(rank);
      }
      const body = el("span", "qa-display-rank-body");
      body.appendChild(nameNode(row, "qa-display-name", options));
      const extra = extraValuesText(row, others);
      const missing = column ? isMissing(row.values[column.key]) : false;
      const sub = [extra, rowNote(row, { tieShown: info.tie || !ranked, missingShown: missing })].filter(Boolean).join("／");
      if (sub) body.appendChild(el("span", "qa-display-row-note", sub));
      if (bar && isNumber(row.values[bar.key])) {
        const track = el("span", "qa-display-bar");
        track.setAttribute("aria-hidden", "true");
        const fill = el("span", "qa-display-bar-fill");
        fill.style.width = `${Math.max(2, Math.min(100, (row.values[bar.key] / bar.max) * 100)).toFixed(1)}%`;
        track.appendChild(fill);
        body.appendChild(track);
      }
      item.appendChild(body);
      if (column) item.appendChild(el("span", isMissing(row.values[column.key]) ? "qa-display-value is-missing" : "qa-display-value", formatQaDisplayValue(row.values[column.key], column)));
      list.appendChild(item);
    });
    return list;
  };
  withMore(box, makeList, shownRows, rowsUnit(shownRows, "人・件"));
  if (unknownRows.length) box.appendChild(el("p", "qa-display-unknown", `データ未確認：${unknownRows.map((row) => row.name).join("・")}`));
  return box;
}

function renderTable(display, options) {
  const shown = display.columns.slice(0, QA_DISPLAY_MAX_VALUE_COLUMNS);
  const rest = display.columns.slice(QA_DISPLAY_MAX_VALUE_COLUMNS);
  const box = el("div", "qa-display-table-box");
  const makeList = (rows) => {
    const table = el("table", `qa-display-table cols-${shown.length + 1}`);
    const thead = el("thead");
    const headRow = el("tr");
    const nameHead = el("th", "qa-display-th-name", "");
    nameHead.scope = "col";
    nameHead.appendChild(el("span", "qa-visually-hidden", "名前"));
    headRow.appendChild(nameHead);
    shown.forEach((column) => {
      const th = el("th", column.num ? "is-num" : null, column.label);
      th.scope = "col";
      headRow.appendChild(th);
    });
    thead.appendChild(headRow);
    table.appendChild(thead);
    const tbody = el("tbody");
    rows.forEach((row) => {
      const tr = el("tr", row.highlight ? "is-highlight" : null);
      const nameCell = el("th", "qa-display-td-name");
      nameCell.scope = "row";
      nameCell.appendChild(nameNode(row, "qa-display-name", options));
      const extra = extraValuesText(row, rest);
      const missingShown = shown.some((column) => isMissing(row.values[column.key]));
      // 表・一覧には順位が無いので「同じ順位」の注記は出さない
      const sub = [extra, rowNote(row, { tieShown: true, missingShown })].filter(Boolean).join("／");
      if (sub) nameCell.appendChild(el("span", "qa-display-row-note", sub));
      tr.appendChild(nameCell);
      shown.forEach((column) => {
        const missing = isMissing(row.values[column.key]);
        tr.appendChild(el("td", [column.num ? "is-num" : "", missing ? "is-missing" : ""].filter(Boolean).join(" ") || null, formatQaDisplayValue(row.values[column.key], column)));
      });
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    return table;
  };
  withMore(box, makeList, display.rows);
  return box;
}

function renderList(display, options) {
  const box = el("div", "qa-display-list-box");
  // 日付・時間は見出しを付けずにそのまま（「12月14日（日） 18:00」）。ほかの列は「見出し 値」
  const bareKeys = new Set(["date", "time"]);
  const bare = display.columns.filter((column) => bareKeys.has(column.key));
  const labeled = display.columns.filter((column) => !bareKeys.has(column.key));
  const makeList = (rows, offset) => {
    const list = el(display.numbered ? "ol" : "ul", display.numbered ? "qa-display-list is-numbered" : "qa-display-list");
    rows.forEach((row, index) => {
      const item = el("li", row.highlight ? "qa-display-list-row is-highlight" : "qa-display-list-row");
      if (display.numbered) item.appendChild(el("span", "qa-display-num", String(isNumber(row.rank) ? row.rank : offset + index + 1)));
      const body = el("span", "qa-display-list-body");
      const when = bare.map((column) => row.values[column.key]).filter((value) => !isMissing(value)).join(" ");
      if (when) body.appendChild(el("span", "qa-display-list-when", when));
      body.appendChild(nameNode(row, "qa-display-name", options, true));
      // 【v448 center】曲名の横の小さな札（［Wセンター］［初センター］）
      if (row.tags.length) {
        const tags = el("span", "qa-display-tags");
        // 【v449 center2】［推定］は確認済みの札と見分けられるよう、控えめの別の見た目（css/qa.css の .is-estimate）
        row.tags.forEach((tag) => tags.appendChild(el("span", tag === "推定" ? "qa-display-tag is-estimate" : "qa-display-tag", tag)));
        body.appendChild(tags);
      }
      const values = extraValuesText(row, labeled);
      if (values) body.appendChild(el("span", "qa-display-list-values", values));
      // 番号つき（セトリ）の注記（アンコール など）は右の札。ほかは名前の下に小さく
      const note = rowNote(row, { tieShown: true });
      if (note && !display.numbered) body.appendChild(el("span", "qa-display-row-note", note));
      if (row.sub) body.appendChild(el("span", "qa-display-row-sub", row.sub));
      item.appendChild(body);
      if (row.note && display.numbered) item.appendChild(el("span", "qa-display-list-tag", row.note));
      list.appendChild(item);
    });
    return list;
  };
  withMore(box, makeList, display.rows);
  return box;
}

function renderSteps(display, options) {
  const list = el("ol", "qa-display-steps");
  display.rows.forEach((row) => {
    const item = el("li", "qa-display-step");
    const body = el("div", "qa-display-step-body");
    body.appendChild(el("span", "qa-display-step-text", row.name));
    if (row.note) body.appendChild(el("span", "qa-display-row-note", row.note));
    item.appendChild(body);
    // 画面へのボタン（アプリの画面・外のページ）
    const href = row.href;
    if (typeof href === "string" && /^https?:\/\//.test(href)) {
      const link = el("a", "qa-display-step-open is-external", "開く");
      link.href = href;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.setAttribute("aria-label", `${row.name}（外のページを開く）`);
      item.appendChild(link);
    } else if (href && typeof href === "object") {
      const target = options.toTarget?.(href) ?? null;
      if (target) {
        const button = el("button", "qa-display-step-open", "開く →");
        button.type = "button";
        button.setAttribute("aria-label", `${row.name}：この画面を開く`);
        button.addEventListener("click", () => options.onOpenTarget?.(target));
        item.appendChild(button);
      }
    }
    list.appendChild(item);
  });
  return list;
}

// 描く。options: { onOpenTarget(target), toTarget(href) }。描けないときは null（今までどおり文で描く）
export function renderQaDisplay(rawDisplay, options = {}) {
  const display = normalizeQaDisplay(rawDisplay);
  if (!display) return null;
  const section = el("section", `qa-display is-${display.type}`);
  section.dataset.type = display.type;
  if (display.title) {
    const title = el("p", "qa-display-title", display.title);
    title.id = `qa-display-title-${Math.random().toString(36).slice(2, 8)}`;
    section.setAttribute("aria-labelledby", title.id);
    section.appendChild(title);
  } else section.setAttribute("aria-label", "答えの一覧");
  // 【v448 center】一覧の上の小さな行（初センター・初単独センター・初表題曲センター）
  if (display.history.length) {
    const history = el("dl", "qa-display-history");
    display.history.forEach((line) => {
      const row = el("div", "qa-display-history-row");
      row.appendChild(el("dt", null, line.label));
      // 【v448 audit】「（2017年・Wセンター）」が「（2017／年・Wセンター）」と年の途中で折れないよう、最後の（）を1かたまりにする
      const value = String(line.value ?? "");
      const tail = value.match(/^(.+?)(（[^（）]*）)$/);
      const dd = el("dd", null, tail ? tail[1] : value);
      if (tail) dd.appendChild(el("span", "qa-display-history-note", tail[2]));
      row.appendChild(dd);
      history.appendChild(row);
    });
    section.appendChild(history);
  }
  const renderBody = (shown) => (shown.type === "single" ? renderSingle(shown, options)
    : shown.type === "ranking" ? renderRanking(shown, options)
      : shown.type === "table" ? renderTable(shown, options)
        : shown.type === "list" ? renderList(shown, options)
          : renderSteps(shown, options));
  const rowsFor = (key) => (key === "all" || !key ? display.rows : display.rows.filter((row) => row.groups.includes(key)));
  if (display.filters.length) {
    // 【v448 center】答えの中の切り替え（［すべて］［単独センター］［W・複数センター］［表題曲］）：一覧だけを描き直す
    const bar = el("div", "qa-display-filters");
    bar.setAttribute("role", "group");
    bar.setAttribute("aria-label", "一覧の切り替え");
    const holder = el("div", "qa-display-filter-body");
    const buttons = [];
    const show = (key) => {
      buttons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.key === key)));
      holder.replaceChildren(renderBody({ ...display, rows: rowsFor(key) }));
    };
    display.filters.forEach((entry) => {
      const button = el("button", "qa-display-filter", entry.count === null ? entry.label : `${entry.label} ${entry.count}`);
      button.type = "button";
      button.dataset.key = entry.key;
      button.addEventListener("click", () => show(entry.key));
      buttons.push(button);
      bar.appendChild(button);
    });
    section.appendChild(bar);
    section.appendChild(holder);
    show(display.filter);
  } else {
    section.appendChild(renderBody(display));
  }
  if (display.note) section.appendChild(el("p", "qa-display-note", display.note));
  // 内訳（はじめは閉じている。押すと同じ形の一覧・表）
  if (display.breakdown) {
    const inner = renderQaDisplay(display.breakdown, options);
    if (inner) {
      const fold = el("details", "qa-more qa-display-breakdown");
      fold.appendChild(el("summary", null, `内訳を見る（${display.breakdown.rows.length}${display.breakdown.rows.every((row) => row.memberId) ? "人" : "件"}）`));
      fold.appendChild(inner);
      section.appendChild(fold);
    }
  }
  return section;
}

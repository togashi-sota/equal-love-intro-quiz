// 特別モード一覧画面を担当するファイル。
// 通常プレイ（スタート画面）とは別の遊び方（苦手曲モード等）を、まとめて選べる入口画面。
// モードが増えるときは、下のSPECIAL_MODESに1件追加するだけで一覧に反映される。
import { buildSpecialModeIcon } from "./specialModeIcons.js";
import { SFX_EVENTS, playSfx } from "./soundManager.js";

// 各モードの定義。availableがfalseのものは「近日追加予定」の見た目にし、タップできないようにする。
// ホーム画面の8カード（下のHOME_SPECIAL_MODES_ORDER）と、この後の一覧画面（#special-modes-screen）
// は、どちらもこの配列だけを情報源にする（タイトル・説明・利用可否の二重管理を避けるため）。
export const SPECIAL_MODES = [
  {
    id: "weakSongs",
    title: "苦手曲を練習",
    // 【v450 名前の統一】前の名前でもアプリ内検索で見つかるように残す（表示はしない）
    searchAliases: ["苦手曲モード", "苦手曲"],
    description: "正答率が低い曲を中心に練習できます",
    available: true,
  },
  {
    id: "originalQuiz",
    title: "問題をつくる",
    // 【v450 名前の統一】前の名前でもアプリ内検索で見つかるように残す（表示はしない）
    searchAliases: ["オリジナル問題作成モード", "オリジナル問題", "問題作成"],
    description: "好きな曲だけの問題セットを作れます",
    available: true,
  },
  {
    id: "timeAttack",
    title: "タイムアタック",
    description: "クリアタイムを記録できます",
    available: true,
  },
  {
    id: "randomPlayback",
    title: "ランダム再生クイズ",
    description: "曲の途中のランダムな位置から出題されます",
    available: true,
  },
  {
    id: "liveCallMode",
    // 【2026-10-31 live-unify】行き先は新しいライブコール（コール表・ライブコール・カラオケ）。題名はホームと同じ「コールを覚える」
    title: "コールを覚える",
    description: "曲を選んで、コール表・ライブコール・カラオケでコールを練習できます",
    available: true,
  },
  {
    id: "lyricsQuiz",
    title: "歌詞クイズ",
    description: "歌詞の一部分をヒントに曲名を当てます",
    available: true,
  },
  // 【2026-09-15改訂・本人指示】旧「1台対戦」（対戦コード共有方式）のカードを「パーティー対戦」へ置き換えた。
  // 旧モードの画面・コード（js/localBattle*.js）は互換のため残しているが、ホームからは開けない。
  {
    id: "partyBattle",
    title: "1台で対戦",
    // 【v450 名前の統一】前の名前でもアプリ内検索で見つかるように残す（表示はしない）
    searchAliases: ["パーティー対戦", "パーティー"],
    description: "1台のスマホ・タブレットを囲んで、2〜4人で早押し対戦！",
    available: true,
  },
  {
    id: "onlineBattle",
    title: "オンライン対戦",
    description: "ルームを作って、離れた場所の友達と対戦できます",
    available: true,
  },
  // 2026-08-30追加：アウトロクイズ・一瞬チャレンジ（本人指示）。
  {
    id: "outroQuiz",
    title: "アウトロクイズ",
    description: "曲の最後5秒を聞いて曲名を当てます",
    available: true,
    isNew: true,
  },
  {
    id: "instantChallenge",
    title: "一瞬チャレンジ",
    description: "曲のごく一瞬（1.5〜0.5秒）だけを聞いて曲名を当てる高難度モードです",
    available: true,
    isNew: true,
  },
];

// この画面が使うDOM要素一式。initSpecialModesScreen()で受け取って保持する。
let elements = null;

// 利用可能なモードのカード。タップするとonSelectModeコールバックを呼ぶ。
// カード全体を<button>にすると、右上の「？」ヘルプボタン（<button>の中には
// <button>を入れられない）を置けないため、外側は<div>にし、選択用のタップ領域だけを
// 内側の<button>（special-mode-card-tap-target）に分けている（js/membersScreen.jsの
// member-card/member-card-tap-targetと同じ構造パターン）。
export function buildAvailableCard(mode) {
  const card = document.createElement("div");
  card.className = "special-mode-card";
  card.dataset.modeId = mode.id; // 画面遷移で「このカード付近へ戻る」ために参照する（js/main.js scrollHomeToSpecialModeCard）

  const tapTarget = document.createElement("button");
  tapTarget.type = "button";
  tapTarget.className = "special-mode-card-tap-target";
  tapTarget.addEventListener("click", () => {
    playSfx(SFX_EVENTS.UI_CLICK);
    elements.onSelectMode(mode.id);
  });

  // モードを一目で見分けられるようにする色付きアイコン（本人指示・2026-08-07：
  // 「8個すべてへアイコンを追加」）。tapTargetの中の最初の要素にすることで、
  // 一覧画面（横並び）ではアイコンが左端、ホーム画面（縦並び）ではアイコンが上端に
  // 自然に配置される（CSS側のflex-directionの違いだけで両方に対応できる）。
  tapTarget.appendChild(buildSpecialModeIcon(mode.id));

  const content = document.createElement("div");
  content.className = "special-mode-card-content";

  const title = document.createElement("p");
  title.className = "special-mode-card-title";
  title.textContent = mode.title;
  content.appendChild(title);

  const description = document.createElement("p");
  description.className = "special-mode-card-description";
  description.textContent = mode.description;
  content.appendChild(description);

  tapTarget.appendChild(content);

  // 【2026-08-30追加、本人指示】新しく追加したモードにだけ「NEW」表示を添える。
  // 恒久的な仕組みではなく、mode.isNewをtrueにしたモードだけに出る簡易な目印
  // （本人が今後手動でisNewを外すことを想定。自動で消える仕組みは持たせない）。
  if (mode.isNew) {
    const newBadge = document.createElement("span");
    newBadge.className = "special-mode-card-new-badge";
    newBadge.textContent = "NEW";
    tapTarget.appendChild(newBadge);
  }

  // プレイ履歴カードと同じ、「タップで進める」ことを示すシェブロン。
  const chevron = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  chevron.setAttribute("class", "special-mode-card-chevron");
  chevron.setAttribute("viewBox", "0 0 24 24");
  chevron.setAttribute("fill", "none");
  chevron.setAttribute("aria-hidden", "true");
  const chevronPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
  chevronPath.setAttribute("d", "M9 5 16 12 9 19");
  chevronPath.setAttribute("stroke", "currentColor");
  chevronPath.setAttribute("stroke-width", "2.4");
  chevronPath.setAttribute("stroke-linecap", "round");
  chevronPath.setAttribute("stroke-linejoin", "round");
  chevron.appendChild(chevronPath);
  tapTarget.appendChild(chevron);

  card.appendChild(tapTarget);

  // このモードについての詳しい説明を開く「？」ボタン。tapTargetの外の兄弟要素にすることで、
  // タップしてもカード選択（onSelectMode）が同時に発火しないようにしている。
  const helpButton = document.createElement("button");
  helpButton.type = "button";
  helpButton.className = "special-mode-card-help-button";
  helpButton.setAttribute("aria-label", `${mode.title}について見る`);
  helpButton.textContent = "？";
  helpButton.addEventListener("click", (event) => {
    event.stopPropagation();
    playSfx(SFX_EVENTS.UI_CLICK);
    elements.onShowHelp(mode.id);
  });
  card.appendChild(helpButton);

  return card;
}

// まだ実装されていないモードのカード。タップできない見た目にし、「近日追加予定」を添える。
function buildComingSoonCard(mode) {
  const card = document.createElement("div");
  card.className = "special-mode-card is-coming-soon";

  card.appendChild(buildSpecialModeIcon(mode.id));

  const content = document.createElement("div");
  content.className = "special-mode-card-content";

  const title = document.createElement("p");
  title.className = "special-mode-card-title";
  title.textContent = mode.title;
  content.appendChild(title);

  const description = document.createElement("p");
  description.className = "special-mode-card-description";
  description.textContent = mode.description;
  content.appendChild(description);

  card.appendChild(content);

  const badge = document.createElement("span");
  badge.className = "special-mode-card-badge";
  badge.textContent = "近日追加予定";
  card.appendChild(badge);

  return card;
}

function renderSpecialModesList() {
  elements.listContainer.innerHTML = "";
  SPECIAL_MODES.forEach((mode) => {
    const card = mode.available ? buildAvailableCard(mode) : buildComingSoonCard(mode);
    elements.listContainer.appendChild(card);
  });
}

// ホーム画面に10モードを2列×5段で直接表示するための並び順（2026-08-07、本人指定）。
// タイトル・説明・利用可否などの中身は一切ここに書かず、SPECIAL_MODESから探して使う
// （並び順だけがホーム専用で、内容は一覧画面と共通の1つの情報源から自動生成される）。
//
// 【2026-08-30再改訂・本人指示】ランダム再生→歌詞クイズ→アウトロクイズ→一瞬チャレンジ→
// タイムアタック→オンライン対戦、という「主要モードの流れ」を優先する並びに変更した。
// 一瞬チャレンジは以前「特殊チャレンジとして独立、末尾維持」という方針だったが、本人から
// 「タイムアタックの今の位置に一瞬チャレンジを持ってきたい」と明確な指示があったため、
// その方針を上書きしてタイムアタックの直前へ移動した（以前の末尾固定コメントは撤回）。
export const HOME_SPECIAL_MODES_ORDER = [
  "randomPlayback",
  "lyricsQuiz",
  "outroQuiz",
  "instantChallenge",
  "timeAttack",
  "onlineBattle",
  "originalQuiz",
  "liveCallMode",
  "weakSongs",
  "partyBattle",
];

// 【2026-10-30新設・リニューアル第2段階】ゲームハブ（ホームの［ゲームスタート］で開く画面）での
// グループ分け。各グループの中の並びは HOME_SPECIAL_MODES_ORDER（本人指定の並び）の順をそのまま残す。
// 10モードすべてがどこか1つのグループに入っていることを tests/homeRenewal.test.js で確かめている。
export const GAME_HUB_GROUPS = [
  {
    id: "solo",
    title: "ひとりで挑戦",
    lead: "イントロ以外のクイズ・記録に挑戦",
    modeIds: ["randomPlayback", "lyricsQuiz", "outroQuiz", "instantChallenge", "timeAttack", "weakSongs"],
  },
  {
    id: "together",
    title: "友達と対戦",
    lead: "離れた友達と・1台を囲んで対戦",
    modeIds: ["onlineBattle", "partyBattle"],
  },
  {
    id: "create",
    title: "つくる・覚える",
    lead: "自分だけの問題・ライブ前のコール練習",
    modeIds: ["originalQuiz", "liveCallMode"],
  },
];

// ゲームハブ用：グループの見出し＋カードの並びを組み立てる
function renderGroupedSpecialModes(container) {
  GAME_HUB_GROUPS.forEach((group) => {
    const groupElement = document.createElement("section");
    groupElement.className = "game-hub-group";
    groupElement.dataset.groupId = group.id;
    const heading = document.createElement("h3");
    heading.className = "game-hub-group-title";
    heading.textContent = group.title;
    groupElement.appendChild(heading);
    if (group.lead) {
      const lead = document.createElement("p");
      lead.className = "game-hub-group-lead";
      lead.textContent = group.lead;
      groupElement.appendChild(lead);
    }
    const grid = document.createElement("div");
    grid.className = "game-hub-group-grid";
    group.modeIds.forEach((modeId) => {
      const mode = SPECIAL_MODES.find((entry) => entry.id === modeId);
      if (!mode) return;
      grid.appendChild(mode.available ? buildAvailableCard(mode) : buildComingSoonCard(mode));
    });
    groupElement.appendChild(grid);
    container.appendChild(groupElement);
  });
}

function renderHomeSpecialModesGrid() {
  if (!elements.homeGridContainer) return;
  elements.homeGridContainer.innerHTML = "";
  if (elements.homeGridContainer.dataset?.grouped === "true") {
    renderGroupedSpecialModes(elements.homeGridContainer);
    return;
  }
  HOME_SPECIAL_MODES_ORDER.forEach((modeId) => {
    const mode = SPECIAL_MODES.find((entry) => entry.id === modeId);
    if (!mode) return; // 定義漏れがあっても画面が壊れないようにする（本来起きない想定）
    const card = mode.available ? buildAvailableCard(mode) : buildComingSoonCard(mode);
    elements.homeGridContainer.appendChild(card);
  });
}

// 特別モード一覧画面・ホーム画面の8カードを使えるようにする。main.jsの初期化処理から1回だけ呼ぶ想定。
// 内容（SPECIAL_MODES）は固定なので、履歴画面などと違い、開くたびに描画し直す必要はない。
//
// elements: {
//   listContainer: 従来の一覧画面（#special-modes-screen）でモードカードを並べる入れ物,
//   homeGridContainer: ホーム画面で8モードを2列×4段に並べる入れ物,
//   onSelectMode: 利用可能なモードのカードがタップされたときに呼ばれるコールバック（modeIdを受け取る）,
//   onShowHelp: モードカードの「？」ボタンがタップされたときに呼ばれるコールバック（modeIdを受け取る）,
// }
export function initSpecialModesScreen(newElements) {
  elements = newElements;
  renderSpecialModesList();
  renderHomeSpecialModesGrid();
}

// ライブ履歴・メンバーのページに置く「MV・公式動画図鑑」への入口の部品（2026-12-23 v461 link10 新設）。
//
// 【読み込み】起動時には読まない。js/liveHubScreen.js（過去のライブ・セットリストを開いたとき）と
//   js/membersScreen.js（メンバーのページを開いたとき）が import() で読む。図鑑のデータもそのときに一緒に読まれる。
// 【開き方】js/officialVideosEntry.js の openOfficialVideos(options) を呼ぶ（図鑑の画面・CSS は、押したときに読む）。
//   options（図鑑の画面へのお願い。名前は v461\link10\NOTES.md と v461\mvdata10\SCHEMA.md の相談欄に書いた）：
//     - songId        ：その曲のページを開く（今の図鑑でも使える）
//     - focusVideoId  ：曲のページの中で、その動画の所まで送って目立たせる（図鑑の画面の対応待ち。無くても曲のページは開く）
//     - tab: "shows"  ：「公演から探す」を開く（今の図鑑でも使える）
//     - liveId        ：「公演から探す」の中で、その公演の所まで送る（図鑑の画面の対応待ち。無くても公演の一覧は開く）
// 【決まり】映像が無い公演・メンバーには何も出さない（「0本」のボタンを作らない）。並びは発売順・種類の順だけ。
import { openOfficialVideos } from "./officialVideosEntry.js";
import { SFX_EVENTS, playSfx } from "./soundManager.js";
import {
  liveOfficialVideoSummary,
  liveOfficialVideoButtonLabel,
  liveOfficialVideoNote,
  memberOfficialVideoGuide,
  memberOfficialVideoSummaryText,
  CENTER_ESTIMATE_MARK,
} from "./officialVideoLinks.js";

// テストで差し替える（実際に図鑑を開かずに、渡した options を確かめる）
let openImpl = openOfficialVideos;
export function setOfficialVideoOpenerForTest(fn) {
  openImpl = fn ?? openOfficialVideos;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function open(options) {
  playSfx(SFX_EVENTS.UI_CLICK);
  return openImpl(options);
}

// ---- ライブ履歴 ----

// 公演のカード・セットリストに置くボタン。映像が無い公演は null。
// className：置く所のボタンの見た目（ライブのページは "live-hub-chip"）
export function buildLiveOfficialVideoButton(liveId, { className = "live-hub-chip", label = null } = {}) {
  const summary = liveOfficialVideoSummary(liveId);
  if (!summary) return null;
  const button = el("button", `${className} is-official-youtube`);
  button.type = "button";
  const mark = el("span", "ovl-play-mark", "▶");
  mark.setAttribute("aria-hidden", "true");
  button.append(mark, document.createTextNode(label ?? liveOfficialVideoButtonLabel(summary)));
  button.dataset.officialVideosLive = liveId;
  // 何が入っているか（ダイジェストか曲ごとの映像か）は、読み上げと長押しの説明で伝える（ボタンの文字は短くする）
  const note = liveOfficialVideoNote(summary);
  button.title = `MV・公式動画図鑑の「公演から探す」で開きます（${note}）`;
  button.setAttribute("aria-label", `この公演の YouTube の公式映像 ${summary.total}本（${note}）を、MV・公式動画図鑑で見る`);
  button.addEventListener("click", () => open({ tab: "shows", liveId }));
  return button;
}

// 【ライブ履歴】描いたカード（data-live-id）に、映像がある公演だけボタンを足す。2回呼んでも1つだけ
export function decorateLiveCards(root) {
  root.querySelectorAll("[data-live-id]").forEach((card) => {
    if (card.dataset.officialVideosDone === "1") return;
    card.dataset.officialVideosDone = "1";
    const button = buildLiveOfficialVideoButton(card.dataset.liveId);
    if (!button) return;
    let row = card.querySelector(":scope > .live-hub-chip-row");
    if (!row) {
      row = el("div", "live-hub-chip-row");
      // 「詳しく見る」（たたんだ欄）の前に置く。無ければ最後に
      const more = card.querySelector(":scope > .live-hub-more");
      card.insertBefore(row, more ?? null);
    }
    row.appendChild(button);
  });
}

// ---- メンバーのページ ----

function buildTag(text, extraClass = "") {
  const tag = el("span", `member-center-tag${extraClass}`, text);
  return tag;
}

// 1行：［曲名（押すと図鑑）］［札］／説明
function buildRow({ title, ariaLabel, tags, meta, onOpen, dataset = {} }) {
  const item = el("li", "member-center-item member-ovl-item");
  Object.entries(dataset).forEach(([key, value]) => (item.dataset[key] = value));
  const button = el("button", "member-center-title", title);
  button.type = "button";
  button.setAttribute("aria-label", ariaLabel);
  button.addEventListener("click", onOpen);
  item.appendChild(button);
  if (tags.length) {
    const box = el("span", "member-center-tags");
    tags.forEach((tag) => box.appendChild(tag));
    item.appendChild(box);
  }
  if (meta) item.appendChild(el("span", "member-center-meta", meta));
  return item;
}

// メンバーのページの「公式動画」の欄の中身。動画が1本も無いメンバーは null（欄ごと出さない）
//   ・本人が中心の動画（Dance Focus・FAN CAM・ソロ Ver. など）：開いたまま（今は1人4〜5本）
//   ・センター曲の公式動画：たたんでおく（多い人は19曲。上の「センター曲」の欄と同じ曲が並ぶので、押したときだけ開く）
export function buildMemberOfficialVideosBox(memberId) {
  const guide = memberOfficialVideoGuide(memberId);
  if (!guide) return null;
  const box = el("div", "member-center-songs member-ovl");
  box.dataset.officialVideosMember = memberId;

  if (guide.focusVideos.length) {
    box.appendChild(el("p", "member-ovl-heading", "本人が中心の動画（Dance Focus・FAN CAM・ソロ Ver. など）"));
    const list = el("ol", "member-center-list member-ovl-list is-focus");
    guide.focusVideos.forEach(({ video, song, songTitles, kindLabel, otherMembers }) => {
      list.appendChild(
        buildRow({
          title: songTitles.join("・"),
          ariaLabel: `${songTitles.join("・")}の「${video.label}」を MV・公式動画図鑑で見る`,
          tags: [buildTag(kindLabel)],
          // 少人数の映像で、短い名前にほかの人の名前が無いときだけ「一緒に：〇〇」を添える（同じ名前を2回書かない）
          meta: otherMembers.some((name) => !video.label.includes(name)) ? `${video.label}・一緒に：${otherMembers.join("・")}` : video.label,
          onOpen: () => open({ songId: song.id, focusVideoId: video.id }),
          dataset: { videoId: video.id },
        }),
      );
    });
    box.appendChild(list);
  }

  if (guide.centerSongs.length) {
    const details = el("details", "member-activity-history member-center-more member-ovl-centers");
    const summary = el("summary", null, "センター曲の公式動画を見る");
    details.appendChild(summary);
    const list = el("ol", "member-center-list member-ovl-list is-center");
    guide.centerSongs.forEach(({ song, shapeLabel, estimated, videos, kindLabels }) => {
      const tags = [buildTag(shapeLabel)];
      if (estimated) tags.push(buildTag(CENTER_ESTIMATE_MARK, " is-estimate"));
      list.appendChild(
        buildRow({
          title: song.title,
          ariaLabel: `${song.title}の公式動画（${videos.length}本）を MV・公式動画図鑑で見る`,
          tags,
          meta: kindLabels.join("・"), // 本数は曲のページで（ここは種類だけ）
          onOpen: () => open({ songId: song.id }),
          dataset: { songId: song.id },
        }),
      );
    });
    details.appendChild(list);
    // 本人が中心の動画が無い人（卒業したメンバーなど）は、最初から開いておく（押さないと何も見えない欄にしない）
    if (!guide.focusVideos.length) details.open = true;
    box.appendChild(details);
  }

  box.appendChild(
    el(
      "p",
      "member-center-note",
      `${memberOfficialVideoSummaryText(guide)}。押すと「MV・公式動画図鑑」のその曲のページを開きます（YouTube の公式チャンネルの動画）。センターは上の「センター曲」と同じ数え方（発売当時）です。`,
    ),
  );
  return box;
}

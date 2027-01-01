// 聖地巡礼モードの「地図」を担当するファイル（2026-12-03新設）。
//
// 地図は Leaflet（vendor/leaflet-1.9.4）＋ Leaflet.markercluster（vendor/leaflet.markercluster-1.5.3）と、
// OpenStreetMap の公共タイル（https://tile.openstreetmap.org）を使う。完全に無料・API キー不要。
// OpenStreetMap の公共タイルの利用規約（https://operations.osmfoundation.org/policies/tiles/）を守るため：
//   ・地図の画面を開いたときだけ、ライブラリとタイルを読み込む（アプリの起動時・ほかの画面では読み込まない）
//   ・クレジット（© OpenStreetMap contributors）を地図の右下にいつも出す
//   ・タイルを Service Worker に保存しない・まとめて先に取りに行かない（sw.js で tile.openstreetmap.org を素通しにしている）
//   ・ブラウザの普通のキャッシュ（タイルの返事に付いている決まり）はそのまま使う
//   ・アクセスが増えたときは、OSM_TILE_URL を別のタイルの提供元に変えられるよう1か所にまとめる（仕様書の「アクセス増加時の代替案」）
// 地図が読めない（通信がない・タイルが取れない）ときも、一覧・詳細は使える（呼び出し側が案内を出す）。
//
// 現在地は、本人が［現在地］を押したときだけ受け取って表示する（このファイルは位置を保存しない）。

export const LEAFLET_SCRIPT_URL = "vendor/leaflet-1.9.4/leaflet.js";
export const LEAFLET_CSS_URL = "vendor/leaflet-1.9.4/leaflet.css";
export const MARKERCLUSTER_SCRIPT_URL = "vendor/leaflet.markercluster-1.5.3/leaflet.markercluster.js";
export const MARKERCLUSTER_CSS_URLS = ["vendor/leaflet.markercluster-1.5.3/MarkerCluster.css", "vendor/leaflet.markercluster-1.5.3/MarkerCluster.Default.css"];
export const OSM_TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
export const OSM_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors';
// 日本全体が見える位置（スポットが1つも無いとき）
const JAPAN_CENTER = [36.2, 138.25];
const JAPAN_ZOOM = 5;

let loadPromise = null;

function loadStylesheet(href) {
  if (document.querySelector(`link[data-seichi-css="${href}"]`)) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    link.dataset.seichiCss = href;
    link.onload = () => resolve();
    link.onerror = () => reject(new Error(`読み込めませんでした：${href}`));
    document.head.appendChild(link);
  });
}

function loadScript(src) {
  const existing = document.querySelector(`script[data-seichi-script="${src}"]`);
  if (existing?.dataset.loaded === "true") return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = existing ?? document.createElement("script");
    script.src = src;
    script.async = false;
    script.dataset.seichiScript = src;
    script.onload = () => {
      script.dataset.loaded = "true";
      resolve();
    };
    script.onerror = () => {
      script.remove(); // 次に開いたとき、もう一度試せるように
      reject(new Error(`読み込めませんでした：${src}`));
    };
    if (!existing) document.head.appendChild(script);
  });
}

// Leaflet を読み込む（1回だけ。失敗したら次に呼ばれたときにもう一度試す）。戻り値は window.L
export function loadLeaflet() {
  if (window.L?.MarkerClusterGroup) return Promise.resolve(window.L);
  if (!loadPromise) {
    loadPromise = (async () => {
      await Promise.all([loadStylesheet(LEAFLET_CSS_URL), ...MARKERCLUSTER_CSS_URLS.map(loadStylesheet)]);
      await loadScript(LEAFLET_SCRIPT_URL);
      await loadScript(MARKERCLUSTER_SCRIPT_URL);
      if (!window.L?.MarkerClusterGroup) throw new Error("地図のライブラリを準備できませんでした");
      return window.L;
    })().catch((error) => {
      loadPromise = null;
      throw error;
    });
  }
  return loadPromise;
}

// ピンの見た目（画像ファイルを使わない。CSS で描く。css/seichi.css の .seichi-pin）
// 【v463 seichi11】role：何の場所か（upcoming・collab・venue・filming・visit）。ピンの中に1文字（予・コ・会・撮・訪）を出す（CSS の is-role-…）。
//   行きたい・行った（♥・✓）のピンは、その印を優先する（自分の記録の方が大事なため。種類はピンを押すと下に出る）
const PIN_ROLES = ["upcoming", "collab", "venue", "filming", "visit"];
function pinIcon(L, { state = "", number = null, status = "confirmed", role = "" } = {}) {
  const label = number === null ? "" : `<b>${number}</b>`;
  return L.divIcon({
    className: `seichi-pin-wrap${state ? ` is-${state}` : ""}${status === "fan-probable" ? " is-probable" : ""}${PIN_ROLES.includes(role) ? ` is-role-${role}` : ""}`,
    html: `<span class="seichi-pin">${label}</span>`,
    iconSize: [30, 38],
    iconAnchor: [15, 36],
  });
}

// container：地図を描く要素。options：{ onSelectSpot(spotId), onSelectCluster(spotIds)（【UX v2】数字のまとまりを押したとき）, onTileProblem(kind) }
// kind：tile-error（タイルが1枚も読めない）／tile-ok（読めた）
export function createSeichiMap(L, container, { onSelectSpot = () => {}, onSelectCluster = null, onTileProblem = () => {} } = {}) {
  // 【v437 海外・本人の指示 2026-12-05】地図は世界まで動かせる（いちばん引いて zoom 1。海外のピンまで指で動かして行ける。
  // zoom 2 だと、スマホの幅ではアメリカとヨーロッパのピンが一度に入らなかった）。
  // 日付変更線をまたいで動かしたときは、ピンのある元の世界へ戻す（worldCopyJump。太平洋を越えてアメリカへ行ってもピンが出る）
  const map = L.map(container, { zoomControl: true, attributionControl: true, worldCopyJump: true, minZoom: 1, maxZoom: 18, inertiaMaxSpeed: 1500 });
  map.setView(JAPAN_CENTER, JAPAN_ZOOM);
  // 【v437 海外】強くなぞったときの惰性（指を離したあとの滑り）で、日付変更線を何周もこえて「ピンの無い別の世界」まで行くことがある
  // （worldCopyJump はなぞっている間だけ戻す。WebKit で経度 -927 まで行き、地図が空に見えた）。動き終わったら、同じ場所の元の世界へ戻す。
  // 惰性の速さにも上限（inertiaMaxSpeed：Leaflet の初期値は上限なし）を付けて、ひとなぞりで何周も滑らないようにする
  map.on("moveend", () => {
    const center = map.getCenter();
    if (Math.abs(center.lng) > 180) map.setView(map.wrapLatLng(center), map.getZoom(), { animate: false });
  });
  const tiles = L.tileLayer(OSM_TILE_URL, { maxZoom: 19, attribution: OSM_ATTRIBUTION });
  let loadedTiles = 0;
  let failedTiles = 0;
  tiles.on("tileload", () => {
    loadedTiles += 1;
    if (loadedTiles === 1) onTileProblem("tile-ok");
  });
  tiles.on("tileerror", () => {
    failedTiles += 1;
    // 1枚も読めずに何枚も失敗したら「地図を表示できない」と伝える（たまの1枚の失敗では騒がない）
    if (loadedTiles === 0 && failedTiles >= 4) onTileProblem("tile-error");
  });
  tiles.addTo(map);

  const cluster = L.markerClusterGroup({
    showCoverageOnHover: false,
    spiderfyOnMaxZoom: true,
    maxClusterRadius: 48,
    // 大きく広げたら（zoom 16 以上）まとめない：選んだピンがまとまりの中に隠れないように
    disableClusteringAtZoom: 16,
    iconCreateFunction: (group) =>
      L.divIcon({ className: "seichi-cluster-wrap", html: `<span class="seichi-cluster">${group.getChildCount()}</span>`, iconSize: [40, 40] }),
  });
  map.addLayer(cluster);
  // 【2026-12-03 UX v2】まとまりを押したとき：地図は広がる（markercluster の初期の動き）。呼び出し側は、その中の場所を一覧で出す
  // （同じ位置に重なっていて、広げても押し分けられない場所も選べるように）
  // 【v437】押したまとまりの位置（center）も渡す：一覧を「押した所から近い順」に並べるため（現在地が無くても並べられる）
  if (typeof onSelectCluster === "function") {
    cluster.on("clusterclick", (event) => {
      const ids = event.layer.getAllChildMarkers().map((marker) => marker.seichiId).filter(Boolean);
      const point = event.layer.getLatLng?.();
      const center = point && Number.isFinite(point.lat) && Number.isFinite(point.lng) ? { lat: point.lat, lng: point.lng } : null;
      if (ids.length > 0) onSelectCluster(ids, center);
    });
  }
  const markers = new Map();
  let routeLayer = null;
  let userLayer = null;
  let selectedId = null;

  let spotsKey = "";
  // roleOf：【v463 seichi11】ピンの中の字の種類（js/seichiScreen.js pinRoleOf）。渡さなければ字なし（今までどおり）
  function setSpots(entries, { stateOf = () => "", roleOf = () => "" } = {}) {
    const located = entries.filter((entry) => entry.located);
    // 同じ場所・同じ状態なら作り直さない（作り直すと、動いている途中の地図の動きが古いピンを探して失敗するため）
    const key = located.map((entry) => `${entry.id}:${stateOf(entry.id)}:${entry.spot.status}:${roleOf(entry)}`).join("|");
    if (key === spotsKey) return;
    spotsKey = key;
    cluster.clearLayers();
    markers.clear();
    located
      .forEach((entry) => {
        const marker = L.marker([entry.spot.lat, entry.spot.lng], {
          icon: pinIcon(L, { state: entry.id === selectedId ? "selected" : stateOf(entry.id), status: entry.spot.status, role: roleOf(entry) }),
          title: entry.spot.name,
          alt: entry.spot.name,
          keyboard: true,
          riseOnHover: true,
        });
        marker.on("click", () => onSelectSpot(entry.id));
        marker.on("keypress", (event) => {
          if (event.originalEvent?.key === "Enter" || event.originalEvent?.key === " ") onSelectSpot(entry.id);
        });
        marker.seichiId = entry.id;
        marker.seichiState = stateOf(entry.id);
        marker.seichiStatus = entry.spot.status;
        marker.seichiRole = roleOf(entry);
        markers.set(entry.id, marker);
        cluster.addLayer(marker);
      });
  }

  // 選んだピンだけ色を変える
  function setSelected(spotId) {
    const previous = markers.get(selectedId);
    if (previous) previous.setIcon(pinIcon(L, { state: previous.seichiState, status: previous.seichiStatus, role: previous.seichiRole }));
    selectedId = spotId;
    const current = markers.get(spotId);
    if (current) current.setIcon(pinIcon(L, { state: "selected", status: current.seichiStatus, role: current.seichiRole }));
  }

  // 【v437 海外】決まった範囲 [[南, 西], [北, 東]] が入るように動かす（海外の国・地域の表の範囲。その国にピンが無くても動く）
  function fitToBounds(bounds, { maxZoom = 12 } = {}) {
    if (!Array.isArray(bounds)) return false;
    map.fitBounds(bounds, { padding: [24, 24], maxZoom });
    return true;
  }

  // 【v437 海外】海外の場所が1つも分からないときの広い範囲
  function setWideView(center, zoom) {
    map.setView(center, zoom);
  }

  // 表示しているピンが全部見えるように。animate: false は動きなしですぐ（【v437】開いたときの日本の表示。
  // WebKit では動きの始まりが次の描画まで遅れ、そのあいだに現在地へ動かしても、遅れて始まった動きで日本へ戻されたため）
  function fitToSpots(entries, { animate = true } = {}) {
    const points = entries.filter((entry) => entry.located).map((entry) => [entry.spot.lat, entry.spot.lng]);
    if (points.length === 0) map.setView(JAPAN_CENTER, JAPAN_ZOOM, { animate });
    else if (points.length === 1) map.setView(points[0], 14, { animate });
    else map.fitBounds(points, { padding: [32, 32], maxZoom: 14, animate });
  }

  // そのピンへ移る。zoom 16 ではまとまりを解く（disableClusteringAtZoom）ので、ピンが必ず見える。
  // （markercluster の zoomToShowLayer は、ピンを作り直すと古いピンを探して失敗することがあったので使わない）
  function focusSpot(spotId, zoom = 16) {
    const marker = markers.get(spotId);
    if (!marker) return false;
    setSelected(spotId);
    map.setView(marker.getLatLng(), Math.max(map.getZoom(), zoom), { animate: false });
    return true;
  }

  // 巡礼ルート：番号つきのピンと、順番どおりの線（道順ではない。経路は Google マップに任せる）
  function showRoute(entries) {
    clearRoute();
    const located = entries.map((entry, index) => ({ entry, number: index + 1 })).filter(({ entry }) => entry.located);
    routeLayer = L.layerGroup();
    const line = located.map(({ entry }) => [entry.spot.lat, entry.spot.lng]);
    if (line.length >= 2) L.polyline(line, { color: "#ff4f96", weight: 4, opacity: 0.75, dashArray: "8 8" }).addTo(routeLayer);
    located.forEach(({ entry, number }) => {
      const marker = L.marker([entry.spot.lat, entry.spot.lng], { icon: pinIcon(L, { state: "route", number, status: entry.spot.status }), title: `${number}. ${entry.spot.name}`, alt: `${number}. ${entry.spot.name}`, keyboard: true });
      marker.on("click", () => onSelectSpot(entry.id));
      marker.addTo(routeLayer);
    });
    routeLayer.addTo(map);
    if (line.length === 1) map.setView(line[0], 14);
    else if (line.length > 1) map.fitBounds(line, { padding: [32, 32], maxZoom: 15 });
  }

  function clearRoute() {
    if (routeLayer) {
      map.removeLayer(routeLayer);
      routeLayer = null;
    }
  }

  // 【v470 係G1】動きの途中に頼まれて、動きが終わるのを待っている「現在地へ動かす」（あとから別の位置を決めたら取り消す）
  let pendingCenter = null;

  // 現在地（誤差の円も出す）。保存しない。center：false なら印だけ（地図は動かさない）
  function showUserPosition(position, { center = true, zoom = 12 } = {}) {
    clearUserPosition();
    pendingCenter = null;
    if (!position) return;
    userLayer = L.layerGroup();
    L.circle([position.lat, position.lng], { radius: Math.min(position.accuracy ?? 0, 2000), color: "#3d8fe0", weight: 1, fillOpacity: 0.12 }).addTo(userLayer);
    L.circleMarker([position.lat, position.lng], { radius: 7, color: "#ffffff", weight: 2, fillColor: "#3d8fe0", fillOpacity: 1 }).addTo(userLayer);
    userLayer.addTo(map);
    if (!center) return;
    // 【v437】地図を開いた直後は、日本へ合わせる拡大縮小の動き（fitBounds）の途中のことがある。
    // Leaflet は動きの途中の setView を黙って無視するので、動きが終わってから現在地へ動かす（本人の指示「開いたときは現在地から」）
    const go = () => map.setView([position.lat, position.lng], Math.max(map.getZoom(), zoom), { animate: false });
    if (map._animatingZoom) {
      pendingCenter = go;
      map.once("zoomend", () => {
        if (pendingCenter !== go) return; // 待っている間に別の位置へ決めた（詳細から戻ったなど）
        pendingCenter = null;
        go();
      });
    } else go();
  }

  // 【v437】利用者が地図を指で動かした・拡大縮小した（プログラムの動きは数えない）。1回だけ呼ぶ。戻り値：やめる関数
  function onUserInteract(callback) {
    const events = ["pointerdown", "touchstart", "wheel", "keydown"];
    let done = false;
    const handler = () => {
      if (done) return;
      done = true;
      stop();
      callback();
    };
    const stop = () => events.forEach((name) => container.removeEventListener(name, handler, true));
    events.forEach((name) => container.addEventListener(name, handler, { capture: true, passive: true }));
    return stop;
  }

  function clearUserPosition() {
    if (userLayer) {
      map.removeLayer(userLayer);
      userLayer = null;
    }
  }

  // 【v475 seichi 本人の依頼 §3】地図の左上（拡大・縮小の［＋］［−］のすぐ下）に置く小さなボタン（「日本全体」など）。
  //   地図の外（上のボタンの行）に置くと、iPhone 15・Android では行が1段増えて地図が下がるので、地図の中の決まった場所にする。
  //   Leaflet の決まりの置き場所（topleft）に足すので、［＋］［−］と同じ列に縦に並ぶ（ピン・まとまり・右下のクレジットと重ならない）。
  //   押しても地図の指の操作（なぞる・拡大）にならないよう、押した・回した動きを地図へ伝えない。
  //   戻り値：ボタンの要素（テスト用）。Leaflet の Control が無い古いにせものの L では null
  function addCornerButton({ id, text, label, onClick } = {}) {
    if (typeof L.Control?.extend !== "function") return null;
    let button = null;
    const Corner = L.Control.extend({
      options: { position: "topleft" },
      onAdd() {
        const wrap = L.DomUtil.create("div", "leaflet-bar seichi-map-corner");
        button = L.DomUtil.create("button", "seichi-map-corner-button", wrap);
        button.type = "button";
        if (id) button.id = id;
        button.textContent = text ?? "";
        if (label) {
          button.setAttribute("aria-label", label);
          button.title = label;
        }
        L.DomEvent.disableClickPropagation(wrap);
        L.DomEvent.disableScrollPropagation(wrap);
        L.DomEvent.on(button, "click", (event) => {
          L.DomEvent.preventDefault(event);
          onClick?.();
        });
        return wrap;
      },
    });
    new Corner().addTo(map);
    return button;
  }

  // 【v475 seichi】日本の全体が見える位置へ（entries：国内の場所。そのピンが全部見える範囲。動きなし）。
  //   待っている「現在地へ動かす」は取り消す（押した直後に、遅れて届いた現在地へ戻されないように）
  function showJapanWide(entries) {
    pendingCenter = null;
    map.stop?.();
    fitToSpots(entries, { animate: false });
  }

  return {
    map,
    setSpots,
    setSelected,
    fitToSpots,
    fitToBounds,
    setWideView,
    addCornerButton,
    showJapanWide,
    onUserInteract,
    getZoom: () => map.getZoom(),
    // 【v470 係G1】決まった中心・ズームへ、動きなしですぐ（詳細から戻ったとき。動きの途中なら止めてから。待っている現在地へ動かすのは取り消す）
    setViewNow: (center, zoom) => {
      pendingCenter = null;
      map.stop?.();
      map.setView([center.lat, center.lng], zoom, { animate: false });
    },
    getCenter: () => map.getCenter(),
    focusSpot,
    showRoute,
    clearRoute,
    showUserPosition,
    clearUserPosition,
    // 画面に出したとき・大きさが変わったときに呼ぶ（隠れている間に作った地図の大きさを測り直す）
    refreshSize: () => map.invalidateSize(),
    tileStats: () => ({ loaded: loadedTiles, failed: failedTiles }),
    destroy: () => map.remove(),
  };
}

# 音楽番組出演の調査結果（tv-appearances/2017-2021・2022-2024・2025-2026.json）をまとめて、
# アプリのデータ js/data/tvAppearances.js を作る（2026-10-29新設、2026-10-30 再調査を反映）。
# 曲IDが songs.js に無いものは null にする（壊れたリンクを作らない）。
#
# 【2026-10-30 再調査（renewal stage6）】
# ・再調査の結果は tv-appearances/verification-2026-10-30/*.json（1件ごとに「出演」と「曲」の確度を分けて記録）。
# ・確度は「出演」と「曲」で分ける：
#     confidence      … 出演そのものの確度（確認済み／準確認／要確認）
#     songs           … 確認済み・準確認の曲だけ（画面に出す）。1曲ずつ confidence を持つ
#     unverifiedSongs … ファンの記録だけ・会場のセットリストだけ等の曲（データには残すが、普段は出さない）
# ・公開の方針：出演が 確認済み／準確認 → publish:true。要確認 → publish:false（データには残す）。
# ・放送の種類 broadcastType：original（初回放送）／rebroadcast（同じ内容の再放送）／digest（再編集・総集編・完全版・ハイライト）
# ・カバー／コラボは collabs に分け、kind（cover／collab／medley／joint）を付ける。songs には＝LOVE の持ち歌だけを入れる。
#
# 【2027-01-01 v474 data】2026-10-30 より後に足した回（v438・v463 は tvAppearances.js に直接足していた）を、
#   入力 tv-appearances/additions-after-2026-10-30.json（1件＝仕上がりの形の記録。addedIn＝足した版）にまとめ、ここから作るようにした。
#   これで「作り直すと v438・v463 の回が消える」ことが無くなる。新しい回はこの入力の末尾に足して、このファイルを流す。
#   曲の確度 songsConfidence と rebroadcastNote は、ほかの回と同じ決まりでここで計算する（入力に書いた値は使わない）。
# 【2027-01-02 v475 data】入力の直しは v475 data 係の道具 apply_v475_tv_sources.mjs で行った（放送後のレーベルの発表を出典に足す。道具は作業の記録の側にある）。
# 【2027-01-02 v475b data】
#   ・放送前の「披露します」の告知だけで、放送後の根拠（レーベルの発表・放送後の報道・番組公式の曲目）が見つからない曲は、
#     確認済みにしない。下の PLANNED_ONLY で unverifiedSongs に移し、note を「予定（…）」で始める（画面は「放送前の披露予定」と出す）。
#   ・officialLinks（任意）：番組公式の動画などの外部リンク。アプリの中では再生しない・YouTube のデータ（題・再生回数）は保存しない。
#     出典（sources）とは分ける（出典は「確かめた根拠」、officialLinks は「見に行ける公式の場所」）。入力に書いた回だけ出力に付く。
import json, pathlib, re
# 【2027-01-02 v475b data】置き場所をリポジトリの dev/tv-build/ に移した（公開サイトには載らない：deploy-pages.yml が公開の前に dev を消す）。
#   ROOT＝リポジトリの根（このファイルの2つ上）。入力は同じフォルダの tv-appearances/。出力は js/data/tvAppearances.js（改行は CRLF のまま。下の write_text）。
#   使い方（リポジトリの根で）：python -X utf8 dev/tv-build/build_tv.py
ROOT = pathlib.Path(__file__).resolve().parents[2]
SRC = ROOT / "dev/tv-build/tv-appearances"
VERIFY = SRC / "verification-2026-10-30"
OUT = ROOT / "js/data/tvAppearances.js"
song_ids = set(re.findall(r'^    id: "([^"]+)"', (ROOT / "js/data/songs.js").read_text(encoding="utf-8"), re.M))
LEVELS = ("確認済み", "準確認", "要確認")
SHOWN = ("確認済み", "準確認")

# ---- 再調査の結果を (ファイル名, 配列の位置) で引けるようにする ----
verified = {}
for name in ["tv-2017-2019.json", "tv-2020-2021.json"]:
    for item in json.loads((VERIFY / name).read_text(encoding="utf-8")):
        verified[(item["file"], item["index"])] = item
v2226 = json.loads((VERIFY / "tv-2022-2026.json").read_text(encoding="utf-8"))
for item in v2226["items"]:
    verified[(item["file"], item["index"])] = item

# ---- 手で決めた直し（再調査で分かったこと。理由はコメント） ----
PROGRAM_FIX = {
    ("2017-2021", 3): "FULL CHORUS〜音楽は、フルコーラス〜 #96",   # 番組公式アーカイブの回番号
    ("2017-2021", 11): "FULL CHORUS〜音楽は、フルコーラス〜 #113",
    ("2017-2021", 45): "めざましライブ 2021完全版",                 # 局の番組ページの正式名
    ("2025-2026", 60): "EIGHT-JAM FES 2026（独占放送）",            # 「特別版」の語は公式に無かった
}
STATION_FIX = {
    ("2017-2021", 17): "テレ朝チャンネル1（CS）",
    ("2025-2026", 31): "フジテレビ（関東ローカル）",
}
# 再調査で digest とされたが、実際は「そのイベント映像のテレビ初放送」なので original に戻すもの
BROADCAST_TYPE_FIX = {
    ("2017-2021", 18): "original",  # @JAM EXPO 2019「完全版」：先に放送されたテレビ版が見つからない
    ("2017-2021", 43): "original",  # TIF2021 VTR 4時間SP：DAY3 HOT STAGE のテレビ初放送
    ("2017-2021", 45): "original",  # めざましライブ 2021完全版：配信ライブのテレビ初放送
}
# 同じ内容の別放送（重複ではなく、放送日が違う別の記録）
SAME_CONTENT = {("2017-2021", 32): "2020-10-03"}
# 【v475b】放送前の告知だけで、放送後の根拠が見つからない曲（曲名 → 予定の note）。出典と確かめ方のメモもここで足す
PLANNED_ONLY = {
    ("2025-2026", 62): {  # 2026-10-19 CDTVライブ！ライブ！
        "songs": {"恋、はじめました。": "予定（＝LOVE 公式の出演告知・放送前）"},
        "note": "出演は ＝LOVE 公式の出演告知（放送前）と、放送後の番組公式「過去の放送」（出演アーティスト。曲名は書いていない）で確認。"
                "曲は放送前の告知・報道の「披露します」だけ。2027-01-02 に探し直しても、放送後の公式・レーベルの発表・報道は見つからない（予定のまま・要確認）。",
        "sources": [{"url": "https://www.tbs.co.jp/cdtv_livelive/archives/20261019.html", "type": "program",
                     "title": "TBS『CDTV ライブ! ライブ!』公式「2026年10月19日出演アーティスト」（過去の放送・曲名なし）"}],
    },
}
# 開けなくなった出典（404）は外す
DEAD_URLS = {"https://ototoy.jp/news/109203"}

# カバー／コラボの種類（題名で引く）。指定の無いものは「コラボ」
COLLAB_KIND = {
    "恋するフォーチュンクッキー": "cover",      # 2022-01-28 MUSIC BLOOD：AKB48 のカバー
    "ビートDEトーヒ": "cover",                 # ハマいくのカバー（佐々木・野口の2人）
    "恋のつぼみ": "cover",                     # 倖田來未のカバー
    "2025 新春かわいいメドレー": "medley",      # 各組が自分の曲を歌うリレー
    "気まぐれロマンティック（いきものがかり）": "medley",
    "トリプルデート": "joint",                 # イコノイジョイ（3グループ）合同曲
}

def norm(text):
    return re.sub(r"[\s「」『』\"“”！!？?・、。（）()]", "", str(text or ""))

def merge_sources(*lists):
    out, seen = [], set()
    for lst in lists:
        for s in lst or []:
            url = s.get("url")
            if not url or url in seen or url in DEAD_URLS:
                continue
            seen.add(url)
            out.append({"url": url, "type": s.get("type"), "title": s.get("title") or s.get("label")})
    return out

# 曲名 → 曲ID（再調査で足した曲に、アプリの曲IDを付けるため）
songs_text = (ROOT / "js/data/songs.js").read_text(encoding="utf-8")
TITLE_TO_ID = {norm(t): i for i, t in re.findall(r'^    id: "([^"]+)",(?:\n    (?!id:|title:)[^\n]*)*\n    title: "([^"]+)"', songs_text, re.M)}
# 調査データの中で曲IDが付いている曲名も使う（「「君と私の歌」」のような表記の違いを吸収）
for _name in ["2017-2021", "2022-2024", "2025-2026"]:
    for _e in json.loads((SRC / f"{_name}.json").read_text(encoding="utf-8")):
        for _s in _e.get("songs", []):
            if _s.get("songId") in song_ids:
                TITLE_TO_ID.setdefault(norm(_s["title"]), _s["songId"])

entries = []
for name in ["2017-2021", "2022-2024", "2025-2026"]:
    for index, e in enumerate(json.loads((SRC / f"{name}.json").read_text(encoding="utf-8"))):
        key = (name, index)
        v = verified.get(key)
        collab_titles = {norm(c.get("title")) for c in e.get("collabs", []) if isinstance(c, dict)}
        # ---- 曲：持ち歌だけ（曲IDが無く、カバー・コラボ欄にもある曲は collabs 側だけに残す） ----
        raw_songs = []
        for s in e.get("songs", []):
            sid = s.get("songId")
            if sid and sid not in song_ids:
                sid = None
            if not sid and norm(s["title"]) in collab_titles:
                continue
            raw_songs.append({"title": s["title"], "songId": sid, "note": s.get("note") or None})
        # 曲ごとの確度：再調査がある回はその結果、無い回は元の確度（確認済み＝公式・放送局・複数の報道）
        levels = {}
        if v:
            for vs in v.get("songs", []):
                levels[norm(vs["title"])] = (vs["level"], vs.get("sources", []))
        songs, unverified = [], []
        for s in raw_songs:
            level, _ = levels.get(norm(s["title"]), (None, []))
            if level is None:
                level = e["confidence"] if not v else "要確認"
            (songs if level in SHOWN else unverified).append({**s, "confidence": level})
        # 再調査で新しく見つかった曲（持ち歌のみ。カバーは collabs へ）
        known = {norm(s["title"]) for s in raw_songs}
        extra_collabs = []
        if v:
            cover_titles = {norm(c["title"]) for c in v.get("coverOrCollab", []) if c.get("kind") == "cover"}
            for vs in v.get("songs", []):
                t = norm(vs["title"])
                if t in known or t in collab_titles:
                    continue
                if t in cover_titles:
                    cc = next(c for c in v["coverOrCollab"] if norm(c["title"]) == t)
                    extra_collabs.append({"title": vs["title"], "with": cc.get("with"), "note": None, "kind": "cover", "confidence": vs["level"]})
                    continue
                item = {"title": vs["title"], "songId": TITLE_TO_ID.get(t), "note": None, "confidence": vs["level"]}
                (songs if vs["level"] in SHOWN else unverified).append(item)
        # ---- 【v475b】放送前の告知だけの曲は予定（要確認）へ ----
        plan = PLANNED_ONLY.get(key)
        if plan:
            moved = [s for s in songs if s["title"] in plan["songs"]]
            assert len(moved) == len(plan["songs"]), f"予定に移す曲が見つからない: {key}"
            songs = [s for s in songs if s["title"] not in plan["songs"]]
            unverified += [{**s, "note": plan["songs"][s["title"]], "confidence": "要確認"} for s in moved]
        # ---- カバー／コラボ ----
        collabs, unverified_collabs = [], []
        for c in e.get("collabs", []):
            if not isinstance(c, dict):
                continue
            kind = COLLAB_KIND.get(c.get("title"), "cover" if c.get("type") in ("cover", "cover_unit") else "collab")
            item = {"title": c.get("title"), "with": c.get("with"), "note": c.get("note") or None, "kind": kind}
            # 会場でのコラボ（放送されたか分からない）は表に出さない
            if c.get("type") == "collab_event":
                unverified_collabs.append({**item, "confidence": "要確認"})
            else:
                collabs.append({**item, "confidence": "確認済み" if e["confidence"] == "確認済み" else e["confidence"]})
        if v:
            v_collab_titles = {norm(x["title"]) for x in v.get("coverOrCollab", []) if "要確認" not in (x.get("with") or "")}
            for c in collabs:
                vc = next((x for x in v.get("songs", []) if norm(x["title"]) == norm(c["title"])), None)
                if vc:
                    c["confidence"] = vc["level"]
                elif norm(c["title"]) in v_collab_titles:
                    c["confidence"] = v["appearance"]["level"]
            # 再調査で見つかった、会場だけで確認できたコラボ（放送されたか未確認）
            for c in v.get("coverOrCollab", []):
                if c.get("kind") == "collab" and "要確認" in (c.get("with") or "") and norm(c["title"]) not in {norm(x["title"]) for x in unverified_collabs}:
                    unverified_collabs.append({"title": c["title"], "with": c["with"], "note": None, "kind": "collab", "confidence": "要確認"})
        collabs += [c for c in extra_collabs if c["confidence"] in SHOWN]
        unverified_collabs += [c for c in extra_collabs if c["confidence"] not in SHOWN]
        shown_collabs = [c for c in collabs if c["confidence"] in SHOWN]
        unverified_collabs += [c for c in collabs if c["confidence"] not in SHOWN]
        # ---- 出演の確度・放送の種類 ----
        confidence = v["appearance"]["level"] if v else e["confidence"]
        if confidence == "否定":
            raise SystemExit(f"出演が否定された回があります（手で確かめる）: {key}")
        program = PROGRAM_FIX.get(key, e["program"])
        if v and v.get("broadcastType"):
            btype = v["broadcastType"]
        else:
            btype = "rebroadcast" if "再放送" in e["program"] else "original"
        btype = BROADCAST_TYPE_FIX.get(key, btype)
        sources = merge_sources(e.get("sources", []), (v or {}).get("appearance", {}).get("sources", []),
                                *[vs.get("sources", []) for vs in (v or {}).get("songs", [])], (plan or {}).get("sources", []))
        shown_levels = [s["confidence"] for s in songs] + [c["confidence"] for c in shown_collabs]
        songs_conf = "未確認" if not shown_levels else ("準確認" if "準確認" in shown_levels else "確認済み")
        entries.append({
            "date": v.get("correctedDate") or e["date"] if v else e["date"],
            "program": program, "station": STATION_FIX.get(key, e.get("station")),
            "broadcastType": btype,
            "songs": songs, "unverifiedSongs": unverified,
            "collabs": shown_collabs, "unverifiedCollabs": unverified_collabs,
            "notes": e.get("notes") or None,
            "verificationNote": plan["note"] if plan else (v.get("note") if v else None),
            "confidence": confidence, "songsConfidence": songs_conf,
            "publish": confidence in SHOWN,
            "sameContentAs": SAME_CONTENT.get(key),
            "sources": sources,
            "_key": f"{name}#{index}",
        })

# ---- 【v474】2026-10-30 より後に足した回（仕上がりの形の入力。節目・曲の確度はこの記録の値・下の決まりで） ----
ADDITIONS = SRC / "additions-after-2026-10-30.json"
ADDED_IN = []
for index, a in enumerate(json.loads(ADDITIONS.read_text(encoding="utf-8"))):
    a = dict(a)
    ADDED_IN.append(a.pop("addedIn", None))
    for s in a.get("songs", []) + a.get("unverifiedSongs", []):
        if s.get("songId") and s["songId"] not in song_ids:
            raise SystemExit(f"曲IDが songs.js に無い: {a['date']} {s['songId']}")
    for c in a.get("collabs", []) + a.get("unverifiedCollabs", []):
        assert c.get("kind") in ("cover", "collab", "medley", "joint"), f"コラボの種類が決まった値でない: {a['date']}"
    assert a["confidence"] in LEVELS and a["broadcastType"] in ("original", "rebroadcast", "digest"), f"確度・放送の種類: {a['date']}"
    for link in a.get("officialLinks", []):
        assert link.get("url", "").startswith("https://") and link.get("label") and link.get("checkedDate"), f"officialLinks の形: {a['date']}"
    # 予定だけの曲（note が「予定」で始まる）は unverifiedSongs にだけ置く
    assert not any(str(s.get("note") or "").startswith("予定") for s in a["songs"]), f"予定の曲が songs にある: {a['date']}"
    shown = [s["confidence"] for s in a["songs"]] + [c["confidence"] for c in a["collabs"]]
    assert all(level in SHOWN for level in shown), f"songs・collabs には確認済み・準確認だけ: {a['date']}"
    a["songsConfidence"] = "未確認" if not shown else ("準確認" if "準確認" in shown else "確認済み")
    a["publish"] = a["confidence"] in SHOWN
    a["rebroadcastNote"] = "再放送" in (a.get("notes") or "")
    a["_key"] = f"additions#{index}"
    a["_added"] = True
    entries.append(a)

# ---- 節目（★）：「初出演」を書いた出典を確かめられた回だけ（2026-10-30 再調査） ----
MILESTONES = {
    ("2021-09-17", "MUSIC STATION"): ("Mステ初出演", "確認済み"),
    ("2021-12-31", "CDTV ライブ!ライブ! 年越しスペシャル!2021→2022"): ("CDTV初出演（年越しスペシャル）", "準確認"),
    ("2023-02-18", "Venue101"): ("Venue101初出演", "確認済み"),
    ("2025-09-06", "with MUSIC"): ("with MUSIC初出演", "確認済み"),
    ("2025-11-13", "ベストヒット歌謡祭2025"): ("ベストヒット歌謡祭 初出演", "確認済み"),
    ("2026-08-23", "인기가요（人気歌謡）"): ("SBS「人気歌謡」通常回に初出演", "確認済み"),
}
# 「初出演」と書いた出典が見つからなかったもの（★は付けず、メモだけ）
MILESTONE_CANDIDATES = {
    ("2022-10-29", "MUSIC FAIR"): "これより前の出演記録は見つかっていない（「初出演」と書いた公式・報道は未確認）",
}
first_sources = {(f["date"], f["program"]): f for f in v2226["firstClaims"]}
found = set()
for e in entries:
    if e.get("_added"):
        continue
    k = (e["date"], e["program"])
    m = MILESTONES.get(k)
    if m:
        found.add(k)
    e["milestone"] = m[0] if m else None
    e["milestoneConfidence"] = m[1] if m else None
    e["milestoneSources"] = merge_sources(first_sources.get(k, {}).get("sources", [])) if m else []
    e["milestoneCandidate"] = MILESTONE_CANDIDATES.get(k)
    notes = e.get("notes") or ""
    # テレビ初披露の印は、曲が確認できた回だけ
    e["tvPremiere"] = bool("初披露" in notes and "デビュー前" not in notes and e["songs"])
    e["rebroadcastNote"] = "再放送" in notes
assert found == set(MILESTONES), f"節目の回が見つからない: {set(MILESTONES) - found}"
entries.sort(key=lambda x: (x["date"], x["program"]))
keys = [(e["date"], e["program"]) for e in entries]
assert len(keys) == len(set(keys)), "同じ日・同じ番組が2件ある"
for e in entries:
    titles = [norm(s["title"]) for s in e["songs"]]
    assert len(titles) == len(set(titles)), f"同じ回に同じ曲が2回: {e['_key']}"
    del e["_key"]
    e.pop("_added", None)

ORDER = ["date", "program", "station", "broadcastType", "confidence", "publish", "songsConfidence", "songs", "unverifiedSongs",
         "collabs", "unverifiedCollabs", "notes", "verificationNote", "milestone", "milestoneConfidence", "milestoneSources",
         "milestoneCandidate", "tvPremiere", "rebroadcastNote", "sameContentAs", "sources"]
entries = [{**{k: e[k] for k in ORDER}, **({"officialLinks": e["officialLinks"]} if e.get("officialLinks") else {})} for e in entries]
OUT.write_text("\n".join([
    "// 自動生成ファイル（手で編集しない）。生成元：dev/tv-build/build_tv.py（入力は dev/tv-build/tv-appearances/。2027-01-02 v475b までは tools/feature-research/2026-10-29/history-pages/ にあった）",
    "// 【2026-10-29新設・本人の要望】「音楽番組出演・披露曲アーカイブ」のデータ。1件＝1回の放送（事実と出典URLだけ）。",
    "// 【2026-10-30 再調査】確度を「出演」（confidence）と「曲」（songs の各曲の confidence）に分けた。",
    "//   confidence：確認済み（番組公式・＝LOVE公式・放送局・複数の報道）／準確認（報道1件）／要確認（ファンの記録だけ）。",
    "//   publish：出演が要確認の回は false（データには残すが、普段は画面・全体検索に出さない）。",
    "//   songs：確認できた持ち歌だけ。unverifiedSongs：ファンの記録・会場のセットリストだけの曲（「要確認の記録も表示」のときだけ出す）。",
    "//   broadcastType：original（初回放送）／rebroadcast（再放送）／digest（再編集・総集編・完全版・ハイライト）。",
    "//   collabs：カバー・コラボ（kind：cover／collab／medley／joint。アプリの曲IDは付けない）。",
    "// 【2026-12-05 v438】2026-10-19 より後（〜2026-12-02）に放送された5回を、＝LOVE 公式の出演告知で確かめて足した（曲は告知の「披露します」の曲だけ。",
    "//   放送予定の回＝CDTV クリスマス 12/14・Mステ SUPER LIVE 12/25・紅白 12/31 は、放送前なので入れていない）。生成の道具で作り直すときは入力にも足すこと。",
    "// 【2026-12-24 v463 info11】放送が終わった 2026-12-12 Venue101・12-14／12-21 の CDTV ライブ！ライブ！の3回を、＝LOVE 公式の出演告知（NEWS・SCHEDULE）で確かめて足した",
    "//   （CDTV の2回は TBS の番組公式「過去の放送」の出演アーティストでも確認。曲は告知の「披露します」の曲だけ）。生成の道具で作り直すときは入力にも足すこと。",
    "// 【2027-01-01 v474 data】v438・v463 の8回を生成の道具の入力（additions-after-2026-10-30.json）に移し、放送が終わった 2026-12-25〜12-31 の6回を足した",
    "//   （Mステ SUPER LIVE・GIFT ダイジェスト・年間ミュージックアワード・レコード大賞・紅白・CDTV 年越し）。曲は「放送後の報道・番組公式で確かめた曲」だけを songs に、",
    "//   放送前に発表された予定だけの曲は unverifiedSongs（要確認）に入れた。12/29 の Venue101 の再放送は、12/12 の記録の notes に書いた（別の記録にしない）。",
    "// 【2027-01-02 v475 data】放送後のレーベルの発表（ソニー・ミュージックレーベルズの PR TIMES）で、11/28・12/12・12/14・12/21・12/25 の曲を「実際に歌った」と確かめ、出典に足した",
    "//   （それまでは放送前の「披露します」の告知だけだった回がある）。CDTV 年越し（12/31）の曲は、放送後の根拠が見つからないので要確認のまま。",
    "// 【2027-01-02 v475b data】12/12 より前の4回を探し直した：11/11 ベストヒット歌謡祭・11/27 Mステ はレーベルの発表（PR TIMES）、12/02 FNS 第1夜 は放送後の報道2件で",
    "//   実際に歌った曲を確かめ、出典に足した。10/19 CDTV は放送後の根拠が見つからないので、曲を「予定（放送前の告知）」として unverifiedSongs に移した（確定にしない）。",
    "//   紅白（12/31）に officialLinks（NHK 公式の YouTube の動画への外部リンク。埋め込めない動画なのでアプリの中では再生しない）を足した。",
    "// 全部の記録（要確認を含む）",
    "export const TV_APPEARANCE_RECORDS = " + json.dumps(entries, ensure_ascii=False, indent=2) + ";",
    "",
    "// 公開する記録（出演が 確認済み・準確認）。画面・全体検索・周年ヒストリーのリンクはこちらを使う",
    "export const TV_APPEARANCES = TV_APPEARANCE_RECORDS.filter((entry) => entry.publish);",
    ""]), encoding="utf-8")
import collections
print(len(entries), collections.Counter(e["confidence"] for e in entries), "公開", sum(e["publish"] for e in entries))
print("曲の確度", collections.Counter(e["songsConfidence"] for e in entries))
print("放送の種類", collections.Counter(e["broadcastType"] for e in entries))

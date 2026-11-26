#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Unified Web Viewer & Global Search Index Builder
Builds:
  - <musical>/index.html for all 10 musicals (using shared assets/viewer.css & assets/viewer.js)
  - assets/search-index.js (cross-musical 262-song full-text search index)
"""

import json
import os
import re

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def load_skeleton_musical(folder, skeleton_file, trans_count, song_count, has_act=True, has_chars=True):
    base = os.path.join(ROOT_DIR, folder, "data")
    with open(os.path.join(base, skeleton_file), "r", encoding="utf-8") as f:
        skeletons = json.load(f)

    all_trans = {}
    for p in range(1, trans_count + 1):
        p_path = os.path.join(base, f"trans_part{p}.json")
        if os.path.exists(p_path):
            with open(p_path, "r", encoding="utf-8") as pf:
                all_trans.update(json.load(pf))

    songs = []
    for i in range(1, song_count + 1):
        sid = str(i)
        s = skeletons[sid]
        t = all_trans.get(sid, {})
        trans_dict = t.get("translations", {})

        stanzas = []
        for st in s["stanzas"]:
            key = st["key"]
            orig = st["lines"]
            translated = trans_dict.get(key, [])
            if len(orig) != len(translated):
                raise ValueError(
                    f"[{folder}] Song #{i} stanza {key}: EN({len(orig)}) != KR({len(translated)})"
                )
            stanzas.append({
                "key": key,
                "speaker_kr": st["speaker_kr"],
                "speaker_en": st["speaker_en"],
                "lines_en": orig,
                "lines_kr": translated,
            })

        item = {
            "id": i,
            "title": s["title"],
            "title_kr": s["title_kr"],
            "synopsis": t.get("synopsis", ""),
            "notes": t.get("notes", []),
            "stanzas": stanzas,
        }
        if has_act:
            item["act"] = s["act"]
        if has_chars:
            item["characters_kr"] = s.get("characters_kr", [])
            item["characters_en"] = s.get("characters_en", [])
        songs.append(item)
    return songs


def load_json_musical(folder, json_file, expected_count):
    path = os.path.join(ROOT_DIR, folder, "data", json_file)
    with open(path, "r", encoding="utf-8") as f:
        songs = json.load(f)
    if len(songs) != expected_count:
        raise ValueError(f"[{folder}] Expected {expected_count} songs, got {len(songs)}")
    for s in songs:
        for idx, st in enumerate(s["stanzas"]):
            if len(st["lines_en"]) != len(st["lines_kr"]):
                raise ValueError(
                    f"[{folder}] Song #{s['id']} stanza #{idx+1}: EN({len(st['lines_en'])}) != KR({len(st['lines_kr'])})"
                )
    return songs


MUSICALS = [
    {
        "slug": "hamilton",
        "name": "HAMILTON",
        "nameKr": "해밀턴",
        "heading": "★ HAMILTON ★",
        "subtitle": "전 46곡 공식 원본 가사 · 영한 대역 & 힙합 라임 주석",
        "pageTitle": "뮤지컬 《해밀턴 (Hamilton)》 전 46곡 영한 대역 뷰어",
        "description": "린마누엘 미란다의 퓰리처상·토니상 11관왕 뮤지컬 해밀턴 전 46곡 영한 1:1 대역 및 사료·라임 해설 뷰어.",
        "themeColor": "#121214",
        "badgeColor": "#d4af37",
        "groupField": "act",
        "groupLabels": {1: "1막", 2: "2막"},
        "groupFullLabels": {1: "제1막 (Act I)", 2: "제2막 (Act II)"},
        "dualAccentPart": None,
        "queenColors": False,
        "notesTitle": "감상 포인트 및 힙합 라임·사료 주석",
        "synopsisLabel": "장면 및 역사적 배경",
        "loader": lambda: load_skeleton_musical("hamilton", "song_skeletons.json", 6, 46, True, True),
        "cssVars": {
            "--bg": "#111114",
            "--sidebar-bg": "#16161a",
            "--surface": "#1b1b21",
            "--surface-2": "#131317",
            "--text": "#eceef2",
            "--text-muted": "#9aa0ac",
            "--kr-text": "#a6d4fa",
            "--border": "#2d2d37",
            "--hover": "#24242d",
            "--accent": "#d4af37",
            "--accent-light": "#99740c",
            "--accent-soft": "rgba(212, 175, 55, 0.14)",
            "--accent-border": "rgba(212, 175, 55, 0.4)",
            "--accent-contrast": "#000000",
            "--accent-2": "#f5d77f",
            "--accent-2-light": "#876508",
            "--title-gradient": "linear-gradient(135deg, #f5d77f 0%, #d4af37 100%)",
        },
    },
    {
        "slug": "six",
        "name": "SIX: The Musical",
        "nameKr": "식스",
        "heading": "👑 SIX: THE MUSICAL",
        "subtitle": "전 11곡 팝 콘서트 영한 대역 & 튜더 역사 주석",
        "pageTitle": "뮤지컬 《식스 (SIX)》 전 11곡 영한 대역 콘서트 뷰어",
        "description": "헨리 8세의 여섯 왕비가 팝 디바로 환생하는 뮤지컬 식스(SIX) 전 11곡 영한 대역 및 튜더 역사 해설 뷰어.",
        "themeColor": "#0c0914",
        "badgeColor": "#ff1493",
        "groupField": None,
        "groupLabels": None,
        "groupFullLabels": None,
        "dualAccentPart": None,
        "queenColors": True,
        "notesTitle": "감상 포인트 · 팝 디바 모티브 & 튜더 역사 주석",
        "synopsisLabel": "무대 배경 및 왕비 서사",
        "loader": lambda: load_skeleton_musical("six", "six_skeletons.json", 2, 11, False, False),
        "cssVars": {
            "--bg": "#0c0914",
            "--sidebar-bg": "#120d1e",
            "--surface": "#181228",
            "--surface-2": "#0e0a18",
            "--text": "#f5f4f8",
            "--text-muted": "#a69fba",
            "--kr-text": "#9eeeff",
            "--border": "#2b2146",
            "--hover": "#231a3a",
            "--accent": "#ff2a9d",
            "--accent-light": "#c40d6f",
            "--accent-soft": "rgba(255, 42, 157, 0.15)",
            "--accent-border": "rgba(255, 42, 157, 0.42)",
            "--accent-contrast": "#ffffff",
            "--accent-2": "#ffd700",
            "--accent-2-light": "#a07a00",
            "--title-gradient": "linear-gradient(135deg, #ff2a9d 0%, #ffd700 55%, #38bdf8 100%)",
        },
    },
    {
        "slug": "back_to_the_future",
        "name": "BACK TO THE FUTURE",
        "nameKr": "백 투 더 퓨처",
        "heading": "⚡ BACK TO THE FUTURE",
        "subtitle": "전 26곡 시공간 블록버스터 영한 대역 & 80s 주석",
        "pageTitle": "뮤지컬 《백 투 더 퓨처 (Back to the Future)》 전 26곡 영한 대역 뷰어",
        "description": "올리비에상 최우수 신작 뮤지컬 백 투 더 퓨처 전 26곡 영한 1:1 대역 및 80년대 대중문화 해설 뷰어.",
        "themeColor": "#0b0c10",
        "badgeColor": "#ff7700",
        "groupField": "act",
        "groupLabels": {1: "1막", 2: "2막"},
        "groupFullLabels": {1: "제1막 (Act I · 1985 → 1955)", 2: "제2막 (Act II · Back to 1985)"},
        "dualAccentPart": None,
        "queenColors": False,
        "notesTitle": "감상 포인트 및 80s 팝 컬처 주석",
        "synopsisLabel": "장면 및 드라마적 배경",
        "loader": lambda: load_skeleton_musical("back_to_the_future", "bttf_skeletons.json", 2, 26, True, False),
        "cssVars": {
            "--bg": "#0b0c10",
            "--sidebar-bg": "#10121a",
            "--surface": "#151924",
            "--surface-2": "#0d0f16",
            "--text": "#eaf0f7",
            "--text-muted": "#8e99ad",
            "--kr-text": "#8be0ff",
            "--border": "#242a3b",
            "--hover": "#1d2332",
            "--accent": "#ff7a00",
            "--accent-light": "#c45100",
            "--accent-soft": "rgba(255, 122, 0, 0.15)",
            "--accent-border": "rgba(255, 122, 0, 0.42)",
            "--accent-contrast": "#000000",
            "--accent-2": "#00e5ff",
            "--accent-2-light": "#007c8f",
            "--title-gradient": "linear-gradient(135deg, #ff7a00 0%, #ffcc00 50%, #00e5ff 100%)",
        },
    },
    {
        "slug": "wicked",
        "name": "WICKED (2-Part Film)",
        "nameKr": "위키드",
        "heading": "🧙‍♀️ WICKED (위키드)",
        "subtitle": "영화 2부작 전 22곡 영한 대역 · 신곡 2곡 수록",
        "pageTitle": "영화 《위키드 (Wicked 2부작)》 전 22곡 영한 대역 뷰어",
        "description": "존 M. 추 감독, 신시아 에리보 & 아리아나 그란데 주연 영화 위키드 1부(2024) & 2부 포 굿(2025) 전 22곡 영한 대역 뷰어.",
        "themeColor": "#080d0b",
        "badgeColor": "#00ff87",
        "groupField": "part",
        "groupLabels": {1: "1부: 위키드", 2: "2부: 포 굿"},
        "groupFullLabels": {1: "제1부: 위키드 (Wicked, 2024)", 2: "제2부: 위키드: 포 굿 (Wicked: For Good, 2025)"},
        "dualAccentPart": 2,
        "queenColors": False,
        "notesTitle": "감상 포인트 및 영화판 연출 특징",
        "synopsisLabel": "영화적 배경 및 연출",
        "loader": lambda: load_json_musical("wicked", "wicked_songs.json", 22),
        "cssVars": {
            "--bg": "#080d0b",
            "--sidebar-bg": "#0c1511",
            "--surface": "#122019",
            "--surface-2": "#09110d",
            "--text": "#ebf5ef",
            "--text-muted": "#8ea79a",
            "--kr-text": "#a9dec0",
            "--border": "#1d3328",
            "--hover": "#162a20",
            "--accent": "#00e67a",
            "--accent-light": "#008245",
            "--accent-soft": "rgba(0, 230, 122, 0.14)",
            "--accent-border": "rgba(0, 230, 122, 0.38)",
            "--accent-contrast": "#000000",
            "--accent-2": "#ff69b4",
            "--accent-2-light": "#bd1d6d",
            "--accent-2-soft": "rgba(255, 105, 180, 0.15)",
            "--accent-2-border": "rgba(255, 105, 180, 0.4)",
            "--accent-2-contrast": "#000000",
            "--title-gradient": "linear-gradient(135deg, #00ff87 0%, #ff69b4 100%)",
        },
    },
    {
        "slug": "dear_evan_hansen",
        "name": "DEAR EVAN HANSEN",
        "nameKr": "디어 에반 핸슨",
        "heading": "👕 DEAR EVAN HANSEN",
        "subtitle": "토니상 6관왕 전 14곡 영한 대역 & 해설 뷰어",
        "pageTitle": "뮤지컬 《디어 에반 핸슨 (Dear Evan Hansen)》 전 14곡 영한 대역 뷰어",
        "description": "파섹 & 폴의 토니상 6관왕 뮤지컬 디어 에반 핸슨 전 14곡 영한 1:1 대역 및 드라마 해설 뷰어.",
        "themeColor": "#090e17",
        "badgeColor": "#00a8ff",
        "groupField": "act",
        "groupLabels": {1: "1막", 2: "2막"},
        "groupFullLabels": {1: "제1막 (Act I)", 2: "제2막 (Act II)"},
        "dualAccentPart": None,
        "queenColors": False,
        "notesTitle": "감상 포인트 및 심리·음악 주석",
        "synopsisLabel": "장면 및 드라마적 배경",
        "loader": lambda: load_json_musical("dear_evan_hansen", "deh_songs.json", 14),
        "cssVars": {
            "--bg": "#090e17",
            "--sidebar-bg": "#0d1523",
            "--surface": "#121d2f",
            "--surface-2": "#0a101b",
            "--text": "#e8effa",
            "--text-muted": "#889bb0",
            "--kr-text": "#9ec5f0",
            "--border": "#1f3047",
            "--hover": "#17253a",
            "--accent": "#00a8ff",
            "--accent-light": "#006eb3",
            "--accent-soft": "rgba(0, 168, 255, 0.14)",
            "--accent-border": "rgba(0, 168, 255, 0.4)",
            "--accent-contrast": "#000000",
            "--accent-2": "#00d2d3",
            "--accent-2-light": "#007d82",
            "--title-gradient": "linear-gradient(135deg, #00a8ff 0%, #00d2d3 100%)",
        },
    },
    {
        "slug": "heathers",
        "name": "HEATHERS: The Musical",
        "nameKr": "헤더스",
        "heading": "💄 HEATHERS",
        "subtitle": "하이틴 다크 코미디 록 뮤지컬 전 21곡 영한 대역",
        "pageTitle": "뮤지컬 《헤더스 (Heathers: The Musical)》 전 21곡 영한 대역 뷰어",
        "description": "웨스터버그 고교 다크 코미디 컬트 록 뮤지컬 헤더스(Heathers) 전 21곡 영한 대역 및 해설 뷰어.",
        "themeColor": "#10060b",
        "badgeColor": "#ff0055",
        "groupField": "act",
        "groupLabels": {1: "1막", 2: "2막"},
        "groupFullLabels": {1: "제1막 (Act I)", 2: "제2막 (Act II)"},
        "dualAccentPart": None,
        "queenColors": False,
        "notesTitle": "감상 포인트 및 하이틴 풍자 주석",
        "synopsisLabel": "장면 및 드라마적 배경",
        "loader": lambda: load_json_musical("heathers", "heathers_songs.json", 21),
        "cssVars": {
            "--bg": "#10060b",
            "--sidebar-bg": "#180a11",
            "--surface": "#220f1a",
            "--surface-2": "#13070d",
            "--text": "#fdebf2",
            "--text-muted": "#b0869b",
            "--kr-text": "#ffc1d6",
            "--border": "#3c192c",
            "--hover": "#2e1322",
            "--accent": "#ff1e6b",
            "--accent-light": "#c20045",
            "--accent-soft": "rgba(255, 30, 107, 0.16)",
            "--accent-border": "rgba(255, 30, 107, 0.42)",
            "--accent-contrast": "#ffffff",
            "--accent-2": "#feca57",
            "--accent-2-light": "#a87700",
            "--title-gradient": "linear-gradient(135deg, #ff1e6b 0%, #ff6b9d 55%, #feca57 100%)",
        },
    },
    {
        "slug": "in_the_heights",
        "name": "IN THE HEIGHTS",
        "nameKr": "인 더 하이츠",
        "heading": "☕ IN THE HEIGHTS",
        "subtitle": "린마누엘 미란다 라틴 힙합 전 23곡 영한 대역",
        "pageTitle": "뮤지컬 《인 더 하이츠 (In the Heights)》 전 23곡 영한 대역 뷰어",
        "description": "토니상 4관왕 린마누엘 미란다의 라틴 힙합 뮤지컬 인 더 하이츠 전 23곡 영한 대역 및 스페인어·문화 주석 뷰어.",
        "themeColor": "#110e08",
        "badgeColor": "#ffb800",
        "groupField": "act",
        "groupLabels": {1: "1막", 2: "2막"},
        "groupFullLabels": {1: "제1막 (Act I)", 2: "제2막 (Act II)"},
        "dualAccentPart": None,
        "queenColors": False,
        "notesTitle": "감상 포인트 및 라틴 음악·스페인어 주석",
        "synopsisLabel": "장면 및 바리오 배경",
        "loader": lambda: load_json_musical("in_the_heights", "ith_songs.json", 23),
        "cssVars": {
            "--bg": "#110e08",
            "--sidebar-bg": "#1a150d",
            "--surface": "#241d12",
            "--surface-2": "#141009",
            "--text": "#fef6ea",
            "--text-muted": "#baa688",
            "--kr-text": "#9eeae6",
            "--border": "#3f331e",
            "--hover": "#302617",
            "--accent": "#ffb800",
            "--accent-light": "#a87000",
            "--accent-soft": "rgba(255, 184, 0, 0.15)",
            "--accent-border": "rgba(255, 184, 0, 0.42)",
            "--accent-contrast": "#000000",
            "--accent-2": "#00cec9",
            "--accent-2-light": "#007c7a",
            "--title-gradient": "linear-gradient(135deg, #ffb800 0%, #ff7f50 55%, #00cec9 100%)",
        },
    },
    {
        "slug": "hadestown",
        "name": "HADESTOWN",
        "nameKr": "하데스타운",
        "heading": "🎺 HADESTOWN",
        "subtitle": "토니상 8관왕 아메리카나 포크·재즈 전 33곡 영한 대역",
        "pageTitle": "뮤지컬 《하데스타운 (Hadestown)》 전 33곡 영한 대역 뷰어",
        "description": "토니상 8관왕 아나이스 미첼의 신화적 걸작 뮤지컬 하데스타운 전 33곡 영한 대역 및 신화·음악 해설 뷰어.",
        "themeColor": "#0e0a07",
        "badgeColor": "#ff9f1a",
        "groupField": "act",
        "groupLabels": {1: "1막", 2: "2막"},
        "groupFullLabels": {1: "제1막 (Act I)", 2: "제2막 (Act II)"},
        "dualAccentPart": None,
        "queenColors": False,
        "notesTitle": "감상 포인트 및 그리스 신화·재즈 주석",
        "synopsisLabel": "장면 및 신화적 배경",
        "loader": lambda: load_json_musical("hadestown", "hadestown_songs.json", 33),
        "cssVars": {
            "--bg": "#0e0a07",
            "--sidebar-bg": "#16100c",
            "--surface": "#211712",
            "--surface-2": "#120c09",
            "--text": "#fcefE6",
            "--text-muted": "#bfa495",
            "--kr-text": "#ffd19c",
            "--border": "#3b281d",
            "--hover": "#2b1d15",
            "--accent": "#ff9f1a",
            "--accent-light": "#b55d00",
            "--accent-soft": "rgba(255, 159, 26, 0.15)",
            "--accent-border": "rgba(255, 159, 26, 0.42)",
            "--accent-contrast": "#000000",
            "--accent-2": "#e55039",
            "--accent-2-light": "#b32c19",
            "--title-gradient": "linear-gradient(135deg, #ff9f1a 0%, #e55039 100%)",
        },
    },
    {
        "slug": "rent",
        "name": "RENT",
        "nameKr": "렌트",
        "heading": "🎸 RENT",
        "subtitle": "퓰리처상 · 90년대 뉴욕 록 오페라 전 32곡 영한 대역",
        "pageTitle": "뮤지컬 《렌트 (RENT)》 전 32곡 영한 대역 뷰어",
        "description": "조나단 라슨의 퓰리처상·토니상 4관왕 록 뮤지컬 렌트(RENT) 전 32곡 영한 대역 및 보헤미안 문화 해설 뷰어.",
        "themeColor": "#100808",
        "badgeColor": "#eb2f06",
        "groupField": "act",
        "groupLabels": {1: "1막", 2: "2막"},
        "groupFullLabels": {1: "제1막 (Act I)", 2: "제2막 (Act II)"},
        "dualAccentPart": None,
        "queenColors": False,
        "notesTitle": "감상 포인트 및 90s 이스트 빌리지 주석",
        "synopsisLabel": "장면 및 드라마적 배경",
        "loader": lambda: load_json_musical("rent", "rent_songs.json", 32),
        "cssVars": {
            "--bg": "#100808",
            "--sidebar-bg": "#180d0d",
            "--surface": "#231313",
            "--surface-2": "#130909",
            "--text": "#fbeaea",
            "--text-muted": "#bc9b9b",
            "--kr-text": "#ffcf9e",
            "--border": "#3f1e1e",
            "--hover": "#2f1717",
            "--accent": "#ff4726",
            "--accent-light": "#c22404",
            "--accent-soft": "rgba(255, 71, 38, 0.16)",
            "--accent-border": "rgba(255, 71, 38, 0.42)",
            "--accent-contrast": "#ffffff",
            "--accent-2": "#f1c40f",
            "--accent-2-light": "#9e7b00",
            "--title-gradient": "linear-gradient(135deg, #ff4726 0%, #f1c40f 100%)",
        },
    },
    {
        "slug": "les_miserables",
        "name": "LES MISÉRABLES",
        "nameKr": "레 미제라블",
        "heading": "🇫🇷 LES MISÉRABLES",
        "subtitle": "세계 4대 뮤지컬 불멸의 대서사 전 34곡 영한 대역",
        "pageTitle": "뮤지컬 《레 미제라블 (Les Misérables)》 전 34곡 영한 대역 뷰어",
        "description": "빅토르 위고 원작, 웨스트엔드 최장기 공연 뮤지컬 레 미제라블 전 34곡 영한 대역 및 혁명 서사 해설 뷰어.",
        "themeColor": "#090b12",
        "badgeColor": "#4b7bec",
        "groupField": "act",
        "groupLabels": {1: "1막", 2: "2막"},
        "groupFullLabels": {1: "제1막 (Act I)", 2: "제2막 (Act II)"},
        "dualAccentPart": None,
        "queenColors": False,
        "notesTitle": "감상 포인트 및 음악·역사 주석",
        "synopsisLabel": "장면 및 역사적 배경",
        "loader": lambda: load_json_musical("les_miserables", "lesmis_songs.json", 34),
        "cssVars": {
            "--bg": "#090b12",
            "--sidebar-bg": "#0f131f",
            "--surface": "#161b2c",
            "--surface-2": "#0b0e17",
            "--text": "#eef2f8",
            "--text-muted": "#8e9bb0",
            "--kr-text": "#a6c8ff",
            "--border": "#252e45",
            "--hover": "#1d2438",
            "--accent": "#4b7bec",
            "--accent-light": "#244eb0",
            "--accent-soft": "rgba(75, 123, 236, 0.16)",
            "--accent-border": "rgba(75, 123, 236, 0.44)",
            "--accent-contrast": "#ffffff",
            "--accent-2": "#eb3b5a",
            "--accent-2-light": "#b51d38",
            "--title-gradient": "linear-gradient(135deg, #5d8ef7 0%, #fed330 55%, #eb3b5a 100%)",
        },
    },
]


def safe_json_for_script(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")


def is_noise_line(en_line):
    return bool(re.match(r"^Last Update:", (en_line or "").strip(), re.I))


def build_viewer_html(cfg, songs):
    css_lines = "\n".join(f"      {k}: {v};" for k, v in cfg["cssVars"].items())
    viewer_config = {
        "slug": cfg["slug"],
        "name": cfg["name"],
        "nameKr": cfg["nameKr"],
        "heading": cfg["heading"],
        "subtitle": cfg["subtitle"],
        "groupField": cfg["groupField"],
        "groupLabels": cfg["groupLabels"],
        "groupFullLabels": cfg["groupFullLabels"],
        "dualAccentPart": cfg["dualAccentPart"],
        "queenColors": cfg["queenColors"],
        "notesTitle": cfg["notesTitle"],
        "synopsisLabel": cfg["synopsisLabel"],
    }

    return f"""<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{cfg['pageTitle']}</title>
  <meta name="description" content="{cfg['description']}">
  <meta property="og:title" content="{cfg['pageTitle']}">
  <meta property="og:description" content="{cfg['description']}">
  <meta property="og:type" content="website">
  <meta name="theme-color" content="{cfg['themeColor']}">
  <link rel="icon" type="image/svg+xml" href="../assets/favicon.svg">
  <link rel="stylesheet" href="../assets/viewer.css">
  <style>
    :root {{
{css_lines}
    }}
  </style>
  <script>
    (function(){{try{{var t=localStorage.getItem('ml_theme');if(t==='light')document.documentElement.setAttribute('data-theme','light');}}catch(e){{}}}})();
  </script>
</head>
<body>
  <noscript>
    <p style="padding:24px;text-align:center;">이 인터랙티브 뷰어를 이용하려면 JavaScript를 활성화해 주세요.</p>
  </noscript>
  <script>
    window.VIEWER_CONFIG = {safe_json_for_script(viewer_config)};
    window.songsData = {safe_json_for_script(songs)};
  </script>
  <script src="../assets/viewer.js"></script>
</body>
</html>
"""


def main():
    search_entries = []
    total_songs = 0
    total_clean_lines = 0

    for cfg in MUSICALS:
        songs = cfg["loader"]()
        out_path = os.path.join(ROOT_DIR, cfg["slug"], "index.html")
        html = build_viewer_html(cfg, songs)
        with open(out_path, "w", encoding="utf-8") as f:
            f.write(html)

        m_clean_lines = 0
        for s in songs:
            en_lines = []
            kr_lines = []
            speakers = []
            seen_sp = set()
            for st in s.get("stanzas", []):
                sp_kr = st.get("speaker_kr", "")
                sp_en = st.get("speaker_en", "")
                if sp_kr and sp_kr not in seen_sp:
                    seen_sp.add(sp_kr)
                    speakers.append(sp_kr)
                if sp_en and sp_en not in seen_sp:
                    seen_sp.add(sp_en)
                    speakers.append(sp_en)
                for en, kr in zip(st.get("lines_en", []), st.get("lines_kr", [])):
                    if is_noise_line(en):
                        continue
                    en_lines.append(en)
                    kr_lines.append(kr)

            m_clean_lines += len(en_lines)
            chars = list(dict.fromkeys((s.get("characters_kr") or []) + (s.get("characters_en") or []) + speakers))

            grp_label = ""
            if cfg["groupField"] and cfg["groupLabels"]:
                gv = s.get(cfg["groupField"])
                grp_label = cfg["groupLabels"].get(gv, "")

            search_entries.append({
                "m": cfg["slug"],
                "mn": cfg["name"],
                "mk": cfg["nameKr"],
                "c": cfg["badgeColor"],
                "id": s["id"],
                "t": s["title"],
                "tk": s["title_kr"],
                "g": grp_label,
                "ch": " ".join(chars),
                "en": en_lines,
                "kr": kr_lines,
            })

        total_songs += len(songs)
        total_clean_lines += m_clean_lines
        print(f"Built {cfg['slug']:20s}/index.html | {len(songs):2d} songs | {m_clean_lines:4d} clean lines | {len(html)//1024:3d} KB")

    # Write shared global search index for root portal (works on both HTTPS and file://)
    assets_dir = os.path.join(ROOT_DIR, "assets")
    os.makedirs(assets_dir, exist_ok=True)
    idx_path = os.path.join(assets_dir, "search-index.js")
    with open(idx_path, "w", encoding="utf-8") as f:
        f.write("// Auto-generated by scripts/build_all_web.py\n")
        f.write("window.GLOBAL_SEARCH_INDEX = ")
        f.write(safe_json_for_script(search_entries))
        f.write(";\n")
    idx_kb = os.path.getsize(idx_path) // 1024
    print(f"\nGenerated assets/search-index.js | {total_songs} songs | {total_clean_lines} clean lyric lines | {idx_kb} KB")


if __name__ == "__main__":
    main()

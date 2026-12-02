#!/usr/bin/env python3
"""由 index.html 產生 house.html（訪客專用的獨立登入頁）。
改了 index.html（含 ?v= 版本戳）之後執行：python3 scripts/sync-house.py
house.html 與 index.html 放在同一層，所以所有相對路徑（js/ css/ img/ data/）都不用改。"""
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
s = (root / "index.html").read_text(encoding="utf-8")

def sub(pat, repl, flags=0, count=1):
    global s
    s, n = re.subn(pat, repl, s, count=count, flags=flags)
    assert n >= 1, pat

sub(r'<link rel="manifest" href="manifest.webmanifest">', '<link rel="manifest" href="house.webmanifest">')
sub(r'<meta name="apple-mobile-web-app-title" content="[^"]*">', '<meta name="apple-mobile-web-app-title" content="House">')
sub(r'<meta name="theme-color" content="#[0-9a-fA-F]+">', '<meta name="theme-color" content="#17324f">', count=2)
sub(r'<title>[^<]*</title>', '<title>House 中山區龍江路</title>')
sub(r'<body class="locked">', '<body class="locked gate-house house-only">')
sub(r'\s*<div class="gate-mode".*?</div>', '', flags=re.S)                      # 沒有 Admin / Guest 切換
sub(r'<h1>David\'s Side Business</h1>', '<h1>House 中山區龍江路</h1>')
sub(r'(<script src="js/app\.js)', '<script>window.HOUSE_ONLY = true;</script>\n  \\1')
# house.html 的背景音樂（首頁與藝廊兩個音源都指到它）：聖誕節（2026-12-02）改成 Michael Bublé〈It's Beginning to Look a Lot Like Christmas〉
# 官方 MV 0bhsXykXxfg，播不了就換官方音訊版 QJ5DOWPGxwg（同一首）。之前是 f5wCZ0-3Eos —— 註解原本寫 Lemon，其實是 JANNABI〈Summer〉
sub(r'(<script src="data/projects\.js[^"]*"></script>)', '\\1\n  <script>window.SITE.homeMusicYouTube = window.SITE.galleryMusicYouTube = ["0bhsXykXxfg", "QJ5DOWPGxwg"];</script>')
s = s.replace('<!doctype html>', '<!doctype html>\n<!-- 自動產生自 index.html（scripts/sync-house.py），請不要直接改這個檔 -->', 1)
(root / "house.html").write_text(s, encoding="utf-8")
print("house.html written")

#!/usr/bin/env python3
"""Build public game information pages and the Google sitemap."""
from html import escape
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://solormenezes.github.io/Rod-Space/"

# Slug, title, game URL, cover, summary, play details.
GAMES = [
    ("vaelwyn-mini", "Vaelwyn Mini", "vaelwyn-mini/index.html", "vaelwyn-mini-cover.jpg",
     "Explore Hollowmere in a 3D fantasy adventure with spells and survival.",
     "Enter Hollowmere, explore the landscape and cast spells as you survive the night."),
    ("small-magic", "Small Magic", "small-magic/index.html", "small-magic-cover.jpg",
     "Cast spells and face a rival in a 3D magic game with optional camera controls.",
     "Use hand tracking to cast spells or choose keyboard and mouse controls. Explore the meadow and take on a rival."),
    ("pulse-kit", "Pulse Kit", "pulse-kit/index.html", "pulse-kit-cover.jpg",
     "Play a virtual drum kit and practise beats with your camera or keyboard.",
     "Use your hands with the camera or keys 1–5 to hit the drums. Try the beat challenge to practise timing."),
    ("game-yard", "Game Yard", "tennis/lobby.html", "tennis-cover.webp",
     "Play camera tennis and Beat Saber style rhythm challenges in Game Yard.",
     "Choose a tennis or rhythm challenge in the lobby. Camera play lets you move to interact with the game."),
    ("tokyo-drift", "Tokyo Drift", "3d_drift_racer.html", "3d-drift-bayside-cover.webp",
     "Drive and drift through Tokyo inspired streets in a 3D browser racing game.",
     "Explore the driving areas, customise your car in the garage and use nitro to build speed."),
    ("cape-fighter", "Cape Fighter", "cape-fighter/public/index.html", "cape-fighter-gameplay-cover.jpg",
     "Fly and battle in Cape Fighter, with solo and online multiplayer modes.",
     "Choose a solo or multiplayer session and take to the skies in this flying combat game."),
    ("orbit-boss", "Orbit Boss", "orbit-boss.html", "orbit-boss-gameplay.jpg",
     "Dodge attacks and fight bosses in an arcade space combat game.",
     "Choose a boss and difficulty, move around incoming attacks and strike when you find an opening."),
    ("web-weavers", "Web Weavers", "web_weavers.html", "web-weavers-gameplay-cover-v2.jpg",
     "Swing through a city in a 3D web traversal game.",
     "Use web swinging to move through the city. This game is designed for keyboard and mouse on a computer."),
    ("planet-architect", "Planet Architect", "planet_architect.html", "planet-architect-cover.jpg",
     "Build and shape your own world in a creative planet building game.",
     "Explore the building tools and design a planet of your own. A computer with a keyboard and mouse is recommended."),
    ("relic-rush", "Relic Rush", "relic_rush.html", "relic-rush-cover.jpg",
     "Survive and collect relics in the action game Relic Rush.",
     "Explore the arena, collect relics and fight to stay alive as the challenge progresses."),
]

def build():
    links = []
    urls = [BASE]
    for slug, title, target, cover, summary, details in GAMES:
        if not (ROOT / target).is_file() or not (ROOT / "assets/game-art" / cover).is_file():
            raise FileNotFoundError(f"Missing game or cover for {slug}")
        folder = ROOT / "games" / slug
        folder.mkdir(parents=True, exist_ok=True)
        canonical = BASE + f"games/{slug}/"
        urls.append(canonical)
        links.append(f'<li><a href="games/{slug}/index.html">{escape(title)}</a></li>')
        html = f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{escape(title)} | Rod Space</title>
  <meta name="description" content="{escape(summary)}">
  <link rel="canonical" href="{canonical}">
  <style>
    body{{margin:0;background:#0d1117;color:#e5edf8;font:17px/1.6 system-ui,sans-serif}}
    main{{max-width:760px;margin:auto;padding:32px 20px 64px}}
    a{{color:#93c5fd}} img{{width:100%;height:auto;border-radius:12px}}
    .play{{display:inline-block;background:#2563eb;color:white;padding:10px 22px;border-radius:8px;text-decoration:none;font-weight:650}}
  </style>
</head>
<body>
<main>
  <nav><a href="../../index.html">Rod Space</a></nav>
  <h1>{escape(title)}</h1>
  <p>{escape(summary)}</p>
  <img src="../../assets/game-art/{cover}" alt="{escape(title)} game cover">
  <p><a class="play" href="../../{target}">Play {escape(title)}</a></p>
  <h2>About the game</h2>
  <p>{escape(details)}</p>
  <p><a href="../../index.html">Explore more Rod Space games</a></p>
</main>
</body>
</html>
"""
        (folder / "index.html").write_text(html, encoding="utf-8")
    sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n'
    sitemap += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    sitemap += "".join(f"  <url><loc>{escape(url)}</loc></url>\n" for url in urls)
    sitemap += "</urlset>\n"
    (ROOT / "sitemap.xml").write_text(sitemap, encoding="utf-8")
    index = ROOT / "index.html"
    content = index.read_text(encoding="utf-8")
    start = "<!-- search-game-links:start -->"
    end = "<!-- search-game-links:end -->"
    block = start + '\n<section aria-label="Game guides" class="mx-auto my-8 max-w-5xl rounded-xl border border-slate-800 bg-[#161b22] p-5">\n'
    block += '<h2 class="mb-3 text-lg font-bold text-white">Explore Rod Space games</h2>\n<ul class="flex flex-wrap gap-3 text-sm text-blue-300">\n' + "\n".join(links)
    block += "\n</ul>\n</section>\n" + end
    if start in content:
        before, rest = content.split(start, 1)
        _, after = rest.split(end, 1)
        content = before + block + after
    else:
        content = content.replace("</main>", block + "\n    </main>", 1)
    index.write_text(content, encoding="utf-8")

if __name__ == "__main__":
    build()

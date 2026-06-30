#!/usr/bin/env python3
"""Download skill icons from PoE2DB CDN into assets/icons/."""

import json
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SKILLS_PATH = ROOT / "data" / "skills.json"
ICONS_DIR = ROOT / "assets" / "icons"
REFERER = "https://poe2db.tw/"


def main() -> None:
    with SKILLS_PATH.open(encoding="utf-8") as handle:
        skills = json.load(handle)

    urls = sorted({skill["iconUrl"] for skill in skills if skill.get("iconUrl")})
    ICONS_DIR.mkdir(parents=True, exist_ok=True)

    ok = 0
    failed = []

    for url in urls:
        filename = url.rsplit("/", 1)[-1]
        dest = ICONS_DIR / filename
        if dest.exists():
            ok += 1
            continue

        request = urllib.request.Request(url, headers={"Referer": REFERER, "User-Agent": "poe2-skill-randomizer/1.0"})
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                dest.write_bytes(response.read())
            ok += 1
            print(f"saved {filename}")
        except Exception as error:
            failed.append((url, str(error)))
            print(f"failed {filename}: {error}")

    print(f"\n{ok}/{len(urls)} icons ready in {ICONS_DIR}")
    if failed:
        print(f"{len(failed)} downloads failed")
        for url, error in failed[:10]:
            print(f"  {url}: {error}")


if __name__ == "__main__":
    main()

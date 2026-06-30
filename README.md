# Try Another Skill — PoE2 Randomizer

A completely client-side Path of Exile 2 random skill picker for theorycrafting inspiration.

## What it does

- Loads **407 unique skills** from static JSON.
- Lets the player filter by skill tags and required weapon type.
- Hides special/item-granted skills by default.
- Shows up to 10 random matching skills on a presentation wheel.
- Can pick directly from the entire matching pool.
- Provides no build, gear, support-gem, passive-tree, or synergy advice.

## Run locally

Because the site loads JSON with `fetch`, browsers normally block it when `index.html` is opened directly from disk.

From this directory, run:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

## Publish on GitHub Pages

1. Create a new GitHub repository, for example `poe2-skill-randomizer`.
2. Upload all files from this directory to the repository root.
3. Commit the files to the `main` branch.
4. Open **Settings → Pages**.
5. Under **Build and deployment**, choose **Deploy from a branch**.
6. Select branch **main**, folder **/(root)**, and save.
7. GitHub will publish the project at `https://YOUR-USERNAME.github.io/poe2-skill-randomizer/`.

## Data notes

- Skill names, tags, icons and source links were manually compiled from a supplied PoE2DB page export.
- Weapon requirements are stored independently of skill tags.
- The dataset includes a `weaponMapping` field (`curated`, `inferred`, `broad`, `form`, or `none`). This makes uncertain mappings visible and easy to audit rather than pretending every automatic mapping is authoritative.
- Before treating the dataset as production-complete, verify all `inferred` and `broad` mappings against the individual skill pages on PoE2DB.

## Credits and disclaimer

This product isn't affiliated with or endorsed by Grinding Gear Games in any way.

Path of Exile 2, related terminology, and bundled skill icons are &copy; Grinding Gear Games. Icons are used for identification and fan reference only; we claim no ownership of game assets. Skill data was manually compiled with reference to PoE2DB. This is an unofficial fan project for personal, non-commercial use only.


## Filter behaviour

Tag and weapon chips cycle through neutral, included, and excluded states. Included tags use AND matching. Included weapons use OR matching. Changing or clearing filters does not automatically rebuild the currently displayed wheel; Spin creates a fresh 10-entry wheel before selecting a result.

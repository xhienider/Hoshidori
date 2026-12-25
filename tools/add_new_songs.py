"""
add_new_songs.py

Extracts and integrates newly-released songs into data/music.json and
data/note_density/, given a new datamine snapshot and the matching .sus
chart files.

PREREQUISITES (not bundled with this repo - large external deps):
  - The `holodori-scores` package must be importable (pip install from
    https://github.com/.../holodori-scores, or add its `src/` to PYTHONPATH).
    Provides .sus parsing (load_sus, _timeline) - do NOT hand-parse .sus files,
    the format's BPM/time-signature handling is nontrivial and this package
    is the same source of truth the game's own scoring is built from.
  - sus_nps_analyzer.py (sibling file in this tools/ folder) - the
    notes-per-second / totalChartWeight pipeline, reused as-is from note-
    density generation for every existing song in this project.

USAGE:
    python add_new_songs.py \
        --old-datamine /path/to/old/holodori-db-eng-diff-main \
        --new-datamine /path/to/new/holodori-db-eng-diff-main \
        --sus-dir /path/to/new/song/sus/files \
        --music-json ../data/music.json \
        --note-density-dir ../data/note_density

This only ADDS songs whose id is present in the new datamine's Music.json
but absent from the old one (or absent from music.json, whichever check
you point --music-json at) - it never modifies or removes existing entries.

BACKFILL MODE (no charts or holodori-scores needed):
    python add_new_songs.py --new-datamine /path/to/holodori-db-eng-diff-main \
        --music-json ../data/music.json --backfill-category
fills in `musicCategory` ("original" | "cover", from Music.json categoryType) on existing entries
that don't have it yet. Added 2026-12-01 for the song picker's Original / Cover filters; new songs
get the field automatically.

CHART SCORE COEFFICIENT (game client 1.3.0, added 2026-12-01):
    python add_new_songs.py --new-datamine /path/to/holodori-db-eng-diff-main \
        --music-json ../data/music.json --sync-score-coefficients
re-syncs `scoreCoefficientPermyriad` ({easy, normal, hard, expert}, from MusicDifficultyChart.json
scoreCoefficientPermyriadMultiply) on EVERY existing entry: written only when some difficulty is not
10000, removed when all are 10000 again. Run it on every new dump - the game can retune old charts.
The engine multiplies each note by K = value / 10000 at the end of the per-note chain, before the
ceil (js/unitEngine.js computeScoreTimeline). New songs get the field automatically.

WHAT THIS DOES NOT DO: fetch/verify the .sus chart files themselves - you
need EVERY difficulty's .sus file (easy/normal/hard/expert) for each new
song already downloaded into --sus-dir, named chart_{songId}_{difficulty}.sus
(matching the convention the base game's asset filenames use).

HOW feverSeconds IS DERIVED (confirmed 2026-09, matched bit-exact against
known values for an existing song): the game's "0B" SUS channel encodes
5 `HolodoriSkill` markers (slot=1..5), one per special-skill activation
window in the song. This is a SEPARATE mechanic from the single fever
start/end window the holodori-scores package already parses natively -
don't confuse the two. Confirmed difficulty-independent (same beats
across easy/hard variants of the same song), so any one difficulty's
chart suffices.
"""

from __future__ import annotations

import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

# --- external deps -----------------------------------------------------
# Only the chart steps need these; --backfill-category / --sync-score-coefficients run without them.
try:
    from holodori.scores import load_sus
    from holodori.scores.metadata import _timeline

    sys.path.insert(0, str(Path(__file__).parent))
    from sus_nps_analyzer import analyze_sus, compute_total_chart_weight, header_full_combo_count  # noqa: E402
    from sus_nps_analyzer import load_sus  # noqa: E402,F811 - format-4 aware wrapper
    CHART_DEPS_ERROR = None
except ImportError as e:  # reported when a chart step is actually needed
    CHART_DEPS_ERROR = e


def require_chart_deps():
    if CHART_DEPS_ERROR is not None:
        print("ERROR: holodori-scores package not importable. See module docstring.", file=sys.stderr)
        raise CHART_DEPS_ERROR


def chart_score_coefficients(new_datamine: Path) -> dict:
    """{musicId: {difficulty: permyriad}} from MusicDifficultyChart.json (client 1.3.0+)."""
    out: dict = {}
    for row in load_json(new_datamine / "MusicDifficultyChart.json"):
        d = row["data"]
        if "scoreCoefficientPermyriadMultiply" not in d:
            continue
        diff = d["difficultyType"].split("_")[-1].lower()
        out.setdefault(d["musicId"], {})[diff] = int(d["scoreCoefficientPermyriadMultiply"])
    return out


def apply_score_coefficient(entry: dict, coefs: dict) -> bool:
    """Sets / removes entry['scoreCoefficientPermyriad'] (only kept when some difficulty != 10000).
    Returns True if the entry changed."""
    per_diff = coefs.get(entry["id"]) or {}
    want = {d: per_diff[d] for d in DIFFICULTIES if d in per_diff}
    keep = want if any(v != 10000 for v in want.values()) else None
    if keep == entry.get("scoreCoefficientPermyriad"):
        return False
    if keep is None:
        entry.pop("scoreCoefficientPermyriad", None)
    else:
        entry["scoreCoefficientPermyriad"] = keep
    return True


def music_category(m: dict) -> str:
    """Music.json categoryType -> "original" | "cover" ("main 14": 180 originals, 65 covers)."""
    return m["categoryType"].split("_")[-1].lower()

TYPE_CODE_MAP = {
    "tap": "T",
    "flick": "F",
    "long_start": "LS",
    "long_end": "LE",
    "long_flick_end": "LFE",
    "long_relay": "LR",
    "long_continuation": "LC",
}
DIFFICULTIES = ["easy", "normal", "hard", "expert"]


def load_json(path: str | Path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def find_new_song_ids(old_datamine: Path, new_datamine: Path) -> list[str]:
    old_music = load_json(old_datamine / "Music.json")
    new_music = load_json(new_datamine / "Music.json")
    old_ids = {x["data"]["id"] for x in old_music}
    return [x["data"]["id"] for x in new_music if x["data"]["id"] not in old_ids]


def get_skill_window_seconds(sus_path: Path) -> list[float]:
    """The 5 special-skill activation-window timestamps, from the SUS
    file's HolodoriSkill markers (see module docstring)."""
    score, bar_lengths = load_sus(sus_path)
    timeline = _timeline(score, bar_lengths)
    skills = sorted((n for n in score.notes if type(n).__name__ == "HolodoriSkill"), key=lambda n: n.slot)
    return [round(timeline.time(s.beat), 2) for s in skills]


def build_note_density(sus_paths_by_difficulty: dict[str, Path]) -> dict:
    out = {}
    for diff, path in sus_paths_by_difficulty.items():
        result = analyze_sus(path)
        total_weight = compute_total_chart_weight(path)
        # Safety check (added 2026-12-26): parsed notes must equal the chart header's
        # #FULL_COMBO_NOTE_COUNT, or the parser has dropped notes (see sus_nps_analyzer's
        # format-4 note). Fail loudly rather than write a short note chart.
        expected = header_full_combo_count(path)
        if expected is not None and result["total_notes"] != expected:
            raise SystemExit(f"{path.name}: parsed {result['total_notes']} notes but the header says {expected} - not writing note density")
        per_second = []
        last_second = max(result["notes_per_second"].keys()) if result["notes_per_second"] else -1
        for sec in range(last_second + 1):
            total = result["notes_per_second"].get(sec, 0)
            if total == 0:
                per_second.append([0])
            else:
                type_counts = result["by_type_per_second"].get(sec, {})
                mapped: dict[str, int] = {}
                for k, v in type_counts.items():
                    # holodori-scores >=? emits critical-hit note types as a
                    # "critical_" prefix on the base type (e.g. "critical_tap"),
                    # NOT the "X!" suffix convention the rest of this project's
                    # data (and unitEngine.js's strippedTypeCode()) expects -
                    # confirmed 2026-09 by diffing a fresh extraction against
                    # the existing note_density corpus, which uses "T!"/"F!"/etc.
                    # exclusively and never "critical_" anywhere. Fold it back
                    # into that convention here so downstream code doesn't need
                    # to know about the newer package's naming.
                    is_critical = k.startswith("critical_")
                    base = k[len("critical_"):] if is_critical else k
                    code = TYPE_CODE_MAP.get(base, base)
                    if is_critical:
                        code += "!"
                    mapped[code] = mapped.get(code, 0) + v
                per_second.append([total, mapped])
        out[diff] = {"perSecond": per_second, "totalChartWeight": total_weight}
    return out


def build_music_entry(song_id: str, new_datamine: Path, sus_dir: Path) -> dict:
    music = load_json(new_datamine / "Music.json")
    by_id = {x["data"]["id"]: x["data"] for x in music}
    m = by_id[song_id]

    lang = load_json(new_datamine / "LangMusic_Eng.json")
    lang_by_id = {x["data"]["id"]: x["data"].get("text") for x in lang}
    title = lang_by_id.get(m["titleLangId"])

    diff_table = load_json(new_datamine / "MusicDifficulty.json")
    difficulty_levels = {}
    for x in diff_table:
        dd = x["data"]
        if dd["musicId"] == song_id:
            difficulty_levels[dd["difficultyType"].split("_")[-1].lower()] = dd["difficultyLevel"]

    release_date = datetime.fromtimestamp(int(m["startTime"]) / 1000, tz=timezone.utc).strftime("%Y-%m-%d")
    release_type = m["releaseType"].split("_")[-1].capitalize()

    expert_sus = sus_dir / f"chart_{song_id}_expert.sus"
    fever_seconds = get_skill_window_seconds(expert_sus)

    entry = {
        "id": song_id,
        "title": title,
        "playingSeconds": m["playingSeconds"],
        "feverSeconds": fever_seconds,
        "characterIds": m.get("characterIds") or [],  # absent on ALL-type songs; existing entries use []
        "releaseDate": release_date,
        "releaseType": release_type,
        "unlockCost": None,  # not yet mapped from raw data - matches existing entries' common case
        "mvUrl": m.get("mvUrl"),
        "difficultyLevels": difficulty_levels,
        "liveScoreCoefficientPermil": m["liveScoreCoefficientPermil"],
        # Yellow-board Score Bonus matches on this (see unitEngine.js) - was
        # previously omitted here and had to be hand-added (caught 2026-09 on m0525).
        "musicSingerType": m["musicSingerType"].split("_")[-1].lower(),
        # Original / Cover filters in the song picker (added 2026-12-01).
        "musicCategory": music_category(m),
    }
    apply_score_coefficient(entry, chart_score_coefficients(new_datamine))
    return entry


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--old-datamine", type=Path)
    p.add_argument("--new-datamine", type=Path, required=True)
    p.add_argument("--sus-dir", type=Path, help="Dir containing chart_{songId}_{difficulty}.sus for every new song")
    p.add_argument("--music-json", type=Path, required=True)
    p.add_argument("--note-density-dir", type=Path)
    p.add_argument("--dry-run", action="store_true", help="Print what would change without writing files")
    p.add_argument("--backfill-category", action="store_true", help="Only fill in musicCategory on existing entries (see docstring)")
    p.add_argument("--sync-score-coefficients", action="store_true", help="Only re-sync scoreCoefficientPermyriad on every entry (see docstring)")
    args = p.parse_args()

    if args.sync_score_coefficients:
        coefs = chart_score_coefficients(args.new_datamine)
        music = load_json(args.music_json)
        changed = [e["id"] for e in music if apply_score_coefficient(e, coefs)]
        with_k = [f"{e['id']} {e['scoreCoefficientPermyriad']}" for e in music if "scoreCoefficientPermyriad" in e]
        print(f"scoreCoefficientPermyriad changed on {len(changed)} song(s): {changed}")
        print(f"songs with a coefficient other than 10000 ({len(with_k)}):")
        for line in with_k:
            print("  " + line)
        if not args.dry_run and changed:
            with open(args.music_json, "w", encoding="utf-8") as f:
                json.dump(music, f, ensure_ascii=False)
        return

    if args.backfill_category:
        by_id = {x["data"]["id"]: x["data"] for x in load_json(args.new_datamine / "Music.json")}
        music = load_json(args.music_json)
        filled = missing = 0
        for entry in music:
            if "musicCategory" in entry:
                continue
            if entry["id"] not in by_id:
                missing += 1
                print(f"  {entry['id']} not in the datamine - left without musicCategory")
                continue
            entry["musicCategory"] = music_category(by_id[entry["id"]])
            filled += 1
        print(f"musicCategory filled on {filled} song(s); {missing} not found.")
        if not args.dry_run and filled:
            with open(args.music_json, "w", encoding="utf-8") as f:
                json.dump(music, f, ensure_ascii=False)
        return

    if not (args.old_datamine and args.sus_dir and args.note_density_dir):
        p.error("--old-datamine, --sus-dir and --note-density-dir are required unless --backfill-category / --sync-score-coefficients")
    require_chart_deps()

    new_song_ids = find_new_song_ids(args.old_datamine, args.new_datamine)
    if not new_song_ids:
        print("No new songs found.")
        return
    print(f"Found {len(new_song_ids)} new song(s): {new_song_ids}")

    music = load_json(args.music_json)
    existing_ids = {m["id"] for m in music}
    added_entries = []

    for song_id in new_song_ids:
        if song_id in existing_ids:
            print(f"  {song_id} already in {args.music_json.name}, skipping")
            continue

        entry = build_music_entry(song_id, args.new_datamine, args.sus_dir)
        added_entries.append(entry)
        print(f"  {song_id} -> {entry['title']} | fever: {entry['feverSeconds']}")

        sus_paths = {d: args.sus_dir / f"chart_{song_id}_{d}.sus" for d in DIFFICULTIES}
        missing = [d for d, path in sus_paths.items() if not path.exists()]
        if missing:
            print(f"    WARNING: missing .sus files for difficulties {missing} - skipping note-density for {song_id}")
            continue
        density = build_note_density(sus_paths)
        density_path = args.note_density_dir / f"{song_id}.json"
        if not args.dry_run:
            with open(density_path, "w", encoding="utf-8") as f:
                json.dump(density, f)
        print(f"    wrote note-density -> {density_path}")

    if not args.dry_run and added_entries:
        music.extend(added_entries)
        with open(args.music_json, "w", encoding="utf-8") as f:
            json.dump(music, f, ensure_ascii=False)
        print(f"Updated {args.music_json} - now {len(music)} songs total.")
    elif args.dry_run:
        print("(dry run - no files written)")


if __name__ == "__main__":
    main()

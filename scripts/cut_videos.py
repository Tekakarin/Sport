#!/usr/bin/env python3
"""
Découpe précise des extraits vidéo PPL + Abdos avec FFmpeg.
Usage :
  python scripts/cut_videos.py
  python scripts/cut_videos.py --source-dir raw_videos --out-dir videos/ppl
  python scripts/cut_videos.py --map path/to/source_map.json
"""

from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

# Table exacte des coupes vidéo (modifiable facilement pour ajuster un timecode)
# end=None coupe jusqu'à la fin réelle de la vidéo source (détectée via ffprobe).
CLIPS: list[dict[str, str | None]] = [
    # --- Séance 1 : PUSH ---
    {"out": "push_floor_flyes.mp4", "src": "1000062843.mp4", "start": "00:00.0", "end": "00:02.8"},
    {"out": "push_hex_press_alt.mp4", "src": "1000062843.mp4", "start": "00:09.0", "end": "00:16.0"},
    {"out": "push_floor_press_alt.mp4", "src": "1000062840.mp4", "start": "00:03.0", "end": "00:07.8"},
    {"out": "push_shoulder_press.mp4", "src": "1000062840.mp4", "start": "00:17.0", "end": "00:25.8"},
    {"out": "push_lateral_raises.mp4", "src": "1000062844.mp4", "start": "00:06.0", "end": "00:09.2"},
    {"out": "push_overhead_triceps.mp4", "src": "1000062840.mp4", "start": "00:08.0", "end": "00:16.8"},
    # --- Séance 2 : PULL ---
    {"out": "pull_row_wide.mp4", "src": "1000062841.mp4", "start": "00:03.0", "end": "00:07.8"},
    {"out": "pull_row_close.mp4", "src": "1000062845.mp4", "start": "00:08.0", "end": "00:16.8"},
    {"out": "pull_rear_delt_fly.mp4", "src": "1000062841.mp4", "start": "00:08.0", "end": "00:16.8"},
    {"out": "pull_upright_row.mp4", "src": "1000062849.mp4", "start": "00:08.8", "end": "00:11.4"},
    {"out": "pull_bicep_curl.mp4", "src": "1000062841.mp4", "start": "00:35.0", "end": "00:43.8"},
    {"out": "pull_hammer_curl.mp4", "src": "1000062841.mp4", "start": "00:44.0", "end": "00:52.8"},
    {"out": "pull_reverse_curl.mp4", "src": "1000062841.mp4", "start": "00:53.0", "end": None},
    # --- Séance 3 : LEGS ---
    {"out": "legs_squat_ref_goblet.mp4", "src": "1000062840.mp4", "start": "00:44.0", "end": "00:52.8"},
    {"out": "legs_squat_ref_sumo.mp4", "src": "1000062848.mp4", "start": "00:09.6", "end": "00:14.2"},
    {"out": "legs_rdl_ref.mp4", "src": "1000062841.mp4", "start": "00:26.0", "end": "00:34.8"},
    {"out": "legs_rdl_angle_guide.mp4", "src": "1000062848.mp4", "start": "00:14.8", "end": "00:19.8"},
    {"out": "legs_glute_bridge_ref.mp4", "src": "1000062847.mp4", "start": "00:11.6", "end": "00:16.1"},
    {"out": "legs_calf_raise_ref.mp4", "src": "1000062847.mp4", "start": "00:07.8", "end": "00:11.2"},
    # --- Finisher Abdos ---
    {"out": "abs_toe_touch.mp4", "src": "1000062842.mp4", "start": "00:00.0", "end": "00:02.9"},
    {"out": "abs_middle_crunch.mp4", "src": "1000062842.mp4", "start": "00:03.0", "end": "00:05.9"},
    {"out": "abs_obliques.mp4", "src": "1000062842.mp4", "start": "00:06.0", "end": "00:08.9"},
    {"out": "abs_knee_tucks.mp4", "src": "1000062842.mp4", "start": "00:09.0", "end": "00:15.4"},
]


def parse_ts(ts: str) -> float:
    parts = ts.split(":")
    if len(parts) == 2:
        return int(parts[0]) * 60 + float(parts[1])
    if len(parts) == 3:
        return int(parts[0]) * 3600 + int(parts[1]) * 60 + float(parts[2])
    return float(ts)


def probe_video(path: Path) -> dict[str, float | int]:
    cmd = [
        "ffprobe",
        "-v",
        "error",
        "-select_streams",
        "v:0",
        "-show_entries",
        "stream=width,height",
        "-show_entries",
        "format=duration,size",
        "-of",
        "json",
        str(path),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=True)
    data = json.loads(res.stdout)
    stream = (data.get("streams") or [{}])[0]
    fmt = data.get("format") or {}
    return {
        "duration": float(fmt.get("duration", 0.0)),
        "size": int(fmt.get("size", 0)),
        "width": int(stream.get("width", 0)),
        "height": int(stream.get("height", 0)),
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Découpe les clips PPL + Abdos avec FFmpeg.")
    parser.add_argument("--source-dir", type=Path, default=ROOT / "raw_videos", help="Dossier des vidéos sources")
    parser.add_argument("--out-dir", type=Path, default=ROOT / "videos" / "ppl", help="Dossier de sortie des clips")
    parser.add_argument("--map", type=Path, default=None, help="JSON optionnel { '1000062840.mp4': '/chemin/reel.mp4' }")
    parser.add_argument("--only", nargs="*", default=None, help="Filtrer certains fichiers de sortie")
    args = parser.parse_args()

    if not shutil.which("ffmpeg") or not shutil.which("ffprobe"):
        print("ERREUR: ffmpeg et/ou ffprobe introuvable dans le PATH.", file=sys.stderr)
        return 1

    src_map: dict[str, Path] = {}
    if args.map:
        raw_map = json.loads(args.map.read_text(encoding="utf-8"))
        for k, v in raw_map.items():
            src_map[k] = Path(v)

    args.out_dir.mkdir(parents=True, exist_ok=True)
    only_set = set(args.only) if args.only else None

    results: list[dict] = []
    total_bytes = 0
    errors = 0

    for clip in CLIPS:
        out_name = str(clip["out"])
        if only_set and out_name not in only_set:
            continue

        src_name = str(clip["src"])
        src_path = src_map.get(src_name, args.source_dir / src_name)
        if not src_path.exists():
            print(f"MANQUANT: {src_name} ({src_path})", file=sys.stderr)
            errors += 1
            continue

        src_info = probe_video(src_path)
        start_s = str(clip["start"])
        end_s = clip["end"]
        expected_end = parse_ts(end_s) if end_s else float(src_info["duration"])
        expected_dur = max(0.0, expected_end - parse_ts(start_s))

        out_path = args.out_dir / out_name
        cmd = [
            "ffmpeg",
            "-hide_banner",
            "-loglevel",
            "error",
            "-y",
            "-i",
            str(src_path),
            "-ss",
            start_s,
        ]
        if end_s is not None:
            cmd.extend(["-to", str(end_s)])
        cmd.extend([
            "-an",
            "-vf",
            "scale='min(720,iw)':-2",
            "-c:v",
            "libx264",
            "-preset",
            "fast",
            "-crf",
            "26",
            "-pix_fmt",
            "yuv420p",
            "-movflags",
            "+faststart",
            str(out_path),
        ])

        subprocess.run(cmd, check=True)
        out_info = probe_video(out_path)
        size_kb = out_info["size"] / 1024
        total_bytes += int(out_info["size"])
        status = "OK"
        if out_info["duration"] < 0.5 or out_info["size"] < 10_000:
            status = "WARN_EMPTY"
        elif abs(float(out_info["duration"]) - expected_dur) > 0.25:
            status = "WARN_DUR"

        end_label = end_s if end_s is not None else f"{src_info['duration']:.2f}s"
        results.append({
            "out": out_name,
            "src": src_name,
            "range": f"{start_s} -> {end_label}",
            "expected": expected_dur,
            "actual": float(out_info["duration"]),
            "res": f"{out_info['width']}x{out_info['height']}",
            "size_kb": size_kb,
            "status": status,
        })
        print(
            f"[{status}] {out_name:28s} | {src_name} | {start_s}-{end_s or 'FIN':>7s} | "
            f"{out_info['duration']:5.2f}s (att {expected_dur:5.2f}s) | {out_info['width']}x{out_info['height']} | {size_kb:6.1f} Ko"
        )

    print("-" * 108)
    print(f"Clips générés : {len(results)} | Erreurs : {errors} | Poids total : {total_bytes / (1024 * 1024):.2f} Mo")
    return 1 if errors else 0


if __name__ == "__main__":
    raise SystemExit(main())

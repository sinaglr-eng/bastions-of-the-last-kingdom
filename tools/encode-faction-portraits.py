"""Produce pixel-identical runtime WebPs alongside the approved source cutouts."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1] / "public/assets/ui/faction-reference-portraits-v061"


def encode(source):
    target = source.with_suffix(".webp")
    with Image.open(source) as image:
        rgba = image.convert("RGBA")
        options = {"icc_profile": image.info["icc_profile"]} if image.info.get("icc_profile") else {}
        rgba.save(target, format="WEBP", lossless=True, method=6, exact=True, **options)
        with Image.open(target) as packed:
            if rgba.tobytes() != packed.convert("RGBA").tobytes():
                raise ValueError(f"Runtime pixels changed: {source}")
    return source.stat().st_size - target.stat().st_size


if __name__ == "__main__":
    sources = sorted(ROOT.glob("*/*.png"))
    if not sources:
        raise SystemExit("No source portraits found")
    with ThreadPoolExecutor(max_workers=6) as workers:
        saved = sum(workers.map(encode, sources))
    print(f"Verified {len(sources)} lossless portraits, saved {saved:,} bytes")

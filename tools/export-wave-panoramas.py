"""Export the fifty approved-reference campaign illustrations for the battle guide."""
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
ORIGINALS = ROOT / "output/design/battle-field-guide-enemies/field-panoramas"
DESTINATION = ROOT / "public/assets/ui/battle-field-guide/enemies"
SIZE = (1536, 512)


def main():
    portraits = [ORIGINALS / f"host_{wave:02d}.png" for wave in range(1, 51)]
    for portrait in portraits:
        if not portrait.is_file() or not portrait.with_suffix(".txt").is_file():
            raise FileNotFoundError(f"Missing original illustration or recorded prompt for {portrait.stem}")

    DESTINATION.mkdir(parents=True, exist_ok=True)
    for portrait in portraits:
        with Image.open(portrait) as source:
            banner = ImageOps.fit(source.convert("RGB"), SIZE, method=Image.Resampling.LANCZOS, centering=(0.72, 0.5))
        destination = DESTINATION / f"{portrait.stem}.webp"
        pending = destination.with_suffix(".tmp")
        banner.save(pending, "WEBP", quality=64, method=6)
        pending.replace(destination)
        print(f"{portrait.stem}: {source.width} x {source.height} -> {SIZE[0]} x {SIZE[1]}")


if __name__ == "__main__":
    main()

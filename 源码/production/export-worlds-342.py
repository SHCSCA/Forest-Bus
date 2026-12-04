"""Export the approved v3.4.2 world plates, illustrated cels and registration.

Run with Python and Pillow. The source of the second-stage cels is the approved
artwork itself. Its per-landmark silhouettes are traced in 1376 x 768 source
coordinates. The initial cels and zero-build plates are independent paintings.
"""
import hashlib
import json
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageOps, ImageStat


SOURCE = Path(__file__).resolve().parents[1]
MASTER = SOURCE / "production" / "masters" / "v342"
WEB = SOURCE / "assets" / "worlds"
NATIVE = SOURCE / "production" / "wechat-art" / "assets" / "worlds"
WORLD = (2240, 1260)
PREVIEW = (480, 270)
RESAMPLE = Image.Resampling.LANCZOS
REFERENCE = (1376, 768)
SCALE = WORLD[1] / REFERENCE[1]
LEFT_TRIM = (REFERENCE[0] * SCALE - WORLD[0]) / 2


def world_point(x, y):
    return [round(x * SCALE - LEFT_TRIM), round(y * SCALE)]


def export_plate(image, key):
    for name, size, quality in ((key + "-base", WORLD, 73), (key + "-preview", PREVIEW, 76)):
        output = ImageOps.fit(image.convert("RGB"), size, RESAMPLE)
        output.save(WEB / (name + ".webp"), quality=quality + 2, method=6)
        output.save(NATIVE / (name + ".jpg"), quality=quality, optimize=True, progressive=True)


def export_finished_plate(image, name):
    # Preserve the coordinates of the hand-painted wind chimes and the coffee table.
    image = image.convert("RGB")
    image.save(WEB / (name + "-finished.webp"), quality=89, method=6)
    image.save(NATIVE / (name + "-finished.jpg"), quality=76, optimize=True, progressive=True)


def export_cel(image, key):
    alpha = image.getchannel("A").getextrema()
    if alpha[0] != 0 or alpha[1] < 240:
        raise ValueError(f"{key} has an invalid alpha extent: {alpha}")
    image.save(WEB / "slots" / (key + ".webp"), quality=89, method=6)
    # A reserved transparency palette keeps the small cel silhouettes smooth.
    indexed = image.quantize(colors=128, method=Image.Quantize.FASTOCTREE)
    indexed.save(NATIVE / "slots" / (key + ".png"), optimize=True)


def finished_cel(finished, base, outline):
    points = [tuple(map(int, pair.split(","))) for pair in outline.split()]
    # 3x supersampling preserves the irregular curved roof and vegetation lines.
    mask = Image.new("L", (finished.width * 3, finished.height * 3))
    ImageDraw.Draw(mask).polygon([(x * 3, y * 3) for x, y in points], fill=255)
    mask = mask.resize(finished.size, RESAMPLE)
    # Measure the surroundings in both registered paintings, then tint only the edge.
    binary = mask.point(lambda value: 255 if value >= 128 else 0)
    outer = ImageChops.subtract(binary.filter(ImageFilter.MaxFilter(21)), binary)
    inner = binary.filter(ImageFilter.MinFilter(37))
    edge = ImageChops.subtract(binary, inner).filter(ImageFilter.GaussianBlur(5))
    before, after = ImageStat.Stat(finished, outer).mean, ImageStat.Stat(base, outer).mean
    delta = [max(-45, min(45, round(b - a))) for a, b in zip(before, after)]
    tinted = Image.merge("RGB", [band.point(lambda value, d=d: value + d)
                                 for band, d in zip(finished.split(), delta)])
    aligned = Image.composite(tinted, finished, edge)
    mask = mask.filter(ImageFilter.GaussianBlur(2.4))
    box = mask.getbbox()
    sprite = aligned.crop(box).convert("RGBA")
    sprite.putalpha(mask.crop(box))
    sprite = sprite.resize((round(sprite.width * SCALE), round(sprite.height * SCALE)), RESAMPLE)
    return sprite, world_point(box[0], box[1])


def initial_cel(sheet, crop, registration):
    patch = sheet.crop(crop)
    alpha = patch.getchannel("A")
    box = alpha.point(lambda value: 255 if value > 12 else 0).getbbox()
    if box is None:
        raise ValueError(f"Empty initial cel at {crop}")
    box = (max(0, box[0] - 2), max(0, box[1] - 2),
           min(patch.width, box[2] + 2), min(patch.height, box[3] + 2))
    patch = patch.crop(box)
    x_center, bottom, display_width = registration
    width = round(display_width * SCALE)
    height = round(width * patch.height / patch.width)
    patch = patch.resize((width, height), RESAMPLE)
    x, y = world_point(x_center, bottom)
    return patch, [x - width // 2, y - height]


def digest(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()


def refresh_fingerprints():
    path = NATIVE.parents[1] / "fingerprints.json"
    table = json.loads(path.read_text(encoding="utf-8-sig"))
    for name in list(table):
        if name.startswith("worlds/"):
            del table[name]
    for texture in sorted(WEB.rglob("*.webp")):
        key = texture.relative_to(WEB)
        ext = ".png" if key.parts[0] in ("slots", "fx") else ".jpg"
        native = (NATIVE / key).with_suffix(ext)
        table["worlds/" + key.as_posix()] = [digest(texture), digest(native)]
    path.write_text(json.dumps(dict(sorted(table.items())), indent=2) + "\n", encoding="utf-8")


def main():
    for directory in [WEB, NATIVE]:
        (directory / "slots").mkdir(parents=True, exist_ok=True)
    config = json.loads((MASTER / "export.json").read_text(encoding="utf-8-sig"))
    metadata = []
    for name, data in config.items():
        with Image.open(MASTER / (name + "-base.png")) as plate:
            export_plate(plate, data["key"])
            registered_base = ImageOps.fit(plate.convert("RGB"), REFERENCE, RESAMPLE)
        with Image.open(MASTER / (name + "-tier1.png")) as sheet, Image.open(MASTER / (name + "-finish.jpg")) as finished:
            if finished.size != REFERENCE:
                raise ValueError(f"Unregistered source art {finished.size}")
            # The revised lake plates are now exported from the registered portrait
            # masters by export-portrait-346.mjs. The cels retain their original art.
            if name != "lake":
                export_finished_plate(finished, name)
            slots, centers = [], []
            for index, cel in enumerate(data["cels"], 1):
                first, p1 = initial_cel(sheet, cel["sheetBox"], cel["initial"])
                second, p2 = finished_cel(finished, registered_base, cel["outline"])
                for stage, sprite in enumerate((first, second), 1):
                    export_cel(sprite, f"{name}-{index:02}-{stage}")
                slots.append([p1, p2])
                centers.append(p2[0] + second.width // 2)
            metadata.append(dict(cast=data["cast"], bus=data["bus"], slots=slots, slotCenters=centers))
    generated = "// Artwork registration in the 2240 x 1260 world. Generated by production/export-worlds-342.py.\n"
    generated += "export const worldArtLayout = " + json.dumps(metadata, ensure_ascii=False, indent=2) + ";\n"
    (SOURCE / "src" / "world-art-layout.mjs").write_text(generated, encoding="utf-8")
    refresh_fingerprints()


if __name__ == "__main__":
    main()

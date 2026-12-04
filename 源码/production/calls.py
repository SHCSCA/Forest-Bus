"""用五种动物的实录制作乘客回应。默认从随源码保存的无损片段重建。"""
from argparse import ArgumentParser
import os
from pathlib import Path
import tempfile

from animal_audio import ROOT, checked, ffmpeg, finish_call, read_pcm, render_bank, settings


MASTERS = ROOT / "masters" / "calls" / "animals"


def capture(directory, config):
    MASTERS.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=MASTERS.parent) as stage:
        for color, spec in config["recordings"].items():
            for variant, (start, end) in zip(config["variants"], spec["takes"], strict=True):
                path = Path(stage)/(color+variant+".flac")
                ffmpeg(["-y", "-i", str(directory/spec["file"]), "-ss", str(start), "-t", f"{end-start:.6f}",
                        "-map_metadata", "-1", "-ac", "1", "-ar", str(config["sampleRate"]), "-c:a", "flac", str(path)])
        for path in Path(stage).glob("*.flac"):
            os.replace(path, MASTERS/path.name)


def call_clips(config):
    rate = config["sampleRate"]
    for color, spec in config["recordings"].items():
        low, high = spec["band"]
        for variant in config["variants"]:
            key = color+variant
            pcm = read_pcm(MASTERS/(key+".flac"), rate, f"highpass=f={low},lowpass=f={high}")
            yield key, finish_call(pcm, rate, spec["rms"], variant == "-soft"), [spec], "animal-call/"+key


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--source-directory", type=Path, help="首次从原始录音重新裁切无损片段")
    parser.add_argument("--verify", action="store_true", help="逐条核对成品与对应动物录音")
    args = parser.parse_args()
    if args.verify and args.source_directory:
        parser.error("校验模式只读取已有片段")
    config = settings()
    if args.source_directory:
        capture(args.source_directory, config)
    result = render_bank(ROOT.parent/"assets"/"calls", call_clips(config), config, args.verify)
    print(f"已核对 {len(result)} 条乘客叫声")


if __name__ == "__main__":
    checked("audio.animalCalls", main)

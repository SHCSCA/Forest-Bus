"""用站铃和乘客叫声制作报站提示。中文提示单独作为字幕显示。"""
from argparse import ArgumentParser
import json
import os
from pathlib import Path
import tempfile

import numpy as np

from animal_audio import ROOT, checked, read_pcm, render_bank, settings


def station_bell(config):
    rate = config["sampleRate"]
    bell = np.zeros(round(0.235*rate))
    for index, frequency in enumerate(config["bellHz"]):
        start = round(index*0.083*rate)
        t = np.arange(len(bell)-start)/rate
        bell[start:] += 0.075*np.minimum(t/0.008, 1)*np.exp(-25*t)*np.sin(2*np.pi*frequency*t)
    bell[-round(0.02*rate):] *= np.linspace(1, 0, round(0.02*rate))
    return np.pad(bell, (0, round(rate*0.018)))


def station_clips(config):
    rate = config["sampleRate"]
    gap = np.zeros(round(rate*config["replyGapMs"]/1000))
    bell = station_bell(config)
    recordings = config["recordings"]
    audio = {key+v: read_pcm(ROOT.parent/"assets"/"calls"/(key+v+".mp3"), rate)
             for key in recordings for v in config["variants"]}
    captions = json.loads((ROOT/"voice-text.json").read_text(encoding="utf-8"))
    if captions.keys() != config["stationCalls"].keys():
        raise ValueError("报站叫声与游戏字幕清单不一致")
    for event, calls in config["stationCalls"].items():
        parts = [bell, audio[calls[0]]]
        for reply in calls[1:]:
            parts.extend([gap, 0.82*audio[reply]])
        credits = [recordings[key.split("-")[0]] for key in calls]
        yield event, np.concatenate(parts), credits, "animal-station/"+event


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--verify", action="store_true", help="核对已发布文件与站铃、动物叫声和时长记录")
    args = parser.parse_args()
    config = settings()
    lengths = render_bank(ROOT.parent/"assets"/"voice-animal", station_clips(config), config, args.verify)
    duration_file = ROOT/"voice-durations.json"
    if args.verify:
        if json.loads(duration_file.read_text(encoding="utf-8")) != lengths:
            raise ValueError("报站音频时长与实际文件不符")
    else:
        with tempfile.NamedTemporaryFile(dir=ROOT, delete=False, mode="w", encoding="utf-8") as temp:
            temp.write(json.dumps(lengths, indent=2)+"\n")
        os.replace(Path(temp.name), duration_file)
    print(f"已核对 {len(lengths)} 条动物报站")


if __name__ == "__main__":
    checked("audio.animalStation", main)

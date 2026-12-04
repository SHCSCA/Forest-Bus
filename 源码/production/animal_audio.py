"""动物录音的离线制作与校验。游戏端只随包读取 MP3。"""
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile

import numpy as np


ROOT = Path(__file__).resolve().parent


def settings():
    script = "import {releaseConfig} from '../src/release-config.mjs'; console.log(JSON.stringify(releaseConfig.animalAudio));"
    result = subprocess.check_output(["node", "--input-type=module", "-e", script], cwd=ROOT)
    return json.loads(result)


def ffmpeg(args, data=None):
    result = subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-nostdin", *args],
                            input=data, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if result.returncode:
        raise RuntimeError(result.stderr.decode("utf-8", errors="replace").strip())
    return result.stdout


def read_pcm(path, rate, filters=None):
    filtering = ["-af", filters] if filters else []
    raw = ffmpeg(["-i", str(path), *filtering, "-ac", "1", "-ar", str(rate), "-f", "f32le", "-"])
    return np.frombuffer(raw, dtype="<f4")


def finish_call(pcm, rate, target_rms, soft):
    if len(pcm) < rate // 8 or not np.isfinite(pcm).all():
        raise ValueError("录音片段过短或含有无效采样")
    sound = pcm - np.mean(pcm)
    window = rate // 50
    frames = sound[:len(sound) // window * window].reshape(-1, window)
    power = np.mean(frames**2, axis=1)
    active = power[power >= np.max(power)*0.055]
    level = float(np.sqrt(np.mean(active)))
    if level < 0.00002:
        raise ValueError("录音缺少可用叫声")
    # 根据有声段统一响度，低哼和短哨都保留原始音高。
    sound = 0.88 * np.tanh(sound * target_rms / (level*0.88))
    attack = min(len(sound)//4, round(rate*0.022))
    release = min(len(sound)//3, round(rate*0.073))
    sound[:attack] *= np.sin(np.linspace(0, np.pi/2, attack))**2
    sound[-release:] *= np.cos(np.linspace(0, np.pi/2, release))**2
    return np.pad(sound * (0.76 if soft else 1.0), (round(rate*0.012), round(rate*0.025)))


def write_mp3(path, pcm, config, title, credits):
    artists = " / ".join(dict.fromkeys(item["artist"] for item in credits))
    sources = " | ".join(f'{item["artist"]} - {item["source"]} - {item["license"]}' for item in credits)
    ffmpeg(["-y", "-f", "f32le", "-ar", str(config["sampleRate"]), "-ac", "1", "-i", "-",
            "-codec:a", "libmp3lame", "-b:a", config["bitrate"], "-id3v2_version", "3",
            "-metadata", "title="+title, "-metadata", "album=森林巴士站 · 动物叫声",
            "-metadata", "artist="+artists, "-metadata", "copyright=Excerpted and mixed from: "+sources,
            str(path)], np.asarray(pcm, dtype="<f4").tobytes())


def verify_mp3(path, reference, rate):
    decoded = read_pcm(path, rate)
    common = min(len(decoded), len(reference))
    tail = decoded[common:] if len(decoded) > common else reference[common:]
    # 某些长度会让 MP3 解码器多保留半帧以内的静音。
    if not np.isfinite(decoded).all() or len(tail) > 576 or np.max(np.abs(tail), initial=0) > 0.001:
        raise ValueError(f"{path.name} 的长度或采样与动物录音不符")
    power = np.linalg.norm(reference)
    if power < 1 or np.linalg.norm(decoded[:common]-reference[:common])/power > 0.25:
        raise ValueError(f"{path.name} 的波形与动物录音不符")
    return round(len(decoded)*1000/rate)


def render_bank(target, clips, config, verify):
    target.mkdir(parents=True, exist_ok=True)
    durations = {}
    with tempfile.TemporaryDirectory(dir=target.parent) as staging:
        stage = Path(staging)
        for key, pcm, credits, title in clips:
            name = key+".mp3"
            path = (target if verify else stage)/name
            if not verify:
                write_mp3(path, pcm, config, title, credits)
            durations[key] = verify_mp3(path, pcm, config["sampleRate"])
        if not verify:
            for key in durations:
                os.replace(stage/(key+".mp3"), target/(key+".mp3"))
    return durations


def checked(event, action):
    try:
        action()
    except Exception as error:
        message = {"level": "error", "event": event, "message": str(error)}
        print("[森林巴士站]", json.dumps(message, ensure_ascii=False), file=sys.stderr)
        raise SystemExit(1) from error

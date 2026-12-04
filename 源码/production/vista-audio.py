"""Render four original station one-shots. Requires an FFmpeg executable."""

import argparse
from array import array
import math
from pathlib import Path
import random
import subprocess
from tempfile import TemporaryDirectory
import wave


RATE = 24000
OUT = Path(__file__).resolve().parents[1] / 'assets' / 'foley'


def bell(t, pitch, tail, overtones):
    if t < 0:
        return 0.0
    attack = 1 - math.exp(-t / .003)
    return attack * sum(
        gain * math.exp(-t / (tail * decay)) * math.sin(math.tau * pitch * ratio * t)
        for ratio, gain, decay in overtones
    )


def metal_strikes(duration, strikes, timbre, noise_gain, seed):
    rng = random.Random(seed)
    last = 0.0
    for sample in range(round(duration * RATE)):
        t = sample / RATE
        shaped = sum(gain * bell(t - offset, pitch, tail, timbre) for offset, gain, pitch, tail in strikes)
        last = last * .42 + rng.uniform(-1, 1) * .58
        tap = sum(gain * math.exp(-(t - offset) / .011) for offset, gain, _, _ in strikes if t >= offset)
        yield shaped + last * tap * noise_gain


def steam_whistle(duration):
    rng = random.Random(90)
    smooth_noise = 0.0
    for sample in range(round(duration * RATE)):
        t = sample / RATE
        smooth_noise = smooth_noise * .78 + rng.uniform(-1, 1) * .22
        envelope = (1 - math.exp(-t / .081)) * math.exp(-max(0, t - .38) / .125)
        bend = 1 - .029 * t - .018 * math.exp(-t / .062)
        tone = sum(gain * math.sin(math.tau * pitch * t * bend) for pitch, gain in (
            (376, .82), (423, .42), (752, .22), (1128, .12), (1518, .055)
        ))
        yield envelope * ((.94 + .06 * math.sin(19 * t)) * tone + .14 * smooth_noise)


def write_clip(ffmpeg, folder, name, signal):
    samples = list(signal)
    peak = max(abs(value) for value in samples)
    frames = array('h', (
        round(value / peak * 21298 * min(1, (len(samples) - index - 1) / (.065 * RATE)))
        for index, value in enumerate(samples)
    ))
    source = folder / (name + '.wav')
    with wave.open(str(source), 'wb') as wav:
        wav.setparams((1, 2, RATE, 0, 'NONE', 'not compressed'))
        wav.writeframes(frames.tobytes())
    subprocess.run([
        ffmpeg, '-loglevel', 'error', '-y', '-i', str(source), '-ac', '1', '-ar', str(RATE),
        '-codec:a', 'libmp3lame', '-b:a', '16k', '-map_metadata', '-1', '-id3v2_version', '0',
        str(OUT / ('vista-' + name + '.mp3')),
    ], check=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--ffmpeg', default='ffmpeg')
    args = parser.parse_args()
    bronze = ((1, 1, 1), (1.51, .28, .72), (2.38, .31, .36), (3.02, .15, .25), (4.16, .07, .16))
    glass = ((1, 1, 1), (2.01, .32, .6), (2.78, .30, .42), (4.05, .085, .23))
    marine = ((1, 1, 1), (1.27, .49, .6), (2.02, .33, .48), (3.15, .17, .22), (4.5, .07, .18))
    with TemporaryDirectory(prefix='vista-audio-') as work:
        folder = Path(work)
        clips = {
            'copper': metal_strikes(.91, ((0, 1, 512, .25), (.156, .45, 515, .2)), bronze, .17, 14),
            'wind': metal_strikes(1.07, ((0, .50, 687, .23), (.11, 1, 831, .23), (.247, .62, 1034, .21), (.34, .26, 785, .17)), glass, .06, 61),
            'boat': metal_strikes(.89, ((0, 1, 722, .20), (.223, .68, 702, .17)), marine, .14, 48),
            'train': steam_whistle(.89),
        }
        for name, signal in clips.items():
            write_clip(args.ffmpeg, folder, name, signal)


if __name__ == '__main__':
    main()

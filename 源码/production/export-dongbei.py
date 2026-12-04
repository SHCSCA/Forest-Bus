"""Export the 3.4.1 station announcements from the recorded master."""

import argparse
import json
import subprocess
import wave
from pathlib import Path
from tempfile import TemporaryDirectory


HERE = Path(__file__).resolve().parent
CUTS = {
    'morning': (0.824458, 2.594417),
    'board': (3.120708, 4.225583),
    'full': (4.431125, 6.157292),
    'red': (6.884708, 8.329125),
    'blue': (8.88225, 10.431333),
    'yellow': (11.204542, 12.6195),
    'green': (12.923208, 14.514833),
    'double': (14.958917, 16.244417),
    'rush': (16.589833, 17.959167),
    'mystery': (18.426833, 19.70575),
    'garage': (19.928125, 20.98125),
    'greenwave': (21.8795, 22.516667),
    'vip': (22.768708, 23.491625),
    'lastbay': (23.923125, 24.825083),
    'jam': (25.636917, 26.332708),
    'unlockbay': (26.71675, 28.014042),
    'clear': (28.267833, 29.645667),
    'night': (30.618417, 31.762083),
}


def export(encoder):
    options = [encoder, '-hide_banner', '-loglevel', 'error']
    lengths = {}
    with wave.open(str(HERE / 'masters/voice/dongbei-v341.wav'), 'rb') as master, TemporaryDirectory() as stage:
        rate = master.getframerate()
        if (rate, master.getnchannels(), master.getsampwidth()) != (24000, 1, 2):
            raise ValueError('东北报站母带必须是 24 kHz、单声道、16 位 PCM。')
        stage = Path(stage)
        for key, (start, end) in CUTS.items():
            first = round((start - 0.052) * rate)
            master.setpos(first)
            pcm = master.readframes(round((end + 0.057) * rate) - first)
            pcm += bytes(max(0, 2 * rate - len(pcm)))
            fade_out = len(pcm) / (2 * rate) - 0.008
            target = stage / f'{key}.mp3'
            subprocess.run([*options, '-f', 's16le', '-ar', str(rate), '-ac', '1', '-i', 'pipe:0',
                            '-af', f'volume=-3dB,afade=d=0.008,afade=t=out:st={fade_out:.6f}:d=0.008',
                            '-c:a', 'libmp3lame', '-b:a', '24k', '-id3v2_version', '3',
                            '-metadata', f'title=dongbei-station/{key}', str(target)], input=pcm, check=True)
            decoded = subprocess.check_output([*options, '-nostdin', '-i', str(target), '-f', 's16le', 'pipe:1'])
            lengths[key] = round(1000 * len(decoded) / (2 * rate))
            if not 1000 <= lengths[key] <= 2000:
                raise ValueError(f'报站 {key} 不在 1–2 秒范围内。')
        files = sorted(stage.glob('*.mp3'))
        size = sum(file.stat().st_size for file in files)
        if len(files) != len(CUTS) or size > 200_000:
            raise ValueError('东北报站必须包含 18 条，合计不超过 200 KB。')
        for file in files:
            (HERE.parent / 'assets/voice-dongbei' / file.name).write_bytes(file.read_bytes())
    (HERE / 'dongbei-durations.json').write_text(json.dumps(lengths, indent=2) + '\n', encoding='utf-8')
    print(f'{len(lengths)} 条报站，{min(lengths.values())}–{max(lengths.values())} 毫秒，{size} 字节。')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--ffmpeg', default='ffmpeg')
    export(parser.parse_args().ffmpeg)

"""Master eight CC0 field-recorded cues and seven synthesised action cues."""

from pathlib import Path
import subprocess
import wave
import tempfile
import numpy as np
from scipy.signal import butter, sosfilt

RATE = 22050
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "foley"
OUT.mkdir(exist_ok=True)


def sample(key, seconds, make):
    t = np.arange(round(seconds * RATE)) / RATE
    rng = np.random.default_rng(329 + sum(map(ord, key)))
    white = rng.uniform(-1, 1, len(t))
    box = np.convolve(white, np.hanning(13) / 6, mode="same")

    def grain(freq, end=None):
        f = freq if end is None else (end - freq) / max(seconds, .001)
        phase = freq * t if end is None else freq * t + .5 * f * t**2
        return np.sin(2 * np.pi * phase)

    def decay(p, length, attack=.003):
        x = np.maximum(0, t - p)
        return np.where(t >= p, (1 - np.exp(-x / attack)) * np.exp(-x / length), 0)

    result = make(grain, decay, white, box, t) * np.minimum(1, (seconds - t) / .025)
    pcm = np.asarray(np.clip(result * .82 / max(.25, np.abs(result).max()), -1, 1) * 32767, dtype="<i2")
    with tempfile.TemporaryDirectory() as temp:
        file = Path(temp) / "cue.wav"
        with wave.open(str(file), "wb") as buffer:
            buffer.setnchannels(1)
            buffer.setsampwidth(2)
            buffer.setframerate(RATE)
            buffer.writeframes(pcm.tobytes())
        subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(file),
                        "-c:a", "libmp3lame", "-b:a", "24k", str(OUT / (key + ".mp3"))], check=True)


# The source package includes short CC0 recordings. Keep the original recordings
# out of the game's asset tree so the runtime only loads the mastered cues.
masters = ROOT / 'production' / 'masters' / 'foley'

def recorded(source, seconds, *, offset=0, speed=1, band=(65, 7600), attack=.003, release=.04):
    """Resample and shape a cut of real sound without synthesising its transients."""
    pcm = subprocess.check_output(['ffmpeg', '-loglevel', 'error', '-i', str(masters / (source+'.flac')),
                                   '-f', 'f32le', '-ac', '1', '-ar', str(RATE), '-'])
    source_audio = np.frombuffer(pcm, dtype='<f4')
    t = np.arange(round(seconds*RATE)) / RATE
    sampled = np.interp((t*speed+offset)*RATE, np.arange(len(source_audio)), source_audio, right=0)
    filtered = sosfilt(butter(3, band, fs=RATE, btype='bandpass', output='sos'), sampled)
    envelope = np.minimum(1, t/attack) * np.minimum(1, (seconds-t)/release)
    signal = envelope * filtered
    return signal / max(np.abs(signal).max(), .0001)


def mix_recordings(key, seconds, layers):
    signal = np.zeros(round(seconds*RATE))
    for offset, gain, voice in layers:
        start = round(offset*RATE)
        length = min(len(voice), len(signal)-start)
        signal[start:start+length] += gain * voice[:length]
    # A soft knee preserves the click and avoids intersample peaks after MP3 encoding.
    signal = np.tanh(signal*1.35)
    signal *= .78 / max(.01, np.max(np.abs(signal)))
    subprocess.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(RATE),'-ac','1',
                    '-i','pipe:0','-map_metadata','-1','-c:a','libmp3lame','-b:a','24k',
                    str(OUT/(key+'.mp3'))], input=signal.astype('<f4').tobytes(),check=True)


for seats,speed,length in [(2,1.24,.50),(4,1.0,.62),(6,.82,.76)]:
    mix_recordings(f'start-{seats}',length,[
        (0, .99, recorded('engine',length, speed=speed,band=(80,2750),release=.15)),
        (.045,.38,recorded('horn',.115,speed=1.08*speed,band=(210,2700),attack=.009,release=.04)),
        (.186,.34,recorded('horn',.142,speed=1.23*speed,band=(210,2800),attack=.009,release=.05)),
    ])
mix_recordings('impact',.34,[
    (0,1,recorded('wood',.161,speed=.92,band=(65,4200),attack=.002)),
    (.065,.29,recorded('spring',.265,speed=1.16,band=(180,3200),release=.105)),
])
mix_recordings('path',.51,[
    (0,1,recorded('chime',.39,offset=.083,speed=1.02,band=(410,4800),release=.13)),
    (.127,.63,recorded('chime',.378,offset=.083,speed=1.23,band=(440,5200),release=.16)),
])
mix_recordings('board',.175,[
    (0,1,recorded('board',.135,offset=.011,band=(120,7800),attack=.001,release=.019)),
    (.099,.26,recorded('board',.07,offset=.024,speed=1.2,band=(380,7100),attack=.002,release=.02)),
])
mix_recordings('full',.66,[
    (0,.74,recorded('stopbell',.292,band=(640,4700),release=.10)),
    (.027,.65,recorded('bell',.52,offset=.012,speed=.82,band=(470,6500),release=.2)),
    (.155,.48,recorded('door',.503,offset=.02,speed=1.14,band=(720,5000),attack=.028,release=.09)),
])
mix_recordings('shutter',.28,[(0,1,recorded('shutter',.28,band=(145,8250),attack=.002,release=.02))])

sample("reveal", .33, lambda o,e,n,b,t: (b*.77+n*.13)*(e(0,.067,.019)+.67*e(.095,.051,.028))*(.91+.09*o(22)))
sample("garage", .41, lambda o,e,n,b,t: (b*.88 + o(183,125)*.17) * (e(0,.16,.025)+.36*e(.17,.04))*(.7+.3*o(31)))
sample("latch", .22, lambda o,e,n,b,t: (o(422)*.46+n*.31)*e(0,.019)+(o(1175)*.45+n*.21)*e(.067,.039))
sample("shuffle", .38, lambda o,e,n,b,t: (n*.43+b*.54) * sum(e(i*.049,.028,.002) for i in range(6)))
sample("magnet", .45, lambda o,e,n,b,t: (o(150,360)*.34+o(268,710)*.14+b*.35)*e(0,.22,.027))
sample("undo", .32, lambda o,e,n,b,t: (o(799,215)*.26+b*.62) * e(0,.104,.03)*(.69+.31*o(28)))
sample("decor", .40, lambda o,e,n,b,t: (b*.66+o(177)*.53) * sum(e(i*.122,.044) for i in range(3)))

files = sorted(OUT.glob("*.mp3"))
assert len(files) == 15
print(f"{len(files)} Foley-style cues, {sum(p.stat().st_size for p in files):,} bytes")

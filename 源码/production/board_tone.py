"""重现 3.2.3 的历史播音修订，输出限于母带归档。"""

from pathlib import Path
import subprocess

import numpy as np
import parselmouth
from parselmouth import praat

ROOT = Path(__file__).resolve().parent
MASTER = ROOT / "masters" / "voice" / "board-original.mp3"
RATE = 24000


def decode(path):
    data = subprocess.check_output(["ffmpeg", "-v", "error", "-i", str(path),
                                    "-ac", "1", "-ar", str(RATE), "-f", "f64le", "-"])
    return np.frombuffer(data, dtype="<f8")


def level_tone(source):
    sound = parselmouth.Sound(source, RATE)
    manipulation = praat.call(sound, "To Manipulation", .005, 110, 450)
    tier = praat.call(manipulation, "Extract pitch tier")
    # Voicing starts at 1.484 s, directly after the fricative. The next word
    # begins at 1.68 s. Leave breath, consonants and the announcer's formants.
    praat.call(tier, "Remove points between", 1.477, 1.658)
    for time, hz in [(1.481, 268), (1.507, 274), (1.552, 275),
                     (1.609, 271), (1.652, 266)]:
        praat.call(tier, "Add point", time, hz)
    praat.call([tier, manipulation], "Replace pitch tier")
    changed = praat.call(manipulation, "Get resynthesis (overlap-add)").values[0]

    t = np.arange(len(source)) / RATE
    wet = np.interp(t, [1.462, 1.481, 1.651, 1.670], [0, 1, 1, 0], left=0, right=0)
    return source + (changed - source) * (.5 - .5 * np.cos(wet * np.pi))


def render(target):
    source = decode(MASTER)
    pcm = level_tone(source)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f64le", "-ar", str(RATE),
                    "-ac", "1", "-i", "-", "-af", "volume=1.0526", "-map_metadata", "-1", "-c:a", "libmp3lame",
                    "-b:a", "48k", str(target)], input=pcm.astype("<f8").tobytes(), check=True)
    result = decode(target)
    assert len(result) == len(source), "Caption timing drift"
    t = np.arange(len(source)) / RATE
    other_words = (t < 1.42) | (t > 1.71)
    error = np.linalg.norm((result - source)[other_words]) / np.linalg.norm(source[other_words])
    if error > .025:
        raise ValueError("Unrelated words changed level or shape")
    pitch = parselmouth.Sound(result, RATE).to_pitch_ac(.005, 110, pitch_ceiling=450)
    center = pitch.selected_array["frequency"][(pitch.xs() >= 1.50) & (pitch.xs() <= 1.63)]
    if np.min(center) < 260 or np.ptp(center) > 14:
        raise ValueError(f"Shuā is not level: {center}")
    return len(result) / RATE


if __name__ == "__main__":
    from animal_audio import checked
    checked("audio.archiveBoard", lambda: render(MASTER.with_name("board-3.2.3.mp3")))

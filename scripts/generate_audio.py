#!/usr/bin/env python3
"""Generate the original, procedurally synthesised Pocket Roast AI music loops.

Every track is composed and rendered by this script (no samples, no third-party
melodies). Output: apps/web/public/audio/{lofi,piano,orchestral,energetic}.wav
Licence: original project asset, released CC0 1.0.

Usage: python3 scripts/generate_audio.py
"""
import math
import os
import random
import struct
import wave

SR = 22050
OUT_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "apps", "web", "public", "audio")
TWO_PI = math.pi * 2.0
sin = math.sin
exp = math.exp


def note_buffer(seconds):
    return [0.0] * int(seconds * SR)


def add_tone(buf, start, dur, freq, amp, kind="sine", attack=0.02, release=0.2, decay=0.0):
    n0 = int(start * SR)
    n = int(dur * SR)
    if n <= 0 or n0 >= len(buf):
        return
    n = min(n, len(buf) - n0)
    w = TWO_PI * freq
    inv_sr = 1.0 / SR
    for i in range(n):
        t = i * inv_sr
        if decay > 0.0:
            env = exp(-t / decay) * (min(1.0, t / attack) if attack > 0 else 1.0)
        else:
            env = min(1.0, t / attack) if attack > 0 else 1.0
            remaining = dur - t
            if release > 0 and remaining < release:
                env *= max(0.0, remaining / release)
        p = w * t
        if kind == "sine":
            v = sin(p)
        elif kind == "warm":
            v = sin(p) + 0.30 * sin(2.0 * p) + 0.10 * sin(3.0 * p)
        elif kind == "bell":
            v = sin(p) + 0.35 * sin(2.0 * p) + 0.12 * sin(3.0 * p) + 0.05 * sin(4.01 * p)
        elif kind == "horn":
            v = sin(p) + 0.45 * sin(2.0 * p) + 0.25 * sin(3.0 * p) + 0.12 * sin(4.0 * p)
        elif kind == "saw":
            v = 0.0
            for k in range(1, 7):
                v += sin(k * p) / k
            v *= 0.55
        else:
            v = sin(p)
        buf[n0 + i] += amp * env * v


def add_noise(buf, start, dur, amp, rng, attack=0.005, release=0.05, decay=0.0):
    n0 = int(start * SR)
    n = min(int(dur * SR), len(buf) - n0)
    if n <= 0:
        return
    inv_sr = 1.0 / SR
    for i in range(n):
        t = i * inv_sr
        if decay > 0.0:
            env = exp(-t / decay) * min(1.0, t / attack)
        else:
            env = min(1.0, t / attack)
            remaining = dur - t
            if release > 0 and remaining < release:
                env *= max(0.0, remaining / release)
        buf[n0 + i] += amp * env * (rng.random() * 2.0 - 1.0)


def add_kick(buf, start, amp, rng, dur=0.22, f0=120.0, f1=46.0):
    n0 = int(start * SR)
    n = min(int(dur * SR), len(buf) - n0)
    if n <= 0:
        return
    inv_sr = 1.0 / SR
    phase = 0.0
    for i in range(n):
        t = i * inv_sr
        freq = f1 + (f0 - f1) * exp(-t / 0.035)
        phase += TWO_PI * freq * inv_sr
        env = exp(-t / 0.09) * min(1.0, t / 0.002)
        buf[n0 + i] += amp * env * (sin(phase) + 0.05 * (rng.random() * 2.0 - 1.0))


def normalize(buf, peak=0.82):
    mx = max(abs(v) for v in buf) or 1.0
    scale = peak / mx
    # Short edge fades avoid clicks at the loop seam.
    fade = int(0.012 * SR)
    n = len(buf)
    for i in range(n):
        v = buf[i] * scale
        if i < fade:
            v *= i / fade
        elif i > n - fade:
            v *= (n - i) / fade
        buf[i] = v
    return buf


def write_wav(path, buf):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    frames = bytearray()
    for v in buf:
        clamped = max(-1.0, min(1.0, v))
        frames += struct.pack("<h", int(clamped * 32767))
    with wave.open(path, "wb") as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(SR)
        wav.writeframes(bytes(frames))
    print("wrote", path, round(len(buf) / SR, 2), "s")


# ---------------------------------------------------------------------------
# 1. Lo-fi — study & discipline (72 bpm, Fmaj7 – Am7 – Dm7 – G7)
# ---------------------------------------------------------------------------
def make_lofi():
    beat = 60.0 / 74.0
    bar = beat * 4
    total = bar * 4
    buf = note_buffer(total)
    rng = random.Random(11)
    chords = [
        (174.61, 220.00, 261.63, 329.63),   # Fmaj7
        (220.00, 261.63, 329.63, 392.00),   # Am7
        (146.83, 174.61, 220.00, 261.63),   # Dm7
        (196.00, 246.94, 293.66, 349.23),   # G7
    ]
    for bar_index, chord in enumerate(chords):
        start = bar_index * bar
        for j, freq in enumerate(chord):
            add_tone(buf, start, bar + 0.3, freq, 0.15, kind="warm", attack=0.5, release=0.9)
            add_tone(buf, start + 0.03, bar + 0.2, freq * 1.004, 0.06, kind="sine", attack=0.6, release=0.9)
        add_tone(buf, start, bar * 2.4, chord[0] / 2, 0.16, kind="sine", attack=0.05, release=0.6, decay=1.3)
        melody = [chord[3] * 2, chord[2] * 2, chord[1] * 2, chord[3] * 2]
        for step, freq in enumerate(melody):
            if step in (0, 2, 3):
                add_tone(buf, start + step * beat, beat * 1.4, freq, 0.09, kind="bell", attack=0.01, decay=0.45)
        # Soft lo-fi kick and brushed snare
        add_kick(buf, start, 0.34, rng)
        add_kick(buf, start + beat * 2, 0.28, rng)
        add_noise(buf, start + beat, 0.12, 0.05, rng, decay=0.05)
        add_noise(buf, start + beat * 3, 0.12, 0.05, rng, decay=0.05)
    # Vinyl crackle bed
    for _ in range(int(total * 9)):
        t = rng.random() * total
        add_noise(buf, t, 0.012, rng.uniform(0.008, 0.02), rng, decay=0.004)
    return normalize(buf, 0.7)


# ---------------------------------------------------------------------------
# 2. Emotional piano — spending setbacks (Am – F – C – G, slow)
# ---------------------------------------------------------------------------
def make_piano():
    chord_dur = 4.0
    total = chord_dur * 4
    buf = note_buffer(total)
    chords = [
        (220.00, 261.63, 329.63),  # Am
        (174.61, 220.00, 261.63),  # F
        (261.63, 329.63, 392.00),  # C
        (196.00, 246.94, 293.66),  # G
    ]
    for ci, chord in enumerate(chords):
        start = ci * chord_dur
        add_tone(buf, start, chord_dur, chord[0] / 2, 0.20, kind="bell", attack=0.01, decay=1.9)
        pattern = [0, 1, 2, 1, 2, 0, 1, 2]
        for step, note_i in enumerate(pattern):
            t = start + step * 0.5
            freq = chord[note_i]
            add_tone(buf, t, 1.9, freq, 0.20, kind="bell", attack=0.008, decay=0.85)
            add_tone(buf, t + 0.18, 1.6, freq, 0.06, kind="sine", attack=0.05, decay=0.9)
        melody = [chord[2] * 2, chord[1] * 2, chord[2] * 2.0, chord[0] * 2]
        for step, freq in enumerate(melody):
            add_tone(buf, start + 0.25 + step * 0.95, 2.2, freq, 0.11, kind="bell", attack=0.015, decay=1.1)
    return normalize(buf, 0.78)


# ---------------------------------------------------------------------------
# 3. Epic orchestral — savings milestones (Am – F – C – G with timpani & horns)
# ---------------------------------------------------------------------------
def make_orchestral():
    chord_dur = 4.0
    total = chord_dur * 4
    buf = note_buffer(total)
    rng = random.Random(23)
    chords = [
        (110.00, 164.81, 220.00, 261.63),  # Am
        (87.31, 130.81, 174.61, 220.00),   # F
        (130.81, 196.00, 261.63, 329.63),  # C
        (98.00, 146.83, 196.00, 246.94),   # G
    ]
    for ci, chord in enumerate(chords):
        start = ci * chord_dur
        for freq in chord:
            add_tone(buf, start, chord_dur + 0.4, freq, 0.13, kind="saw", attack=0.6, release=0.9)
            add_tone(buf, start, chord_dur + 0.4, freq * 1.006, 0.10, kind="warm", attack=0.7, release=1.0)
        add_tone(buf, start, chord_dur + 0.2, chord[0] / 2, 0.24, kind="sine", attack=0.25, release=0.8)
        # Timpani-like booms on each bar
        add_kick(buf, start, 0.42, rng, dur=0.5, f0=90.0, f1=44.0)
        add_kick(buf, start + 2.0, 0.28, rng, dur=0.45, f0=84.0, f1=42.0)
        for beat in (0.5, 1.0, 1.5, 2.5, 3.0, 3.5):
            add_kick(buf, start + beat, 0.10, rng, dur=0.28, f0=76.0, f1=40.0)
        # Noble horn melody
        melody = [chord[2] * 2, chord[3] * 2, chord[2] * 2, chord[1] * 2]
        for step, freq in enumerate(melody):
            add_tone(buf, start + step * 1.0, 1.35, freq, 0.14, kind="horn", attack=0.12, release=0.35)
    # Cymbal-like swells
    for swell_start in (7.2, 15.2):
        add_noise(buf, swell_start, 1.6, 0.045, rng, attack=1.0, release=0.5)
    return normalize(buf, 0.84)


# ---------------------------------------------------------------------------
# 4. Energetic — positive achievements (128 bpm, Am – F – C – G, driving)
# ---------------------------------------------------------------------------
def make_energetic():
    beat = 60.0 / 128.0
    bars_per_chord = 2
    chord_len = beat * 4 * bars_per_chord
    total = chord_len * 4
    buf = note_buffer(total)
    rng = random.Random(37)
    chords = [
        (110.00, 130.81, 164.81, 220.00),  # Am
        (87.31, 110.00, 130.81, 174.61),   # F
        (130.81, 164.81, 196.00, 261.63),  # C
        (98.00, 123.47, 146.83, 196.00),   # G
    ]
    for ci, chord in enumerate(chords):
        start = ci * chord_len
        # Bass line on eighth notes (root, root, fifth, root...)
        bass_notes = [chord[0] / 2, chord[0] / 2, chord[1] / 2, chord[0] / 2] * 4
        for step, freq in enumerate(bass_notes):
            add_tone(buf, start + step * beat * 0.5, beat * 0.48, freq, 0.26, kind="saw", attack=0.005, release=0.05)
        # Bright arpeggio in sixteenth notes
        arp = [chord[1] * 2, chord[2] * 2, chord[3] * 2, chord[2] * 2]
        for step in range(bars_per_chord * 8 * 2):
            freq = arp[step % len(arp)]
            add_tone(buf, start + step * beat * 0.25, beat * 0.30, freq, 0.085, kind="bell", attack=0.004, decay=0.16)
        # Drums
        for b in range(bars_per_chord * 4):
            t = start + b * beat
            add_kick(buf, t, 0.40, rng, dur=0.2, f0=140.0, f1=48.0)
            if b % 2 == 1:
                add_noise(buf, t, 0.13, 0.10, rng, decay=0.045)
            add_noise(buf, t + beat * 0.5, 0.035, 0.055, rng, decay=0.015)
        # Chord stabs on the off-beat
        for b in range(bars_per_chord * 4):
            for freq in chord[1:]:
                add_tone(buf, start + b * beat + beat * 0.5, beat * 0.22, freq * 2, 0.05, kind="warm", attack=0.005, decay=0.11)
    return normalize(buf, 0.82)


if __name__ == "__main__":
    tracks = {
        "lofi.wav": make_lofi,
        "piano.wav": make_piano,
        "orchestral.wav": make_orchestral,
        "energetic.wav": make_energetic,
    }
    for name, builder in tracks.items():
        write_wav(os.path.join(OUT_DIR, name), builder())

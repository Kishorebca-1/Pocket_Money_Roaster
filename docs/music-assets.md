# Music assets

Pocket Roast AI ships an optional background music player. **No copyrighted or third-party music is bundled.** Every bundled loop is an original procedural composition rendered by this repository's own script.

## Bundled tracks (all original)

| Mood | Title | Artist | File | Length | Licence | Provenance |
| --- | --- | --- | --- | --- | --- | --- |
| `lofi` — study & discipline | Slow Steps | Pocket Roast Synth Lab | `/audio/lofi.wav` | 12.97 s | CC0 1.0 — original project asset | Composed and rendered by `scripts/generate_audio.py` (74 bpm, Fmaj7–Am7–Dm7–G7 pads, soft kick and vinyl crackle). No samples or third-party melodies. |
| `piano` — spending setbacks | Small Setback | Pocket Roast Synth Lab | `/audio/piano.wav` | 16.0 s | CC0 1.0 — original project asset | Composed and rendered by `scripts/generate_audio.py` (slow Am–F–C–G bell/piano arpeggios with echo). No samples or third-party melodies. |
| `orchestral` — savings milestones | Coins of Victory | Pocket Roast Synth Lab | `/audio/orchestral.wav` | 16.0 s | CC0 1.0 — original project asset | Composed and rendered by `scripts/generate_audio.py` (Am–F–C–G saw/warm pads, horn melody, timpani-like low percussion). No samples or third-party melodies. |
| `energetic` — positive achievements | Rise Again | Pocket Roast Synth Lab | `/audio/energetic.wav` | 15.0 s | CC0 1.0 — original project asset | Composed and rendered by `scripts/generate_audio.py` (128 bpm bass line, sixteenth-note bell arpeggio, kick/snare/hat). No samples or third-party melodies. |

Files are 22.05 kHz, 16-bit mono WAV (about 0.6–0.7 MB each, ~2.6 MB total) in `apps/web/public/audio/`. They are deterministic for a given script version (fixed RNG seeds).

The manifest lives in [`apps/web/src/lib/musicManifest.ts`](../apps/web/src/lib/musicManifest.ts) and records `mood`, `title`, `artist`, `src`, `licence`, `provenance` and `loop` for every track. The type comes from `@pocket-roast/shared` (`MusicTrackManifestEntry`).

## Regenerating the original tracks

```bash
python3 scripts/generate_audio.py
```

Requires only Python 3 standard library (`math`, `random`, `struct`, `wave`). The script writes the four WAV files into `apps/web/public/audio/`. Tweak the `make_lofi`, `make_piano`, `make_orchestral`, `make_energetic` functions to change tempo, key, timbre or length; keep the output our own composition and update this document if titles/durations change.

## Mood selection and player behaviour

Mood mapping is defined once in shared (`MUSIC_MOOD_BY_SITUATION`):

| Situation | Music mood | UI label |
| --- | --- | --- |
| `within_budget`, `maintaining_discipline` | `lofi` | Lo-fi — study & discipline |
| `overspending`, `impulsive_purchase`, `spending_mistake` | `piano` | Emotional piano — spending setbacks |
| `savings_milestone` | `orchestral` | Epic orchestral — savings milestones |
| `positive_achievement` | `energetic` | Energetic — positive achievements |

- `MentorPanel` sets the context mood from the user's active situation (automatic from the dashboard summary or manually chosen in the mentor panel).
- `MusicPlayer` is mounted in `AppShell` on app pages. It starts **disabled**, collapsed as a small “Music · Lo-fi · Off” pill.
- The user must click **Enable music** and then explicitly press **Play**. There is no autoplay anywhere; enabling never starts playback. Enabling loads the track for the current mood with `preload="none"` until needed.
- While playing, a mood change switches to the matching track and continues playback (the session was user-initiated). Play/pause, mute, volume slider (0–1, default 0.45) and disable are all labelled.
- The expanded panel shows the mood, track title/artist, licence and provenance, lets the user preview another of the four moods, and shows the exact file/licence. The overlay has an accessible summary in its `aria-label` when collapsed.
- On disable, the audio element is paused and its source removed; no background playback continues.
- The player respects browser error handling: if the audio fails to load, a status message appears; if the browser blocks `play()`, it asks the user to tap Play again.

## Empty state and adding licensed tracks

If `getTrackForMood(mood)` finds no manifest entry, the player still renders and shows: “No music available for this mood yet”, explains the integration path, and disables play controls. Do not download or bundle copyrighted music to fill a gap.

To add a track:

1. Only use audio that is original work created for this project or properly licensed for redistribution and web playback. Record the licence and provenance below.
2. Place the file in `apps/web/public/audio/` (`.mp3`, `.ogg` or `.wav`).
3. Add an entry to `MUSIC_MANIFEST` with `mood`, `title`, `artist`, `src: '/audio/<file>'`, `licence`, `provenance`, `loop`.
4. Update the table above and note any attribution requirements in the app UI or README.
5. If replacing a mood's track, keep the filename or update `src`.

## Intellectual-property policy

No existing anime characters, franchise logos, voice performances, original dialogue or OSTs are used anywhere in the app. The four loops are synthesised from sine/additive oscillators and filtered noise with no samples. If a future contributor is unsure whether an asset is cleared, leave the mood without a track and use the empty state.

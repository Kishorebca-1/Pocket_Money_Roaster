import type { MusicMood, MusicTrackManifestEntry } from '@pocket-roast/shared';

/**
 * Audio asset manifest. Every track listed here was composed and rendered by
 * scripts/generate_audio.py solely for Pocket Roast AI (original work, CC0 1.0).
 * No third-party or copyrighted music is bundled. To add a licensed track, append
 * an entry with its licence and provenance and place the file in public/audio/.
 */
export const MUSIC_MANIFEST: readonly MusicTrackManifestEntry[] = [
  {
    mood: 'lofi',
    title: 'Slow Steps',
    artist: 'Pocket Roast Synth Lab',
    src: '/audio/lofi.wav',
    licence: 'CC0 1.0 — original project asset',
    provenance: 'Procedurally composed and rendered by scripts/generate_audio.py. No samples or third-party melodies.',
    loop: true,
  },
  {
    mood: 'piano',
    title: 'Small Setback',
    artist: 'Pocket Roast Synth Lab',
    src: '/audio/piano.wav',
    licence: 'CC0 1.0 — original project asset',
    provenance: 'Procedurally composed and rendered by scripts/generate_audio.py. No samples or third-party melodies.',
    loop: true,
  },
  {
    mood: 'orchestral',
    title: 'Coins of Victory',
    artist: 'Pocket Roast Synth Lab',
    src: '/audio/orchestral.wav',
    licence: 'CC0 1.0 — original project asset',
    provenance: 'Procedurally composed and rendered by scripts/generate_audio.py. No samples or third-party melodies.',
    loop: true,
  },
  {
    mood: 'energetic',
    title: 'Rise Again',
    artist: 'Pocket Roast Synth Lab',
    src: '/audio/energetic.wav',
    licence: 'CC0 1.0 — original project asset',
    provenance: 'Procedurally composed and rendered by scripts/generate_audio.py. No samples or third-party melodies.',
    loop: true,
  },
] as const;

export function getTrackForMood(mood: MusicMood): MusicTrackManifestEntry | null {
  return MUSIC_MANIFEST.find((track) => track.mood === mood) ?? null;
}

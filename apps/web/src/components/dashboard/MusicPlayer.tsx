import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Music2,
  Pause,
  Play,
  Power,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { MUSIC_MOOD_LABELS, MUSIC_MOODS, type MusicMood } from '@pocket-roast/shared';
import { useMusic } from '../../contexts/MusicContext';
import { getTrackForMood } from '../../lib/musicManifest';

const SHORT_MOOD_LABEL: Record<MusicMood, string> = {
  lofi: 'Lo-fi',
  piano: 'Piano',
  orchestral: 'Orchestral',
  energetic: 'Energetic',
};

export function MusicPlayer(): JSX.Element {
  const { mood } = useMusic();
  const track = getTrackForMood(mood);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [volume, setVolume] = useState(0.45);
  const [muted, setMuted] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (!enabled || !track) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      setPlaying(false);
      return;
    }

    const absoluteSrc = new URL(track.src, window.location.origin).href;
    if (audio.src !== absoluteSrc) {
      audio.src = track.src;
      audio.load();
    }
    setMessage(null);
    if (playing) {
      audio.play().catch(() => {
        setPlaying(false);
        setMessage('Tap play to start the track.');
      });
    }
    // Only react to the user's enablement and mood changes; play state is handled by handlers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, mood, track?.src]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = volume;
    audio.muted = muted;
  }, [volume, muted]);

  function enable(): void {
    setMessage(null);
    setEnabled(true);
    setExpanded(true);
  }

  function disable(): void {
    setEnabled(false);
    setPlaying(false);
    setMessage(null);
  }

  function togglePlay(): void {
    const audio = audioRef.current;
    if (!audio || !track) return;
    setMessage(null);
    if (playing) {
      audio.pause();
      setPlaying(false);
      return;
    }
    audio.play().then(
      () => setPlaying(true),
      () => {
        setPlaying(false);
        setMessage('Your browser blocked playback. Tap play again.');
      },
    );
  }

  const hasTrack = Boolean(track);

  return (
    <div className="fixed bottom-20 right-4 z-40 md:bottom-6 md:right-6 print:hidden">
      <audio ref={audioRef} loop preload="none" onError={() => setMessage('This track could not be loaded.')} aria-hidden="true" />

      {expanded ? (
        <div className="card w-[min(20rem,calc(100vw-2rem))] p-4 shadow-lift">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-royal-50 text-royal-600">
                <Music2 className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-navy-400">Music mood</p>
                <p className="text-sm font-bold text-navy">{MUSIC_MOOD_LABELS[mood]}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setExpanded(false)}
              className="rounded-lg p-1.5 text-navy-400 transition hover:bg-navy-50 hover:text-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal-400"
              aria-label="Collapse music player"
            >
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-3 rounded-xl border border-navy-100 bg-navy-50/60 p-3">
            {!hasTrack ? (
              <div>
                <p className="text-sm font-semibold text-navy">No music available for this mood yet.</p>
                <p className="mt-1 text-xs leading-relaxed text-navy-500">
                  Add a cleared, licensed track for “{SHORT_MOOD_LABEL[mood]}” to the audio manifest in{' '}
                  <code className="rounded bg-white px-1 py-0.5 text-[11px]">src/lib/musicManifest.ts</code> and place it in{' '}
                  <code className="rounded bg-white px-1 py-0.5 text-[11px]">public/audio/</code>.
                </p>
              </div>
            ) : (
              <div>
                <p className="text-sm font-semibold text-navy">{track!.title}</p>
                <p className="text-xs text-navy-500">{track!.artist}</p>
                <p className="mt-1.5 text-[11px] leading-relaxed text-navy-400" title={track!.provenance}>
                  {track!.licence}
                </p>
              </div>
            )}
          </div>

          <div className="mt-3">
            <label className="mb-1 block text-xs font-semibold text-navy-500" htmlFor="music-mood-select">
              Preview another mood
            </label>
            <MoodPreview mood={mood} />
          </div>

          {message ? (
            <p className="mt-3 rounded-xl border border-sun-200 bg-sun-50 px-3 py-2 text-xs font-medium text-navy-700" role="status">
              {message}
            </p>
          ) : null}

          <div className="mt-4 flex items-center gap-2">
            {enabled ? (
              <>
                <button
                  type="button"
                  onClick={togglePlay}
                  disabled={!hasTrack}
                  className="btn-primary h-10 w-10 !p-0"
                  aria-label={playing ? 'Pause music' : 'Play music'}
                >
                  {playing ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
                </button>
                <button
                  type="button"
                  onClick={() => setMuted((value) => !value)}
                  disabled={!hasTrack}
                  className="btn-secondary h-10 w-10 !p-0"
                  aria-label={muted ? 'Unmute music' : 'Mute music'}
                  aria-pressed={muted}
                >
                  {muted || volume === 0 ? <VolumeX className="h-4 w-4" aria-hidden="true" /> : <Volume2 className="h-4 w-4" aria-hidden="true" />}
                </button>
                <label htmlFor="music-volume" className="sr-only">
                  Music volume
                </label>
                <input
                  id="music-volume"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={muted ? 0 : volume}
                  onChange={(event) => {
                    setVolume(Number(event.target.value));
                    if (muted) setMuted(false);
                  }}
                  disabled={!hasTrack}
                  className="h-1.5 flex-1 cursor-pointer accent-royal-600 disabled:cursor-not-allowed disabled:opacity-50"
                />
                <button type="button" onClick={disable} className="btn-ghost btn-sm" aria-label="Disable music" title="Disable music">
                  <Power className="h-4 w-4" aria-hidden="true" />
                </button>
              </>
            ) : (
              <button type="button" onClick={enable} className="btn-primary w-full">
                <Power className="h-4 w-4" aria-hidden="true" />
                Enable music
              </button>
            )}
          </div>

          <p className="mt-3 text-[11px] leading-relaxed text-navy-400">
            {enabled
              ? 'Music is on but never autoplays — press play when you want it. Moods change with your spending situation.'
              : 'Music starts disabled and stays silent until you enable it and press play.'}
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-navy-400">{track?.provenance}</p>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="flex items-center gap-2.5 rounded-2xl border border-navy-100 bg-white/95 py-2.5 pl-3 pr-4 text-left shadow-lift backdrop-blur transition hover:border-royal-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal-400"
          aria-label={`Open music player. Mood: ${MUSIC_MOOD_LABELS[mood]}. Music ${enabled ? (playing ? 'playing' : 'paused') : 'disabled'}.`}
        >
          <span className={`grid h-8 w-8 place-items-center rounded-xl ${enabled && playing ? 'bg-royal-600 text-white' : 'bg-royal-50 text-royal-600'}`}>
            <Music2 className="h-4 w-4" aria-hidden="true" />
          </span>
          <span>
            <span className="block text-[10px] font-bold uppercase tracking-wider text-navy-400">Music</span>
            <span className="block text-xs font-bold text-navy">
              {SHORT_MOOD_LABEL[mood]} · {enabled ? (playing ? 'Playing' : 'Paused') : 'Off'}
            </span>
          </span>
          <ChevronUp className="h-4 w-4 text-navy-400" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

function MoodPreview({ mood }: { mood: MusicMood }): JSX.Element {
  const { setMood } = useMusic();
  return (
    <select
      id="music-mood-select"
      className="select !py-2 text-xs"
      value={mood}
      onChange={(event) => setMood(event.target.value as MusicMood)}
      aria-label="Preview a music mood"
    >
      {MUSIC_MOODS.map((option) => (
        <option key={option} value={option}>
          {MUSIC_MOOD_LABELS[option]}
        </option>
      ))}
    </select>
  );
}

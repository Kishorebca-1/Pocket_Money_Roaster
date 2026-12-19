import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Quote, Shuffle, Sparkles } from 'lucide-react';
import {
  MENTORS,
  MENTOR_MAP,
  MUSIC_MOOD_BY_SITUATION,
  SITUATIONS,
  SITUATION_LABELS,
  inferSituation,
  type DashboardSummary,
  type MentorId,
  type Situation,
} from '@pocket-roast/shared';
import { useMusic } from '../../contexts/MusicContext';
import { MentorAvatar } from './MentorAvatar';

interface MentorPanelProps {
  summary: DashboardSummary | null;
}

type SituationChoice = 'auto' | Situation;

const RECOMMENDED_MENTOR: Record<Situation, MentorId> = {
  overspending: 'orin',
  impulsive_purchase: 'sora',
  within_budget: 'kael',
  savings_milestone: 'rin',
  spending_mistake: 'orin',
  maintaining_discipline: 'kael',
  positive_achievement: 'mira',
};

export function MentorPanel({ summary }: MentorPanelProps): JSX.Element {
  const { setMood } = useMusic();
  const autoSituation = useMemo<Situation>(() => (summary ? inferSituation(summary) : 'maintaining_discipline'), [summary]);
  const [situationChoice, setSituationChoice] = useState<SituationChoice>('auto');
  const [mentorId, setMentorId] = useState<MentorId>('kael');
  const [hasPickedMentor, setHasPickedMentor] = useState(false);

  const activeSituation: Situation = situationChoice === 'auto' ? autoSituation : situationChoice;
  const mentor = MENTOR_MAP[mentorId];

  useEffect(() => {
    if (!hasPickedMentor) setMentorId(RECOMMENDED_MENTOR[activeSituation]);
  }, [activeSituation, hasPickedMentor]);

  useEffect(() => {
    setMood(MUSIC_MOOD_BY_SITUATION[activeSituation]);
  }, [activeSituation, setMood]);

  function cycleMentor(): void {
    const index = MENTORS.findIndex((item) => item.id === mentorId);
    const next = MENTORS[(index + 1) % MENTORS.length]!;
    setMentorId(next.id);
    setHasPickedMentor(true);
  }

  function handleSituationChange(value: string): void {
    setSituationChoice(value as SituationChoice);
    setHasPickedMentor(false);
  }

  const dialogue = mentor.dialogues[activeSituation];

  return (
    <section className="card overflow-hidden" aria-labelledby="mentor-heading">
      <div className="relative overflow-hidden bg-navy-gradient p-5 text-white sm:p-6">
        <div className="pointer-events-none absolute -right-10 -top-12 h-44 w-44 rounded-full opacity-30 blur-2xl" style={{ backgroundColor: mentor.palette.glow }} aria-hidden="true" />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center">
          <MentorAvatar mentor={mentor} className="h-20 w-20 shadow-lift ring-2 ring-white/20 sm:h-24 sm:w-24" />
          <div className="min-w-0 flex-1">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-sun-300">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Anime Mentor
            </p>
            <h2 id="mentor-heading" className="mt-1 font-display text-2xl font-extrabold text-white">
              {mentor.name}
            </h2>
            <p className="text-sm font-medium text-royal-100">
              {mentor.archetype} · {mentor.title}
            </p>
            <p className="mt-2 text-xs italic text-royal-100/80">“{mentor.motto}”</p>
          </div>
        </div>

        <div className="relative mt-5 flex gap-2 overflow-x-auto pb-1 no-scrollbar" role="group" aria-label="Choose a mentor">
          {MENTORS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setMentorId(item.id);
                setHasPickedMentor(true);
              }}
              aria-pressed={item.id === mentorId}
              aria-label={`Choose ${item.name}, ${item.archetype}`}
              className={`rounded-xl p-0.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun-300 ${
                item.id === mentorId ? 'ring-2 ring-sun-300' : 'opacity-60 hover:opacity-100'
              }`}
            >
              <MentorAvatar mentor={item} className="h-10 w-10 !rounded-xl" />
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-4 p-5 sm:p-6">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <label htmlFor="mentor-situation" className="text-xs font-semibold uppercase tracking-wider text-navy-400">
              Moment
            </label>
            <select
              id="mentor-situation"
              className="select !w-auto !py-1.5 text-xs"
              value={situationChoice}
              onChange={(event) => handleSituationChange(event.target.value)}
            >
              <option value="auto">Auto — {SITUATION_LABELS[autoSituation]}</option>
              {SITUATIONS.map((situation) => (
                <option key={situation} value={situation}>
                  {SITUATION_LABELS[situation]}
                </option>
              ))}
            </select>
          </div>
          <button type="button" onClick={cycleMentor} className="btn-secondary btn-sm w-fit">
            <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
            Next mentor
          </button>
        </div>

        <blockquote className="relative rounded-2xl border border-navy-100 bg-navy-50/60 p-4 sm:p-5" aria-live="polite">
          <Quote className="absolute right-4 top-4 h-8 w-8 text-royal-100" aria-hidden="true" />
          <p className="relative pr-8 text-[15px] font-medium leading-relaxed text-navy-800">“{dialogue}”</p>
          <footer className="mt-3 flex items-center gap-2 text-xs font-semibold text-royal-700">
            <span className="h-1 w-6 rounded-full bg-sun-400" aria-hidden="true" />
            {SITUATION_LABELS[activeSituation]} · {mentor.name}
          </footer>
        </blockquote>

        <p className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-navy-400">
          <span>
            Original character · English dialogue · Mood: {MUSIC_MOOD_BY_SITUATION[activeSituation]}
            <ArrowRight className="ml-1 inline h-3 w-3" aria-hidden="true" />
            music player
          </span>
          <span>Advice is separate from expense recording.</span>
        </p>
      </div>
    </section>
  );
}

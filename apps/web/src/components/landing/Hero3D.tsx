import { Component, Suspense, lazy, useEffect, useState, type ReactNode } from 'react';
import { Flame } from 'lucide-react';
import { PiggyFallback } from './PiggyFallback';

const LazyPiggyScene = lazy(() => import('./PiggyScene'));

class SceneErrorBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { hasError: boolean }> {
  constructor(props: { fallback: ReactNode; children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  override componentDidCatch(): void {
    // WebGL context failures fall back to the static illustration; nothing to report to users.
  }

  override render(): ReactNode {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

function supportsWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function isSmallScreen(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 767px)').matches;
}

/**
 * Lazy-loads the React Three Fiber piggy bank scene on capable desktop browsers.
 * Mobile, reduced-motion and unsupported devices receive the static SVG illustration.
 */
export function Hero3D(): JSX.Element {
  const [mode, setMode] = useState<'fallback' | 'scene'>('fallback');

  useEffect(() => {
    if (prefersReducedMotion() || isSmallScreen() || !supportsWebGL()) {
      setMode('fallback');
      return;
    }
    setMode('scene');
  }, []);

  return (
    <div className="relative mx-auto w-full max-w-[560px]">
      <div className="pointer-events-none absolute -inset-6 -z-10 rounded-[3rem] bg-hero-glow blur-2xl" aria-hidden="true" />
      <div className="relative aspect-[520/440] w-full overflow-hidden rounded-[2rem] border border-white/80 bg-gradient-to-br from-white via-royal-50 to-royal-100 shadow-lift sm:rounded-[2.5rem]">
        <div className="absolute inset-0" data-testid="hero-visual">
          {mode === 'scene' ? (
            <SceneErrorBoundary fallback={<PiggyFallback />}>
              <Suspense fallback={<PiggyFallback />}>
                <LazyPiggyScene />
              </Suspense>
            </SceneErrorBoundary>
          ) : (
            <PiggyFallback />
          )}
        </div>
        <div className="pointer-events-none absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full border border-white/80 bg-white/85 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-royal-700 shadow-sm backdrop-blur">
          <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
          Wallet watchdog on duty
        </div>
        <div className="pointer-events-none absolute bottom-4 right-4 inline-flex items-center gap-2 rounded-2xl border border-white/80 bg-white/90 px-3.5 py-2.5 text-xs font-semibold text-navy shadow-card backdrop-blur">
          <span className="grid h-7 w-7 place-items-center rounded-full bg-sun-100 text-sun-600">
            <Flame className="h-4 w-4" aria-hidden="true" />
          </span>
          Roast level: extra crispy
        </div>
        <p className="sr-only">
          A 3D pink piggy bank with a golden coin hovering above its slot while more coins float around it.
        </p>
      </div>
    </div>
  );
}

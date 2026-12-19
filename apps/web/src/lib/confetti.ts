import confetti from 'canvas-confetti';

const BRAND_COLORS = ['#2f4bd8', '#566ff0', '#ffc93c', '#ffd95e', '#ffffff'];

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Lightweight celebration for completed allowance setup. */
export function celebrateAllowanceSetup(): void {
  if (prefersReducedMotion()) return;
  confetti({
    particleCount: 70,
    spread: 62,
    startVelocity: 34,
    origin: { y: 0.68 },
    colors: BRAND_COLORS,
    scalar: 0.9,
    disableForReducedMotion: true,
  });
}

/** Elegant two-sided burst for savings milestones. */
export function celebrateSavingsMilestone(): void {
  if (prefersReducedMotion()) return;
  const shared = { colors: BRAND_COLORS, disableForReducedMotion: true, scalar: 0.95, ticks: 170 } as const;
  confetti({ ...shared, particleCount: 55, spread: 58, angle: 60, origin: { x: 0.08, y: 0.75 } });
  window.setTimeout(() => {
    confetti({ ...shared, particleCount: 55, spread: 58, angle: 120, origin: { x: 0.92, y: 0.75 } });
  }, 160);
}

/** Small burst used for successful guest-data import. */
export function celebrateImport(): void {
  if (prefersReducedMotion()) return;
  confetti({
    particleCount: 45,
    spread: 55,
    startVelocity: 28,
    origin: { y: 0.7 },
    colors: BRAND_COLORS,
    scalar: 0.85,
    disableForReducedMotion: true,
  });
}

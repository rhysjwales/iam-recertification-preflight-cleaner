/**
 * Campaign readiness score. Starts at 100 and subtracts 5 per Critical, 3 per High, 1 per Medium
 * and 0.25 per Low finding, floored at 0. The bands are a planning aid, not a standard.
 */
import type { Severity } from '../shell/severity';

export type ReadinessBand = 'Ready' | 'Review first' | 'Not ready';

export const SCORE_WEIGHTS: Record<Severity, number> = { Critical: 5, High: 3, Medium: 1, Low: 0.25 };

export function readinessScore(counts: Record<Severity, number>): number {
  const raw =
    100 -
    SCORE_WEIGHTS.Critical * counts.Critical -
    SCORE_WEIGHTS.High * counts.High -
    SCORE_WEIGHTS.Medium * counts.Medium -
    SCORE_WEIGHTS.Low * counts.Low;
  return Math.max(0, Math.round(raw * 100) / 100);
}

export function readinessBand(score: number): ReadinessBand {
  if (score >= 90) return 'Ready';
  if (score >= 70) return 'Review first';
  return 'Not ready';
}

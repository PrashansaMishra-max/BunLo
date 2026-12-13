import { ScoreStatus } from './types';

export const COLORS = {
  bg: '#F4F6F9',
  surface: '#FFFFFF',
  surfaceMuted: '#EEF2F6',
  border: '#D7DFE8',
  borderStrong: '#B5C2D1',
  text: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',
  primary: '#1D4ED8',
  primarySoft: '#DBEAFE',
  primaryText: '#1E3A8A',

  successBg: '#DCFCE7',
  successBorder: '#86EFAC',
  successText: '#166534',

  warningBg: '#FEF3C7',
  warningBorder: '#FCD34D',
  warningText: '#92400E',

  dangerBg: '#FEE2E2',
  dangerBorder: '#FCA5A5',
  dangerText: '#991B1B',

  slateBg: '#F1F5F9',
  slateBorder: '#CBD5E1',
  slateText: '#475569',
};

export function getGradeTone(percent: number | null) {
  if (percent === null || percent === undefined) {
    return { bg: COLORS.slateBg, border: COLORS.slateBorder, text: COLORS.slateText };
  }
  if (percent >= 80) {
    return { bg: COLORS.successBg, border: COLORS.successBorder, text: COLORS.successText };
  }
  if (percent >= 70) {
    return { bg: COLORS.primarySoft, border: '#93C5FD', text: COLORS.primaryText };
  }
  if (percent >= 60) {
    return { bg: COLORS.warningBg, border: COLORS.warningBorder, text: COLORS.warningText };
  }
  return { bg: COLORS.dangerBg, border: COLORS.dangerBorder, text: COLORS.dangerText };
}

export function getScoreStatusStyle(status: ScoreStatus) {
  switch (status) {
    case 'graded':
      return {
        bg: COLORS.successBg,
        border: COLORS.successBorder,
        text: COLORS.successText,
        shortTag: 'OK',
        label: 'Graded',
      };
    case 'late':
      return {
        bg: COLORS.warningBg,
        border: COLORS.warningBorder,
        text: COLORS.warningText,
        shortTag: 'LATE',
        label: 'Late',
      };
    case 'missing':
      return {
        bg: COLORS.dangerBg,
        border: COLORS.dangerBorder,
        text: COLORS.dangerText,
        shortTag: 'MISS',
        label: 'Missing',
      };
    case 'not_graded':
    default:
      return {
        bg: COLORS.slateBg,
        border: COLORS.slateBorder,
        text: COLORS.slateText,
        shortTag: 'PEND',
        label: 'Not graded',
      };
  }
}

export function formatTimeAgo(isoDate: string | null): string {
  if (!isoDate) return 'Never synced';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(isoDate).getTime()) / 1000));
  if (diffSec < 10) return 'just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  return `${diffHr}h ago`;
}

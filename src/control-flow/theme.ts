/** Colours and fonts of the control-flow view, taken from the design mock-ups. */
export const CF_THEME = {
  background: '#f7f8fa',
  grid: '#e3e6eb',
  font: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  text: '#111827',
  muted: '#6b7280',

  quantum: '#4b5563',
  classical: '#c2620c',
  faint: '#c4c9d1',

  opFill: '#ffffff',
  opStroke: '#d4d8de',
  unknownFill: '#f3f4f6',
  unknownStroke: '#9ca3af',

  boxStroke: '#f0c88c',
  boxFill: '#ffffff',
  regionFill: '#f4f5fe',
  regionStroke: '#8e93ea',
  regionLabel: '#4f55d8',

  conditionFill: '#fffbeb',
  conditionStroke: '#e3a548',
  conditionText: '#b45309',
  diamond: '#d97706',
} as const;

export const kindColour = (kind: 'quantum' | 'classical') => (kind === 'classical' ? CF_THEME.classical : CF_THEME.quantum);

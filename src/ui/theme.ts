// Design tokens. Charcoal background, white text, yellow accent. Use these instead of ad-hoc hex codes.
export const color = {
  bg: '#161719', surface: '#1F2023', raised: '#28292D', ink: '#F4F4F1', textSecondary: '#CFD0D2',
  muted: '#9C9EA3', border: '#2E3034', borderStrong: '#45474C', segmentBg: '#28292D',
  accent: '#FFD23F', // yellow — fills only, always with onAccent text on it
  onAccent: '#161719',
  termBg: '#3B3214', termText: '#FFDC6B', // workshop-term chips/highlights
  uncertainBg: '#1C2740', uncertainText: '#BCD0FF', uncertainAccent: '#7398FF',
  successBg: '#16301F', successText: '#93E2B1',
  // recording screen (same palette)
  dBg: '#161719', dSurface: '#1F2023', dRaised: '#28292D', dBorder: '#2E3034',
  dText: '#F4F4F1', dMuted: '#9C9EA3', dTermBg: '#3B3214', dTermText: '#FFDC6B',
  recRed: '#FF6B5E',
  // mic button halo (accent at 10% / 18%)
  ringOuter: 'rgba(255,210,63,0.10)', ringInner: 'rgba(255,210,63,0.18)',
  scrim: 'rgba(0,0,0,0.72)',
} as const

/** One corner radius everywhere (8 px); `pill` only for circles and dots. */
export const radius = { card: 8, input: 8, chip: 8, pill: 999 } as const

export const font = {
  display: 'InriaSans_700Bold',
  heading: 'InriaSans_700Bold',
  body: 'InriaSans_400Regular', medium: 'InriaSans_400Regular', semibold: 'InriaSans_700Bold', bold: 'InriaSans_700Bold',
  kannada: 'NotoSansKannada_400Regular', kannadaBold: 'NotoSansKannada_600SemiBold',
} as const

export const size = {
  title: 28, subTitle: 22, body: 16, transcript: 18, transcriptLive: 20,
  label: 14, caption: 13, overline: 12,
} as const

export const space = { screen: 20, cardV: 14, cardH: 16, gapS: 8, gapM: 12, gapL: 16 } as const

/** Minimum touch target and primary CTA height. */
export const touch = { min: 44, cta: 52 } as const

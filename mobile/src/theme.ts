/** Design tokens. The look is warm off-white, a deep green-black for actions, sage highlights and antique gold; clay is kept for urgent help and errors. */
export const colors = {
  /** Warm off-white: the page. */
  paper: '#F6F5F0',
  /** A lighter off-white for cards and fields that sit on the page. */
  milk: '#FCFBF8',
  /** Sage, thinned: soft panels, chips and highlights. */
  lichen: '#DCE3D3',
  lichenDeep: '#C3CFBA',
  /** Sage, as it is in the palette. */
  sage: '#78947F',
  /** The action colour: a deep green-black for buttons, active states and marks. */
  moss: '#1F2B26',
  /** The same, deepened: links and text on light, pressed states. */
  mossDeep: '#16201C',
  /** Forest: dark panels, footers and the strongest text. */
  fern: '#17211D',
  /** Greens from darkest to lightest: dark panels, own chat bubbles, selected tabs and headings. (Named for the browns they replaced.) */
  cocoa: '#1F2B26',
  chocolate: '#33423B',
  mocha: '#6B7A70',
  latte: '#E7EADF',
  /** Text is a near-black green. */
  ink: '#1E2723',
  muted: '#5F6A63',
  line: '#E4E1D8',
  /** Antique gold: accents and marks. Too light for text on off-white; use sunInk for gold text. */
  sun: '#B08A4F',
  sunSoft: '#F1E8D2',
  sunInk: '#5B3F1A',
  clay: '#B2412B',
  claySoft: '#F3DDD3',
  white: '#FFFFFF',
  /** The page behind the app column on wide screens (web). */
  backdrop: '#E9E7DF',
} as const

export const font = {
  serif: 'Outfit_500Medium',
  serifMedium: 'Outfit_500Medium',
  serifItalic: 'Outfit_400Regular',
  sans: 'Outfit_400Regular',
  sansItalic: 'Outfit_400Regular',
  sansSemi: 'Outfit_500Medium',
  sansBold: 'Outfit_600SemiBold',
  light: 'Outfit_300Light',
  /** The handwritten notes and sketches. */
  hand: 'Caveat_500Medium',
} as const

export const radius = { lg: 28, md: 20, sm: 14, pill: 999 } as const
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const

/** The tab bar floats above content, so scrolling screens need this much room at the bottom. */
export const DOCK_SPACE = 96
/** The therapist portal is a desktop web app, so it gets a wide column. */
export const PORTAL_WIDTH = 1180
/** The landing page is a wide marketing page. */
export const LANDING_WIDTH = 1440
export const MAX_WIDTH = 480

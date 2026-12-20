import { TextStyle } from 'react-native';

// Typographie alignée sur le web : Archivo pour les titres et le texte,
// IBM Plex Mono pour les surétiquettes, chiffres et données.
export const Fonts = {
  regular:    'Archivo_400Regular',
  medium:     'Archivo_500Medium',
  semibold:   'Archivo_600SemiBold',
  bold:       'Archivo_700Bold',
  extrabold:  'Archivo_800ExtraBold',
  mono:       'IBMPlexMono_400Regular',
  monoMedium: 'IBMPlexMono_500Medium',
} as const;

export const Typography: Record<string, TextStyle> = {
  display:  { fontFamily: Fonts.extrabold, fontSize: 28, letterSpacing: -0.4 },
  h1:       { fontFamily: Fonts.bold, fontSize: 21, letterSpacing: -0.25 },
  h2:       { fontFamily: Fonts.bold, fontSize: 17, letterSpacing: -0.15 },
  h3:       { fontFamily: Fonts.semibold, fontSize: 15 },
  body:     { fontFamily: Fonts.regular, fontSize: 14 },
  bodyBold: { fontFamily: Fonts.semibold, fontSize: 14 },
  caption:  { fontFamily: Fonts.medium, fontSize: 12, letterSpacing: 0.1 },
  label:    { fontFamily: Fonts.monoMedium, fontSize: 10, letterSpacing: 0.9, textTransform: 'uppercase' },
  micro:    { fontFamily: Fonts.monoMedium, fontSize: 9.5, letterSpacing: 0.5, textTransform: 'uppercase' },
};

export type TypographyVariant = keyof typeof Typography;

// ════════════════════════════════════════════════════════════════
// SYSTÈME DE COULEURS FAUCON — identité éditoriale marine & papier
// ════════════════════════════════════════════════════════════════
// Même langage visuel que le web : marine profond pour l'ossature,
// papier minéral pour les surfaces, cyan et or réservés aux accents
// utiles (statut, action, données). Aucun dégradé décoratif, aucun
// halo lumineux : les surfaces sont opaques, les bordures fines.
//
// Les noms historiques (blue*, cyan*, gold*, primary*, ...) sont
// conservés pour que tous les écrans et la carte restent compatibles.

export const Colors = {
  // ── BLEU MARINE — couleur de marque ──
  blue50:  '#E8EEF1',
  blue100: '#D2DEE3',
  blue200: '#A9C0CA',
  blue300: '#7BA0AF',
  blue400: '#3F7891',
  blue500: '#225E78',
  blue600: '#174A66', // marine de marque (boutons, liens, onglets actifs)
  blue700: '#10384F', // état pressé
  blue800: '#061A28', // marine profond — en-têtes, tab bar
  blue900: '#04101F', // marine le plus sombre

  // ── CYAN — accent de données, usage rare ──
  cyan50:  '#E4F2F3',
  cyan100: '#C4E4E6',
  cyan200: '#8FCFD3',
  cyan300: '#59B8BF',
  cyan400: '#2C9BA8', // accent principal sur fond sombre
  cyan500: '#248592',
  cyan600: '#1F7480',
  cyan700: '#175A64', // texte/icône sur fond cyan50

  // ── OR — accent d'action / éléments clés, très rare ──
  gold50:  '#FAF1DF',
  gold100: '#F3E0BA',
  gold200: '#E9C987',
  gold300: '#DCB054',
  gold400: '#C9921F', // fond d'accent (texte marine)
  gold500: '#AE7C18',
  gold600: '#8F6411',
  gold700: '#6F4C0C',
  goldText: '#6F4C0C', // texte/icône sur fond gold50

  // ── NEUTRES — papier minéral et encre, jamais de gris bleuté générique ──
  neutral0:   '#F4F2EC', // papier — fond d'app
  neutral50:  '#EDEAE1', // surfaces secondaires
  neutral100: '#E2DED3', // séparateurs / bordures
  neutral200: '#CFCBBE',
  neutral300: '#AEB2AE',
  neutral500: '#7B8791',
  neutral600: '#5D6A74',
  neutral700: '#3A4750',
  neutral900: '#0F1E28', // encre

  // ── SURFACES SOMBRES — en-têtes, tab bar, panneaux ──
  darkBg:            '#04101F',
  darkSurface:       '#061A28',
  darkSurfaceAlt:    '#0B2434',
  darkBorder:        '#1D3A4A',
  darkTextPrimary:   '#FFFFFF',
  darkTextSecondary: '#A9C0CB',

  // ── SÉMANTIQUE — distincte de la marque ──
  success:       '#1D8A5B',
  successStrong: '#146C46',
  successTint:   '#E4F3EB',

  warning:       '#C9821B',
  warningStrong: '#8F5B0E',
  warningTint:   '#FBEFD9',

  danger:        '#C0392B',
  dangerStrong:  '#962C21',
  dangerTint:    '#F9E6E2',

  white: '#FFFFFF',
  black: '#000000',

  // ── Alias sémantiques (lisibilité du code dans les écrans) ──
  primary:       '#174A66',
  primaryDark:   '#061A28',
  primaryLight:  '#E3ECEF',
  accent:        '#2C9BA8',
  accentDark:    '#175A64',
  accentLight:   '#E2F1F2',
  action:        '#C9921F',
  info:          '#2C7FA0', // position utilisateur sur la carte
  offWhite:      '#F4F2EC',
  textPrimary:   '#0F1E28',
  textSecondary: '#3A4750',
  textMuted:     '#5D6A74',
  border:        '#DCD9CE',
  blue:          '#174A66',

  // ── Alias legacy conservés pour compatibilité ──
  primary50:  '#E8EEF1',
  primary100: '#D2DEE3',
  primary300: '#7BA0AF',
  primary600: '#174A66',
  primary700: '#10384F',
  accent700:  '#175A64',
} as const;

// Dégradés historiques neutralisés : chaque paire pointe vers une
// surface solide de la palette pour qu'aucun écran restant n'affiche
// de dégradé décoratif.
export const Gradients = {
  primary: ['#174A66', '#174A66'] as const,
  navy:    ['#061A28', '#061A28'] as const,
  hero:    ['#04101F', '#04101F', '#04101F'] as const,
  glow:    ['#2C9BA8', '#2C9BA8'] as const,
  gold:    ['#C9921F', '#C9921F'] as const,
  glass:   ['#061A28', '#061A28'] as const,
} as const;

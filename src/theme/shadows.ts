// Ombres discrètes : l'identité éditoriale privilégie les bordures fines
// aux élévations marquées. Les exports historiques restent disponibles
// pour les composants qui les importent, avec une intensité réduite.
const base = {
  shadowColor: '#04101F',
  shadowOffset: { width: 0, height: 1 },
  shadowOpacity: 0.05,
  shadowRadius: 3,
  elevation: 1,
} as const;

export const CardShadow = base;

export const ElevatedShadow = {
  shadowColor: '#04101F',
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.12,
  shadowRadius: 10,
  elevation: 4,
} as const;

// Halos historiques neutralisés (aucun glow dans le nouveau langage).
export const GlowShadow = base;
export const GlowShadowCyan = base;
export const GlowShadowGold = base;

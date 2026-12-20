import { View, Text, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '../../constants/colors';
import { Spacing } from '../../constants/spacing';
import { Fonts } from '../../theme/typography';
import Logo from './Logo';

interface BrandBarProps {
  /** En-tête marine avec titre d'écran (Dispositifs, Alertes, Profil). */
  title?: string;
  right?: React.ReactNode;
}

// En-tête unique de l'application : surface marine opaque, logo/surétiquette
// et titre, sans dégradé. La variante claire reste disponible pour les écrans
// qui n'ont pas de titre.
export default function BrandBar({ title, right }: BrandBarProps) {
  const insets = useSafeAreaInsets();

  if (title) {
    return (
      <View style={[styles.barColored, { paddingTop: insets.top + Spacing.sm }]}>
        <View style={styles.left}>
          <Logo tone="white" size={20} showWordmark={false} />
          <Text style={styles.title}>{title}</Text>
        </View>
        {right}
      </View>
    );
  }

  return (
    <View style={[styles.bar, { paddingTop: insets.top + 8 }]}>
      <Logo tone="color" size={20} />
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection:     'row',
    alignItems:        'center',
    justifyContent:    'space-between',
    paddingBottom:     10,
    paddingHorizontal: 16,
    backgroundColor:   Colors.white,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  barColored: {
    flexDirection:     'row',
    alignItems:        'center',
    justifyContent:    'space-between',
    gap:               12,
    paddingBottom:     14,
    paddingHorizontal: 16,
    backgroundColor:   Colors.darkSurface,
  },
  left: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           10,
    flex:          1,
  },
  title: {
    fontFamily:   Fonts.bold,
    fontSize:     19,
    letterSpacing: -0.2,
    color:        Colors.white,
  },
});

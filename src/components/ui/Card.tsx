import { View, ViewStyle, StyleSheet } from 'react-native';
import { Colors } from '../../constants/colors';
import { Spacing } from '../../constants/spacing';

interface Props {
  children: React.ReactNode;
  style?: ViewStyle;
  padded?: boolean;
  /** `default` : carte papier bordée. `elevated` : même carte avec une ombre
   *  discrète pour les panneaux flottants. `glass` : surface marine opaque
   *  posée sur la carte. */
  variant?: 'default' | 'elevated' | 'glass';
}

export default function Card({ children, style, padded = true, variant = 'default' }: Props) {
  return (
    <View
      style={[
        styles.base,
        variant === 'default' && styles.default,
        variant === 'elevated' && styles.elevated,
        variant === 'glass' && styles.glass,
        padded && styles.padded,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: 4,
  },
  default: {
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  elevated: {
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: Colors.darkBg,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 4,
  },
  glass: {
    backgroundColor: Colors.darkSurface,
    borderWidth: 1,
    borderColor: Colors.darkBorder,
  },
  padded: {
    padding: Spacing.lg,
  },
});

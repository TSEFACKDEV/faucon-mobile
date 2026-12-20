import { TouchableOpacity, ViewStyle, StyleSheet, Text } from 'react-native';
import { Colors } from '../../constants/colors';
import { Spacing } from '../../constants/spacing';
import { Fonts } from '../../theme/typography';

interface Props {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  style?: ViewStyle;
}

// Filtre sobre : rectangle à coin net, sélection en marine plein.
export default function Chip({ label, selected = false, onPress, style }: Props) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.75}
      style={[styles.base, selected ? styles.selected : styles.unselected, style]}
      accessibilityRole="button"
      accessibilityState={{ selected }}
    >
      <Text style={[styles.label, selected && styles.labelSelected]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  base: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
    borderRadius: 3,
    borderWidth: 1,
  },
  selected: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  unselected: {
    backgroundColor: Colors.white,
    borderColor: Colors.border,
  },
  label: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  labelSelected: {
    color: Colors.white,
    fontFamily: Fonts.semibold,
  },
});

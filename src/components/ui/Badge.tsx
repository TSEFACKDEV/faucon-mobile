import { View, ViewStyle, StyleSheet } from 'react-native';
import { Colors } from '../../constants/colors';
import AppText from './Typography';

interface Props {
  label: string | number;
  tone?: 'primary' | 'accent' | 'success' | 'warning' | 'danger' | 'neutral';
  style?: ViewStyle;
}

const TONES: Record<string, { bg: string; fg: string; border: string }> = {
  primary: { bg: Colors.primaryLight, fg: Colors.primary, border: Colors.blue200 },
  accent:  { bg: Colors.accentLight,  fg: Colors.accentDark, border: Colors.cyan100 },
  success: { bg: Colors.successTint,  fg: Colors.successStrong, border: Colors.success + '40' },
  warning: { bg: Colors.warningTint,  fg: Colors.warningStrong, border: Colors.warning + '40' },
  danger:  { bg: Colors.dangerTint,   fg: Colors.dangerStrong, border: Colors.danger + '40' },
  neutral: { bg: Colors.neutral100,   fg: Colors.neutral700, border: Colors.neutral200 },
};

// Pastille d'état sobre : rectangle à coin net, filet fin, texte mono.
export default function Badge({ label, tone = 'primary', style }: Props) {
  const t = TONES[tone];
  return (
    <View style={[styles.base, { backgroundColor: t.bg, borderColor: t.border }, style]}>
      <AppText variant="micro" color={t.fg}>{label}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 2,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
});

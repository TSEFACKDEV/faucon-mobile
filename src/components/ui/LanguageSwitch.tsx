import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useI18n } from '../../i18n';
import { Fonts } from '../../theme/typography';

interface Props {
  tone?: 'light' | 'dark';
}

// Sélecteur de langue segmenté, à coins nets.
export default function LanguageSwitch({ tone = 'dark' }: Props) {
  const { language, setLanguage } = useI18n();
  const isDark = tone === 'dark';

  return (
    <View style={[styles.wrap, isDark ? styles.wrapDark : styles.wrapLight]}>
      {(['fr', 'en'] as const).map((value) => {
        const active = language === value;
        return (
          <TouchableOpacity
            key={value}
            onPress={() => setLanguage(value)}
            activeOpacity={0.8}
            style={[
              styles.option,
              active && (isDark ? styles.optionActiveDark : styles.optionActiveLight),
            ]}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
          >
            <Text
              style={[
                styles.label,
                isDark ? styles.labelDark : styles.labelLight,
                active && (isDark ? styles.labelActiveDark : styles.labelActiveLight),
              ]}
            >
              {value.toUpperCase()}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    borderRadius: 3,
    borderWidth: 1,
    overflow: 'hidden',
  },
  wrapDark: { borderColor: 'rgba(255,255,255,0.22)', backgroundColor: 'rgba(255,255,255,0.06)' },
  wrapLight: { borderColor: '#DCD9CE', backgroundColor: '#FFFFFF' },
  option: {
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  optionActiveDark: { backgroundColor: '#FFFFFF' },
  optionActiveLight: { backgroundColor: '#174A66' },
  label: { fontFamily: Fonts.monoMedium, fontSize: 10, letterSpacing: 0.4 },
  labelDark: { color: 'rgba(255,255,255,0.65)' },
  labelLight: { color: '#5D6A74' },
  labelActiveDark: { color: '#061A28' },
  labelActiveLight: { color: '#FFFFFF' },
});

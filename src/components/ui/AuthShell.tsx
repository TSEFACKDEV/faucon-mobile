import { ReactNode } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
  Text,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '../../constants/colors';
import { Spacing } from '../../constants/spacing';
import { Fonts } from '../../theme/typography';
import Logo from './Logo';
import LanguageSwitch from './LanguageSwitch';
import AppText from './Typography';
import { useI18n } from '../../i18n';

interface Props {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}

// Ossature commune des écrans de connexion et d'inscription : en-tête marine
// compact, sélecteur de langue, puis formulaire sur fond papier.
export default function AuthShell({ title, subtitle, children, footer }: Props) {
  const { tr } = useI18n();
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.flex}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <View style={[styles.header, { paddingTop: insets.top + Spacing.lg }]}>
            <View style={styles.headerTop}>
              <Logo tone="white" size={30} />
              <LanguageSwitch tone="dark" />
            </View>
            <View style={styles.headerText}>
              <AppText variant="label" color={Colors.cyan300}>
                {tr('Tour de contrôle', 'Control tower')}
              </AppText>
              <Text style={styles.brandLine}>
                {tr('Vos conteneurs, du port au dépôt.', 'Your containers, from port to depot.')}
              </Text>
            </View>
          </View>

          <View style={styles.sheet}>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.subtitle}>{subtitle}</Text>
            {children}
            <View style={styles.footer}>{footer}</View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

interface FooterLinkProps {
  prompt: string;
  action: string;
  onPress: () => void;
}

export function AuthFooterLink({ prompt, action, onPress }: FooterLinkProps) {
  return (
    <View style={styles.linkRow}>
      <Text style={styles.linkPrompt}>{prompt} </Text>
      <TouchableOpacity onPress={onPress} hitSlop={8}>
        <Text style={styles.linkAction}>{action}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: Colors.darkSurface },
  scroll: { flexGrow: 1, backgroundColor: Colors.offWhite },
  header: {
    backgroundColor: Colors.darkSurface,
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xl + 8,
    gap: Spacing.xl,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerText: { gap: 8 },
  brandLine: {
    fontFamily: Fonts.bold,
    fontSize: 24,
    lineHeight: 29,
    letterSpacing: -0.4,
    color: Colors.white,
    maxWidth: 300,
  },
  sheet: {
    flex: 1,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.xxl,
  },
  title: {
    fontFamily: Fonts.bold,
    fontSize: 22,
    letterSpacing: -0.3,
    color: Colors.textPrimary,
  },
  subtitle: {
    fontFamily: Fonts.regular,
    fontSize: 14,
    color: Colors.textSecondary,
    marginTop: 4,
    marginBottom: Spacing.xl,
  },
  footer: { marginTop: Spacing.xl },
  linkRow: { flexDirection: 'row', justifyContent: 'center' },
  linkPrompt: { fontFamily: Fonts.regular, fontSize: 14, color: Colors.textSecondary },
  linkAction: { fontFamily: Fonts.semibold, fontSize: 14, color: Colors.primary },
});

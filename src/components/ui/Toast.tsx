import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
  runOnJS,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '../../constants/colors';
import { Spacing } from '../../constants/spacing';
import { ElevatedShadow } from '../../theme/shadows';
import { useToastStore } from '../../store/toastStore';
import AppText from './Typography';

const ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  info: 'information-circle-outline',
  success: 'checkmark-circle-outline',
  danger: 'alert-circle-outline',
};

export default function Toast() {
  const { message, variant, hide } = useToastStore();
  const insets = useSafeAreaInsets();
  const translateY = useSharedValue(-120);
  const opacity = useSharedValue(0);

  useEffect(() => {
    if (!message) return;

    translateY.value = withTiming(0, { duration: 240, easing: Easing.out(Easing.cubic) });
    opacity.value = withTiming(1, { duration: 180 });

    const timer = setTimeout(() => {
      translateY.value = withTiming(-120, { duration: 200 });
      opacity.value = withTiming(0, { duration: 180 }, (finished) => {
        if (finished) runOnJS(hide)();
      });
    }, 2800);

    return () => clearTimeout(timer);
  }, [message]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
    opacity: opacity.value,
  }));

  if (!message) return null;

  const tone =
    variant === 'danger' ? Colors.danger :
    variant === 'success' ? Colors.success :
    Colors.primary;

  return (
    <Animated.View style={[styles.container, { top: insets.top + Spacing.sm, borderLeftColor: tone }, animatedStyle]}>
      <Ionicons name={ICONS[variant]} size={18} color={tone} />
      <AppText variant="bodyBold" style={styles.text}>{message}</AppText>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: Spacing.lg,
    right: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.white,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: Colors.border,
    borderLeftWidth: 3,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    ...ElevatedShadow,
    zIndex: 999,
  },
  text: { flex: 1 },
});

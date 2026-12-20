import {
  Pressable,
  Text,
  ActivityIndicator,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { Colors } from '../../constants/colors';
import { Fonts } from '../../theme/typography';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface ButtonProps {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'danger' | 'gold';
  size?: 'sm' | 'md' | 'lg';
  style?: ViewStyle;
}

const SIZES: Record<string, { height: number; fontSize: number }> = {
  sm: { height: 40, fontSize: 13 },
  md: { height: 50, fontSize: 14 },
  lg: { height: 54, fontSize: 15 },
};

// Boutons solides, coins nets, aucune ombre ni dégradé : une seule couleur
// par intention. Le retour tactile se limite à un léger enfoncement.
export default function Button({
  label,
  onPress,
  loading = false,
  disabled = false,
  variant = 'primary',
  size = 'md',
  style,
}: ButtonProps) {
  const isDisabled = disabled || loading;
  const s = SIZES[size];

  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const onPressIn  = () => { scale.value = withTiming(0.985, { duration: 100 }); };
  const onPressOut = () => { scale.value = withTiming(1, { duration: 140 }); };

  const spinnerColor =
    variant === 'secondary' ? Colors.primary :
    variant === 'danger' ? Colors.danger :
    variant === 'gold' ? Colors.primaryDark :
    Colors.white;

  return (
    <AnimatedPressable
      style={[
        styles.base,
        styles[variant],
        { height: s.height },
        isDisabled && styles.disabled,
        style,
        animatedStyle,
      ]}
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
    >
      {loading ? (
        <ActivityIndicator color={spinnerColor} size="small" />
      ) : (
        <Text style={[styles.label, { fontSize: s.fontSize }, styles[`${variant}Label`]]}>
          {label}
        </Text>
      )}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    borderRadius: 4,
    paddingHorizontal: 16,
  },
  primary: {
    backgroundColor: Colors.primary,
  },
  gold: {
    backgroundColor: Colors.gold400,
  },
  secondary: {
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  danger: {
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.danger,
  },
  disabled: {
    opacity: 0.45,
  },
  label: {
    fontFamily: Fonts.semibold,
    letterSpacing: 0.1,
  },
  primaryLabel: { color: Colors.white },
  goldLabel: { color: Colors.primaryDark },
  secondaryLabel: { color: Colors.primary },
  dangerLabel: { color: Colors.dangerStrong },
});

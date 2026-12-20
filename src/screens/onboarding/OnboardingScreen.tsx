import { View, StyleSheet, useWindowDimensions, TouchableOpacity, NativeSyntheticEvent, NativeScrollEvent } from 'react-native';
import { useRef, useState } from 'react';
import Animated, {
  useSharedValue,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  interpolate,
  Extrapolation,
  SharedValue,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '../../constants/colors';
import { Spacing } from '../../constants/spacing';
import { Fonts } from '../../theme/typography';
import { ONBOARDING_SLIDES, OnboardingSlide } from '../../constants/onboarding';
import { useOnboardingStore } from '../../store/onboardingStore';
import AppText from '../../components/ui/Typography';
import Button from '../../components/ui/Button';
import Logo from '../../components/ui/Logo';
import { useI18n } from '../../i18n';

interface SlideProps {
  item: OnboardingSlide;
  index: number;
  scrollX: SharedValue<number>;
  width: number;
}

function Slide({ item, index, scrollX, width }: SlideProps) {
  const { tr } = useI18n();
  const animatedStyle = useAnimatedStyle(() => {
    const inputRange = [(index - 1) * width, index * width, (index + 1) * width];
    const opacity = interpolate(scrollX.value, inputRange, [0, 1, 0], Extrapolation.CLAMP);
    const translateY = interpolate(scrollX.value, inputRange, [16, 0, 16], Extrapolation.CLAMP);
    return { opacity, transform: [{ translateY }] };
  });

  return (
    <View style={[styles.slide, { width }]}>
      <Animated.View style={animatedStyle}>
        <View style={styles.iconTile}>
          <Ionicons name={item.icon} size={34} color={Colors.cyan300} />
        </View>
        <AppText variant="label" color={Colors.cyan600} style={styles.step}>
          {String(index + 1).padStart(2, '0')} / {String(ONBOARDING_SLIDES.length).padStart(2, '0')}
        </AppText>
        <AppText variant="h1" style={styles.title}>{tr(item.title, item.titleEn)}</AppText>
        <AppText variant="body" color={Colors.textSecondary} style={styles.subtitle}>
          {tr(item.subtitle, item.subtitleEn)}
        </AppText>
      </Animated.View>
    </View>
  );
}

function Dot({ index, scrollX, width }: { index: number; scrollX: SharedValue<number>; width: number }) {
  const animatedStyle = useAnimatedStyle(() => {
    const inputRange = [(index - 1) * width, index * width, (index + 1) * width];
    const opacity = interpolate(scrollX.value, inputRange, [0.3, 1, 0.3], Extrapolation.CLAMP);
    const widthValue = interpolate(scrollX.value, inputRange, [10, 28, 10], Extrapolation.CLAMP);
    return { width: widthValue, opacity };
  });
  return <Animated.View style={[styles.dot, animatedStyle]} />;
}

export default function OnboardingScreen() {
  const { tr } = useI18n();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const markSeen = useOnboardingStore((s) => s.markSeen);

  const listRef = useRef<Animated.FlatList<OnboardingSlide> | null>(null);
  const scrollX = useSharedValue(0);
  const [activeIndex, setActiveIndex] = useState(0);

  const onScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollX.value = event.contentOffset.x;
    },
  });

  const handleMomentumEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    setActiveIndex(Math.round(event.nativeEvent.contentOffset.x / width));
  };

  const isLast = activeIndex === ONBOARDING_SLIDES.length - 1;

  const goNext = () => {
    if (isLast) {
      markSeen();
      return;
    }
    listRef.current?.scrollToOffset({ offset: (activeIndex + 1) * width, animated: true });
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.topBar}>
        <Logo tone="white" size={22} />
        {!isLast && (
          <TouchableOpacity onPress={markSeen} style={styles.skipBtn} hitSlop={10}>
            <AppText variant="bodyBold" color={Colors.darkTextSecondary}>{tr('Passer', 'Skip')}</AppText>
          </TouchableOpacity>
        )}
      </View>

      <Animated.FlatList
        ref={listRef}
        data={ONBOARDING_SLIDES}
        keyExtractor={(_, i) => String(i)}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        bounces={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        onMomentumScrollEnd={handleMomentumEnd}
        renderItem={({ item, index }) => (
          <Slide item={item} index={index} scrollX={scrollX} width={width} />
        )}
      />

      <View style={[styles.footer, { paddingBottom: insets.bottom + Spacing.lg }]}>
        <View style={styles.dots}>
          {ONBOARDING_SLIDES.map((_, i) => (
            <Dot key={i} index={i} scrollX={scrollX} width={width} />
          ))}
        </View>

        <Button
          label={isLast ? tr('Commencer', 'Get started') : tr('Suivant', 'Next')}
          onPress={goNext}
          variant={isLast ? 'gold' : 'primary'}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.darkSurface },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.sm,
    height: 48,
  },
  skipBtn: { paddingHorizontal: Spacing.sm, paddingVertical: Spacing.xs },
  slide: {
    alignItems: 'flex-start',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl + 4,
  },
  iconTile: {
    width: 64,
    height: 64,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: Colors.darkBorder,
    backgroundColor: Colors.darkSurfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xl,
  },
  step: { marginBottom: Spacing.sm },
  title: { color: Colors.white, marginBottom: Spacing.md, lineHeight: 28 },
  subtitle: { color: Colors.darkTextSecondary, lineHeight: 21 },
  footer: { paddingHorizontal: Spacing.xl, paddingTop: Spacing.lg, gap: Spacing.xl },
  dots: { flexDirection: 'row', justifyContent: 'flex-start', alignItems: 'center', gap: 6 },
  dot: { height: 3, backgroundColor: Colors.cyan300 },
});

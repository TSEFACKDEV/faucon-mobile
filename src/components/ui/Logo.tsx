import { View, Text, StyleSheet, Image } from 'react-native';
import { Colors } from '../../constants/colors';
import { Fonts } from '../../theme/typography';

interface LogoProps {
  tone?: 'color' | 'white';
  size?: number;
  showWordmark?: boolean;
}

const FalconMark = ({ tone, size }: { tone: 'color' | 'white'; size: number }) => (
  <Image
    source={
      tone === 'white'
        ? require('../../../assets/logo/falcon-mark-white.png')
        : require('../../../assets/logo/falcon-mark-color.png')
    }
    style={{ width: size, height: size }}
    resizeMode="contain"
  />
);

export default function Logo({ tone = 'color', size = 28, showWordmark = true }: LogoProps) {
  return (
    <View style={styles.row}>
      <FalconMark tone={tone} size={size} />
      {showWordmark && (
        <Text
          style={[
            styles.wordmark,
            {
              fontSize: size * 0.5,
              color: tone === 'white' ? Colors.white : Colors.primary,
              letterSpacing: size * 0.1,
            },
          ]}
        >
          FAUCON
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  wordmark: {
    fontFamily: Fonts.extrabold,
    textTransform: 'uppercase',
  },
});

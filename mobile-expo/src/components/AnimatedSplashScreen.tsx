import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts } from '../theme/colors';

// The tagline sits in two centred lines under the app name. Each word animates in on its own.
const LINE_1 = ['AI-powered', 'study'];
const LINE_2 = ['funding', 'platform'];
const WORD_COUNT = LINE_1.length + LINE_2.length;

/**
 * Plays a short entrance animation on app launch:
 * - the genie logo fades and scales in at the center
 * - a graduation cap icon flies in from the left (the genie's left hand)
 * - a certificate/$ icon flies in from the right (the genie's right hand)
 * - the tagline "AI-powered study funding platform" appears word by word under the name
 * - everything settles, holds briefly, then fades out to reveal the app
 *
 * Calls onFinish() once the animation completes.
 */
export function AnimatedSplashScreen({ onFinish }: { onFinish: () => void }) {
  const logoScale = useRef(new Animated.Value(0.6)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const capTranslate = useRef(new Animated.Value(-90)).current;
  const capOpacity = useRef(new Animated.Value(0)).current;
  const certTranslate = useRef(new Animated.Value(90)).current;
  const certOpacity = useRef(new Animated.Value(0)).current;
  const glowOpacity = useRef(new Animated.Value(0)).current;
  const containerOpacity = useRef(new Animated.Value(1)).current;

  // One opacity + one small upward slide per tagline word
  const wordOpacity = useRef(Array.from({ length: WORD_COUNT }, () => new Animated.Value(0))).current;
  const wordShift = useRef(Array.from({ length: WORD_COUNT }, () => new Animated.Value(10))).current;

  useEffect(() => {
    const wordAnimations = wordOpacity.map((op, i) =>
      Animated.parallel([
        Animated.timing(op, { toValue: 1, duration: 380, easing: Easing.out(Easing.ease), useNativeDriver: true }),
        Animated.timing(wordShift[i], { toValue: 0, duration: 380, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      ]),
    );

    Animated.sequence([
      // Logo appears first
      Animated.parallel([
        Animated.timing(logoOpacity, { toValue: 1, duration: 450, useNativeDriver: true }),
        Animated.spring(logoScale, { toValue: 1, friction: 5, tension: 60, useNativeDriver: true }),
      ]),
      // Cap and certificate fly in from either side, as if into the genie's hands
      Animated.parallel([
        Animated.spring(capTranslate, { toValue: 0, friction: 6, tension: 50, useNativeDriver: true }),
        Animated.timing(capOpacity, { toValue: 1, duration: 350, useNativeDriver: true }),
        Animated.spring(certTranslate, { toValue: 0, friction: 6, tension: 50, useNativeDriver: true }),
        Animated.timing(certOpacity, { toValue: 1, duration: 350, useNativeDriver: true }),
        Animated.timing(glowOpacity, { toValue: 1, duration: 500, useNativeDriver: true }),
      ]),
      // The tagline settles in under the name, one word after another
      Animated.stagger(140, wordAnimations),
      // Hold for a beat so it reads clearly
      Animated.delay(700),
      // Fade the whole splash out
      Animated.timing(containerOpacity, { toValue: 0, duration: 350, easing: Easing.in(Easing.ease), useNativeDriver: true }),
    ]).start(() => onFinish());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const renderLine = (words: string[], offset: number) => (
    <View style={styles.taglineRow}>
      {words.map((word, i) => {
        const idx = offset + i;
        return (
          <Animated.Text
            key={word}
            style={[styles.taglineWord, { opacity: wordOpacity[idx], transform: [{ translateY: wordShift[idx] }] }]}
          >
            {word}
          </Animated.Text>
        );
      })}
    </View>
  );

  return (
    <Animated.View style={[styles.container, { opacity: containerOpacity }]}>
      <Animated.View style={[styles.glow, { opacity: glowOpacity }]} />

      <View style={styles.stage}>
        <Animated.View style={[styles.sideIcon, styles.leftIcon, { opacity: capOpacity, transform: [{ translateX: capTranslate }] }]}>
          <Ionicons name="school" size={30} color={colors.blue} />
        </Animated.View>

        <Animated.Image
          source={require('../../assets/splash.png')}
          style={[styles.logo, { opacity: logoOpacity, transform: [{ scale: logoScale }] }]}
          resizeMode="contain"
        />

        <Animated.View style={[styles.sideIcon, styles.rightIcon, { opacity: certOpacity, transform: [{ translateX: certTranslate }] }]}>
          <Ionicons name="ribbon" size={30} color={colors.gold} />
        </Animated.View>
      </View>

      <Animated.Text style={[styles.title, { opacity: logoOpacity }]}>
        Opportunity<Text style={{ color: colors.blue }}>Genie</Text> AI
      </Animated.Text>

      <View style={styles.tagline} accessible accessibilityLabel="AI-powered study funding platform">
        {renderLine(LINE_1, 0)}
        {renderLine(LINE_2, LINE_1.length)}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 999,
  },
  glow: {
    position: 'absolute',
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: colors.blueTint,
  },
  stage: {
    width: 220,
    height: 220,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    width: 180,
    height: 180,
  },
  sideIcon: {
    position: 'absolute',
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  leftIcon: {
    left: -6,
    bottom: 30,
  },
  rightIcon: {
    right: -6,
    bottom: 30,
  },
  title: {
    marginTop: 22,
    fontFamily: fonts.extraBold,
    fontSize: 19,
    color: colors.ink,
  },
  tagline: {
    marginTop: 22,
    alignItems: 'center',
  },
  taglineRow: {
    flexDirection: 'row',
    justifyContent: 'center',
  },
  taglineWord: {
    fontFamily: fonts.extraBold,
    fontSize: 24,
    lineHeight: 32,
    color: colors.ink,
    marginHorizontal: 4,
  },
});
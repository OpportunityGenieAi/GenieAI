import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { colors, fonts } from '../theme/colors';

// ---- Easy to tweak -----------------------------------------------------------------
const TAGLINE = 'AI-powered study funding platform';
const LOGO = require('../../assets/launch-logo.png'); // same logo as the start-up screen
const LOGO_WIDTH_RATIO = 0.62;   // logo width as a share of the screen width
const LOGO_MAX_WIDTH = 280;
const LOGO_LIFT = 28;            // moves the logo + tagline slightly above centre
const WORD_DELAY = 170;          // ms between words appearing
const HOLD_AFTER = 1000;         // ms the finished screen stays before fading out
const TEXT_FROM = '#55B8FF';     // tagline starts light blue ...
const TEXT_TO = colors.blue;     // ... and ends in the app's blue
const DOT_COLOR = '#4DA3FF';
// Blue dots: [x, y, size, opacity]; x and y are shares of the screen width and height.
const DOTS: [number, number, number, number][] = [
  [0.053, 0.091, 7, 0.75], [0.953, 0.114, 6, 0.8], [0.046, 0.192, 6, 0.7], [0.994, 0.192, 4, 0.55],
  [0.747, 0.217, 5, 0.35], [0.424, 0.241, 5, 0.4], [0.221, 0.264, 7, 0.55], [0.351, 0.275, 3, 0.35],
  [0.282, 0.279, 3, 0.3], [0.072, 0.363, 6, 0.75], [0.004, 0.349, 3, 0.4], [0.439, 0.390, 6, 0.7],
  [0.217, 0.444, 5, 0.45], [0.406, 0.436, 3, 0.45], [0.449, 0.568, 6, 0.7], [0.896, 0.560, 4, 0.4],
  [0.418, 0.642, 5, 0.35], [0.138, 0.672, 6, 0.55], [0.147, 0.679, 3, 0.45], [0.877, 0.674, 4, 0.4],
  [0.933, 0.689, 3, 0.35], [0.789, 0.713, 6, 0.75], [0.62, 0.12, 4, 0.4], [0.18, 0.78, 5, 0.5],
  [0.84, 0.80, 5, 0.45], [0.5, 0.86, 4, 0.35],
];
// -----------------------------------------------------------------------------------

/** Mix two #rrggbb colours (t = 0 gives a, t = 1 gives b). Falls back to `a` for any other format. */
function mix(a: string, b: string, t: number): string {
  const p = (c: string) => (/^#[0-9a-f]{6}$/i.test(c) ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : null);
  const x = p(a), y = p(b);
  if (!x || !y) return a;
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

let alreadyShown = false; // show once per app start, not every time the navigator re-renders

/** Animated welcome screen: floating blue dots, the logo, then the tagline appearing word by word. */
export default function AnimatedSplash() {
  const [visible, setVisible] = useState(!alreadyShown);
  const { width, height } = useWindowDimensions();
  const words = useMemo(() => TAGLINE.split(' '), []);
  const anims = useRef(words.map(() => new Animated.Value(0))).current;
  const dotIn = useRef(DOTS.map(() => new Animated.Value(0))).current;
  const dotFloat = useRef(DOTS.map(() => new Animated.Value(0))).current;
  const fade = useRef(new Animated.Value(1)).current;
  const finished = useRef(false);

  const src = Image.resolveAssetSource(LOGO);
  const ratio = src?.width && src?.height ? src.width / src.height : 1;
  const logoW = Math.min(width * LOGO_WIDTH_RATIO, LOGO_MAX_WIDTH);
  const logoH = logoW / ratio;

  // Light-blue to blue, letter by letter across the whole tagline.
  const total = TAGLINE.length;
  let at = 0;
  const wordChars = words.map((w) => {
    const chars = w.split('').map((ch, k) => ({ ch, color: mix(TEXT_FROM, TEXT_TO, (at + k) / Math.max(total - 1, 1)) }));
    at += w.length + 1;
    return chars;
  });

  const close = () => {
    if (finished.current) return;
    finished.current = true;
    alreadyShown = true;
    Animated.timing(fade, { toValue: 0, duration: 350, easing: Easing.out(Easing.quad), useNativeDriver: true })
      .start(() => setVisible(false));
  };

  useEffect(() => {
    if (!visible) return;
    const text = Animated.sequence([
      Animated.delay(350),
      Animated.stagger(
        WORD_DELAY,
        anims.map((v) => Animated.timing(v, { toValue: 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: true })),
      ),
      Animated.delay(HOLD_AFTER),
    ]);
    const dots = Animated.stagger(
      45,
      dotIn.map((v) => Animated.timing(v, { toValue: 1, duration: 600, easing: Easing.out(Easing.quad), useNativeDriver: true })),
    );
    const floats = DOTS.map((_, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(dotFloat[i], { toValue: 1, duration: 1600 + (i % 5) * 300, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          Animated.timing(dotFloat[i], { toValue: 0, duration: 1600 + (i % 5) * 300, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        ]),
      ),
    );
    dots.start();
    floats.forEach((f) => f.start());
    text.start(({ finished: ok }) => { if (ok) close(); });
    return () => { text.stop(); dots.stop(); floats.forEach((f) => f.stop()); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!visible) return null;

  return (
    <Modal transparent statusBarTranslucent animationType="none" visible onRequestClose={() => {}}>
      <Animated.View style={[st.fill, { opacity: fade }]}>
        <Pressable style={st.fill} onPress={close}>
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            {DOTS.map(([fx, fy, size, op], i) => (
              <Animated.View
                key={i}
                style={{
                  position: 'absolute', left: fx * width, top: fy * height, width: size, height: size, borderRadius: size / 2,
                  backgroundColor: DOT_COLOR,
                  opacity: dotIn[i].interpolate({ inputRange: [0, 1], outputRange: [0, op] }),
                  transform: [{ translateY: dotFloat[i].interpolate({ inputRange: [0, 1], outputRange: [-5, 5] }) }],
                }}
              />
            ))}
          </View>
          <View style={[st.center, { marginTop: -LOGO_LIFT }]}>
            <Image source={LOGO} style={{ width: logoW, height: logoH }} resizeMode="contain" />
            <View style={st.tagline}>
              {words.map((w, i) => (
                <Animated.Text
                  key={`${w}-${i}`}
                  style={[st.word, {
                    opacity: anims[i],
                    transform: [{ translateY: anims[i].interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }],
                  }]}
                >
                  {wordChars[i].map((c, k) => (
                    <Text key={k} style={{ color: c.color }}>{c.ch}</Text>
                  ))}
                </Animated.Text>
              ))}
            </View>
          </View>
        </Pressable>
      </Animated.View>
    </Modal>
  );
}

const st = StyleSheet.create({
  fill: { flex: 1, backgroundColor: '#FFFFFF' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  tagline: { marginTop: 18, width: '78%', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  word: { fontFamily: fonts.bold, fontSize: 20, lineHeight: 28, marginHorizontal: 4 },
});

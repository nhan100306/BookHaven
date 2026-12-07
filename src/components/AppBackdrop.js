import React, { useEffect, useState } from 'react';
import { Animated, Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useAppTheme } from '../theme/AppTheme';
import useReducedMotion from '../hooks/useReducedMotion';

const scenes = {
  light: {
    animation: require('../../assets/backgrounds/meadow-day.gif'),
    still: require('../../assets/backgrounds/meadow-day.jpg'),
    portraitPosition: { left: '65%', top: '50%' },
  },
  dark: {
    animation: require('../../assets/backgrounds/meadow-night.gif'),
    still: require('../../assets/backgrounds/meadow-night.jpg'),
    portraitPosition: { left: '76%', top: '50%' },
  },
};

const fadeDuration = 520;
const dayVeil = ['rgba(255,246,225,0.73)', 'rgba(249,235,204,0.45)', 'rgba(241,225,191,0.32)'];
const nightVeil = ['rgba(22,16,13,0.70)', 'rgba(27,20,16,0.47)', 'rgba(26,20,15,0.35)'];
const veilStops = [0, 0.54, 1];

export default function AppBackdrop() {
  const { mode } = useAppTheme();
  const { width, height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const scene = scenes[mode];
  const isDark = mode === 'dark';
  const [darkOpacity] = useState(() => new Animated.Value(isDark ? 1 : 0));
  const lightOpacity = darkOpacity.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });

  useEffect(() => {
    const target = isDark ? 1 : 0;
    if (reduced) {
      darkOpacity.setValue(target);
      return;
    }
    const fade = Animated.timing(darkOpacity, {
      toValue: target,
      duration: fadeDuration,
      useNativeDriver: Platform.OS !== 'web',
      isInteraction: false,
    });
    fade.start();
    return () => fade.stop();
  }, [darkOpacity, isDark, reduced]);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" aria-hidden>
      <Image
        style={StyleSheet.absoluteFill}
        source={reduced ? scene.still : scene.animation}
        placeholder={reduced ? undefined : scene.still}
        contentFit="cover"
        placeholderContentFit="cover"
        contentPosition={width < height ? scene.portraitPosition : 'center'}
        transition={reduced ? 0 : fadeDuration}
        loading="eager"
        draggable={false}
      />
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: lightOpacity }]}>
        <LinearGradient colors={dayVeil} locations={veilStops} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: darkOpacity }]}>
        <LinearGradient colors={nightVeil} locations={veilStops} style={StyleSheet.absoluteFill} />
      </Animated.View>
    </View>
  );
}

import React, { useEffect, useRef } from 'react';
import { Animated, View, StyleSheet } from 'react-native';
import { colors, radius, shadow } from '../theme/theme';

/** Cartão "fantasma" pulsando enquanto os eventos carregam */
export default function SkeletonCard({ width }) {
  const opacity = useRef(new Animated.Value(0.5)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.5, duration: 700, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return (
    <Animated.View style={[styles.card, { width, opacity }]}>
      <View style={styles.image} />
      <View style={styles.content}>
        <View style={[styles.line, { width: 90, height: 18, borderRadius: radius.pill }]} />
        <View style={[styles.line, { width: '75%', height: 20 }]} />
        <View style={[styles.line, { width: '50%' }]} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    marginBottom: 16,
    overflow: 'hidden',
    ...shadow,
  },
  image: { height: 180, backgroundColor: colors.skeleton },
  content: { padding: 14, gap: 10 },
  line: { height: 14, borderRadius: 6, backgroundColor: colors.skeleton },
});

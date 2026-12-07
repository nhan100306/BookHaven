import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

export default function useReducedMotion() {
  const [reduced, setReduced] = useState(() =>
    Platform.OS === 'web' && (globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false),
  );

  useEffect(() => {
    if (Platform.OS === 'web') {
      const media = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
      const update = ({ matches }) => setReduced(matches);
      media?.addEventListener('change', update);
      return () => media?.removeEventListener('change', update);
    }
    let mounted = true;
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (mounted) setReduced(enabled);
    }).catch(() => {});
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  return reduced;
}

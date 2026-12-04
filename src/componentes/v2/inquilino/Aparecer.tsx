import { useEffect, useState, type ReactNode } from 'react';
import { Animated } from 'react-native';

import { useReducirMovimiento } from '@/componentes/v2/useReducirMovimiento';

export function Aparecer({ children }: { children: ReactNode }) {
  const [progreso] = useState(() => new Animated.Value(0));
  const reducir = useReducirMovimiento();

  useEffect(() => {
    if (reducir) {
      progreso.setValue(1);
      return;
    }
    const entrada = Animated.timing(progreso, { toValue: 1, duration: 250, useNativeDriver: true });
    entrada.start();
    return () => entrada.stop();
  }, [progreso, reducir]);

  return (
    <Animated.View
      style={reducir ? undefined : {
        opacity: progreso,
        transform: [{ translateY: progreso.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }],
      }}
    >
      {children}
    </Animated.View>
  );
}

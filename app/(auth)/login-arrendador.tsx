import { useLocalSearchParams } from 'expo-router';

import { PantallaEntrar } from '@/componentes/v5/acceso/PantallaEntrar';

// Entrada a «Entrar»: pestaña «Con correo» con el rol arrendador.
export default function LoginArrendador() {
  const { correo } = useLocalSearchParams<{ correo?: string }>();
  return (
    <PantallaEntrar
      pestana="correo"
      rol="arrendador"
      correoInicial={typeof correo === 'string' ? correo : ''}
    />
  );
}

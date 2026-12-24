import { useLocalSearchParams } from 'expo-router';

import { PantallaEntrar } from '@/componentes/v6/acceso/PantallaEntrar';

// «Entrar» con el rol arrendador elegido.
export default function LoginArrendador() {
  const { correo } = useLocalSearchParams<{ correo?: string }>();
  return <PantallaEntrar rol="arrendador" correoInicial={typeof correo === 'string' ? correo : ''} />;
}

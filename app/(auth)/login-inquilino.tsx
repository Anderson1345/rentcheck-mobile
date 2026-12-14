import { useLocalSearchParams } from 'expo-router';

import { PantallaEntrar } from '@/componentes/v5/acceso/PantallaEntrar';

// Entrada a «Entrar»: pestaña «Con correo» con el rol inquilino. Con `codigo` (la activación de
// quien ya tenía cuenta), ese código espera en memoria a que inicie sesión.
export default function LoginInquilino() {
  const { correo, codigo } = useLocalSearchParams<{ correo?: string; codigo?: string }>();
  return (
    <PantallaEntrar
      pestana="correo"
      rol="inquilino"
      correoInicial={typeof correo === 'string' ? correo : ''}
      codigoVinculo={typeof codigo === 'string' ? codigo : undefined}
    />
  );
}

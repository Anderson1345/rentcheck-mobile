import { useLocalSearchParams } from 'expo-router';

import { PantallaEntrar } from '@/componentes/v6/acceso/PantallaEntrar';

// «Entrar» con el rol inquilino elegido. Con `codigo` (la activación de quien ya tenía cuenta), ese código espera en
// memoria a que inicie sesión.
export default function LoginInquilino() {
  const { correo, codigo } = useLocalSearchParams<{ correo?: string; codigo?: string }>();
  return (
    <PantallaEntrar
      rol="inquilino"
      correoInicial={typeof correo === 'string' ? correo : ''}
      codigoVinculo={typeof codigo === 'string' ? codigo : undefined}
    />
  );
}

import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { PantallaEntrar } from '@/componentes/v6/acceso/PantallaEntrar';
import { consumirCodigoPendiente } from '@/sesion/codigoPendiente';

// «Entrar» con el rol inquilino elegido. El código de quien ya tenía cuenta llega por memoria (o por un enlace viejo
// con `codigo`) y espera ahí a que inicie sesión.
export default function LoginInquilino() {
  const { codigo } = useLocalSearchParams<{ codigo?: string }>();
  const [pendiente] = useState(consumirCodigoPendiente);
  return (
    <PantallaEntrar
      rol="inquilino"
      codigoVinculo={pendiente ?? (typeof codigo === 'string' ? codigo : undefined)}
    />
  );
}

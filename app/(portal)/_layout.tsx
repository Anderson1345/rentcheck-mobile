import { Stack } from 'expo-router';

import { useOpcionesStack } from '@/componentes/navegacion/opcionesStack';
import { SobrePortal } from '@/componentes/v6/portal/ConPortal';

// Buscar y ver un anuncio, con o sin cuenta (R33). Aquí no va nada que necesite sesión: quien llegue desde un enlace, sea
// quien sea, lo abre. Lo que pide cuenta la pide al enviarlo (src/portal/seguir.ts).
export default function LayoutPortal() {
  const opciones = useOpcionesStack();
  return (
    <SobrePortal>
      <Stack screenOptions={opciones} />
    </SobrePortal>
  );
}

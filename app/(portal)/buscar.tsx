import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';

import { Buscar } from '@/componentes/v6/portal/Buscar';
import { RUTA_PESTANA_BUSCAR } from '@/portal/rutas';
import { useSesion } from '@/sesion/SesionProvider';

// Buscar sin cuenta. Quien busca con su sesión va a su pestaña, pero solo cuando esta pantalla está al frente: al crear la
// cuenta desde un anuncio, ella sigue debajo.
export default function BuscarPublico() {
  const router = useRouter();
  const { estado } = useSesion();
  useFocusEffect(
    useCallback(() => {
      if (estado === 'inquilino') router.replace(RUTA_PESTANA_BUSCAR);
    }, [estado, router]),
  );
  return <Buscar />;
}

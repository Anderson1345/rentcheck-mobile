import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { RefreshControl } from 'react-native';

import { ColaSolicitudes } from '@/componentes/v5/arreglos/ColaSolicitudes';
import { PantallaV5 } from '@/componentes/v5/PantallaV5';
import { clavesSolicitudes } from '@/consultas/mantenimiento';

// Mantenimiento del arrendador: pantalla de pila (se llega desde Cuenta). Dos grupos de rutas no pueden compartir URL: el detalle del inquilino es
// /solicitud/[id], por eso este va en /mantenimiento/[id].
export default function MantenimientoArrendador() {
  const cliente = useQueryClient();
  const [refrescando, setRefrescando] = useState(false);

  async function arrastrar() {
    setRefrescando(true);
    try {
      await cliente.invalidateQueries({ queryKey: clavesSolicitudes.todos });
    } finally {
      setRefrescando(false);
    }
  }

  return (
    <PantallaV5
      titulo="Arreglos"
      respaldo="/panel"
      refreshControl={<RefreshControl refreshing={refrescando} onRefresh={arrastrar} />}
    >
      <ColaSolicitudes />
    </PantallaV5>
  );
}

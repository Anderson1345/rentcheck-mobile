import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AvisoSinConexion } from '@/componentes/v5/AvisoSinConexion';
import { ListaPorInquilino, ListaPorRevisar, ListaRechazados } from '@/componentes/v5/pagos/ListasPagos';
import { Segmento } from '@/componentes/v5/Segmento';
import { Titular } from '@/componentes/v5/Titular';
import { usePagos } from '@/consultas/pagos';
import { v5 } from '@/tema';

type Vista = 'revisar' | 'inquilino' | 'rechazados';

// Pagos del arrendador (rediseño v5, RD5-1): «Por revisar · N | Por inquilino | Rechazados». Cada lista
// pide lo suyo al abrirse (Rechazados solo cuando se elige) y cambiar de segmento no repite lo que ya cargó.
export default function PagosArrendador() {
  const cliente = useQueryClient();
  const { top, bottom } = useSafeAreaInsets();
  const [refrescando, setRefrescando] = useState(false);
  const [vista, setVista] = useState<Vista>('revisar');
  // La cola también da el número del segmento: la tarea pendiente que el arrendador ve primero.
  const porRevisar = usePagos('PENDIENTE');
  const cuantos = porRevisar.data?.length;

  async function arrastrar() {
    setRefrescando(true);
    try {
      // Pagos, contratos y estados de cuenta cuelgan de la misma clave.
      await cliente.invalidateQueries({ queryKey: ['contratos'] });
    } finally {
      setRefrescando(false);
    }
  }

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={estilos.pantalla}
      refreshControl={<RefreshControl refreshing={refrescando} onRefresh={arrastrar} />}
      contentContainerStyle={[estilos.contenido, { paddingTop: top + 24, paddingBottom: bottom + 32 }]}
    >
      <Titular style={estilos.titulo}>Pagos</Titular>
      <AvisoSinConexion hayDatos={porRevisar.data !== undefined} style={estilos.titulo} />
      <Segmento<Vista>
        accessibilityLabel="Ver pagos"
        activa={vista}
        onCambiar={setVista}
        opciones={[
          {
            clave: 'revisar',
            etiqueta: cuantos === undefined ? 'Por revisar' : `Por revisar · ${cuantos}`,
            etiquetaAccesible: cuantos === undefined ? 'Por revisar' : `Por revisar, ${cuantos}`,
          },
          { clave: 'inquilino', etiqueta: 'Por inquilino' },
          { clave: 'rechazados', etiqueta: 'Rechazados' },
        ]}
      />
      {vista === 'revisar' ? <ListaPorRevisar consulta={porRevisar} /> : null}
      {vista === 'inquilino' ? <ListaPorInquilino /> : null}
      {vista === 'rechazados' ? <ListaRechazados /> : null}
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: v5.colores.crema },
  contenido: { paddingHorizontal: 22, flexGrow: 1 },
  titulo: { marginBottom: 14 },
});

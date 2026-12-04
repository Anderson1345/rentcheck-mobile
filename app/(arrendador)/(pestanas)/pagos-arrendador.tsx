import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ColaPagos } from '@/componentes/pagos/ColaPagos';
import { TextoV2 } from '@/componentes/v2/TextoV2';
import { v2 } from '@/tema';

// Cola de validación del arrendador v2 (RD2): título y pestañas de texto (por revisar, aprobados,
// rechazados) con los pagos que reportan sus inquilinos. La pestaña muestra cuántos hay por validar.
export default function PagosArrendador() {
  const cliente = useQueryClient();
  const { top, bottom } = useSafeAreaInsets();
  const [refrescando, setRefrescando] = useState(false);

  async function arrastrar() {
    setRefrescando(true);
    try {
      await cliente.invalidateQueries({ queryKey: ['contratos', 'pagos'] });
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
      <TextoV2 variante="tituloPantalla" accessibilityRole="header" style={estilos.titulo}>
        Pagos
      </TextoV2>
      <ColaPagos />
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: v2.colores.yeso },
  contenido: { paddingHorizontal: 22, flexGrow: 1 },
  titulo: { marginBottom: 12 },
});

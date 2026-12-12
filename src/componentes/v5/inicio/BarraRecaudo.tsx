import { StyleSheet, View } from 'react-native';

import type { RecaudoPanel } from '../../../api/panel';
import { tramosDeRecaudo } from '../../../inicio/recaudo';
import { v5 } from '../../../tema';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { Rayado } from '../../v2/Rayado';

/** Aprobado (ámbar), en revisión (rayado) y sin reportar (contorno) sobre tinta. Quieta: no se anima. */
export function BarraRecaudo({ recaudo }: { recaudo: RecaudoPanel }) {
  const tramos = tramosDeRecaudo(recaudo);
  if (!tramos) return null;
  const parte = (centavos: number) => ({ flex: centavos / recaudo.esperado_centavos });
  return (
    <View
      testID="barra-recaudo"
      accessible
      accessibilityLabel={`Aprobado ${centavosAPesosTexto(recaudo.aprobado_centavos)}, en revisión ${centavosAPesosTexto(recaudo.en_revision_centavos)}, sin reportar ${centavosAPesosTexto(recaudo.sin_reportar_centavos)}`}
      style={estilos.barra}
    >
      {tramos.aprobado > 0 ? (
        <View testID="tramo-aprobado" style={[estilos.tramo, estilos.aprobado, parte(tramos.aprobado)]} />
      ) : null}
      {tramos.enRevision > 0 ? (
        <View testID="tramo-en-revision" style={[estilos.tramo, parte(tramos.enRevision)]}>
          <Rayado
            fondo={v5.colores.crema}
            trazo={v5.colores.tinta}
            periodo={6}
            borde={false}
            style={StyleSheet.absoluteFill}
          />
        </View>
      ) : null}
      {tramos.sinReportar > 0 ? (
        <View
          testID="tramo-sin-reportar"
          style={[estilos.tramo, estilos.sinReportar, parte(tramos.sinReportar)]}
        />
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  barra: { marginTop: 16, height: 14, flexDirection: 'row', gap: 3 },
  tramo: { height: 14, borderRadius: 7, overflow: 'hidden' },
  aprobado: { backgroundColor: v5.colores.ambar },
  sinReportar: { borderWidth: 1.5, borderColor: v5.colores.navTexto },
});

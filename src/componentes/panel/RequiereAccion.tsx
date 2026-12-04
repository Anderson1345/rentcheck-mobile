import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import type { PanelArrendador } from '../../api/panel';
import { type MosaicoParaHoy, mosaicosParaHoy } from '../../panel/presentacion';
import type { EstadoVentana } from '../v2/Ventana';
import { EtiquetaGrupo } from '../v2/EtiquetaGrupo';
import { Fila } from '../v2/Fila';
import { TextoV2 } from '../v2/TextoV2';
import { v2 } from '../../tema';
import { QuienTeDebe } from './QuienTeDebe';

/** Glifo y acción de cada pendiente: en revisión rayado, lo demás contorno; la terminación (efecto legal), ladrillo. */
const PRESENTACION: Record<MosaicoParaHoy['clave'], { estado: EstadoVentana; accion: string }> = {
  comprobantes: { estado: 'revision', accion: 'Revisar →' },
  solicitudes: { estado: 'sinReportar', accion: 'Ver →' },
  porVencer: { estado: 'sinReportar', accion: 'Ver →' },
  incrementos: { estado: 'sinReportar', accion: 'Ver →' },
  terminaciones: { estado: 'mora', accion: 'Ver →' },
};

function FilaPendiente({ m }: { m: MosaicoParaHoy }) {
  const router = useRouter();
  const { estado, accion } = PRESENTACION[m.clave];
  return (
    <Fila
      testID="mosaico-hoy"
      estado={estado}
      titulo={`${m.cantidad} ${m.texto}`}
      subtitulo={m.urgentes ? m.urgentes.replace(/^·\s*/, '') : undefined}
      derecha={accion}
      accessibilityLabel={`${m.cantidad} ${m.texto}${m.urgentes ? ` ${m.urgentes}` : ''}`}
      onPress={() => router.push(m.destino)}
    />
  );
}

/**
 * «Requiere tu acción · N»: lo que pide al arrendador hacer algo hoy, una fila por pendiente: comprobantes
 * por validar, contratos en mora (con su recordatorio), solicitudes abiertas, contratos por vencer,
 * incrementos disponibles y terminaciones por confirmar. Los conteos son del servidor; sin nada pendiente,
 * una sola línea positiva. N es el número de filas.
 */
export function RequiereAccion({ panel }: { panel: PanelArrendador }) {
  const mosaicos = mosaicosParaHoy(panel.pendientes);
  const comprobantes = mosaicos.filter((m) => m.clave === 'comprobantes');
  const otros = mosaicos.filter((m) => m.clave !== 'comprobantes');
  const filasDeMora = panel.mora.contratos > 0 || panel.mora.total_centavos > 0 ? panel.morosos.length : 0;
  const total = mosaicos.length + filasDeMora;
  return (
    <View testID="para-hoy" style={estilos.seccion}>
      <EtiquetaGrupo>{total > 0 ? `Requiere tu acción · ${total}` : 'Requiere tu acción'}</EtiquetaGrupo>
      {total === 0 ? (
        <View style={estilos.alDia}>
          <TextoV2 variante="filaTitulo">Todo al día por hoy</TextoV2>
        </View>
      ) : (
        <View>
          {comprobantes.map((m) => (
            <FilaPendiente key={m.clave} m={m} />
          ))}
          <QuienTeDebe mora={panel.mora} morosos={panel.morosos} />
          {otros.map((m) => (
            <FilaPendiente key={m.clave} m={m} />
          ))}
        </View>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  seccion: { marginTop: 22 },
  alDia: {
    minHeight: v2.medidas.areaTactilMinima,
    justifyContent: 'center',
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: v2.colores.linea,
  },
});

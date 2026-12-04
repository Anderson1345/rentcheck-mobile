import { useQueries } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { obtenerContrato } from '../../api/contratos';
import type { MoraPanel, PanelArrendador } from '../../api/panel';
import { puedeContactar } from '../../cobro/horario';
import { fechaLimiteDeMora } from '../../cobro/recordatorio';
import { clavesContratos, STALE_TIME_CONTRATOS_MS } from '../../consultas/contratos';
import { nombreDelMes, textoDias } from '../../panel/presentacion';
import { v2 } from '../../tema';
import { centavosAPesosTexto } from '../../utilidades/dinero';
import { hoyBogota } from '../../utilidades/fechas';
import {
  AvisoFueraDeHorario,
  BotonRecordatorio,
  NotaRecordatorio,
  useAhora,
} from '../cobro/BotonRecordatorio';
import { Fila } from '../v2/Fila';

type Moroso = PanelArrendador['morosos'][number];

/** «Andrés Villa debe septiembre» (un período) o «debe desde septiembre» (varios), con el mes del servidor. */
function tituloDeMoroso(m: Moroso): string {
  const nombre = m.inquilino?.nombre ?? 'Sin nombre';
  const mes = nombreDelMes(m.periodo_mas_antiguo.slice(0, 7));
  if (!mes) return `${nombre} debe`;
  return `${nombre} ${m.periodos > 1 ? 'debe desde' : 'debe'} ${mes}`;
}

/**
 * Las filas de mora dentro de «Requiere tu acción» (rediseño v2): una ventana de ladrillo por contrato en
 * mora (hasta 10, en el orden del servidor: más deuda primero) con quién debe, desde cuándo, cuántos días
 * y cuánto. Tocar la fila abre el contrato.
 *
 * P1-A2: bajo cada fila, «Recordar por WhatsApp» (el teléfono sale del contrato, que se pide aparte; si no
 * carga, no hay acción). El texto de la ley sobre el horario y la nota de cortesía salen una sola vez, al
 * final de las filas. Sin mora no dibuja nada: el Panel ya dice «Nadie te debe» junto al recaudo.
 */
export function QuienTeDebe({ mora, morosos }: { mora: MoraPanel; morosos: Moroso[] }) {
  const router = useRouter();
  const hayMora = mora.contratos > 0 || mora.total_centavos > 0;
  const ahora = useAhora();
  // El teléfono del inquilino solo está en el detalle del contrato (misma caché que su pantalla).
  const contratos = useQueries({
    queries: morosos.map((m) => ({
      queryKey: clavesContratos.detalle(m.contrato_id),
      queryFn: () => obtenerContrato(m.contrato_id),
      staleTime: STALE_TIME_CONTRATOS_MS,
    })),
  });
  const hayRecordatorios = hayMora && contratos.some((c) => c.data !== undefined);
  if (!hayMora || morosos.length === 0) return null;
  return (
    <View testID="quien-te-debe">
      {morosos.map((m, indice) => {
        const detalle = contratos[indice]?.data;
        return (
          <View key={m.contrato_id} testID="fila-moroso" style={estilos.bloque}>
            <Fila
              estado="mora"
              titulo={tituloDeMoroso(m)}
              subtitulo={`${m.unidad.nombre} · ${textoDias(m.dias_mora)} · ${centavosAPesosTexto(m.monto_centavos)}`}
              derecha="Ver →"
              accessibilityHint={`Debe ${centavosAPesosTexto(m.monto_centavos)}, ${textoDias(m.dias_mora)} de mora en ${m.unidad.nombre}, ${m.inmueble.direccion}`}
              onPress={() =>
                router.push({ pathname: '/contrato/[id]', params: { id: m.contrato_id } })
              }
              sinSeparador
            />
            {detalle ? (
              <View style={estilos.recordatorio}>
                <BotonRecordatorio
                  variante="v2"
                  contratoId={m.contrato_id}
                  telefono={detalle.inquilino.telefono}
                  explicarHorario={false}
                  datos={{
                    nombreInquilino: detalle.inquilino.nombre || m.inquilino?.nombre,
                    lugar: `${m.unidad.nombre}, ${m.inmueble.direccion}`,
                    cantidad: m.periodos,
                    totalPendienteCentavos: m.monto_centavos,
                    periodoMasAntiguo: m.periodo_mas_antiguo,
                    fechaLimiteMasAntiguo: fechaLimiteDeMora(hoyBogota(ahora), m.dias_mora),
                  }}
                />
              </View>
            ) : null}
          </View>
        );
      })}
      {hayRecordatorios ? (
        <View style={estilos.notas}>
          {puedeContactar(ahora) ? null : <AvisoFueraDeHorario />}
          <NotaRecordatorio />
        </View>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  bloque: { borderBottomWidth: 1, borderBottomColor: v2.colores.linea },
  // Alineado con el texto de la fila: ancho del glifo (12) + separación (14).
  recordatorio: { paddingLeft: 26, paddingBottom: 6 },
  notas: { gap: 4, paddingVertical: 12 },
});

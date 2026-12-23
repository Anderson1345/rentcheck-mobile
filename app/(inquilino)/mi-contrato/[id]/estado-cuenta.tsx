import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, StyleSheet, Text, View } from 'react-native';

import { EsqueletoCarga } from '@/componentes/EsqueletoCarga';
import { ContratoNoEncontrado } from '@/componentes/inquilino/PortalInquilino';
import { ErrorConReintento } from '@/componentes/v5/ErrorConReintento';
import { DetalleDelMes } from '@/componentes/v5/inquilino/DetalleDelMes';
import { estilosInquilino } from '@/componentes/v5/inquilino/estilos';
import { CuadernoPagos } from '@/componentes/v5/pagos/CuadernoPagos';
import { PantallaV5, useVolver } from '@/componentes/v5/PantallaV5';
import {
  useContratoInquilino,
  useEstadoCuentaInquilino,
  useRefrescarSiNoEncontrado,
} from '@/consultas/inquilino';
import { useMisPagos } from '@/consultas/pagos';
import { useRecibosInquilino } from '@/consultas/recibos';
import { fraseDeMisPagos } from '@/inquilino/misPagos';
import { useContratoSeleccionado } from '@/inquilino/ContratoSeleccionado';
import { primerNombre } from '@/pagos/presentacion';
import { diaDePeriodo, periodosReportables } from '@/pagos/reglas';
import { centavosAPesosTexto } from '@/utilidades/dinero';
import { hoyBogota } from '@/utilidades/fechas';

const TITULO = 'Estado de cuenta';
const RESPALDO = '/mi-panel';

// Estado de cuenta del inquilino (v5, cuaderno): la frase de cómo va, lo que paga y un renglón por mes que se
// abre en el sitio con su recibo, lo que falta y «Enviar comprobante» si ese mes hoy se puede reportar (la
// misma regla y las mismas piezas de la pestaña Pagos). Si los comprobantes, los recibos o el detalle no
// cargan, el cuaderno se ve igual.
export default function EstadoCuentaInquilino() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const cuenta = useEstadoCuentaInquilino(id);
  const { data, isPending, error, refetch } = cuenta;
  const noEncontrado = useRefrescarSiNoEncontrado(error);
  const detalle = useContratoInquilino(id);
  const pagos = useMisPagos(id);
  const recibos = useRecibosInquilino(id);
  const { lista } = useContratoSeleccionado();
  const resumen = lista.data?.find((c) => c.id === id);
  const [refrescando, setRefrescando] = useState(false);
  const volver = useVolver(RESPALDO);

  async function arrastrar() {
    setRefrescando(true);
    try {
      await Promise.all([refetch(), pagos.refetch(), recibos.refetch()]);
    } finally {
      setRefrescando(false);
    }
  }

  // Un 404 manda sobre cualquier dato en caché: el contrato ya no es del inquilino.
  if (noEncontrado || data === undefined) {
    return (
      <PantallaV5 titulo={TITULO} respaldo={RESPALDO}>
        {noEncontrado ? (
          <ContratoNoEncontrado textoBoton="Volver" onPress={volver} />
        ) : isPending ? (
          <EsqueletoCarga filas={4} />
        ) : (
          <ErrorConReintento error={error} onReintentar={() => void refetch()} />
        )}
      </PantallaV5>
    );
  }

  // Sin el estado del contrato (la lista no cargó) no se ofrece reportar: el servidor decide igual.
  const reportables = new Set(
    resumen
      ? periodosReportables(data.periodos, resumen.estado).map((p) => diaDePeriodo(p.periodo))
      : [],
  );
  const contrato = detalle.data;
  const arrendador = contrato?.arrendador;

  return (
    <PantallaV5
      ceja={resumen?.unidad.nombre}
      titulo={TITULO}
      respaldo={RESPALDO}
      refreshControl={<RefreshControl refreshing={refrescando} onRefresh={arrastrar} />}
    >
      <View style={estilos.resumen}>
        {resumen ? (
          <Text style={estilos.frase}>
            {fraseDeMisPagos({
              estadoContrato: resumen.estado,
              fechaInicio: resumen.fecha_inicio,
              periodos: data.periodos,
              hoy: hoyBogota(),
            })}
          </Text>
        ) : null}
        {contrato ? (
          <Text style={estilosInquilino.nota}>
            {`Pagas ${centavosAPesosTexto(contrato.canon_centavos)} el día ${contrato.dia_pago} de cada mes`}
          </Text>
        ) : null}
      </View>
      <CuadernoPagos
        periodos={data.periodos}
        detalle={(p) => (
          <DetalleDelMes
            contratoId={id}
            periodo={p}
            pagos={pagos.data}
            recibos={recibos}
            arrendador={arrendador ? primerNombre(arrendador.nombre) : null}
            puedeEnviar={reportables.has(diaDePeriodo(p.periodo))}
            onEnviar={() =>
              router.push({
                pathname: '/reportar-pago',
                params: { contratoId: id, periodo: diaDePeriodo(p.periodo) },
              })
            }
            obtenerFresco={async (pagoId) =>
              (await pagos.refetch()).data?.find((pago) => pago.id === pagoId)
            }
          />
        )}
      />
    </PantallaV5>
  );
}

const estilos = StyleSheet.create({
  resumen: { gap: 4 },
  frase: { ...estilosInquilino.parrafo, fontSize: 17, lineHeight: 24 },
});

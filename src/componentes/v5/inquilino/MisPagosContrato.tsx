// «Mis pagos» de un contrato (v5, RD5-8d): la frase, las cifras, el cuaderno con sus recibos y los
// accesos. Las consultas son las de siempre; el cuaderno sale del estado de cuenta (activo o cerrado) y la
// deuda, el recaudo y la puntualidad, de lo que responde el servidor.
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type {
  ContratoInquilinoResumen,
  DeudaVencidaPanel,
  PuntualidadPanel,
} from '../../../api/inquilino';
import { useRefrescarAlEnfocar } from '../../../consultas/enfoque';
import {
  useContratoInquilino,
  useEstadoCuentaInquilino,
  usePanelInquilino,
  useRefrescarSiNoEncontrado,
} from '../../../consultas/inquilino';
import { useMisPagos } from '../../../consultas/pagos';
import { useRecibosInquilino } from '../../../consultas/recibos';
import { textoVencidosPanel } from '../../../inquilino/miPanel';
import {
  aprobadoDelAnio,
  fraseDeMisPagos,
  proximaFechaLimite,
  puntualidadEnCifra,
} from '../../../inquilino/misPagos';
import { diaMesCorto, primerNombre } from '../../../pagos/presentacion';
import { diaDePeriodo, periodosReportables } from '../../../pagos/reglas';
import { v5 } from '../../../tema';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { hoyBogota } from '../../../utilidades/fechas';
import { EsqueletoCarga } from '../../EsqueletoCarga';
import { ContratoNoEncontrado } from '../../inquilino/PortalInquilino';
import { ErrorConReintento } from '../ErrorConReintento';
import { IconoV5 } from '../iconos/IconoV5';
import { CuadernoPagos } from '../pagos/CuadernoPagos';
import { type CifraDePagos, CifrasDePagos } from './CifrasDePagos';
import { ComoPagar } from './ComoPagar';
import { DetalleDelMes } from './DetalleDelMes';
import { estilosInquilino } from './estilos';
import { HistorialEnviado } from './HistorialEnviado';

export function MisPagosContrato({ contrato }: { contrato: ContratoInquilinoResumen }) {
  // Un contrato PROGRAMADO no tiene períodos ni pagos: no se pide nada.
  if (contrato.estado === 'PROGRAMADO') {
    return (
      <Text style={estilos.frase}>
        {fraseDeMisPagos({
          estadoContrato: contrato.estado,
          fechaInicio: contrato.fecha_inicio,
          periodos: [],
          hoy: hoyBogota(),
        })}
      </Text>
    );
  }
  return <Cuaderno contrato={contrato} />;
}

function Cuaderno({ contrato }: { contrato: ContratoInquilinoResumen }) {
  const router = useRouter();
  const id = contrato.id;
  const activo = contrato.estado === 'ACTIVO';
  const panel = usePanelInquilino(id);
  const deuda = (panel.data as { periodos_vencidos?: DeudaVencidaPanel } | undefined)
    ?.periodos_vencidos;
  // El recaudo (y la llave) solo llegan con el contrato ACTIVO o, cerrado, con deuda: el detalle no se
  // pide en los demás casos.
  const detalle = useContratoInquilino(id, activo || (deuda?.cantidad ?? 0) > 0);
  const cuenta = useEstadoCuentaInquilino(id);
  const pagos = useMisPagos(id);
  const recibos = useRecibosInquilino(id);
  useRefrescarAlEnfocar(panel);
  useRefrescarAlEnfocar(cuenta);
  useRefrescarAlEnfocar(pagos);
  useRefrescarAlEnfocar(recibos);
  const noEncontrado = useRefrescarSiNoEncontrado(panel.error ?? cuenta.error ?? pagos.error);

  // Un 404 manda sobre cualquier dato en caché: el contrato ya no es del inquilino.
  if (noEncontrado) {
    return (
      <ContratoNoEncontrado
        textoBoton="Ver mis contratos"
        onPress={() => router.push('/mis-contratos')}
      />
    );
  }
  if (cuenta.data === undefined) {
    return cuenta.isPending ? (
      <EsqueletoCarga filas={4} />
    ) : (
      <ErrorConReintento error={cuenta.error} onReintentar={() => void cuenta.refetch()} />
    );
  }

  const periodos = cuenta.data.periodos;
  const hoy = hoyBogota();
  const arrendador = detalle.data?.arrendador;
  const reportables = new Set(
    periodosReportables(periodos, contrato.estado).map((p) => diaDePeriodo(p.periodo)),
  );

  const aprobado = aprobadoDelAnio(periodos, hoy);
  const proximo = proximaFechaLimite(periodos);
  const aTiempo = puntualidadEnCifra(
    (panel.data as { puntualidad?: PuntualidadPanel } | undefined)?.puntualidad,
  );
  const cifras: CifraDePagos[] = [
    ...(aprobado
      ? [
          {
            etiqueta: `Aprobado en ${aprobado.anio}`,
            valor: centavosAPesosTexto(aprobado.centavos),
          },
        ]
      : []),
    ...(recibos.data ? [{ etiqueta: 'Recibos', valor: String(recibos.data.length) }] : []),
    ...(proximo ? [{ etiqueta: 'Próximo', valor: diaMesCorto(proximo) }] : []),
    ...(aTiempo ? [{ etiqueta: 'A tiempo', valor: aTiempo }] : []),
  ];

  const obtenerFresco = async (pagoId: string) =>
    (await pagos.refetch()).data?.find((p) => p.id === pagoId);

  return (
    <>
      <View style={estilos.resumen}>
        <Text style={estilos.frase}>
          {fraseDeMisPagos({
            estadoContrato: contrato.estado,
            fechaInicio: contrato.fecha_inicio,
            periodos,
            hoy,
          })}
        </Text>
        {deuda && deuda.cantidad > 0 ? (
          <Text accessibilityRole="alert" style={estilosInquilino.alerta}>
            {textoVencidosPanel(deuda.cantidad, deuda.total_pendiente_centavos)}
          </Text>
        ) : null}
      </View>
      <CifrasDePagos cifras={cifras} />
      {pagos.data === undefined && !pagos.isPending ? (
        <ErrorConReintento error={pagos.error} onReintentar={() => void pagos.refetch()} />
      ) : null}

      <CuadernoPagos
        periodos={periodos}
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
            obtenerFresco={obtenerFresco}
          />
        )}
      />

      {detalle.data?.datos_recaudo ? (
        <ComoPagar datos={detalle.data.datos_recaudo} arrendador={arrendador} />
      ) : null}
      {activo || reportables.size > 0 ? (
        <Text style={estilosInquilino.parrafo}>
          Reportar aquí no mueve dinero: solo le avisa a tu arrendador que ya pagaste.
        </Text>
      ) : null}

      <View>
        {pagos.data ? (
          <HistorialEnviado contratoId={id} pagos={pagos.data} obtenerFresco={obtenerFresco} />
        ) : null}
        <Pressable
          accessibilityRole="link"
          accessibilityLabel="Estado de cuenta"
          onPress={() =>
            router.push({ pathname: '/mi-contrato/[id]/estado-cuenta', params: { id } })
          }
          style={estilos.acceso}
        >
          <Text style={[estilosInquilino.fuerte, estilos.flex]}>Estado de cuenta</Text>
          <IconoV5 nombre="adelante" tamano={18} />
        </Pressable>
      </View>
    </>
  );
}

const estilos = StyleSheet.create({
  resumen: { gap: 6 },
  frase: { ...estilosInquilino.parrafo, fontSize: 17, lineHeight: 24 },
  acceso: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 60,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: v5.colores.divisor,
  },
  flex: { flex: 1 },
});

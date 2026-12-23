// El Inicio del inquilino para un contrato (RD5-7): la foto de su vivienda, el mes que manda y qué
// hacer, su cuaderno y el contrato. Las consultas son las de siempre; los estados de período salen del
// estado de cuenta (o del panel en un contrato cerrado) y la app no los calcula.
import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import type { PeriodoCuenta } from '../../../api/contratos';
import type {
  ContratoInquilinoDetalle,
  ContratoInquilinoResumen,
  DeudaVencidaPanel,
  PanelContratoProgramado,
  PeriodoPanel,
} from '../../../api/inquilino';
import type { PagoRespuesta } from '../../../api/pagos';
import { useRefrescarAlEnfocar } from '../../../consultas/enfoque';
import {
  useContratoInquilino,
  useEstadoCuentaInquilino,
  usePanelInquilino,
  useRefrescarSiNoEncontrado,
} from '../../../consultas/inquilino';
import { useMisPagos } from '../../../consultas/pagos';
import { type MesQueManda, mesQueManda, puedeVerDatosDePago } from '../../../inquilino/mesQueManda';
import { plazoDePago, textoVencidosPanel } from '../../../inquilino/miPanel';
import { mensajeFinalizado, variantePanel } from '../../../inquilino/seleccion';
import { primerNombre, ventanaDePeriodo } from '../../../pagos/presentacion';
import { diaDePeriodo, montoSugerido } from '../../../pagos/reglas';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { ContratoNoEncontrado, EsqueletoMiPanel } from '../../inquilino/PortalInquilino';
import { ErrorConReintento } from '../ErrorConReintento';
import { Cifra } from '../Cifra';
import { FranjaFoto } from '../FranjaFoto';
import { Titular } from '../Titular';
import { BloqueMes } from './BloqueMes';
import { CuadernoDelInquilino } from './CuadernoDelInquilino';
import { estilosInquilino } from './estilos';
import { FilaContrato } from './FilaContrato';
import { diaYMes, nombreDelMes } from './formato';
import { LoQueEnviaste } from './LoQueEnviaste';
import { MotivoRechazo } from './MotivoRechazo';
import { PasosDePago } from './PasosDePago';
import { ReciboDelMes } from './ReciboDelMes';

/** Cómo quedó el mes tras un rechazo, según su estado. */
const SIGUE: Partial<Record<PeriodoCuenta['estado'], string>> = {
  VENCIDO: 'vencido',
  PENDIENTE: 'por pagar',
  PARCIAL: 'pagado en parte',
};

/** Foto de la unidad en los pagos, como respaldo del detalle del contrato. */
const fotoDe = (pagos: readonly PagoRespuesta[] | undefined) =>
  pagos?.find((p) => p.contrato?.unidad?.foto_principal_url)?.contrato.unidad.foto_principal_url ??
  null;

/** Un período del panel (contrato cerrado) con la forma de los del estado de cuenta. */
const periodoDelPanel = (p: PeriodoPanel): PeriodoCuenta => ({
  periodo: p.periodo,
  fechaLimite: p.fecha_limite,
  canonVigenteCentavos: p.monto_centavos,
  estado: p.estado,
  montoAprobadoCentavos: 0,
  referencia: p.referencia,
});

export function InicioContrato({ contrato }: { contrato: ContratoInquilinoResumen }) {
  const router = useRouter();
  const id = contrato.id;
  const activo = contrato.estado === 'ACTIVO';
  const panel = usePanelInquilino(id);
  useRefrescarAlEnfocar(panel);
  const noEncontrado = useRefrescarSiNoEncontrado(panel.error);
  const datos = panel.data;
  const variante = datos ? variantePanel(datos) : null;
  const deuda = (datos as { periodos_vencidos?: DeudaVencidaPanel } | undefined)?.periodos_vencidos;
  // Cerrado con deuda: el recaudo y la llave llegan solo entonces (regla 11).
  const cerradoConDeuda =
    variante === 'finalizado' && puedeVerDatosDePago(contrato.estado, deuda?.cantidad ?? 0);
  const detalle = useContratoInquilino(id, (activo || cerradoConDeuda) && !noEncontrado);
  const cuenta = useEstadoCuentaInquilino(id, activo && !noEncontrado);
  const conPagos = contrato.estado !== 'PROGRAMADO' && contrato.estado !== 'CANCELADO';
  const pagos = useMisPagos(id, conPagos && !noEncontrado);
  useRefrescarAlEnfocar(cuenta);
  useRefrescarAlEnfocar(pagos);

  // Un 404 manda sobre cualquier dato en caché: el contrato ya no es del inquilino.
  if (noEncontrado) {
    return (
      <View style={estilosInquilino.seccion}>
        <ContratoNoEncontrado
          textoBoton="Ver mis contratos"
          onPress={() => router.push('/mis-contratos')}
        />
      </View>
    );
  }
  if (datos === undefined) {
    // Un solo «Reintentar»: también vuelve a pedir lo que falló a la vez (sin conexión falla todo).
    const reintentar = () => {
      void panel.refetch();
      for (const consulta of [cuenta, detalle, pagos]) {
        if (consulta.isError) void consulta.refetch();
      }
    };
    return (
      <View style={estilosInquilino.seccion}>
        {panel.isPending ? (
          <EsqueletoMiPanel />
        ) : (
          <ErrorConReintento error={panel.error} onReintentar={reintentar} />
        )}
      </View>
    );
  }

  const fotoContrato = detalle.data?.unidad?.foto_principal_url ?? null;
  const franja = (
    <FranjaFoto
      uri={fotoContrato ?? fotoDe(pagos.data)}
      alto={150}
      descripcion="Foto de tu vivienda"
      renovarUri={async () => {
        if (fotoContrato) {
          const nueva = (await detalle.refetch()).data?.unidad?.foto_principal_url;
          if (nueva) return nueva;
        }
        return conPagos ? fotoDe((await pagos.refetch()).data) : null;
      }}
      style={estilos.franja}
    />
  );

  if (variante === 'programado') {
    const programado = datos as PanelContratoProgramado;
    return (
      <>
        {franja}
        <View style={estilosInquilino.seccion}>
          <Titular tamano={31}>
            {`Tu contrato empieza el ${formatearFechaLarga(programado.fecha_inicio)}`}
          </Titular>
          <Text style={estilosInquilino.parrafo}>
            Verás tu próximo pago y cómo pagar cuando el contrato empiece.
          </Text>
        </View>
        <FilaContrato contratoId={id} fechaFin={programado.fecha_fin} />
      </>
    );
  }

  const enviar = (periodo: PeriodoCuenta) =>
    router.push({
      pathname: '/reportar-pago',
      params: { contratoId: id, periodo: diaDePeriodo(periodo.periodo) },
    });
  const mes = (actual: MesQueManda, periodos: readonly PeriodoCuenta[]) => (
    <DelMes
      actual={actual}
      contratoId={id}
      detalle={detalle.data}
      pagos={pagos.data ?? []}
      deuda={deuda}
      proximo={
        variante === 'activo'
          ? periodos.find((p) => p.estado === 'PENDIENTE')?.fechaLimite
          : undefined
      }
      puedePagar={puedeVerDatosDePago(contrato.estado, deuda?.cantidad ?? 0)}
      onEnviar={() => enviar(actual.periodo)}
      onRenovar={() => void pagos.refetch()}
    />
  );

  if (variante === 'finalizado') {
    const periodos = cerradoConDeuda ? (deuda?.periodos ?? []).map(periodoDelPanel) : [];
    const actual = pagos.isLoading ? null : mesQueManda(periodos, pagos.data ?? []);
    return (
      <>
        {franja}
        <View style={estilosInquilino.seccion}>
          <Titular nivel="seccion">
            {mensajeFinalizado((datos as { estado: ContratoInquilinoResumen['estado'] }).estado)}
          </Titular>
        </View>
        {actual ? mes(actual, periodos) : null}
        <FilaContrato contratoId={id} fechaFin={contrato.fecha_fin} />
      </>
    );
  }

  if (cuenta.data === undefined || pagos.isLoading) {
    return (
      <>
        {franja}
        <View style={estilosInquilino.seccion}>
          {cuenta.data === undefined && !cuenta.isPending ? (
            <ErrorConReintento error={cuenta.error} onReintentar={() => void cuenta.refetch()} />
          ) : (
            <EsqueletoMiPanel />
          )}
        </View>
      </>
    );
  }
  const periodos = cuenta.data.periodos;
  const actual = mesQueManda(periodos, pagos.data ?? []);
  return (
    <>
      {franja}
      {actual ? mes(actual, periodos) : null}
      <CuadernoDelInquilino periodos={periodos} />
      <FilaContrato contratoId={id} fechaFin={contrato.fecha_fin} />
    </>
  );
}

/** El mes que manda, según su caso. */
function DelMes({
  actual,
  contratoId,
  detalle,
  pagos,
  deuda,
  proximo,
  puedePagar,
  onEnviar,
  onRenovar,
}: {
  actual: MesQueManda;
  contratoId: string;
  detalle: ContratoInquilinoDetalle | undefined;
  pagos: readonly PagoRespuesta[];
  deuda: DeudaVencidaPanel | undefined;
  /** Fecha límite del próximo mes por pagar, si el estado de cuenta ya lo trae. */
  proximo: string | undefined;
  puedePagar: boolean;
  onEnviar: () => void;
  onRenovar: () => void;
}) {
  const { periodo, caso, pago } = actual;
  const mes = nombreDelMes(periodo.periodo);
  const arrendador = detalle?.arrendador;
  const nombre = arrendador ? primerNombre(arrendador.nombre) : 'tu arrendador';
  const Nombre = arrendador ? nombre : 'Tu arrendador';
  const falta = montoSugerido(periodo);
  const vencidos =
    deuda && deuda.cantidad > 0 ? (
      <Text style={estilosInquilino.alerta}>
        {textoVencidosPanel(deuda.cantidad, deuda.total_pendiente_centavos)}
      </Text>
    ) : null;
  const pasos = puedePagar ? (
    <PasosDePago
      arrendador={arrendador}
      nombre={nombre}
      datosRecaudo={detalle?.datos_recaudo}
      referencia={periodo.referencia}
      onEnviar={onEnviar}
    />
  ) : null;
  const porPagar = (
    <View>
      <Text style={estilosInquilino.nota}>Por pagar</Text>
      <Cifra tamano={24} fuerte>
        {centavosAPesosTexto(falta)}
      </Cifra>
    </View>
  );

  switch (caso) {
    case 'en_revision':
      return (
        <BloqueMes ventana={ventanaDePeriodo(periodo.estado)} frase={`${mes} está en revisión`}>
          <Text style={estilosInquilino.parrafo}>
            {`${Nombre} está revisando el comprobante que enviaste. No tienes que hacer nada más.`}
          </Text>
          {pago ? <LoQueEnviaste pago={pago} onRenovar={onRenovar} /> : null}
        </BloqueMes>
      );
    case 'por_pagar':
      return (
        <BloqueMes
          ventana={ventanaDePeriodo(periodo.estado)}
          frase={`${mes}: paga antes del ${diaYMes(periodo.fechaLimite)}`}
        >
          <Text
            style={estilosInquilino.parrafo}
          >{`${plazoDePago(periodo.fechaLimite).texto}.`}</Text>
          {porPagar}
          {vencidos}
          {pasos}
        </BloqueMes>
      );
    case 'vencido':
      return (
        <BloqueMes ventana={ventanaDePeriodo(periodo.estado)} frase={`${mes} está vencido`} alerta>
          <Text style={estilosInquilino.parrafo}>
            {`Se pagaba el ${diaYMes(periodo.fechaLimite)}. ${plazoDePago(periodo.fechaLimite).texto}.`}
          </Text>
          {porPagar}
          {vencidos}
          {pasos}
        </BloqueMes>
      );
    case 'parcial':
      return (
        <BloqueMes ventana={ventanaDePeriodo(periodo.estado)} frase={`${mes} está pagado en parte`}>
          <Text style={estilosInquilino.parrafo}>
            {`${
              periodo.montoAprobadoCentavos > 0
                ? `${Nombre} aprobó ${centavosAPesosTexto(periodo.montoAprobadoCentavos)}. `
                : ''
            }Faltan ${centavosAPesosTexto(falta)} para completar el arriendo.`}
          </Text>
          {vencidos}
          {pasos}
        </BloqueMes>
      );
    case 'pagado':
      return (
        <BloqueMes ventana={ventanaDePeriodo(periodo.estado)} frase={`${mes} está pagado`}>
          {proximo ? (
            <Text style={estilosInquilino.parrafo}>
              {`El próximo se paga el ${diaYMes(proximo)}.`}
            </Text>
          ) : null}
          <ReciboDelMes contratoId={contratoId} periodo={periodo} pagos={pagos} />
        </BloqueMes>
      );
    case 'rechazado':
      return (
        <BloqueMes ventana={ventanaDePeriodo(periodo.estado)} frase="Comprobante rechazado" alerta>
          <Text style={estilosInquilino.parrafo}>
            {`${mes} sigue ${SIGUE[periodo.estado] ?? 'por pagar'}.`}
          </Text>
          {vencidos}
          {pago ? (
            <MotivoRechazo
              pago={pago}
              nombre={nombre}
              onEnviar={puedePagar ? onEnviar : undefined}
            />
          ) : null}
        </BloqueMes>
      );
  }
}

const estilos = StyleSheet.create({
  franja: { marginBottom: -8 },
});

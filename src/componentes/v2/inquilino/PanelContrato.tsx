import { CampanaAlertas } from '@/componentes/alertas/CampanaAlertas';
import { AccionTexto } from '@/componentes/v2/AccionTexto';
import { Casa } from '@/componentes/v2/Casa';
import { ContratoNoEncontrado, EsqueletoMiPanel } from '@/componentes/inquilino/PortalInquilino';
import { ErrorConReintento } from '@/componentes/v5/ErrorConReintento';
import { mensajeFinalizado, variantePanel } from '@/inquilino/seleccion';
// Piezas del portal del inquilino (E6-A, solo lectura; Mi panel rediseñado en R3-B): selector de
// contrato, panel por variante, fotos de entrega y los estados de error. Todo valor
// (estado de pago, plazos, montos) es el que responde el servidor: la app no calcula nada.

import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import type { PeriodoCuenta } from '@/api/contratos';
import type { SolicitudInquilino } from '@/api/mantenimiento';
import type {
  ArrendadorContrato,
  ContratoInquilinoResumen,
  DeudaVencidaPanel,
  PanelContratoActivo,
  PanelContratoProgramado,
  PuntualidadPanel,
} from '@/api/inquilino';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import {
  useContratoInquilino,
  useEstadoCuentaInquilino,
  usePanelInquilino,
  useRefrescarSiNoEncontrado,
} from '@/consultas/inquilino';
import { useMisSolicitudes } from '@/consultas/mantenimiento';
import { diaDePeriodo } from '@/pagos/reglas';
import { colores, espaciado, v2 } from '@/tema';
import { formatearFechaAbreviada, formatearFechaLarga } from '@/utilidades/fechas';
import { ChipEstado } from '@/componentes/ChipEstado';
import {
  SeccionInquilino as Superficie,
  TextoInquilino as Texto,
} from '@/componentes/v2/inquilino/BaseInquilino';
import {
  AccesosPanel,
  ComoPagar,
  ProximoPago,
  TarjetaPeriodo,
  TuContrato,
  TusPagos,
  UltimaSolicitud,
} from './BloquesPanel';

/**
 * Contrato ACTIVO, de arriba abajo como la maqueta: próximo pago, cómo pagar (solo con datos de
 * recaudo), accesos, "Tus pagos" (con el estado de cuenta), "Tu contrato" y la última solicitud (si hay).
 * Las consultas extra (detalle, estado de cuenta y solicitudes) son las de siempre, con su caché: si una
 * falla, su bloque no aparece y el resto sigue.
 */
function PanelActivo({
  panel,
  contrato,
  datosRecaudo,
  arrendador,
  periodos,
  ultimaSolicitud,
}: {
  panel: PanelContratoActivo;
  contrato: ContratoInquilinoResumen;
  datosRecaudo: string | null | undefined;
  arrendador: ArrendadorContrato | undefined;
  periodos: PeriodoCuenta[] | undefined;
  ultimaSolicitud: SolicitudInquilino | undefined;
}) {
  const router = useRouter();
  const id = panel.contrato_id;
  return (
    <>
      <ProximoPago
        panel={panel}
        onReportar={() => router.push({ pathname: '/reportar-pago', params: { contratoId: id } })}
      />
      {datosRecaudo ? <ComoPagar datos={datosRecaudo} arrendador={arrendador} /> : null}
      <AccesosPanel
        contratoId={id}
        tipos={['contrato', 'estadoCuenta', 'documentos', 'nuevaSolicitud']}
      />
      <TusPagos periodos={periodos ?? []} puntualidad={panel.puntualidad} />
      <TuContrato
        estado={panel.estado}
        diasRestantes={panel.dias_restantes}
        fechaInicio={contrato.fecha_inicio}
        fechaFin={panel.fecha_fin}
      />
      {ultimaSolicitud ? <UltimaSolicitud solicitud={ultimaSolicitud} /> : null}
    </>
  );
}

/** Contrato PROGRAMADO: cuándo empieza y los accesos de consulta; sin pago ni cómo pagar. */
function PanelProgramado({ id, panel }: { id: string; panel: PanelContratoProgramado }) {
  return (
    <>
      <Superficie style={estilos.tarjeta}>
        <View style={estilos.chips}>
          <ChipEstado tipo="contrato" estado="PROGRAMADO" />
        </View>
        <Texto variante="tituloSeccion" accessibilityRole="header">
          {`Tu contrato empieza el ${formatearFechaLarga(panel.fecha_inicio)}`}
        </Texto>
        <Texto variante="secundario" color={colores.textoSecundario}>
          {`${formatearFechaAbreviada(panel.fecha_inicio)} – ${formatearFechaAbreviada(panel.fecha_fin)}`}
        </Texto>
        <Texto variante="cuerpo" color={colores.textoSecundario}>
          Verás tu próximo pago y cómo pagar cuando el contrato empiece.
        </Texto>
      </Superficie>
      <AccesosPanel contratoId={id} tipos={['contrato', 'documentos']} />
    </>
  );
}

/**
 * Contrato que ya terminó: su estado y los accesos de consulta (sin solicitudes nuevas). Si quedó debiendo
 * (B-88), el panel trae `periodos_vencidos`: se muestra el más antiguo con la cantidad y el total
 * pendiente, se puede reportar y aparece "Cómo pagar" si el servidor mandó el recaudo. Sin deuda se ve
 * como antes.
 */
function PanelFinalizado({
  id,
  estado,
  deuda,
  puntualidad,
  datosRecaudo,
  arrendador,
}: {
  id: string;
  estado: ContratoInquilinoResumen['estado'];
  deuda: DeudaVencidaPanel | undefined;
  puntualidad: PuntualidadPanel | undefined;
  datosRecaudo: string | null | undefined;
  arrendador: ArrendadorContrato | undefined;
}) {
  const router = useRouter();
  const masAntiguo = [...(deuda?.periodos ?? [])].sort((a, b) =>
    a.periodo.localeCompare(b.periodo),
  )[0];
  const conDeuda = !!deuda && deuda.cantidad > 0 && !!masAntiguo;
  return (
    <>
      <Superficie style={estilos.tarjeta}>
        <View style={estilos.chips}>
          <ChipEstado tipo="contrato" estado={estado} />
        </View>
        <Texto variante="tituloSeccion" accessibilityRole="header">
          {mensajeFinalizado(estado)}
        </Texto>
        <Texto variante="cuerpo" color={colores.textoSecundario}>
          Puedes consultar tu contrato, tu estado de cuenta y tus documentos.
        </Texto>
      </Superficie>
      {conDeuda ? (
        <TarjetaPeriodo
          periodo={masAntiguo}
          vencidos={deuda}
          onReportar={() =>
            router.push({
              pathname: '/reportar-pago',
              params: { contratoId: id, periodo: diaDePeriodo(masAntiguo.periodo) },
            })
          }
        />
      ) : null}
      {conDeuda && datosRecaudo ? <ComoPagar datos={datosRecaudo} arrendador={arrendador} /> : null}
      <TusPagos periodos={[]} puntualidad={puntualidad} />
      <AccesosPanel contratoId={id} tipos={['contrato', 'estadoCuenta', 'documentos']} />
    </>
  );
}

/** Cuerpo de Mi panel para el contrato elegido: las tres formas de GET /:id/panel. */
export function PanelDelContrato({ contrato }: { contrato: ContratoInquilinoResumen }) {
  const router = useRouter();
  const contratoId = contrato.id;
  // Lo que solo existe con el contrato ACTIVO (regla 11: el servidor no manda el recaudo antes).
  const activo = contrato.estado === 'ACTIVO';
  const panel = usePanelInquilino(contratoId);
  useRefrescarAlEnfocar(panel);
  const noEncontrado = useRefrescarSiNoEncontrado(panel.error);
  const datos = panel.data;
  // Cerrado (B-88): el recaudo y la llave llegan solo si quedó deuda; el detalle se pide únicamente
  // entonces, con lo que dice el panel.
  const cerradoConDeuda =
    datos !== undefined &&
    variantePanel(datos) === 'finalizado' &&
    ((datos as { periodos_vencidos?: DeudaVencidaPanel }).periodos_vencidos?.cantidad ?? 0) > 0;
  const detalle = useContratoInquilino(contratoId, (activo || cerradoConDeuda) && !noEncontrado);
  const cuenta = useEstadoCuentaInquilino(contratoId, activo && !noEncontrado);
  const solicitudes = useMisSolicitudes(activo && !noEncontrado ? contratoId : null);
  useRefrescarAlEnfocar(cuenta);
  useRefrescarAlEnfocar(solicitudes);

  // Un 404 manda sobre cualquier dato en caché: el contrato ya no es del inquilino.
  if (noEncontrado) {
    return (
      <ContratoNoEncontrado
        textoBoton="Ver mis contratos"
        onPress={() => router.push('/mis-contratos')}
      />
    );
  }
  if (datos === undefined) {
    return panel.isPending ? (
      <EsqueletoMiPanel />
    ) : (
      <ErrorConReintento error={panel.error} onReintentar={() => void panel.refetch()} />
    );
  }

  switch (variantePanel(datos)) {
    case 'activo':
      return (
        <PanelActivo
          panel={datos as PanelContratoActivo}
          contrato={contrato}
          datosRecaudo={detalle.data?.datos_recaudo}
          arrendador={detalle.data?.arrendador}
          periodos={cuenta.data?.periodos}
          ultimaSolicitud={solicitudes.data?.[0]}
        />
      );
    case 'programado':
      return <PanelProgramado id={contratoId} panel={datos as PanelContratoProgramado} />;
    default:
      return (
        <PanelFinalizado
          id={contratoId}
          estado={datos.estado}
          deuda={(datos as { periodos_vencidos?: DeudaVencidaPanel }).periodos_vencidos}
          puntualidad={(datos as { puntualidad?: PuntualidadPanel }).puntualidad}
          datosRecaudo={detalle.data?.datos_recaudo}
          arrendador={detalle.data?.arrendador}
        />
      );
  }
}

export function CabeceraContrato({
  contrato,
  nombre,
  mostrarCampana = false,
}: {
  contrato: ContratoInquilinoResumen | null;
  nombre?: string;
  mostrarCampana?: boolean;
}) {
  const router = useRouter();
  const texto = contrato ? contrato.inmueble.direccion + ' · ' + contrato.unidad.nombre : null;
  return (
    <View style={estilos.cabecera}>
      {texto ? <Casa ancho={26} alto={16} ventanas={[]} animar={false} /> : null}
      <View style={estilos.flex}>
        {texto ? (
          <Texto variante="cuerpoFuerte" accessibilityRole="header">
            {texto}
          </Texto>
        ) : null}
        {nombre ? <Texto variante="secundario">{'Hola, ' + nombre}</Texto> : null}
      </View>
      {texto ? (
        <AccionTexto
          titulo="Mis contratos"
          accessibilityLabel={'Cambiar de contrato. ' + texto}
          onPress={() => router.push('/mis-contratos')}
        />
      ) : null}
      {mostrarCampana ? <CampanaAlertas rol="inquilino" /> : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1 },
  tarjeta: {
    gap: espaciado.xs,
    borderTopWidth: 1.5,
    borderColor: v2.colores.tinta,
    paddingTop: 16,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: espaciado.xs },
});

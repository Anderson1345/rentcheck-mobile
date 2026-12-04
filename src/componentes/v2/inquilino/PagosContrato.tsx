import { Aparecer } from './Aparecer';
import { AccionTexto } from '@/componentes/v2/AccionTexto';
import { EtiquetaGrupo } from '@/componentes/v2/EtiquetaGrupo';
import { Ventana } from '@/componentes/v2/Ventana';
// Contenido de la pestaña Pagos del inquilino para el contrato seleccionado (rediseño R4-A): el período
// protagonista con su acción (la misma tarjeta de Mi panel), "Cómo pagar" (a quién, su llave Bre-B y el
// recaudo en una línea, todo con "Copiar") y el historial de pagos reportados, con los comprobantes
// reemplazados plegados por período. Todo lo que se muestra (estado del período, motivo del rechazo,
// recaudo, llave y referencia) lo manda el servidor. P1-A1: un contrato cerrado con deuda usa
// periodos_vencidos del panel, igual que uno activo.

import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type {
  ContratoInquilinoResumen,
  DeudaVencidaPanel,
  PanelContratoInquilino,
} from '@/api/inquilino';
import type { PagoRespuesta } from '@/api/pagos';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import {
  useContratoInquilino,
  usePanelInquilino,
  useRefrescarSiNoEncontrado,
} from '@/consultas/inquilino';
import { useMisPagos } from '@/consultas/pagos';
import { mesDePeriodo } from '@/contratos/acciones';
import { variantePanel } from '@/inquilino/seleccion';
import { plegarReemplazados, textoReemplazados } from '@/pagos/historial';
import { diaDePeriodo, textoMotivoRechazo } from '@/pagos/reglas';
import { colores, espaciado, tintaAlfa, v2 } from '@/tema';
import { centavosAPesosTexto } from '@/utilidades/dinero';
import { formatearFechaCorta } from '@/utilidades/fechas';
import { EsqueletoCarga } from '@/componentes/EsqueletoCarga';
import { ESTADOS_PAGO } from '@/componentes/estados';
import { Icono } from '@/componentes/iconos/Icono';
import {
  BloqueComoPagar,
  type PeriodoProtagonista,
  TarjetaPeriodo,
} from './BloquesPanel';
import { ContratoNoEncontrado, ErrorConReintento } from '@/componentes/inquilino/PortalInquilino';
import { HojaRecibo } from '@/componentes/recibos/Recibos';
import { SeccionInquilino as Superficie, TextoInquilino as Texto } from '@/componentes/v2/inquilino/BaseInquilino';
import { ComprobantePago, type ComprobanteFresco } from '@/componentes/pagos/ComprobantePago';

type ObtenerFresco = () => Promise<ComprobanteFresco | null | undefined>;

/**
 * Un pago del historial. El inquilino no tiene pantalla de detalle de un pago (B-65): la fila muestra en
 * línea el motivo del rechazo y "Ver comprobante".
 */
function FilaPago({
  pago,
  contratoId,
  obtenerFresco,
}: {
  pago: PagoRespuesta;
  contratoId: string;
  /** Vuelve a pedir MIS pagos (la URL firmada del comprobante caduca) y entrega este pago. */
  obtenerFresco: ObtenerFresco;
}) {
  // Si el pago traía comprobante, el bloque se queda aunque al refrescar ya no haya URL (dirá
  // "Comprobante no disponible" en vez de desaparecer).
  const [conComprobante] = useState(() => pago.comprobante_url !== null);
  const [expandido, setExpandido] = useState(false);
  const [reciboAbierto, setReciboAbierto] = useState(false);
  const rechazo =
    pago.estado === 'RECHAZADO'
      ? textoMotivoRechazo(pago.motivo_rechazo, pago.mensaje_rechazo)
      : null;
  return (
    <View style={estilos.borde}>
      <Pressable testID={"pago-historial-" + pago.id} accessibilityRole="button" accessibilityState={{ expanded: expandido }} onPress={() => setExpandido((actual) => !actual)} style={estilos.filaPago}>
        <Ventana estado={pago.estado === "APROBADO" ? "pagado" : pago.estado === "PENDIENTE" ? "revision" : "libre"} tamano="lista" />
        <View style={estilos.flex}>
          <Texto variante="filaTitulo">{ESTADOS_PAGO[pago.estado].etiqueta}</Texto>
          <Texto variante="secundario">{"Reportado el " + formatearFechaCorta(pago.fecha_reportada)}</Texto>
          {rechazo?.motivo ? <Texto variante="secundario">{rechazo.motivo}</Texto> : null}
        </View>
        <Texto variante="valor" cifras>{centavosAPesosTexto(pago.monto_centavos)}</Texto>
      </Pressable>
      {expandido ? (
        <Aparecer>
        <View style={estilos.detalle}>
          {rechazo?.mensaje ? <Texto variante="cuerpo">{rechazo.mensaje}</Texto> : null}
          {conComprobante ? (
            <ComprobantePago
              pagoId={pago.id}
              tipo={pago.comprobante_tipo}
              url={pago.comprobante_url}
              obtenerFresco={obtenerFresco}
            />
          ) : null}
          {/* N1-A: un pago aprobado tiene recibo; la hoja lo pide de nuevo al abrirse. */}
          {pago.estado === 'APROBADO' ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Ver recibo de ${mesDePeriodo(pago.periodo)}`}
              onPress={() => setReciboAbierto(true)}
              style={estilos.verRecibo}
            >
              <Texto variante="etiqueta" color={colores.tintaCapa}>
                Ver recibo
              </Texto>
            </Pressable>
          ) : null}
          {reciboAbierto ? (
            <HojaRecibo
              contratoId={contratoId}
              pagoId={pago.id}
              alCerrar={() => setReciboAbierto(false)}
            />
          ) : null}
        </View>
        </Aparecer>
      ) : null}
    </View>
  );
}

/** "N comprobantes reemplazados": plegados por defecto; al tocar se despliegan sus filas. */
function GrupoReemplazados({
  pagos,
  contratoId,
  separador,
  obtenerFresco,
}: {
  pagos: PagoRespuesta[];
  contratoId: string;
  separador: boolean;
  obtenerFresco: (id: string) => ObtenerFresco;
}) {
  const [abierto, setAbierto] = useState(false);
  const texto = textoReemplazados(pagos.length);
  return (
    <View>
      {separador ? <View style={estilos.separador} /> : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${texto}, ${abierto ? 'expandido' : 'contraído'}`}
        accessibilityState={{ expanded: abierto }}
        onPress={() => setAbierto((actual) => !actual)}
        style={({ pressed }) => [estilos.filaGrupo, pressed && estilos.presionada]}
      >
        <Texto variante="secundario" color={colores.textoSecundario} style={estilos.flex}>
          {texto}
        </Texto>
        <View style={abierto ? estilos.arriba : estilos.abajo}>
          <Icono nombre="adelante" tamano={18} color={colores.iconoTenue} grosor={1.8} />
        </View>
      </Pressable>
      {abierto
        ? pagos.map((p) => (
            <FilaPago
              key={p.id}
              pago={p}
              contratoId={contratoId}
              obtenerFresco={obtenerFresco(p.id)}
            />
          ))
        : null}
    </View>
  );
}

export function PagosContrato({ contrato }: { contrato: ContratoInquilinoResumen }) {
  const router = useRouter();
  const id = contrato.id;
  const activo = contrato.estado === 'ACTIVO';
  const programado = contrato.estado === 'PROGRAMADO';
  // Un contrato PROGRAMADO no tiene períodos ni pagos: no se pide nada. Con el contrato ACTIVO el
  // protagonista es el próximo período del panel (la misma consulta de Mi panel); cerrado (vencido o
  // terminado), el panel trae lo que quedó debiendo (B-88) y de ahí sale el período más antiguo.
  const panel = usePanelInquilino(id, !programado);
  const deudaCerrado = activo ? 0 : (deudaDelPanel(panel.data)?.cantidad ?? 0);
  // El recaudo (y la llave) solo llegan con el contrato ACTIVO o, cerrado, con deuda: el detalle no se
  // pide en los demás casos.
  const detalle = useContratoInquilino(id, activo || deudaCerrado > 0);
  const pagos = useMisPagos(id, !programado);
  useRefrescarAlEnfocar(panel);
  useRefrescarAlEnfocar(pagos);
  const noEncontrado = useRefrescarSiNoEncontrado(panel.error ?? pagos.error);

  // Un 404 manda sobre cualquier dato en caché: el contrato ya no es del inquilino.
  if (noEncontrado) {
    return (
      <ContratoNoEncontrado
        textoBoton="Ver mis contratos"
        onPress={() => router.push('/mis-contratos')}
      />
    );
  }

  if (programado) {
    return (
      <Superficie>
        <Texto variante="cuerpo" color={colores.textoSecundario}>
          Cuando tu contrato empiece podrás reportar tus pagos aquí.
        </Texto>
      </Superficie>
    );
  }

  const fresco = (pagoId: string) => async () =>
    (await pagos.refetch()).data?.find((x) => x.id === pagoId);
  const elementos = pagos.data ? plegarReemplazados(pagos.data) : [];

  return (
    <>
      <Protagonista contrato={contrato} panel={panel} />

      {detalle.data?.datos_recaudo ? (
        <BloqueComoPagar datos={detalle.data.datos_recaudo} arrendador={detalle.data.arrendador} />
      ) : null}

      <View style={estilos.grupo}>
        <EtiquetaGrupo>Mis pagos</EtiquetaGrupo>
        {pagos.data === undefined ? (
          pagos.isPending ? (
            <EsqueletoCarga filas={2} />
          ) : (
            <ErrorConReintento error={pagos.error} onReintentar={() => void pagos.refetch()} />
          )
        ) : elementos.length === 0 ? (
          <Superficie>
            <Texto variante="cuerpo" color={colores.textoSecundario}>
              Aún no has reportado pagos
            </Texto>
          </Superficie>
        ) : (
          <Superficie relleno="ninguno">
            {elementos.map((elemento, indice) =>
              {
                const periodo = elemento.tipo === 'pago' ? elemento.pago.periodo : elemento.periodo;
                const previo = elementos[indice - 1];
                const anterior = previo?.tipo === 'pago' ? previo.pago.periodo : previo?.periodo;
                return <View key={elemento.tipo === 'pago' ? elemento.pago.id : 'reemplazados-' + periodo}>
                  {periodo !== anterior ? <EtiquetaGrupo>{mesDePeriodo(periodo)}</EtiquetaGrupo> : null}
                  {elemento.tipo === 'pago' ? (
                <FilaPago
                  key={elemento.pago.id}
                  pago={elemento.pago}
                  contratoId={id}
                  obtenerFresco={fresco(elemento.pago.id)}
                />
              ) : (
                <GrupoReemplazados
                  key={`reemplazados-${elemento.periodo}`}
                  pagos={elemento.pagos}
                  contratoId={id}
                  separador={indice > 0}
                  obtenerFresco={fresco}
                />
              )}
                </View>;
              }
            )}
          </Superficie>
        )}
        <AccionTexto titulo="Estado de cuenta completo" variante="subrayado" accessibilityLabel="Estado de cuenta" onPress={() => router.push({ pathname: '/mi-contrato/[id]/estado-cuenta', params: { id } })} />
      </View>
    </>
  );
}

/** La deuda que trae el panel (activo o cerrado); undefined con PROGRAMADO o sin datos. */
function deudaDelPanel(panel: PanelContratoInquilino | undefined): DeudaVencidaPanel | undefined {
  if (!panel || variantePanel(panel) === 'programado') return undefined;
  return (panel as { periodos_vencidos?: DeudaVencidaPanel }).periodos_vencidos;
}

/** El más antiguo de los períodos vencidos (el servidor los manda en orden, pero no se depende de él). */
function masAntiguo(periodos: readonly PeriodoProtagonista[] | undefined) {
  return [...(periodos ?? [])].sort((a, b) => a.periodo.localeCompare(b.periodo))[0] ?? null;
}

/**
 * El período protagonista. ACTIVO: `proximo_periodo` y los vencidos del panel (el servidor elige el
 * vencido más antiguo o el del mes). Vencido o terminado (B-88): el más antiguo de `periodos_vencidos`
 * del panel, con su cantidad y total pendiente; sin deuda, "Estás al día".
 */
function Protagonista({
  contrato,
  panel,
}: {
  contrato: ContratoInquilinoResumen;
  panel: ReturnType<typeof usePanelInquilino>;
}) {
  const router = useRouter();
  if (panel.data === undefined) {
    return panel.isPending ? (
      <EsqueletoCarga filas={2} />
    ) : (
      <ErrorConReintento error={panel.error} onReintentar={() => void panel.refetch()} />
    );
  }

  let periodo: PeriodoProtagonista | null = null;
  let vencidos;
  const variante = variantePanel(panel.data);
  if (variante === 'activo' && 'proximo_periodo' in panel.data) {
    periodo = panel.data.proximo_periodo;
    vencidos = panel.data.periodos_vencidos;
  } else if (variante === 'finalizado') {
    vencidos = deudaDelPanel(panel.data);
    periodo = masAntiguo(vencidos?.periodos);
  } else {
    return null;
  }

  return (
    <TarjetaPeriodo
      periodo={periodo}
      historial
      vencidos={vencidos}
      onReportar={() => {
        if (!periodo) return;
        router.push({
          pathname: '/reportar-pago',
          params: { contratoId: contrato.id, periodo: diaDePeriodo(periodo.periodo) },
        });
      }}
    />
  );
}

const estilos = StyleSheet.create({
  borde: { borderBottomWidth: 1, borderBottomColor: v2.colores.linea },
  filaPago: { flexDirection: "row", minHeight: 60, alignItems: "center", gap: 12, paddingVertical: 8 },
  grupo: { gap: espaciado.xs },
  detalle: { gap: 4, paddingLeft: 24, paddingBottom: 12 },
  verRecibo: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  flex: { flex: 1 },
  separador: { height: 1, marginLeft: espaciado.md, backgroundColor: tintaAlfa(0.07) },
  filaGrupo: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaciado.xs,
    paddingHorizontal: espaciado.md,
  },
  presionada: { backgroundColor: tintaAlfa(0.03) },
  abajo: { transform: [{ rotate: '90deg' }] },
  arriba: { transform: [{ rotate: '-90deg' }] },
});

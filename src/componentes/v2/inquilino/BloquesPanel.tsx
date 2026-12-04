import { MiniaturaSolicitud } from '@/componentes/inquilino/BloquesMiPanel';
import { AccionTexto } from '@/componentes/v2/AccionTexto';
import { Fila } from '@/componentes/v2/Fila';
import { EtiquetaGrupo } from '@/componentes/v2/EtiquetaGrupo';
import { Ventana, type EstadoVentana } from '@/componentes/v2/Ventana';
// Bloques de Mi panel del inquilino (R3-B, maqueta PanelInquilino): próximo pago, cómo pagar, accesos,
// "Tus pagos", "Tu contrato" y la última solicitud. Todo valor es del servidor; aquí solo se le da forma
// (formato, días que faltan, qué parte de una lista mostrar).

import * as Clipboard from 'expo-clipboard';
import { type Href, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { PeriodoCuenta } from '@/api/contratos';
import type {
  ArrendadorContrato,
  PanelContratoActivo,
  PuntualidadPanel,
} from '@/api/inquilino';
import type { SolicitudInquilino } from '@/api/mantenimiento';
import { avanceContrato } from '@/contratos/lectura';
import {
  accionDePeriodo,
  lineaDePagos,
  plazoDePago,
  textoFechaLimite,
  textoPuntualidad,
  textoSolicitud,
  textoVencidosPanel,
  tituloProximoPago,
} from '@/inquilino/miPanel';
import { colores, espaciado, radios, tintaAlfa, v2 } from '@/tema';
import { centavosAPesosTexto } from '@/utilidades/dinero';
import { formatearFechaAbreviada, hoyBogota } from '@/utilidades/fechas';
import { Aviso } from '@/componentes/Aviso';
import { BotonInquilino as Boton, SeccionInquilino as Superficie, TextoInquilino as Texto } from '@/componentes/v2/inquilino/BaseInquilino';
import { ChipEstado } from '@/componentes/ChipEstado';
import { EncabezadoSeccion } from '@/componentes/EncabezadoSeccion';
import { ESTADOS_CONTRATO, ESTADOS_MANTENIMIENTO, ESTADOS_PERIODO } from '@/componentes/estados';

import { Icono } from '@/componentes/iconos/Icono';
import { LlaveArrendador } from '@/componentes/pagos/LlaveArrendador';
import { ReferenciaPago } from '@/componentes/pagos/ReferenciaPago';

export type PeriodoProtagonista = NonNullable<PanelContratoActivo['proximo_periodo']>;

export const estadoVentanaPeriodo: Record<PeriodoCuenta['estado'], EstadoVentana> = {
  PAGADO: 'pagado', EN_REVISION: 'revision', PENDIENTE: 'sinReportar', PARCIAL: 'sinReportar', VENCIDO: 'mora',
};

export function TarjetaPeriodo({ periodo: proximo, vencidos, onReportar, historial = false }: {
  periodo: PeriodoProtagonista | null;
  vencidos?: PanelContratoActivo['periodos_vencidos'];
  onReportar: () => void;
  historial?: boolean;
}) {
  const router = useRouter();
  if (!proximo) {
    return (
      <View testID="proximo-pago" style={estilos.tarjetaPago}>
        <View style={estilos.estado}><Ventana estado="pagado" tamano="encabezado" brillo testID="arriendo-al-dia" /><Texto variante="tituloSeccion">Estás al día</Texto></View>
        <Texto variante="secundario">No tienes pagos pendientes por ahora.</Texto>
      </View>
    );
  }
  const accion = accionDePeriodo(proximo.estado);
  const plazo = accion.conPlazo ? plazoDePago(proximo.fecha_limite, hoyBogota()) : null;
  const estado = estadoVentanaPeriodo[proximo.estado];
  const etiqueta = proximo.estado === 'PENDIENTE' ? 'Sin reportar' : ESTADOS_PERIODO[proximo.estado].etiqueta;
  const monto = centavosAPesosTexto(proximo.monto_centavos);
  const fecha = textoFechaLimite(proximo.fecha_limite);
  return (
    <View testID="proximo-pago" style={estilos.tarjetaPago}>
      {historial ? (
        <Fila estado={estado} titulo={tituloProximoPago(proximo.periodo)} subtitulo={[etiqueta, monto, fecha, plazo?.texto].filter(Boolean).join(' · ')} derecha={accion.boton.titulo} accessibilityLabel={accion.boton.titulo} onPress={onReportar} />
      ) : (
        <>
          <View style={estilos.filaTitulo}>
            <View style={estilos.flex}><EtiquetaGrupo>{tituloProximoPago(proximo.periodo)}</EtiquetaGrupo></View>
            <View style={estilos.estado}><Ventana estado={estado} tamano="lista" testID={proximo.estado === "EN_REVISION" ? "arriendo-en-revision" : "arriendo-por-pagar"} /><Texto variante="etiqueta">{etiqueta}</Texto></View>
          </View>
          <Texto variante="cifraProtagonista" cifras numberOfLines={1} adjustsFontSizeToFit>{monto}</Texto>
          <Texto variante="secundario">{fecha}</Texto>
          {plazo ? <Texto variante="secundario">{plazo.texto}</Texto> : null}
          {accion.nota ? <Texto>{accion.nota}</Texto> : null}
          {accion.conPlazo ? <Boton titulo={accion.boton.titulo} onPress={onReportar} /> : <>
            <AccionTexto titulo="Ver mi comprobante" accessibilityLabel="Ver mi comprobante" onPress={() => router.push('/pagos')} />
            <Boton titulo={accion.boton.titulo} variante="secundario" onPress={onReportar} />
          </>}
        </>
      )}
      {proximo.estado !== 'EN_REVISION' ? <ReferenciaPago referencia={proximo.referencia} /> : null}
      {vencidos && vencidos.cantidad > 0 ? <Texto accessibilityRole="alert" color={v2.colores.ladrilloTexto}>{textoVencidosPanel(vencidos.cantidad, vencidos.total_pendiente_centavos)}</Texto> : null}
    </View>
  );
}

/** La tarjeta de Mi panel con el próximo período y los vencidos del panel. */
export function ProximoPago({
  panel,
  onReportar,
}: {
  panel: PanelContratoActivo;
  onReportar: () => void;
}) {
  return (
    <TarjetaPeriodo
      periodo={panel.proximo_periodo}
      vencidos={panel.periodos_vencidos}
      onReportar={onReportar}
    />
  );
}

/**
 * Recaudo en UNA línea con "Copiar" (U9, pestaña Pagos): el texto libre del arrendador, recortado a una
 * línea (el completo está en "Cómo pagar" de Mi panel y en Mi contrato; "Copiar" copia todo).
 */
export function LineaRecaudo({ datos }: { datos: string }) {
  const [copia, setCopia] = useState<'copiado' | 'error' | null>(null);

  async function copiar() {
    try {
      await Clipboard.setStringAsync(datos);
      setCopia('copiado');
    } catch {
      setCopia('error');
    }
  }

  return (
    <View testID="linea-recaudo" style={estilos.seccion}>
      <View style={estilos.lineaRecaudo} accessible={false}>
        <Icono nombre="pagos" tamano={20} grosor={1.7} />
        <Texto
          variante="cuerpoFuerte"
          numberOfLines={1}
          accessibilityLabel={`Datos de pago: ${datos}`}
          style={estilos.flex}
        >
          {datos}
        </Texto>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Copiar datos de pago"
          onPress={() => void copiar()}
          style={estilos.copiar}
        >
          <Texto variante="etiqueta" color={colores.tintaCapa}>
            Copiar
          </Texto>
        </Pressable>
      </View>
      {copia === 'copiado' ? <Aviso tono="exito" mensaje="Copiado" /> : null}
      {copia === 'error' ? <Aviso mensaje="No pudimos copiar los datos." /> : null}
    </View>
  );
}

/**
 * "Cómo pagar" en Pagos (P1-A1): a quién pagarle (nombre y llave Bre-B con "Copiar") y, debajo, los datos
 * de recaudo del arrendador en una línea con "Copiar". Solo existe cuando el servidor manda datos de
 * recaudo (regla 11 ampliada); sin `arrendador` queda solo la línea de los datos. Nada se guarda.
 */
export function BloqueComoPagar({
  datos,
  arrendador,
}: {
  datos: string;
  arrendador?: Pick<ArrendadorContrato, 'nombre' | 'llave_breb'>;
}) {
  return (
    <View testID="como-pagar-pagos" style={estilos.seccion}>
      <EncabezadoSeccion titulo="Cómo pagar" />
      {arrendador ? (
        <Superficie>
          <LlaveArrendador arrendador={arrendador} />
        </Superficie>
      ) : null}
      <LineaRecaudo datos={datos} />
    </View>
  );
}

/**
 * "Cómo pagar": el texto libre que dejó el arrendador (cuenta, banco…) con "Copiar" y, si llega, a quién
 * pagarle con su llave Bre-B (P1-A1). No se guarda ni se registra. Sin datos de recaudo la sección no
 * existe.
 */
export function ComoPagar({
  datos,
  arrendador,
}: {
  datos: string;
  arrendador?: Pick<ArrendadorContrato, 'nombre' | 'llave_breb'>;
}) {
  const [copia, setCopia] = useState<'copiado' | 'error' | null>(null);

  async function copiar() {
    try {
      await Clipboard.setStringAsync(datos);
      setCopia('copiado');
    } catch {
      setCopia('error');
    }
  }

  return (
    <View testID="como-pagar" style={estilos.seccion}>
      <EncabezadoSeccion titulo="Cómo pagar" />
      <Superficie style={estilos.tarjeta}>
        {arrendador ? <LlaveArrendador arrendador={arrendador} /> : null}
        <View style={estilos.cajaDatos}>
          <Texto variante="secundario" color={colores.textoSecundario}>
            Datos de pago de tu arrendador
          </Texto>
          <Texto variante="cuerpoFuerte" selectable>
            {datos}
          </Texto>
        </View>
        {copia === 'copiado' ? <Aviso tono="exito" mensaje="Copiado" /> : null}
        {copia === 'error' ? <Aviso mensaje="No pudimos copiar los datos." /> : null}
        <Boton
          titulo="Copiar"
          variante="secundario"
          ancho="completo"
          onPress={() => void copiar()}
        />
      </Superficie>
    </View>
  );
}

type TipoAcceso = 'contrato' | 'estadoCuenta' | 'documentos' | 'nuevaSolicitud';

/** Accesos de Mi panel en grilla, con las mismas rutas de antes. Cada variante pasa los que aplican. */
export function AccesosPanel({ contratoId, tipos }: { contratoId: string; tipos: TipoAcceso[] }) {
  const router = useRouter();
  const id = contratoId;
  const todos: Record<TipoAcceso, { etiqueta: string; destino: Href }> = {
    contrato: {
      etiqueta: 'Mi contrato',
      destino: { pathname: '/mi-contrato/[id]', params: { id } },
    },
    estadoCuenta: {
      etiqueta: 'Estado de cuenta',
      destino: { pathname: '/mi-contrato/[id]/estado-cuenta', params: { id } },
    },
    documentos: {
      etiqueta: 'Documentos',
      destino: { pathname: '/mi-contrato/[id]', params: { id, seccion: 'documentos' } },
    },
    nuevaSolicitud: {
      etiqueta: 'Nueva solicitud',
      destino: '/nueva-solicitud',
    },
  };

  return (
    <View testID="accesos-panel">
      {tipos.map((tipo) => <Fila key={tipo} titulo={todos[tipo].etiqueta} derecha="→" onPress={() => router.push(todos[tipo].destino)} />)}
    </View>
  );
}

/**
 * "Tus pagos": los últimos 12 meses del estado de cuenta, uno por período con el color de su estado, y la
 * puntualidad "N de M pagos a tiempo" que calcula el servidor (B-87; sin ella o con total 0 no se muestra).
 * Con un contrato cerrado no hay línea de períodos: queda solo la puntualidad.
 */
export function TusPagos({
  periodos,
  puntualidad,
}: {
  periodos: readonly PeriodoCuenta[];
  puntualidad?: PuntualidadPanel;
}) {
  const linea = lineaDePagos(periodos, hoyBogota());
  const aTiempo = textoPuntualidad(puntualidad);
  if (linea.length === 0 && !aTiempo) return null;
  return (
    <View testID="tus-pagos">
      <Superficie style={estilos.tarjeta}>
        <Texto variante="tituloSeccion" accessibilityRole="header">
          Tus pagos
        </Texto>
        {linea.length > 0 ? <View testID="linea-tiempo-periodos" accessible accessibilityLabel={"Historial de pagos. " + linea.map((p) => p.mes + ": " + ESTADOS_PERIODO[p.estado].etiqueta).join(", ")} style={estilos.meses}>
          {linea.map((p, i) => <View key={i} style={estilos.mes}><Ventana estado={estadoVentanaPeriodo[p.estado]} tamano="lista" brillo={p.actual && p.estado === "PAGADO"} /><Texto variante="secundario">{p.inicial}</Texto></View>)}
        </View> : null}
        {aTiempo ? (
          <Texto variante="cuerpoFuerte" color={colores.textoFuerte}>
            {aTiempo}
          </Texto>
        ) : null}
      </Superficie>
    </View>
  );
}

/**
 * "Tu contrato": estado, días restantes (del servidor), avance entre el inicio y el fin (la barra es
 * solo presentación de las dos fechas) y las fechas.
 */
export function TuContrato({
  estado,
  diasRestantes,
  fechaInicio,
  fechaFin,
}: {
  estado: keyof typeof ESTADOS_CONTRATO;
  diasRestantes: number;
  fechaInicio: string;
  fechaFin: string;
}) {
  const porcentaje = Math.round(avanceContrato(fechaInicio, fechaFin, hoyBogota()).fraccion * 100);
  return (
    <View testID="tu-contrato">
      <Superficie style={estilos.tarjeta}>
        <View style={estilos.filaTitulo}>
          <Texto variante="tituloSeccion" accessibilityRole="header" style={estilos.flex}>
            Tu contrato
          </Texto>
          <ChipEstado tipo="contrato" estado={estado} />
        </View>
        <View style={estilos.dias}>
          <Texto variante="cifraMedia" cifras>
            {String(diasRestantes)}
          </Texto>
          <Texto variante="secundario" color={colores.textoSecundario}>
            {diasRestantes === 1 ? 'día restante' : 'días restantes'}
          </Texto>
        </View>
        <View
          accessibilityRole="progressbar"
          accessibilityLabel="Avance del contrato"
          accessibilityValue={{ min: 0, max: 100, now: porcentaje }}
          style={estilos.pista}
        >
          <View testID="avance-contrato" style={[estilos.relleno, { width: `${porcentaje}%` }]} />
        </View>
        <View style={estilos.fechas}>
          <Texto variante="secundario" color={colores.textoSecundario}>
            {formatearFechaAbreviada(fechaInicio)}
          </Texto>
          <Texto variante="secundario" color={colores.textoSecundario}>
            {formatearFechaAbreviada(fechaFin)}
          </Texto>
        </View>
      </Superficie>
    </View>
  );
}

/**
 * "Solicitudes": la más reciente (el servidor las da de la más reciente a la más antigua) con su foto si
 * la tiene, urgencia, cuándo se creó y su estado; abre el detalle. "Ver todas" lleva a la pestaña.
 */
export function UltimaSolicitud({ solicitud }: { solicitud: SolicitudInquilino }) {
  const router = useRouter();
  const detalle = textoSolicitud(solicitud.urgencia, solicitud.creado_en);
  return (
    <View testID="ultima-solicitud" style={estilos.seccion}>
      <EncabezadoSeccion
        titulo="Solicitudes"
        enlace={{ etiqueta: 'Ver todas', onPress: () => router.push('/solicitudes') }}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityHint={`${detalle}. ${ESTADOS_MANTENIMIENTO[solicitud.estado].etiqueta}`}
        onPress={() => router.push({ pathname: '/solicitud/[id]', params: { id: solicitud.id } })}
        style={({ pressed }) => [estilos.solicitud, pressed && estilos.presionada]}
      >
        <MiniaturaSolicitud solicitud={solicitud} />
        <View style={estilos.flex}>
          <Texto variante="filaTitulo" numberOfLines={1}>
            {solicitud.descripcion}
          </Texto>
          <Texto variante="secundario" color={colores.textoSecundario} numberOfLines={1}>
            {detalle}
          </Texto>
        </View>
        <ChipEstado tipo="mantenimiento" estado={solicitud.estado} />
      </Pressable>
    </View>
  );
}

const estilos = StyleSheet.create({
  meses: { flexDirection: "row", justifyContent: "space-between", flexWrap: "wrap", gap: 4 },
  mes: { minWidth: 19, alignItems: "center", gap: 4 },
  flex: { flex: 1, minWidth: 0 },
  seccion: { gap: espaciado.xs },
  tarjeta: { gap: espaciado.sm },
  tarjetaPago: { gap: 8, borderTopWidth: 1.5, borderTopColor: v2.colores.tinta, paddingTop: 16 },
  estado: { flexDirection: 'row', alignItems: 'center', gap: espaciado.xs },
  lineaRecaudo: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaciado.sm,
    paddingLeft: espaciado.md,
    paddingRight: espaciado.xxs,
    borderRadius: radios.medio,
    borderBottomWidth: 1, borderBottomColor: v2.colores.linea,
  },
  copiar: {
    minHeight: 44,
    minWidth: 44,
    justifyContent: 'center',
    paddingHorizontal: espaciado.sm,
  },
  filaTitulo: { flexDirection: 'row', alignItems: 'center', gap: espaciado.xs },
  chip: {
    minHeight: 28,
    paddingHorizontal: 10,
    borderRadius: radios.pildora,
    justifyContent: 'center',
  },
  lineaAlerta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaciado.xs,
    padding: espaciado.sm,
    borderRadius: radios.medio,
  },
  alDia: { flexDirection: 'row', alignItems: 'center', gap: espaciado.sm },
  icono: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cajaDatos: {
    gap: 2,
    padding: 14,
    borderRadius: radios.medio,
    backgroundColor: v2.colores.yeso,
  },
  dias: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  pista: { height: 8, borderRadius: 4, backgroundColor: tintaAlfa(0.07), overflow: 'hidden' },
  relleno: { height: '100%', borderRadius: 4, backgroundColor: colores.serie },
  fechas: { flexDirection: 'row', justifyContent: 'space-between' },
  solicitud: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 18,
    backgroundColor: colores.superficie,
  },
  presionada: { opacity: 0.85 },
  miniatura: { width: 44, height: 44, borderRadius: 12, overflow: 'hidden' },
  sinFoto: { backgroundColor: tintaAlfa(0.06), alignItems: 'center', justifyContent: 'center' },
  imagen: { width: '100%', height: '100%' },
});

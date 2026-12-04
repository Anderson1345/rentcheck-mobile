import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { Linking, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ErrorApi } from '@/api/cliente';
import type { ContratoDetalle } from '@/api/contratos';
import { mensajeDeError } from '@/api/errores';
import type { Inmueble } from '@/api/inmuebles';
import { Aviso } from '@/componentes/Aviso';
import { BotonRecordatorio, NotaRecordatorio } from '@/componentes/cobro/BotonRecordatorio';
import { FilaAccionContrato } from '@/componentes/contratos/FilaAccionContrato';
import { GestionarContrato } from '@/componentes/contratos/GestionarContrato';
import { AvisosContrato, FilaPeriodo } from '@/componentes/contratos/LecturaContrato';
import { EstadoMensaje } from '@/componentes/EstadoMensaje';
import { AccionPrincipal } from '@/componentes/v2/AccionPrincipal';
import { AccionTexto } from '@/componentes/v2/AccionTexto';
import { EsqueletoV2 } from '@/componentes/v2/EsqueletoV2';
import { EtiquetaGrupo } from '@/componentes/v2/EtiquetaGrupo';
import { TextoV2 } from '@/componentes/v2/TextoV2';
import { VolverV2 } from '@/componentes/v2/VolverV2';
import { useContrato, useEstadoCuenta } from '@/consultas/contratos';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { clavesInmuebles } from '@/consultas/inmuebles';
import {
  avanceContrato,
  proximosPagos,
  textoChipContrato,
  textoDiasRestantes,
} from '@/contratos/lectura';
import { deudaDeEstadoCuenta } from '@/cobro/recordatorio';
import { ETIQUETA_PLANTILLA, esPlantillaVivienda } from '@/contratos/plantilla';
import { v2 } from '@/tema';
import { centavosAPesosTexto } from '@/utilidades/dinero';
import { formatearFechaCorta, hoyBogota } from '@/utilidades/fechas';

export default function DetalleContrato() {
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const consulta = useContrato(id);
  const { data: contrato, isPending, isError, error, refetch } = consulta;
  const [refrescando, setRefrescando] = useState(false);
  useRefrescarAlEnfocar(consulta);

  function volver() {
    if (router.canGoBack()) router.back();
    else router.replace('/contratos-arrendador');
  }

  async function arrastrar() {
    setRefrescando(true);
    try {
      await refetch();
    } finally {
      setRefrescando(false);
    }
  }

  if (contrato === undefined) {
    let cuerpo: ReactNode;
    if (isPending) {
      cuerpo = <EsqueletoV2 filas={4} />;
    } else if (isError && error instanceof ErrorApi && error.status === 404) {
      cuerpo = (
        <EstadoMensaje
          titulo="Contrato no encontrado"
          mensaje="Este contrato no existe o no tienes acceso a él."
        >
          <AccionPrincipal titulo="Volver" onPress={volver} />
        </EstadoMensaje>
      );
    } else {
      cuerpo = (
        <View style={estilos.grupo}>
          <Aviso mensaje={mensajeDeError(error)} />
          <AccionTexto titulo="Reintentar" onPress={() => void refetch()} />
        </View>
      );
    }
    return (
      <View style={[estilos.pantalla, { paddingTop: top + 8, paddingHorizontal: 22 }]}>
        <VolverV2 titulo="Contratos" onPress={volver} />
        <View style={estilos.bloque}>{cuerpo}</View>
      </View>
    );
  }

  const ir = (
    pathname:
      | '/contrato/[id]/estado-cuenta'
      | '/contrato/[id]/documentos'
      | '/contrato/[id]/acceso'
      | '/contrato/[id]/inventario',
  ) => router.push({ pathname, params: { id: contrato.id } });

  return (
    <ScrollView
      style={estilos.pantalla}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refrescando} onRefresh={arrastrar} />}
      contentContainerStyle={[
        estilos.contenido,
        { paddingTop: top + 8, paddingBottom: bottom + 40 },
      ]}
    >
      <Cabecera contrato={contrato} onVolver={volver} />
      <AvisosContrato
        aviso={contrato.aviso_no_renovacion}
        terminacion={contrato.terminacion_anticipada}
      />
      <Cifras contrato={contrato} />
      <Inquilino contrato={contrato} />
      <RecordatorioCobro contrato={contrato} />
      <ProximosPagos contratoId={contrato.id} />
      <View testID="documentos-contrato">
        <EtiquetaGrupo>Documentos</EtiquetaGrupo>
        <FilaAccionContrato
          titulo="Estado de cuenta"
          onPress={() => ir('/contrato/[id]/estado-cuenta')}
        />
        <FilaAccionContrato titulo="Documentos" onPress={() => ir('/contrato/[id]/documentos')} />
        <FilaAccionContrato
          titulo="Código de acceso"
          onPress={() => ir('/contrato/[id]/acceso')}
        />
        <FilaAccionContrato titulo="Inventario" onPress={() => ir('/contrato/[id]/inventario')} />
      </View>
      <Condiciones contrato={contrato} />
      <Incrementos contrato={contrato} />
      <GestionarContrato contrato={contrato} />
    </ScrollView>
  );
}

/** Dirección del inmueble de la unidad, si ya está en la caché (no se pide nada solo para esto). */
function useDireccionEnCache(inmuebleId: string | undefined): string | null {
  const cliente = useQueryClient();
  if (!inmuebleId) return null;
  const detalle = cliente.getQueryData<Inmueble>(clavesInmuebles.detalle(inmuebleId));
  const lista = cliente.getQueryData<Inmueble[]>(clavesInmuebles.lista);
  return detalle?.direccion ?? lista?.find((i) => i.id === inmuebleId)?.direccion ?? null;
}

/** Lo que reemplaza a "Faltan N días" cuando el contrato no está activo. */
function textoSinDias(c: ContratoDetalle): string {
  switch (c.estado) {
    case 'PROGRAMADO':
      return `Empieza el ${formatearFechaCorta(c.fecha_inicio)}`;
    case 'VENCIDO':
      return `Finalizó el ${formatearFechaCorta(c.fecha_fin)}`;
    case 'TERMINADO_ANTICIPADAMENTE':
      return 'Terminado anticipadamente';
    case 'CANCELADO':
      return 'Cancelado';
    default:
      return '';
  }
}

/** «Faltan 43 días» (plural y singular; el número lo calcula avanceContrato con el día de Bogotá). */
const textoFaltan = (dias: number) =>
  dias === 1 ? 'Falta 1 día' : `Faltan ${dias} días`;

function Cabecera({ contrato: c, onVolver }: { contrato: ContratoDetalle; onVolver: () => void }) {
  const direccion = useDireccionEnCache(c.unidad.inmueble_id);
  const activo = c.estado === 'ACTIVO';
  const avance = avanceContrato(c.fecha_inicio, c.fecha_fin, hoyBogota());
  const porcentaje = Math.round(avance.fraccion * 100);
  const plantilla = ETIQUETA_PLANTILLA[c.tipo_plantilla];
  const enMora = c.estado_pago === 'EN_MORA';
  return (
    <View style={estilos.grupo}>
      <View style={estilos.filaArriba}>
        <VolverV2 titulo="Contratos" onPress={onVolver} />
        <TextoV2
          variante="etiquetaGrupo"
          mayusculas
          color={enMora ? v2.colores.ladrilloTexto : v2.colores.textoSec}
          testID="estado-contrato"
        >
          {textoEstadoCabecera(c)}
        </TextoV2>
      </View>
      <TextoV2 variante="tituloPantalla" accessibilityRole="header" style={estilos.titulo}>
        {c.unidad.nombre}
      </TextoV2>
      <TextoV2 variante="cuerpoMedio" color={v2.colores.textoSec}>
        {`${direccion ? `${direccion} · ` : `${plantilla} · `}${c.inquilino.nombre}`}
      </TextoV2>
      <View style={estilos.avance}>
        <View style={estilos.filaDias}>
          <TextoV2 variante="filaTitulo" cifras style={estilos.dias} testID="dias-restantes">
            {activo ? textoFaltan(avance.diasRestantes) : textoSinDias(c)}
          </TextoV2>
          {activo ? (
            <TextoV2 variante="accionFila" color={v2.colores.ladrilloTexto} cifras>
              {`Vence ${formatearFechaCorta(c.fecha_fin)}`}
            </TextoV2>
          ) : null}
        </View>
        <View
          style={estilos.pista}
          accessibilityRole="progressbar"
          accessibilityLabel="Avance del contrato"
          accessibilityValue={{ min: 0, max: 100, now: porcentaje }}
        >
          <View style={[estilos.relleno, { width: `${porcentaje}%` }]} />
          {activo ? (
            <View testID="marca-hoy" style={[estilos.marca, { left: `${porcentaje}%` }]} />
          ) : null}
        </View>
        <View style={estilos.filaFechas}>
          <TextoV2 variante="etiquetaGrupo" color={v2.colores.textoTer} cifras style={estilos.fecha}>
            {formatearFechaCorta(c.fecha_inicio)}
          </TextoV2>
          {activo ? (
            <TextoV2 variante="etiquetaGrupo" mayusculas color={v2.colores.ladrilloTexto} style={estilos.fecha}>
              {textoDiasRestantes(avance.diasRestantes)}
            </TextoV2>
          ) : null}
          <TextoV2 variante="etiquetaGrupo" color={v2.colores.textoTer} cifras style={estilos.fecha}>
            {formatearFechaCorta(c.fecha_fin)}
          </TextoV2>
        </View>
      </View>
    </View>
  );
}

/** «✓ Vinculado», «Sin vincular», «Programado», «Finalizado · En mora»… (el estado lo da el servidor). */
function textoEstadoCabecera(c: ContratoDetalle): string {
  const base = textoChipContrato(c.estado, c.estado_pago);
  if (c.estado === 'ACTIVO') {
    return `${c.vinculado ? '✓ Vinculado' : 'Sin vincular'} · ${base}`;
  }
  return base;
}

/** Canon, «Paga el» y depósito en una franja con la línea gruesa de tinta arriba. */
function Cifras({ contrato: c }: { contrato: ContratoDetalle }) {
  const vivienda = esPlantillaVivienda(c.tipo_plantilla);
  const datos: { etiqueta: string; valor: string }[] = [
    { etiqueta: 'Canon', valor: centavosAPesosTexto(c.canon_centavos) },
    ...(c.dia_pago !== undefined
      ? [{ etiqueta: 'Paga el', valor: `${c.dia_pago} de cada mes` }]
      : []),
    ...(!vivienda && c.deposito_centavos
      ? [{ etiqueta: 'Depósito', valor: centavosAPesosTexto(c.deposito_centavos) }]
      : []),
  ];
  return (
    <View testID="cifras-contrato" style={estilos.cifras}>
      {datos.map((d) => (
        <View key={d.etiqueta} style={estilos.cifra}>
          <TextoV2 variante="etiquetaGrupo" mayusculas color={v2.colores.textoTer}>
            {d.etiqueta}
          </TextoV2>
          <TextoV2 variante="accionFila" cifras style={estilos.valorCifra}>
            {d.valor}
          </TextoV2>
        </View>
      ))}
    </View>
  );
}

/** Quién es el inquilino: nombre, cédula y «Llamar» cuando hay teléfono. */
function Inquilino({ contrato: c }: { contrato: ContratoDetalle }) {
  const telefono = c.inquilino.telefono;
  return (
    <View testID="inquilino-contrato" style={estilos.inquilino}>
      <View style={estilos.textosInquilino}>
        <EtiquetaGrupo>Inquilino</EtiquetaGrupo>
        <TextoV2 variante="filaTitulo">{c.inquilino.nombre}</TextoV2>
        {c.inquilino.cedula ? (
          <TextoV2 variante="filaSubtitulo" color={v2.colores.textoTer} cifras>
            {`Cédula ${c.inquilino.cedula}`}
          </TextoV2>
        ) : null}
      </View>
      {telefono ? (
        <AccionTexto
          titulo="Llamar"
          variante="subrayado"
          accessibilityRole="button"
          onPress={() => void Linking.openURL(`tel:${telefono}`)}
        />
      ) : null}
    </View>
  );
}

/**
 * "Recordar por WhatsApp" (P1-A2) cuando el contrato tiene períodos en mora (VENCIDO o PARCIAL en el
 * estado de cuenta, de la misma consulta que usa "Estado de cuenta"). Si el estado de cuenta no carga, no
 * hay botón: no se inventan montos ni fechas.
 */
function RecordatorioCobro({ contrato: c }: { contrato: ContratoDetalle }) {
  const cuenta = useEstadoCuenta(c.id);
  const direccion = useDireccionEnCache(c.unidad.inmueble_id);
  const deuda = cuenta.data ? deudaDeEstadoCuenta(cuenta.data.periodos) : null;
  if (!deuda) return null;
  return (
    <View testID="recordatorio-cobro" style={estilos.grupo}>
      <BotonRecordatorio
        contratoId={c.id}
        telefono={c.inquilino.telefono}
        datos={{
          nombreInquilino: c.inquilino.nombre,
          lugar: direccion ? `${c.unidad.nombre}, ${direccion}` : c.unidad.nombre,
          ...deuda,
        }}
      />
      <NotaRecordatorio />
    </View>
  );
}

/**
 * Hasta 3 períodos sin pagar, de la MISMA consulta que usa "Estado de cuenta" (se reutiliza su caché al
 * abrirla). Si no carga, la sección no se muestra: nunca se inventan fechas ni montos.
 */
function ProximosPagos({ contratoId }: { contratoId: string }) {
  const cuenta = useEstadoCuenta(contratoId);
  if (!cuenta.data) return null;
  const pendientes = proximosPagos(cuenta.data.periodos);
  return (
    <View testID="proximos-pagos">
      <EtiquetaGrupo>Próximos pagos</EtiquetaGrupo>
      {pendientes.length === 0 ? (
        <TextoV2 variante="cuerpo" color={v2.colores.textoTer} style={estilos.vacio}>
          No hay pagos pendientes.
        </TextoV2>
      ) : (
        pendientes.map((p) => <FilaPeriodo key={p.periodo} p={p} separador={false} />)
      )}
    </View>
  );
}

/** Datos del contrato que no van en la franja de cifras: plantilla, contacto y datos de recaudo. */
function Condiciones({ contrato: c }: { contrato: ContratoDetalle }) {
  const datos: { etiqueta: string; valor: string }[] = [
    { etiqueta: 'Plantilla', valor: ETIQUETA_PLANTILLA[c.tipo_plantilla] },
    ...(c.inquilino.telefono
      ? [{ etiqueta: 'Teléfono del inquilino', valor: c.inquilino.telefono }]
      : []),
    ...(c.inquilino.correo
      ? [{ etiqueta: 'Correo del inquilino', valor: c.inquilino.correo }]
      : []),
    ...(c.datos_recaudo ? [{ etiqueta: 'Datos de recaudo', valor: c.datos_recaudo }] : []),
  ];
  return (
    <View testID="condiciones-contrato">
      <EtiquetaGrupo>Condiciones</EtiquetaGrupo>
      {datos.map((d) => (
        <View key={d.etiqueta} style={estilos.condicion}>
          <TextoV2 variante="filaSubtitulo" color={v2.colores.textoTer}>
            {d.etiqueta}
          </TextoV2>
          <TextoV2 variante="filaTitulo">{d.valor}</TextoV2>
        </View>
      ))}
    </View>
  );
}

function Incrementos({ contrato: c }: { contrato: ContratoDetalle }) {
  const lista = c.incrementos_ipc ?? [];
  if (lista.length === 0) return null;
  return (
    <View>
      <EtiquetaGrupo>Incrementos de IPC</EtiquetaGrupo>
      {lista.map((i) => (
        <View key={i.id} style={estilos.condicion}>
          <TextoV2 variante="filaTitulo" cifras>
            {`${centavosAPesosTexto(i.canon_anterior_centavos)} → ${centavosAPesosTexto(i.canon_nuevo_centavos)}`}
          </TextoV2>
          <TextoV2 variante="filaSubtitulo" color={v2.colores.textoTer} cifras>
            {`${formatearFechaCorta(i.fecha_aplicacion)} · IPC ${i.porcentaje_ipc_aplicado}%`}
          </TextoV2>
        </View>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: v2.colores.yeso },
  contenido: { paddingHorizontal: 22, gap: 22 },
  grupo: { gap: 8 },
  bloque: { marginTop: 20 },
  filaArriba: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  titulo: { fontSize: 34, letterSpacing: -1.3, marginTop: 4 },
  avance: { marginTop: 14 },
  filaDias: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  dias: { fontSize: 22, fontFamily: v2.fuentes.tituloFuerte },
  pista: {
    height: 10,
    marginTop: 10,
    borderRadius: 5,
    backgroundColor: v2.colores.linea,
  },
  relleno: { height: 10, borderRadius: 5, backgroundColor: v2.colores.tinta },
  marca: {
    position: 'absolute',
    top: -6,
    width: 3,
    height: 22,
    marginLeft: -1.5,
    borderRadius: 2,
    backgroundColor: v2.colores.ladrillo,
  },
  filaFechas: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  fecha: { fontSize: 10 },
  cifras: {
    flexDirection: 'row',
    paddingVertical: 14,
    borderTopWidth: v2.medidas.lineaGruesa,
    borderTopColor: v2.colores.tinta,
    borderBottomWidth: 1,
    borderBottomColor: v2.colores.linea,
  },
  cifra: { flex: 1, minWidth: 0, gap: 4 },
  valorCifra: { fontSize: 16 },
  inquilino: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  textosInquilino: { flex: 1, minWidth: 0, gap: 2 },
  vacio: { marginTop: 8 },
  condicion: {
    paddingVertical: 11,
    gap: 2,
    borderBottomWidth: 1,
    borderBottomColor: v2.colores.linea,
  },
});

import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { Linking, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ErrorApi } from '@/api/cliente';
import type { ContratoDetalle } from '@/api/contratos';
import { mensajeDeError } from '@/api/errores';
import type { Inmueble } from '@/api/inmuebles';
import { Aviso } from '@/componentes/Aviso';
import { BotonRecordatorio, NotaRecordatorio } from '@/componentes/cobro/BotonRecordatorio';
import { FilaAccionContrato } from '@/componentes/contratos/FilaAccionContrato';
import { FilaPeriodo } from '@/componentes/contratos/LecturaContrato';
import { ESTADOS_CONTRATO } from '@/componentes/estados';
import { EstadoMensaje } from '@/componentes/EstadoMensaje';
import { AccionPrincipal } from '@/componentes/v2/AccionPrincipal';
import { AccionTexto } from '@/componentes/v2/AccionTexto';
import { EsqueletoV2 } from '@/componentes/v2/EsqueletoV2';
import { EtiquetaGrupo } from '@/componentes/v2/EtiquetaGrupo';
import { TextoV2 } from '@/componentes/v2/TextoV2';
import { BotonTexto } from '@/componentes/v5/BotonTexto';
import { Ceja } from '@/componentes/v5/Ceja';
import { Cifra } from '@/componentes/v5/Cifra';
import { AvisosDelContrato } from '@/componentes/v5/contratos/AvisosDelContrato';
import { CambiarOTerminar } from '@/componentes/v5/contratos/CambiarOTerminar';
import { textoEstadoPago } from '@/componentes/v5/contratos/textos';
import { FranjaFoto } from '@/componentes/v5/FranjaFoto';
import { BotonAtras } from '@/componentes/v5/inicio/BotonAtras';
import { Titular } from '@/componentes/v5/Titular';
import { useContrato, useEstadoCuenta } from '@/consultas/contratos';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { clavesInmuebles } from '@/consultas/inmuebles';
import { avanceContrato, proximosPagos, textoDiasRestantes } from '@/contratos/lectura';
import { deudaDeEstadoCuenta } from '@/cobro/recordatorio';
import { ETIQUETA_PLANTILLA, esPlantillaVivienda } from '@/contratos/plantilla';
import { useSesion } from '@/sesion/SesionProvider';
import { fuentes, v2, v5 } from '@/tema';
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
        <BotonAtras onPress={volver} />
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

  const pago = contrato.estado_pago ? textoEstadoPago(contrato).texto : undefined;

  return (
    <ScrollView
      style={estilos.pantalla}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refrescando} onRefresh={arrastrar} />}
      contentContainerStyle={{ paddingBottom: bottom + 40 }}
    >
      <FranjaFoto
        uri={contrato.unidad.foto_principal_url ?? null}
        alto={170}
        descripcion={`Foto de ${contrato.unidad.nombre}`}
        renovarUri={async () => (await refetch()).data?.unidad.foto_principal_url}
        onAtras={volver}
        etiquetaAtras="Volver a Contratos"
      />
      <View style={estilos.contenido}>
        <Cabecera contrato={contrato} />
        <AvisosDelContrato contrato={contrato} />
        <Partes contrato={contrato} />
        <RecordatorioCobro contrato={contrato} />
        <Arriendo contrato={contrato} />
        <Garantias contrato={contrato} />
        <Incrementos contrato={contrato} />
        <View testID="documentos-contrato">
          <FilaAccionContrato
            titulo="Pagos"
            explicacion={pago}
            onPress={() => ir('/contrato/[id]/estado-cuenta')}
          />
          <FilaAccionContrato titulo="Documentos" onPress={() => ir('/contrato/[id]/documentos')} />
          <FilaAccionContrato
            titulo="Código de acceso"
            onPress={() => ir('/contrato/[id]/acceso')}
          />
          <FilaAccionContrato titulo="Inventario" onPress={() => ir('/contrato/[id]/inventario')} />
        </View>
        <ProximosPagos contratoId={contrato.id} />
        <CambiarOTerminar contrato={contrato} />
      </View>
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

/** El encabezado del documento: tipo y estado, «Unidad · Inquilino», dirección y el avance del plazo. */
function Cabecera({ contrato: c }: { contrato: ContratoDetalle }) {
  const direccion = useDireccionEnCache(c.unidad.inmueble_id);
  const activo = c.estado === 'ACTIVO';
  const avance = avanceContrato(c.fecha_inicio, c.fecha_fin, hoyBogota());
  const porcentaje = Math.round(avance.fraccion * 100);
  return (
    <View style={estilos.grupo}>
      <Ceja testID="estado-contrato">
        {`${ETIQUETA_PLANTILLA[c.tipo_plantilla]} · ${ESTADOS_CONTRATO[c.estado].etiqueta}`}
      </Ceja>
      <Titular tamano={30}>{`${c.unidad.nombre} · ${c.inquilino.nombre}`}</Titular>
      {direccion ? <Text style={estilos.secundario}>{direccion}</Text> : null}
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
          <Cifra tamano={13} color={v5.colores.textoTer}>
            {formatearFechaCorta(c.fecha_inicio)}
          </Cifra>
          {activo ? (
            <Text style={estilos.restantes}>{textoDiasRestantes(avance.diasRestantes)}</Text>
          ) : null}
          <Cifra tamano={13} color={v5.colores.textoTer}>
            {formatearFechaCorta(c.fecha_fin)}
          </Cifra>
        </View>
      </View>
    </View>
  );
}

/** Una sección del documento, separada por una línea (sin tarjetas). */
function Seccion({
  titulo,
  testID,
  children,
}: {
  titulo: string;
  testID?: string;
  children: ReactNode;
}) {
  return (
    <View testID={testID} style={estilos.seccion}>
      <Titular nivel="seccion" tamano={20}>
        {titulo}
      </Titular>
      {children}
    </View>
  );
}

/** Un renglón «etiqueta: valor» del documento. */
function Dato({
  etiqueta,
  valor,
  cifra = false,
}: {
  etiqueta: string;
  valor: string;
  cifra?: boolean;
}) {
  return (
    <View style={estilos.dato}>
      <Text style={estilos.secundario}>{etiqueta}</Text>
      {cifra ? (
        <Cifra tamano={16} fuerte>
          {valor}
        </Cifra>
      ) : (
        <Text style={estilos.valor}>{valor}</Text>
      )}
    </View>
  );
}

/** Arrendador (quien tiene la sesión) e inquilino, con si ya entró con su código. */
function Partes({ contrato: c }: { contrato: ContratoDetalle }) {
  const { usuario } = useSesion();
  const { nombre, cedula, telefono, correo } = c.inquilino;
  return (
    <Seccion titulo="Partes" testID="inquilino-contrato">
      {usuario?.nombre ? <Dato etiqueta="Arrendador" valor={usuario.nombre} /> : null}
      <Dato etiqueta="Inquilino" valor={nombre} />
      <Text style={estilos.secundario}>
        {c.vinculado ? 'Ya entró con su código' : 'Aún no entra con su código'}
      </Text>
      {cedula ? <Text style={estilos.secundario}>{`Cédula ${cedula}`}</Text> : null}
      {telefono ? <Dato etiqueta="Teléfono del inquilino" valor={telefono} /> : null}
      {correo ? <Dato etiqueta="Correo del inquilino" valor={correo} /> : null}
      {telefono ? (
        <BotonTexto titulo="Llamar" onPress={() => void Linking.openURL(`tel:${telefono}`)} />
      ) : null}
    </Seccion>
  );
}

function Arriendo({ contrato: c }: { contrato: ContratoDetalle }) {
  return (
    <Seccion titulo="Arriendo" testID="cifras-contrato">
      <Dato etiqueta="Canon" valor={centavosAPesosTexto(c.canon_centavos)} cifra />
      {c.dia_pago !== undefined ? (
        <Dato etiqueta="Paga el" valor={`${c.dia_pago} de cada mes`} />
      ) : null}
      <Dato
        etiqueta="Vigencia"
        valor={`${formatearFechaCorta(c.fecha_inicio)} → ${formatearFechaCorta(c.fecha_fin)}`}
      />
      {c.forma_pago ? <Dato etiqueta="Forma de pago" valor={c.forma_pago} /> : null}
      {c.datos_recaudo ? <Dato etiqueta="Datos de recaudo" valor={c.datos_recaudo} /> : null}
    </Seccion>
  );
}

/** Depósito (solo fuera de vivienda), fiador o póliza y las condiciones particulares, plegables. */
function Garantias({ contrato: c }: { contrato: ContratoDetalle }) {
  const [abiertas, setAbiertas] = useState(false);
  const deposito =
    !esPlantillaVivienda(c.tipo_plantilla) && c.deposito_centavos && c.deposito_centavos > 0
      ? c.deposito_centavos
      : null;
  const fiador = c.datos_fiador_o_poliza;
  const condiciones = c.condicionesParticularesTexto;
  if (deposito === null && !fiador && !condiciones) return null;
  return (
    <Seccion titulo="Garantías y condiciones" testID="condiciones-contrato">
      {deposito !== null ? (
        <Dato etiqueta="Depósito" valor={centavosAPesosTexto(deposito)} cifra />
      ) : null}
      {fiador ? <Dato etiqueta="Fiador o póliza" valor={fiador} /> : null}
      {condiciones ? (
        <>
          <BotonTexto
            titulo={abiertas ? 'Ocultar condiciones particulares' : 'Ver condiciones particulares'}
            onPress={() => setAbiertas(!abiertas)}
          />
          {abiertas ? <Text style={estilos.valor}>{condiciones}</Text> : null}
        </>
      ) : null}
    </Seccion>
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

function Incrementos({ contrato: c }: { contrato: ContratoDetalle }) {
  const lista = c.incrementos_ipc ?? [];
  if (lista.length === 0) return null;
  return (
    <Seccion titulo="Incrementos de IPC">
      {lista.map((i) => (
        <View key={i.id} style={estilos.dato}>
          <Cifra tamano={15} fuerte>
            {`${centavosAPesosTexto(i.canon_anterior_centavos)} → ${centavosAPesosTexto(i.canon_nuevo_centavos)}`}
          </Cifra>
          <Text style={estilos.secundario}>
            {`${formatearFechaCorta(i.fecha_aplicacion)} · IPC ${i.porcentaje_ipc_aplicado}%`}
          </Text>
        </View>
      ))}
    </Seccion>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: v5.colores.crema },
  contenido: { paddingHorizontal: 22, gap: 22 },
  grupo: { gap: 8 },
  bloque: { marginTop: 20 },
  avance: { marginTop: 6 },
  filaDias: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: 8,
  },
  dias: { fontSize: 22, fontFamily: v2.fuentes.tituloFuerte },
  pista: { height: 10, marginTop: 10, borderRadius: 5, backgroundColor: v5.colores.divisor },
  relleno: { height: 10, borderRadius: 5, backgroundColor: v5.colores.tinta },
  marca: {
    position: 'absolute',
    top: -6,
    width: 3,
    height: 22,
    marginLeft: -1.5,
    borderRadius: 2,
    backgroundColor: v5.colores.ladrillo,
  },
  filaFechas: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 6,
    marginTop: 6,
  },
  restantes: { fontFamily: fuentes.negrita, fontSize: 13, color: v5.colores.ladrilloTexto },
  seccion: { gap: 8, paddingTop: 16, borderTopWidth: 1, borderTopColor: v5.colores.divisor },
  dato: { gap: 2 },
  secundario: { fontFamily: fuentes.media, fontSize: 14, lineHeight: 20, color: v5.colores.texto },
  valor: { fontFamily: fuentes.negrita, fontSize: 16, lineHeight: 22, color: v5.colores.tinta },
  vacio: { marginTop: 8 },
});

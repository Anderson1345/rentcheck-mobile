import { useLocalSearchParams, useRouter } from 'expo-router';
import { type ReactNode, useRef, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ErrorApi, sanearCausa } from '@/api/cliente';
import {
  detalleTecnico,
  mensajeDeError,
  mensajeDeErrorFoto,
  mensajeDeErrorInmueble,
} from '@/api/errores';
import type { ArchivoFoto } from '@/api/inmuebles';
import { Aviso } from '@/componentes/Aviso';
import { DetalleTecnico } from '@/componentes/DetalleTecnico';
import { EstadoMensaje } from '@/componentes/EstadoMensaje';
import { VisorImagen } from '@/componentes/VisorImagen';
import { OpcionesFoto } from '@/componentes/inmuebles/OpcionesFoto';
import { PortadaInmueble } from '@/componentes/inmuebles/PortadaInmueble';
import { RejillaUnidades, UnidadElegida } from '@/componentes/v5/inmuebles/EdificioV5';
import { FranjaFoto } from '@/componentes/v5/FranjaFoto';
import { BotonTexto } from '@/componentes/v5/BotonTexto';
import { Ceja } from '@/componentes/v5/Ceja';
import { EstadoVacio } from '@/componentes/v5/EstadoVacio';
import { useBorradorContrato } from '@/componentes/v5/nuevo-contrato/useBorradorContrato';
import { Titular } from '@/componentes/v5/Titular';
import { Boton } from '@/componentes/v5/Boton';
import { EsqueletoV2 } from '@/componentes/v2/EsqueletoV2';
import { TextoV2 } from '@/componentes/v2/TextoV2';
import { HojaInferior } from '@/componentes/v2/HojaInferior';
import { useContratos } from '@/consultas/contratos';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useEliminarInmueble, useInmueble, useQuitarPortada, useSubirPortada } from '@/consultas/inmuebles';
import { useSolicitudes } from '@/consultas/mantenimiento';
import { esActivo } from '@/contratos/lectura';
import { usePanelArrendador } from '@/consultas/panel';
import { textoUnidades } from '@/inmuebles/etiquetas';
import { fotoRenovada } from '@/inmuebles/fotoRenovada';
import { unidadesConEstado } from '@/inmuebles/presentacion';
import { v2, v5 } from '@/tema';

const AVISO_FOTO_FALLIDA =
  'Inmueble creado, pero la foto no se pudo subir. Puedes volver a intentarlo con Cambiar foto.';

/** Marco de las pantallas de carga, error y no encontrado: yeso, «← Inmuebles» y el contenido. */
function Marco({ children, alVolver }: { children: ReactNode; alVolver: () => void }) {
  const { top, bottom } = useSafeAreaInsets();
  return (
    <ScrollView
      style={estilos.pantalla}
      contentContainerStyle={[estilos.marco, { paddingTop: top + 8, paddingBottom: bottom + 32 }]}
    >
      <BotonTexto
        titulo="Inmuebles"
        icono="atras"
        accessibilityLabel="Volver a Inmuebles"
        onPress={alVolver}
      />
      {children}
    </ScrollView>
  );
}

export default function DetalleInmueble() {
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  const { id, foto, detalle } = useLocalSearchParams<{
    id: string;
    foto?: string;
    detalle?: string;
  }>();
  // Al eliminar se deja de consultar el detalle: pedirlo otra vez daría 404.
  const [eliminando, setEliminando] = useState(false);
  const consulta = useInmueble(id, !eliminando);
  const panel = usePanelArrendador();
  const contratos = useContratos();
  const solicitudes = useSolicitudes({});
  const eliminarInmueble = useEliminarInmueble(id);
  const [errorEliminar, setErrorEliminar] = useState<{
    mensaje: string;
    detalle: string | null;
  } | null>(null);
  const subirPortada = useSubirPortada(id);
  const quitarPortada = useQuitarPortada(id);
  const [confirmarQuitar, setConfirmarQuitar] = useState(false);
  const [errorQuitar, setErrorQuitar] = useState<string | null>(null);
  const quitandoEnCurso = useRef(false);
  const { data: inmueble, isPending, isError, error, refetch } = consulta;
  const [refrescando, setRefrescando] = useState(false);
  const [verOpciones, setVerOpciones] = useState(false);
  const [verPortada, setVerPortada] = useState(false);
  const [elegida, setElegida] = useState<string | null>(null);
  // Foto elegida que se está subiendo (o que falló): se ve como vista previa y se puede reintentar.
  const [pendiente, setPendiente] = useState<ArchivoFoto | null>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [errorFoto, setErrorFoto] = useState<{ mensaje: string; detalle: string | null } | null>(
    null,
  );
  const [avisoFotoFallida, setAvisoFotoFallida] = useState(foto === 'fallida');
  // Llega por la ruta desde el formulario: se vuelve a sanear por si la ruta vino de otro lado.
  const detalleAviso = typeof detalle === 'string' ? (sanearCausa(detalle) ?? null) : null;
  useRefrescarAlEnfocar(consulta);
  const { borrador } = useBorradorContrato();

  function volver() {
    if (router.canGoBack()) router.back();
    else router.replace('/inmuebles');
  }

  function confirmarEliminar() {
    Alert.alert(
      'Eliminar inmueble',
      'Se eliminará este inmueble y no se puede deshacer. Solo se puede si no tiene unidades ni documentos.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => {
            setErrorEliminar(null);
            setEliminando(true);
            eliminarInmueble.mutateAsync().then(
              () => router.replace('/inmuebles'),
              (falla: unknown) => {
                setEliminando(false);
                setErrorEliminar({
                  mensaje: mensajeDeErrorInmueble(falla),
                  detalle: detalleTecnico(falla),
                });
              },
            );
          },
        },
      ],
    );
  }

  async function arrastrar() {
    setRefrescando(true);
    try {
      await Promise.all([refetch(), panel.refetch(), contratos.refetch(), solicitudes.refetch()]);
    } finally {
      setRefrescando(false);
    }
  }

  async function subir(archivo: ArchivoFoto) {
    if (subiendo || quitandoEnCurso.current) return;
    setErrorQuitar(null);
    setPendiente(archivo);
    setErrorFoto(null);
    setSubiendo(true);
    try {
      await subirPortada.mutateAsync(archivo);
      setPendiente(null);
      setAvisoFotoFallida(false);
      setVerOpciones(false);
    } catch (falla) {
      setErrorFoto({ mensaje: mensajeDeErrorFoto(falla), detalle: detalleTecnico(falla) });
    } finally {
      setSubiendo(false);
    }
  }

  async function quitarFoto() {
    if (quitandoEnCurso.current || subiendo || !inmueble?.foto_portada_url) return;
    quitandoEnCurso.current = true;
    setErrorQuitar(null);
    try {
      await quitarPortada.mutateAsync();
      setPendiente(null);
      setErrorFoto(null);
      setVerOpciones(false);
      setVerPortada(false);
      setAvisoFotoFallida(false);
    } catch (falla) {
      setErrorQuitar(mensajeDeError(falla));
    } finally {
      setConfirmarQuitar(false);
      quitandoEnCurso.current = false;
    }
  }

  function cerrarConfirmacion() {
    if (!quitandoEnCurso.current) setConfirmarQuitar(false);
  }

  if (inmueble === undefined) {
    if (isPending) {
      return (
        <Marco alVolver={volver}>
          <EsqueletoV2 filas={3} />
        </Marco>
      );
    }
    if (isError && error instanceof ErrorApi && error.status === 404) {
      return (
        <Marco alVolver={volver}>
          <EstadoMensaje
            titulo="No encontrado"
            mensaje="Este inmueble no existe o no tienes acceso a él."
          >
            <Boton titulo="Volver" onPress={volver} />
          </EstadoMensaje>
        </Marco>
      );
    }
    return (
      <Marco alVolver={volver}>
        <Aviso mensaje={mensajeDeError(error)} />
        <BotonTexto titulo="Reintentar" onPress={() => void refetch()} />
      </Marco>
    );
  }

  const unidades = unidadesConEstado(inmueble, panel.isError ? undefined : panel.data).sort(
    (a, b) => a.unidad.nombre.localeCompare(b.unidad.nombre, 'es-CO', { numeric: true }),
  );
  const porDefecto = unidades.find((u) => u.estado === 'EN_MORA') ?? unidades[0];
  const actual = unidades.find((u) => u.unidad.id === elegida) ?? porDefecto;
  const activo = contratos.isError
    ? undefined
    : contratos.data?.find((c) => c.unidad_id === actual?.unidad.id && esActivo(c));
  const moroso = panel.isError
    ? undefined
    : panel.data?.morosos.find(
        (m) => m.unidad.id === actual?.unidad.id && (!activo || m.contrato_id === activo.id),
      );
  const unidadIds = new Set(unidades.map((u) => u.unidad.id));
  const arreglos = solicitudes.isError
    ? undefined
    : solicitudes.data?.filter((a) => unidadIds.has(a.unidad_id) && a.estado !== 'RESUELTO');
  const urgentes = arreglos?.filter((a) => a.urgencia === 'ALTO').length;
  // El contrato a medias de la unidad elegida (RD5-5), si es de esa unidad.
  const pasoBorrador =
    actual && borrador?.datos.unidadId === actual.unidad.id ? borrador.paso + 1 : undefined;

  return (
    <ScrollView
      style={estilos.pantalla}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={refrescando} onRefresh={arrastrar} />}
      contentContainerStyle={{ paddingBottom: bottom + 32 }}
    >
      <View>
        <FranjaFoto
          testID="portada-inmueble"
          uri={inmueble.foto_portada_url}
          alto={300}
          hacia="tinta"
          descripcion={`Foto de portada de ${inmueble.direccion}`}
          renovarUri={async () =>
            fotoRenovada(
              inmueble.foto_portada_url,
              (await refetch({ cancelRefetch: false })).data?.foto_portada_url,
            )
          }
          onAtras={volver}
          etiquetaAtras="Volver a Inmuebles"
        >
          <Ceja sobreTinta>{`${inmueble.ciudad} · ${textoUnidades(unidades.length)}`}</Ceja>
          <Titular color={v5.colores.crema}>{inmueble.direccion}</Titular>
        </FranjaFoto>
        <BotonTexto
          titulo="Editar datos"
          testID="editar-inmueble"
          color={v5.colores.crema}
          style={[estilos.editar, { top: top + 8 }]}
          onPress={() => router.push({ pathname: '/inmueble/[id]/editar', params: { id } })}
        />
      </View>

      <View style={estilos.cuerpo}>
        {avisoFotoFallida ? (
          <View style={estilos.grupo}>
            <Aviso mensaje={AVISO_FOTO_FALLIDA} tono="advertencia" />
            <DetalleTecnico detalle={detalleAviso} />
          </View>
        ) : null}

        <View style={estilos.seccion}>
          <Titular nivel="seccion">Unidades</Titular>
          <Ceja>Toca una ventana</Ceja>
        </View>
        {actual ? (
          <>
            <RejillaUnidades
              unidades={unidades}
              seleccionada={actual.unidad.id}
              onElegir={setElegida}
            />
            <UnidadElegida
              valor={actual}
              libreDesde={
                panel.isError ? null : panel.data?.ocupacion.unidades_detalle.find(
                  (u) => u.unidad_id === actual.unidad.id,
                )?.libre_desde
              }
              contrato={activo}
              moroso={moroso}
              sinActivoConfirmado={
                actual.estado === 'LIBRE' ||
                actual.estado === 'PROGRAMADA' ||
                (contratos.isSuccess && !activo)
              }
              onVerUnidad={() =>
                router.push({
                  pathname: '/inmueble/[id]/unidad/[unidadId]',
                  params: { id, unidadId: actual.unidad.id },
                })
              }
              onVerPagos={(contratoId) =>
                router.push({
                  pathname: '/contrato/[id]/estado-cuenta',
                  params: { id: contratoId },
                })
              }
              onVerContrato={(contratoId) =>
                router.push({ pathname: '/contrato/[id]', params: { id: contratoId } })
              }
              pasoBorrador={pasoBorrador}
              onCrearContrato={() =>
                router.push({
                  pathname: '/contrato/nuevo',
                  params: {
                    inmuebleId: id,
                    unidadId: actual.unidad.id,
                    ...(pasoBorrador ? { continuar: '1' } : {}),
                  },
                })
              }
              alFallarFoto={() => void refetch({ cancelRefetch: false })}
            />
          </>
        ) : (
          <EstadoVacio titulo="Este inmueble aún no tiene unidades." />
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            arreglos ? `Arreglos abiertos, ${arreglos.length}` : 'Arreglos abiertos'
          }
          onPress={() => router.push('/mantenimiento')}
          style={estilos.fila}
        >
          <Titular nivel="seccion">Arreglos abiertos</Titular>
          {arreglos ? (
            <TextoV2 variante="filaSubtitulo">{`${arreglos.length} en este edificio${urgentes ? ` · ${urgentes} ${urgentes === 1 ? 'urgente' : 'urgentes'}` : ''}`}</TextoV2>
          ) : null}
        </Pressable>
        <View style={estilos.grupoTitulo}>
          <Titular nivel="seccion">Datos del inmueble</Titular>
        </View>
        <Dato etiqueta="Ciudad" valor={inmueble.ciudad} />
        {inmueble.estrato !== null ? (
          <Dato etiqueta="Estrato" valor={String(inmueble.estrato)} />
        ) : null}
        <Dato etiqueta="Matrícula inmobiliaria" valor={inmueble.matricula_inmobiliaria} />
        <Dato etiqueta="Unidades" valor={textoUnidades(unidades.length)} />

        <View style={estilos.enlaces}>
          <BotonTexto
            titulo="Agregar unidad"
            icono="anadir"
            onPress={() => router.push({ pathname: '/inmueble/[id]/unidad/nueva', params: { id } })}
          />
          <BotonTexto
            titulo="Nuevo contrato"
            onPress={() => router.push({ pathname: '/contrato/nuevo', params: { inmuebleId: id } })}
          />
        </View>
        <View style={estilos.grupoTitulo}>
          <Titular nivel="seccion">Foto de portada</Titular>
        </View>
        {pendiente ? (
          <PortadaInmueble
            inmuebleId={inmueble.id}
            url={pendiente.uri}
            variante="grande"
            descripcion={`Foto de portada de ${inmueble.direccion}`}
            ampliable
          />
        ) : inmueble.foto_portada_url ? (
          <BotonTexto titulo="Ampliar portada" onPress={() => setVerPortada(true)} />
        ) : null}
        {verPortada ? (
          <VisorImagen
            visible
            uri={inmueble.foto_portada_url}
            descripcion={`Foto de portada de ${inmueble.direccion}`}
            cachePolicy="memory"
            onCerrar={() => setVerPortada(false)}
            onError={() => {
              setVerPortada(false);
              void refetch({ cancelRefetch: false });
            }}
          />
        ) : null}
        {subiendo ? (
          <TextoV2 variante="filaSubtitulo" color={v2.colores.textoTer}>
            Subiendo foto…
          </TextoV2>
        ) : null}
        {errorFoto && pendiente ? (
          <View style={estilos.grupo}>
            <Aviso mensaje={errorFoto.mensaje} />
            <DetalleTecnico detalle={errorFoto.detalle} />
            <BotonTexto
              titulo="Reintentar"
              accessibilityLabel="Reintentar"
              onPress={() => void subir(pendiente)}
            />
          </View>
        ) : null}
        {errorQuitar ? <Aviso mensaje={errorQuitar} /> : null}
        <BotonTexto
          titulo="Cambiar foto"
          deshabilitado={quitarPortada.isPending}
          onPress={() => setVerOpciones((visible) => !visible)}
        />
        {inmueble.foto_portada_url ? (
          <BotonTexto
            titulo="Quitar foto"
            deshabilitado={subiendo || quitarPortada.isPending}
            onPress={() => setConfirmarQuitar(true)}
          />
        ) : null}
        <HojaInferior
          visible={confirmarQuitar}
          accessibilityLabel="Confirmar quitar foto de portada"
          onCerrar={cerrarConfirmacion}
          testID="hoja-quitar-portada"
        >
          <View style={estilos.grupo}>
            <Titular nivel="seccion">¿Quitar la foto de portada?</Titular>
            <TextoV2>Podrás agregar otra foto cuando quieras.</TextoV2>
            <Boton
              titulo="Sí, quitar foto"
              tituloCargando="Quitando foto…"
              cargando={quitarPortada.isPending}
              onPress={() => void quitarFoto()}
            />
            <BotonTexto
              titulo="Cancelar"
              deshabilitado={quitarPortada.isPending}
              onPress={cerrarConfirmacion}
            />
          </View>
        </HojaInferior>
        {verOpciones ? (
          <OpcionesFoto onElegida={(archivo) => void subir(archivo)} deshabilitado={subiendo || quitarPortada.isPending} />
        ) : null}

        <View style={estilos.eliminar}>
          {errorEliminar ? (
            <>
              <Aviso mensaje={errorEliminar.mensaje} />
              <DetalleTecnico detalle={errorEliminar.detalle} />
            </>
          ) : null}
          {inmueble.unidades.length > 0 ? (
            <TextoV2 variante="filaSubtitulo" color={v2.colores.textoTer}>
              Para eliminar el inmueble, primero elimina sus unidades (incluida la unidad
              principal). Solo se puede si nunca tuvieron contratos.
            </TextoV2>
          ) : null}
          <BotonTexto
            titulo="Eliminar inmueble"
            deshabilitado={eliminando}
            onPress={confirmarEliminar}
          />
        </View>
      </View>
    </ScrollView>
  );
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <View style={estilos.dato}>
      <TextoV2 variante="filaSubtitulo" color={v2.colores.textoTer}>
        {etiqueta}
      </TextoV2>
      <TextoV2 variante="filaTitulo" style={estilos.valorDato}>
        {valor}
      </TextoV2>
    </View>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: v5.colores.crema },
  marco: { paddingHorizontal: 22, gap: 12 },
  editar: {
    position: 'absolute',
    right: 16,
    borderRadius: 16,
    paddingHorizontal: 12,
    backgroundColor: v5.colores.tinta,
  },
  seccion: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  fila: {
    minHeight: 48,
    justifyContent: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderColor: v5.colores.divisor,
  },
  cuerpo: { paddingHorizontal: 22, paddingTop: 18 },
  grupo: { gap: 8, marginBottom: 12 },
  grupoTitulo: { marginTop: 22, marginBottom: 2 },
  enlaces: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 22, marginTop: 6 },
  dato: {
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: v2.colores.linea,
  },
  valorDato: { marginTop: 1 },
  eliminar: { gap: 8, marginTop: 28 },
});

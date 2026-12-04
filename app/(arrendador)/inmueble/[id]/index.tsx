import { useLocalSearchParams, useRouter } from 'expo-router';
import { type ReactNode, useState } from 'react';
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
import { FachadaTocable, textoDeEstado } from '@/componentes/inmuebles/FachadaTocable';
import { OpcionesFoto } from '@/componentes/inmuebles/OpcionesFoto';
import { PortadaInmueble } from '@/componentes/inmuebles/PortadaInmueble';
import { UnidadSeleccionada } from '@/componentes/inmuebles/UnidadSeleccionada';
import { AccionPrincipal } from '@/componentes/v2/AccionPrincipal';
import { AccionTexto } from '@/componentes/v2/AccionTexto';
import { EsqueletoV2 } from '@/componentes/v2/EsqueletoV2';
import { EtiquetaGrupo } from '@/componentes/v2/EtiquetaGrupo';
import { Fila } from '@/componentes/v2/Fila';
import { TextoV2 } from '@/componentes/v2/TextoV2';
import { VolverV2 } from '@/componentes/v2/VolverV2';
import { Ventana } from '@/componentes/v2/Ventana';
import { useContratos } from '@/consultas/contratos';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useEliminarInmueble, useInmueble, useSubirPortada } from '@/consultas/inmuebles';
import { usePanelArrendador } from '@/consultas/panel';
import { textoUnidades } from '@/inmuebles/etiquetas';
import {
  contratoDeUnidad,
  enMoraDe,
  morosoDeUnidad,
  unidadesConEstado,
  ventanaDeEstado,
} from '@/inmuebles/presentacion';
import { v2 } from '@/tema';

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
      <VolverV2 titulo="Inmuebles" onPress={alVolver} />
      {children}
    </ScrollView>
  );
}

// Detalle del inmueble v2 (RD3-1): la fachada tocable sobre el bloque de tinta (una ventana por unidad),
// el detalle de la unidad elegida, la lista de unidades, los datos, la portada y las acciones. El estado
// de cada unidad sale del Panel; el inquilino y el canon, de la lista de contratos. Sin ellos, las
// ventanas quedan apagadas y se ven los datos de la unidad.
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
  const eliminarInmueble = useEliminarInmueble(id);
  const [errorEliminar, setErrorEliminar] = useState<{
    mensaje: string;
    detalle: string | null;
  } | null>(null);
  const subirPortada = useSubirPortada(id);
  const { data: inmueble, isPending, isError, error, refetch } = consulta;
  const [refrescando, setRefrescando] = useState(false);
  const [verOpciones, setVerOpciones] = useState(false);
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
      await Promise.all([refetch(), panel.refetch(), contratos.refetch()]);
    } finally {
      setRefrescando(false);
    }
  }

  async function subir(archivo: ArchivoFoto) {
    if (subiendo) return;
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
            <AccionPrincipal titulo="Volver" onPress={volver} />
          </EstadoMensaje>
        </Marco>
      );
    }
    return (
      <Marco alVolver={volver}>
        <Aviso mensaje={mensajeDeError(error)} />
        <AccionTexto titulo="Reintentar" onPress={() => void refetch()} />
      </Marco>
    );
  }

  const unidades = unidadesConEstado(inmueble, panel.data);
  const ocupadas = unidades.filter((u) => u.estado === 'AL_DIA' || u.estado === 'EN_MORA').length;
  // Por defecto, la primera unidad en mora (lo que pide atención) o, si no hay, la primera.
  const porDefecto = unidades.find((u) => u.estado === 'EN_MORA') ?? unidades[0] ?? null;
  const actual = unidades.find((u) => u.unidad.id === elegida) ?? porDefecto;
  const subtitulo = [
    inmueble.ciudad,
    inmueble.estrato !== null ? `Estrato ${inmueble.estrato}` : null,
    panel.data
      ? `${textoUnidades(unidades.length)}, ${ocupadas} ${ocupadas === 1 ? 'ocupada' : 'ocupadas'}`
      : textoUnidades(unidades.length),
  ]
    .filter(Boolean)
    .join(' · ');
  const enMora = enMoraDe(unidades);

  return (
    <ScrollView
      style={estilos.pantalla}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={refrescando} onRefresh={arrastrar} />}
      contentContainerStyle={{ paddingBottom: bottom + 32 }}
    >
      <FachadaTocable
        unidades={unidades}
        seleccionada={actual?.unidad.id ?? null}
        onElegir={setElegida}
        reservaSuperior={top + 66}
      >
        <View style={[estilos.barra, { paddingTop: top + 8 }]}>
          <VolverV2 titulo="Inmuebles" onPress={volver} claro />
          <Pressable
            testID="editar-inmueble"
            accessibilityRole="button"
            accessibilityLabel="Editar"
            onPress={() =>
              router.push({ pathname: '/inmueble/[id]/editar', params: { id: inmueble.id } })
            }
            hitSlop={6}
            style={estilos.editar}
          >
            <TextoV2 variante="enlace" color={v2.colores.yeso}>
              Editar
            </TextoV2>
          </Pressable>
        </View>
      </FachadaTocable>

      <View style={estilos.cuerpo}>
        {avisoFotoFallida ? (
          <View style={estilos.grupo}>
            <Aviso mensaje={AVISO_FOTO_FALLIDA} tono="advertencia" />
            <DetalleTecnico detalle={detalleAviso} />
          </View>
        ) : null}

        <TextoV2 variante="tituloPantalla" accessibilityRole="header" style={estilos.titulo}>
          {inmueble.direccion}
        </TextoV2>
        <TextoV2 variante="filaSubtitulo" color={v2.colores.textoTer}>
          {subtitulo}
        </TextoV2>

        {actual ? (
          <UnidadSeleccionada
            unidad={actual}
            contrato={contratoDeUnidad(contratos.data, actual.unidad.id)}
            moroso={morosoDeUnidad(panel.data, actual.unidad.id)}
            onVerContrato={(contratoId) =>
              router.push({ pathname: '/contrato/[id]', params: { id: contratoId } })
            }
            onCrearContrato={() =>
              router.push({
                pathname: '/contrato/nuevo',
                params: { inmuebleId: inmueble.id, unidadId: actual.unidad.id },
              })
            }
            onDetalle={() =>
              router.push({
                pathname: '/inmueble/[id]/unidad/[unidadId]',
                params: { id: inmueble.id, unidadId: actual.unidad.id },
              })
            }
          />
        ) : null}

        <View style={estilos.grupoTitulo}>
          <EtiquetaGrupo>Todas las unidades</EtiquetaGrupo>
        </View>
        {unidades.length === 0 ? (
          <TextoV2 variante="cuerpo" color={v2.colores.textoTer} style={estilos.sinUnidades}>
            Este inmueble aún no tiene unidades.
          </TextoV2>
        ) : (
          unidades.map((u) => {
            const contrato = contratoDeUnidad(contratos.data, u.unidad.id);
            return (
              <Fila
                key={u.unidad.id}
                testID="fila-unidad"
                glifo={<Ventana estado={ventanaDeEstado(u.estado)} tamano="lista" />}
                titulo={u.unidad.nombre}
                subtitulo={contrato?.inquilino.nombre}
                derecha={
                  u.estado ? (
                    <TextoV2 variante="accionFila" color={v2.colores.textoSec}>
                      {textoDeEstado(u)}
                    </TextoV2>
                  ) : undefined
                }
                accessibilityLabel={`Ver ${u.unidad.nombre}${u.estado ? `, ${textoDeEstado(u)}` : ''}`}
                onPress={() => setElegida(u.unidad.id)}
              />
            );
          })
        )}
        {enMora > 0 ? (
          <TextoV2 variante="filaSubtitulo" color={v2.colores.ladrilloTexto} style={estilos.nota}>
            {enMora === 1 ? '1 unidad en mora' : `${enMora} unidades en mora`}
          </TextoV2>
        ) : null}
        <View style={estilos.enlaces}>
          <AccionTexto
            titulo="+ Agregar unidad"
            variante="subrayado"
            accessibilityLabel="Agregar unidad"
            onPress={() =>
              router.push({ pathname: '/inmueble/[id]/unidad/nueva', params: { id: inmueble.id } })
            }
          />
          <AccionTexto
            titulo="Nuevo contrato"
            accessibilityLabel="Nuevo contrato"
            onPress={() =>
              router.push({ pathname: '/contrato/nuevo', params: { inmuebleId: inmueble.id } })
            }
          />
        </View>

        <View style={estilos.grupoTitulo}>
          <EtiquetaGrupo>Datos del inmueble</EtiquetaGrupo>
        </View>
        <Dato etiqueta="Ciudad" valor={inmueble.ciudad} />
        {inmueble.estrato !== null ? <Dato etiqueta="Estrato" valor={String(inmueble.estrato)} /> : null}
        <Dato etiqueta="Matrícula inmobiliaria" valor={inmueble.matricula_inmobiliaria} />
        <Dato etiqueta="Unidades" valor={textoUnidades(unidades.length)} />

        <View style={estilos.grupoTitulo}>
          <EtiquetaGrupo>Foto de portada</EtiquetaGrupo>
        </View>
        <PortadaInmueble
          inmuebleId={inmueble.id}
          url={pendiente?.uri ?? inmueble.foto_portada_url}
          variante="grande"
          descripcion={`Foto de portada de ${inmueble.direccion}`}
          alFallarUrl={() => void refetch({ cancelRefetch: false })}
          ampliable
        />
        {subiendo ? (
          <TextoV2 variante="filaSubtitulo" color={v2.colores.textoTer}>
            Subiendo foto…
          </TextoV2>
        ) : null}
        {errorFoto && pendiente ? (
          <View style={estilos.grupo}>
            <Aviso mensaje={errorFoto.mensaje} />
            <DetalleTecnico detalle={errorFoto.detalle} />
            <AccionTexto
              titulo="Reintentar"
              accessibilityLabel="Reintentar"
              onPress={() => void subir(pendiente)}
            />
          </View>
        ) : null}
        <AccionTexto
          titulo="Cambiar foto"
          variante="subrayado"
          accessibilityRole="button"
          onPress={() => setVerOpciones((visible) => !visible)}
        />
        {verOpciones ? (
          <OpcionesFoto onElegida={(archivo) => void subir(archivo)} deshabilitado={subiendo} />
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
              Para eliminar el inmueble, primero elimina sus unidades (incluida la unidad principal).
              Solo se puede si nunca tuvieron contratos.
            </TextoV2>
          ) : null}
          <AccionTexto
            titulo="Eliminar inmueble"
            variante="subrayado"
            color={v2.colores.ladrilloTexto}
            accessibilityRole="button"
            onPress={eliminando ? () => undefined : confirmarEliminar}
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
  pantalla: { flex: 1, backgroundColor: v2.colores.yeso },
  marco: { paddingHorizontal: 22, gap: 12 },
  barra: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 22,
  },
  editar: { minHeight: v2.medidas.areaTactilMinima, justifyContent: 'center' },
  cuerpo: { paddingHorizontal: 22, paddingTop: 18 },
  grupo: { gap: 8, marginBottom: 12 },
  titulo: { fontSize: 30, letterSpacing: -1, lineHeight: 33 },
  grupoTitulo: { marginTop: 22, marginBottom: 2 },
  sinUnidades: { marginTop: 8 },
  nota: { marginTop: 8 },
  enlaces: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 22, marginTop: 6 },
  dato: {
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: v2.colores.linea,
  },
  valorDato: { marginTop: 1 },
  eliminar: { gap: 8, marginTop: 28 },
});

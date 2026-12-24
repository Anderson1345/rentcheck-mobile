import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { ErrorSinConexion, ErrorTimeout } from '@/api/cliente';
import { detalleTecnico, mensajeDeErrorFoto } from '@/api/errores';
import type { ArchivoFoto } from '@/api/inmuebles';
import { type FotoInventario, type Momento, subirFotoInventario } from '@/api/inventario';
import { Aviso } from '@/componentes/Aviso';
import { CampoTexto } from '@/componentes/CampoTexto';
import { DetalleTecnico } from '@/componentes/DetalleTecnico';
import { OpcionesFoto } from '@/componentes/inmuebles/OpcionesFoto';
import { PortadaInmueble } from '@/componentes/inmuebles/PortadaInmueble';
import { EsqueletoV2 } from '@/componentes/v2/EsqueletoV2';
import { ErrorConReintento } from '@/componentes/v5/ErrorConReintento';
import { Enlace } from '@/componentes/v6/Acciones';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import type { NombreDibujo } from '@/componentes/v6/dibujos';
import { AvisoV6, Celda, Cuadricula, Fila } from '@/componentes/v6/Listas';
import { BarraOpciones } from '@/componentes/v6/Opciones';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { Cuerpo, Seccion } from '@/componentes/v6/Textos';
import { useContrato } from '@/consultas/contratos';
import { useFotosInventario } from '@/consultas/inventario';
import { validarZona, ZONAS, type ZonaChip } from '@/contratos/zonas';
import { primerNombre } from '@/pagos/presentacion';
import { tipografiaV6, v6 } from '@/tema';
import { formatearFechaCorta } from '@/utilidades/fechas';

type EstadoFoto = 'pendiente' | 'subiendo' | 'subida' | 'error' | 'incierta';

interface FotoLocal {
  clave: number;
  foto: ArchivoFoto;
  zona: string;
  /** El momento que estaba elegido al agregarla: así se sube, aunque luego se mire el otro. */
  momento: Momento;
  estado: EstadoFoto;
  error?: { mensaje: string; detalle: string | null };
}

/** Lo que se lee en la fila de la cola. */
const ESTADO_VISIBLE: Record<EstadoFoto, string> = {
  pendiente: 'Pendiente',
  subiendo: 'Subiendo…',
  subida: 'Subida',
  error: 'No se subió',
  incierta: 'Incierta',
};
const TEXTO_ESTADO: Record<EstadoFoto, string> = {
  pendiente: 'pendiente',
  subiendo: 'subiendo',
  subida: 'subida',
  error: 'con error',
  incierta: 'incierta, puede haberse subido',
};
const MENSAJE_INCIERTA = 'Puede haberse subido; revisa la lista antes de reintentar.';

const DIBUJO_ZONA: Record<ZonaChip, NombreDibujo> = {
  Sala: 'sofa',
  Cocina: 'cocina',
  Baño: 'tina',
  Habitación: 'cama',
  Fachada: 'edificio',
  Otra: 'camara',
};

const textoFotos = (cuantas: number) => (cuantas === 1 ? '1 foto' : `${cuantas} fotos`);

/** Las fotos subidas, por zona, en el orden en que aparece cada zona en la lista del servidor. */
function agruparPorZona(
  fotos: readonly FotoInventario[],
): { zona: string; fotos: FotoInventario[] }[] {
  const grupos = new Map<string, FotoInventario[]>();
  for (const foto of fotos) grupos.set(foto.zona, [...(grupos.get(foto.zona) ?? []), foto]);
  return [...grupos.entries()].map(([zona, deLaZona]) => ({ zona, fotos: deLaZona }));
}

// Fotos de entrega y de devolución (v6, pantalla 41): cada lugar es un dibujo que se escoge antes de la foto. Las que faltan por subir van en filas;
// las subidas, por zona en una cuadrícula ampliable (si la URL firmada ya venció, se vuelve a pedir la lista
// una vez). Las fotos suben una por una, sin bloquear la pantalla.
export default function InventarioContrato() {
  const router = useRouter();
  const cliente = useQueryClient();
  const { id, momento: parametro } = useLocalSearchParams<{ id: string; momento?: string }>();
  const [momento, setMomento] = useState<Momento>(
    parametro === 'DEVOLUCION' ? 'DEVOLUCION' : 'ENTREGA',
  );
  const lista = useFotosInventario(id, momento);
  const contrato = useContrato(id);
  /** La lista de un momento, aunque ya se esté mirando el otro. */
  const recargar = (cual: Momento) =>
    cliente.refetchQueries({ queryKey: ['inventario', id, cual], exact: true });

  const [chip, setChip] = useState<ZonaChip | null>(null);
  const [otra, setOtra] = useState('');
  const [errorZona, setErrorZona] = useState<string | null>(null);
  const [fotos, setFotos] = useState<FotoLocal[]>([]);
  const [procesando, setProcesando] = useState(false);
  const siguienteClave = useRef(1);
  // Una foto en vuelo no se vuelve a enviar (no hay Idempotency-Key en el servidor).
  const enVuelo = useRef(new Set<number>());
  const procesandoCola = useRef(false);

  /** Las fotos por subir del momento que se está mirando. */
  const enCola = fotos.filter((f) => f.momento === momento);

  const actualizar = (clave: number, parcial: Partial<FotoLocal>) =>
    setFotos((actuales) => actuales.map((f) => (f.clave === clave ? { ...f, ...parcial } : f)));

  function zonaValida(): string | null {
    const resultado = validarZona(chip, otra);
    if (resultado.zona === undefined) {
      setErrorZona(resultado.error);
      return null;
    }
    setErrorZona(null);
    return resultado.zona;
  }

  function agregar(foto: ArchivoFoto) {
    const zona = zonaValida();
    if (zona === null) return;
    setFotos((actuales) => [
      ...actuales,
      { clave: siguienteClave.current++, foto, zona, momento, estado: 'pendiente' },
    ]);
  }

  /** Sube UNA foto. Timeout o sin respuesta = "incierta": se recarga la lista y no se reintenta sola. */
  async function subirUna(item: FotoLocal) {
    if (enVuelo.current.has(item.clave)) return;
    enVuelo.current.add(item.clave);
    actualizar(item.clave, { estado: 'subiendo', error: undefined });
    try {
      await subirFotoInventario(id, item.foto, item.momento, item.zona);
      actualizar(item.clave, { estado: 'subida' });
    } catch (falla) {
      if (falla instanceof ErrorTimeout || falla instanceof ErrorSinConexion) {
        actualizar(item.clave, { estado: 'incierta' });
        await recargar(item.momento);
      } else {
        actualizar(item.clave, {
          estado: 'error',
          error: { mensaje: mensajeDeErrorFoto(falla), detalle: detalleTecnico(falla) },
        });
      }
    } finally {
      enVuelo.current.delete(item.clave);
    }
  }

  /** Terminada una tanda: se recarga la lista del servidor y las subidas salen de la cola local. */
  async function cerrarTanda(cual: Momento) {
    await recargar(cual);
    setFotos((actuales) => actuales.filter((f) => f.estado !== 'subida' || f.momento !== cual));
  }

  async function subirTodas() {
    if (procesandoCola.current) return;
    procesandoCola.current = true;
    setProcesando(true);
    try {
      const pendientes = enCola.filter((f) => f.estado === 'pendiente');
      for (const item of pendientes) await subirUna(item); // una por una, en orden
      await cerrarTanda(momento);
    } finally {
      procesandoCola.current = false;
      setProcesando(false);
    }
  }

  async function reintentar(item: FotoLocal) {
    await subirUna(item);
    await cerrarTanda(item.momento);
  }

  function terminar() {
    const salir = () => {
      if (router.canGoBack()) router.back();
      else router.replace('/inmuebles');
    };
    if (fotos.length === 0) {
      salir();
      return;
    }
    Alert.alert('Hay fotos sin subir', 'Las fotos que no subiste no se guardan.', [
      { text: 'Seguir aquí', style: 'cancel' },
      { text: 'Terminar', style: 'destructive', onPress: salir },
    ]);
  }

  const hayPendientes = enCola.some((f) => f.estado === 'pendiente');
  const subidas = lista.data ?? [];
  /** Las guardadas de un lugar; en «Otra», las de cualquier lugar que no está en la lista. */
  const subidasEn = (zona: ZonaChip) =>
    subidas.filter((f) =>
      zona === 'Otra' ? !(ZONAS as readonly string[]).includes(f.zona) : f.zona === zona,
    ).length;

  const nombre = contrato.data ? primerNombre(contrato.data.inquilino.nombre) : null;
  const deEntrega = momento === 'ENTREGA';

  return (
    <Pantalla
      cabecera={
        <CabeceraTitulo
          titulo={deEntrega ? 'Fotos de entrega' : 'Fotos de devolución'}
          bajada={
            deEntrega
              ? `Prueban cómo recibió ${nombre ?? 'tu inquilino'} el lugar`
              : `Prueban cómo devuelve ${nombre ?? 'tu inquilino'} el lugar`
          }
          onVolver={terminar}
        />
      }
      pie={
        hayPendientes || procesando ? (
          <>
            <Boton
              titulo="Subir fotos"
              tituloCargando="Subiendo…"
              icono="visto"
              cargando={procesando}
              onPress={() => void subirTodas()}
            />
            <Enlace titulo="Terminar" onPress={terminar} />
          </>
        ) : (
          <Boton titulo="Terminar" icono="visto" onPress={terminar} />
        )
      }
    >
      <BarraOpciones
        accessibilityLabel="Momento de las fotos"
        opciones={[
          { clave: 'ENTREGA', etiqueta: 'Al entregar' },
          { clave: 'DEVOLUCION', etiqueta: 'Al devolver' },
        ]}
        activa={momento}
        onCambiar={setMomento}
      />

      <Grupo>
        <Seccion>Toca un lugar y agrega la foto</Seccion>
        <View accessibilityRole="radiogroup" accessibilityLabel="Zona">
          <Cuadricula columnas={3}>
            {ZONAS.map((zona) => {
              const cuantas = subidasEn(zona);
              return (
                <Celda
                  key={zona}
                  titulo={zona}
                  dibujo={DIBUJO_ZONA[zona]}
                  detalle={cuantas === 0 ? 'Agregar' : textoFotos(cuantas)}
                  accessibilityLabel={zona}
                  elegida={chip === zona}
                  onPress={() => {
                    setChip(zona);
                    setErrorZona(null);
                  }}
                />
              );
            })}
          </Cuadricula>
        </View>
        {chip === 'Otra' ? (
          <CampoTexto
            etiqueta="¿Qué lugar es?"
            valor={otra}
            onCambio={setOtra}
            keyboardType="default"
            autoCapitalize="sentences"
            returnKeyType="done"
          />
        ) : null}
        {errorZona ? <Aviso mensaje={errorZona} /> : null}
        <OpcionesFoto onElegida={agregar} antesDeElegir={() => zonaValida() !== null} />
      </Grupo>

      {enCola.length > 0 ? (
        <Grupo>
          <Seccion>Por subir</Seccion>
          <View testID="cola-fotos" style={estilos.cola}>
            {enCola.map((item) => (
              <View key={item.clave}>
                <View
                  accessible
                  accessibilityLabel={`${item.zona}, ${TEXTO_ESTADO[item.estado]}`}
                  accessibilityLiveRegion="polite"
                >
                  <Fila
                    titulo={item.zona}
                    detalle={ESTADO_VISIBLE[item.estado]}
                    tono={item.estado === 'error' ? 'rojo' : undefined}
                    imagen={<PortadaInmueble url={item.foto.uri} variante="miniatura" />}
                  />
                </View>
                {item.estado === 'error' && item.error ? (
                  <>
                    <Aviso mensaje={item.error.mensaje} />
                    <DetalleTecnico detalle={item.error.detalle} />
                  </>
                ) : null}
                {item.estado === 'incierta' ? (
                  <Aviso tono="advertencia" mensaje={MENSAJE_INCIERTA} />
                ) : null}
                <View style={estilos.acciones}>
                  {item.estado === 'error' || item.estado === 'incierta' ? (
                    <Enlace alInicio titulo="Reintentar" onPress={() => void reintentar(item)} />
                  ) : null}
                  {item.estado !== 'subiendo' && item.estado !== 'subida' ? (
                    <Enlace
                      alInicio
                      titulo="Quitar"
                      onPress={() => setFotos((a) => a.filter((f) => f.clave !== item.clave))}
                    />
                  ) : null}
                </View>
              </View>
            ))}
          </View>
        </Grupo>
      ) : null}

      <Grupo>
        <Seccion>Fotos guardadas</Seccion>
        {lista.isPending ? <EsqueletoV2 filas={2} /> : null}
        {lista.isError && lista.data === undefined ? (
          <ErrorConReintento error={lista.error} onReintentar={() => void lista.refetch()} />
        ) : null}
        {lista.data !== undefined && subidas.length === 0 ? <Cuerpo>Aún no hay fotos.</Cuerpo> : null}
        {agruparPorZona(subidas).map((grupo) => (
          <View
            key={grupo.zona}
            testID="grupo-zona"
            accessibilityLabel={`${grupo.zona}, ${textoFotos(grupo.fotos.length)}`}
            style={estilos.grupoZona}
          >
            <Text accessibilityRole="header" style={estilos.zona}>
              {grupo.zona}
            </Text>
            <View style={estilos.cuadricula}>
              {grupo.fotos.map((foto) => (
                <View key={foto.id} style={estilos.celda}>
                  <PortadaInmueble
                    url={foto.foto_url}
                    variante="cuadro"
                    inmuebleId={`inventario:${foto.id}`}
                    descripcion={`Foto de inventario: ${foto.zona}`}
                    alFallarUrl={() => void lista.refetch({ cancelRefetch: false })}
                    ampliable
                  />
                  <Text style={estilos.fecha}>{formatearFechaCorta(foto.creado_en)}</Text>
                </View>
              ))}
            </View>
          </View>
        ))}
      </Grupo>
      <AvisoV6
        dibujo="escudo"
        titulo="Las dos partes las ven"
        texto="Sirven si al final hay un desacuerdo."
      />
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  cola: { gap: 12 },
  acciones: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 22 },
  zona: { ...tipografiaV6.etiqueta, color: v6.colores.tinta },
  grupoZona: { gap: 8 },
  cuadricula: { flexDirection: 'row', flexWrap: 'wrap', columnGap: '2%', rowGap: 12 },
  celda: { width: '32%', gap: 4 },
  fecha: { ...tipografiaV6.chica, color: v6.colores.apoyo },
});

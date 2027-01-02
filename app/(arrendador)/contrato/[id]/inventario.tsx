import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { pudoLlegar } from '@/api/cliente';
import { detalleTecnico, mensajeDeErrorFoto } from '@/api/errores';
import type { ArchivoFoto } from '@/api/inmuebles';
import { type FotoInventario, type Momento, subirFotoInventario } from '@/api/inventario';
import { Aviso } from '@/componentes/Aviso';
import { DetalleTecnico } from '@/componentes/DetalleTecnico';
import { OpcionesFoto } from '@/componentes/inmuebles/OpcionesFoto';
import { PortadaInmueble } from '@/componentes/inmuebles/PortadaInmueble';
import { AvisoSinConexion } from '@/componentes/v6/AvisoSinConexion';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { Enlace } from '@/componentes/v6/Acciones';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { EscogerZona } from '@/componentes/v6/contratos/EscogerZona';
import { FotosPorZona } from '@/componentes/v6/contratos/FotosPorZona';
import { DesdeLaFicha } from '@/componentes/v6/ficha/DesdeLaFicha';
import { AvisoV6, Fila } from '@/componentes/v6/Listas';
import { BarraOpciones } from '@/componentes/v6/Opciones';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { Cuerpo, Seccion } from '@/componentes/v6/Textos';
import { ActasALaVista, EnlaceComparar } from '@/componentes/v6/entrega/ActasALaVista';
import { rutaArriendo } from '@/componentes/v6/servicios/ConArriendo';
import { useContrato } from '@/consultas/contratos';
import { useActas } from '@/consultas/entrega';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useFotosInventario } from '@/consultas/inventario';
import { validarZona, type ZonaChip } from '@/contratos/zonas';
import { primerNombre } from '@/pagos/presentacion';
import { prepararFoto } from '@/utilidades/comprobante';
import { generarClaveIdempotencia } from '@/utilidades/idempotencia';

type EstadoFoto = 'pendiente' | 'subiendo' | 'subida' | 'error' | 'incierta';

interface FotoLocal {
  clave: number;
  /** La misma en todos los intentos. */
  idempotencia: string;
  foto: ArchivoFoto;
  /** Ya reducida: al reintentar va la misma. */
  lista?: ArchivoFoto;
  zona: string;
  /** El momento que estaba elegido al agregarla: así se sube, aunque luego se mire el otro. */
  momento: Momento;
  estado: EstadoFoto;
  /** Las que ya estaban guardadas al subirla por primera vez: si la respuesta se pierde, una nueva es esta. */
  habia?: ReadonlySet<string>;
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

// Fotos de entrega y de devolución (v6, pantalla 41): cada lugar es un dibujo que se escoge antes de la foto. Las que faltan por subir van en filas;
// las subidas, por zona en una cuadrícula ampliable (si la URL firmada ya venció, se vuelve a pedir la lista
// una vez). Las fotos suben una por una, sin bloquear la pantalla.
export default function InventarioContrato() {
  const router = useRouter();
  const cliente = useQueryClient();
  const {
    id,
    momento: parametro,
    desde,
  } = useLocalSearchParams<{ id: string; momento?: string; desde?: string }>();
  const [momento, setMomento] = useState<Momento>(
    parametro === 'DEVOLUCION' ? 'DEVOLUCION' : 'ENTREGA',
  );
  const lista = useFotosInventario(id, momento);
  const contrato = useContrato(id);
  const actas = useActas('arrendador', id);
  useRefrescarAlEnfocar(actas);
  /** La lista de un momento, aunque ya se esté mirando el otro. */
  const recargar = (cual: Momento) =>
    cliente.refetchQueries({ queryKey: ['inventario', id, cual], exact: true });

  const [chip, setChip] = useState<ZonaChip | null>(null);
  const [otra, setOtra] = useState('');
  const [errorZona, setErrorZona] = useState<string | null>(null);
  const [fotos, setFotos] = useState<FotoLocal[]>([]);
  const [procesando, setProcesando] = useState(false);
  const siguienteClave = useRef(1);
  // Una foto en vuelo no se vuelve a enviar: un servidor de antes no mira la Idempotency-Key.
  const enVuelo = useRef(new Set<number>());
  const procesandoCola = useRef(false);
  /** Las guardadas que ya se sabe de cuál de la cola son. */
  const reconocidas = useRef(new Set<string>());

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

  function agregar(foto: ArchivoFoto, enZona?: string) {
    const zona = enZona ?? zonaValida();
    if (zona === null) return;
    setFotos((actuales) => [
      ...actuales,
      {
        clave: siguienteClave.current++,
        idempotencia: generarClaveIdempotencia(),
        foto,
        zona,
        momento,
        estado: 'pendiente',
      },
    ]);
  }

  const guardadas = (cual: Momento) =>
    cliente.getQueryData<FotoInventario[]>(['inventario', id, cual]);

  /** ¿Quedó, aunque la respuesta se perdió? Vuelve a pedir la lista; null si no contestó. */
  async function quedo({ zona, momento: cual }: FotoLocal, habia: ReadonlySet<string> | undefined) {
    await recargar(cual);
    if (cliente.getQueryState(['inventario', id, cual])?.status !== 'success') return null;
    const suya = habia && guardadas(cual)?.find((f) => f.zona === zona && !habia.has(f.id) && !reconocidas.current.has(f.id));
    if (suya) reconocidas.current.add(suya.id);
    return suya !== undefined;
  }

  /** Sube UNA foto. Timeout o sin respuesta: se mira en la lista si quedó; si no se sabe, "incierta" y no se reintenta sola. */
  async function subirUna(item: FotoLocal) {
    if (enVuelo.current.has(item.clave)) return;
    enVuelo.current.add(item.clave);
    const yaMandada = item.estado === 'incierta';
    const antes = guardadas(item.momento);
    const habia = item.habia ?? (antes && new Set(antes.map((f) => f.id)));
    actualizar(item.clave, { estado: 'subiendo', error: undefined, habia });
    try {
      if (yaMandada) {
        const llego = await quedo(item, habia);
        if (llego !== false) {
          actualizar(item.clave, { estado: llego ? 'subida' : 'incierta' });
          return;
        }
      }
      const lista: ArchivoFoto = item.lista ?? {
        ...item.foto,
        uri: (await prepararFoto(item.foto)).uri,
        type: 'image/jpeg',
      };
      actualizar(item.clave, { lista });
      const { id: nueva } = await subirFotoInventario(id, lista, item.momento, item.zona, item.idempotencia);
      reconocidas.current.add(nueva);
      actualizar(item.clave, { estado: 'subida' });
    } catch (falla) {
      if (pudoLlegar(falla)) {
        actualizar(item.clave, { estado: 'incierta' });
        if (await quedo(item, habia)) actualizar(item.clave, { estado: 'subida' });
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
  const nombre = contrato.data ? primerNombre(contrato.data.inquilino.nombre) : null;
  const deEntrega = momento === 'ENTREGA';
  const arriendo = { rol: 'arrendador', contratoId: id, otra: nombre ?? 'tu inquilino' } as const;
  // Un servidor viejo no recibe actas: las fotos quedan como siempre.
  const puedeEnviar = actas.data !== undefined && subidas.length > 0;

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
              cargando={procesando}
              onPress={() => void subirTodas()}
            />
            <Enlace titulo="Terminar" onPress={terminar} />
          </>
        ) : puedeEnviar ? (
          <>
            <Boton
              testID="revisar-y-enviar"
              titulo="Revisar y enviar"
              onPress={() =>
                // Si se vino de armar esa misma entrega, está debajo con lo que se había escrito.
                desde === 'entrega' && momento === parametro
                  ? router.back()
                  : router.push(rutaArriendo(arriendo, 'entrega', { momento }))
              }
            />
            <Enlace titulo="Terminar" onPress={terminar} />
          </>
        ) : (
          <Boton titulo="Terminar" onPress={terminar} />
        )
      }
    >
      <AvisoSinConexion hayDatos />
      <BarraOpciones
        accessibilityLabel="Momento de las fotos"
        opciones={[
          { clave: 'ENTREGA', etiqueta: 'Al entregar' },
          { clave: 'DEVOLUCION', etiqueta: 'Al devolver' },
        ]}
        activa={momento}
        onCambiar={setMomento}
      />

      <ActasALaVista arriendo={arriendo} actas={actas.data} momentos={[momento]} />
      {deEntrega && contrato.data && lista.data !== undefined ? (
        <DesdeLaFicha
          contratoId={id}
          inmuebleId={contrato.data.unidad?.inmueble_id ?? ''}
          unidadId={contrato.data.unidad?.id ?? ''}
          estado={contrato.data.estado}
          yaEntregadas={subidas}
          onRepetir={(foto, espacio) => agregar(foto, espacio)}
          alEntregar={() => recargar('ENTREGA')}
        />
      ) : null}

      <Grupo>
        <Seccion>Toca un lugar y agrega la foto</Seccion>
        <EscogerZona
          elegida={chip}
          onElegir={(zona) => {
            setChip(zona);
            setErrorZona(null);
          }}
          otra={otra}
          onOtra={setOtra}
          error={errorZona}
          lugares={subidas.map((f) => f.zona)}
        />
        <OpcionesFoto onElegida={(foto) => agregar(foto)} antesDeElegir={() => zonaValida() !== null} />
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
        {lista.isPending ? <Esqueleto filas={2} /> : null}
        {lista.isError && lista.data === undefined ? (
          <ErrorConReintento que="las fotos guardadas" error={lista.error} onReintentar={() => void lista.refetch()} />
        ) : null}
        {lista.data !== undefined && subidas.length === 0 ? <Cuerpo>Aún no hay fotos.</Cuerpo> : null}
        <FotosPorZona
          fotos={subidas}
          onRenovar={() => void lista.refetch({ cancelRefetch: false })}
        />
      </Grupo>
      <EnlaceComparar arriendo={arriendo} actas={actas.data} />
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
});

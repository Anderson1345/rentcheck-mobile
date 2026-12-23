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
import { EsqueletoCarga } from '@/componentes/EsqueletoCarga';
import { OpcionesFoto } from '@/componentes/inmuebles/OpcionesFoto';
import { PortadaInmueble } from '@/componentes/inmuebles/PortadaInmueble';
import { Boton } from '@/componentes/v5/Boton';
import { BotonTexto } from '@/componentes/v5/BotonTexto';
import { ErrorConReintento } from '@/componentes/v5/ErrorConReintento';
import { EstadoVacio } from '@/componentes/v5/EstadoVacio';
import { Fichas } from '@/componentes/v5/formulario/Controles';
import { GrupoCampos } from '@/componentes/v5/formulario/FormularioV5';
import { PantallaV5 } from '@/componentes/v5/PantallaV5';
import { Segmento } from '@/componentes/v5/Segmento';
import { Titular } from '@/componentes/v5/Titular';
import { useFotosInventario } from '@/consultas/inventario';
import { validarZona, ZONAS, type ZonaChip } from '@/contratos/zonas';
import { fuentes, v2, v5 } from '@/tema';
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

/** Las fotos subidas, por zona, en el orden en que aparece cada zona en la lista del servidor. */
function agruparPorZona(
  fotos: readonly FotoInventario[],
): { zona: string; fotos: FotoInventario[] }[] {
  const grupos = new Map<string, FotoInventario[]>();
  for (const foto of fotos) grupos.set(foto.zona, [...(grupos.get(foto.zona) ?? []), foto]);
  return [...grupos.entries()].map(([zona, deLaZona]) => ({ zona, fotos: deLaZona }));
}

// Inventario (v5): las fotos de cada momento, entrega y devolución. Las que faltan por subir van en filas;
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

  return (
    <PantallaV5
      titulo={momento === 'ENTREGA' ? 'Inventario de entrega' : 'Inventario de devolución'}
      respaldo="/contratos-arrendador"
      pie={
        <>
          {hayPendientes || procesando ? (
            <Boton
              titulo="Subir fotos"
              tituloCargando="Subiendo…"
              cargando={procesando}
              onPress={() => void subirTodas()}
            />
          ) : null}
          <Boton titulo="Terminar" variante="linea" onPress={terminar} />
        </>
      }
    >
      <Segmento
        accessibilityLabel="Momento del inventario"
        opciones={[
          { clave: 'ENTREGA', etiqueta: 'Entrega' },
          { clave: 'DEVOLUCION', etiqueta: 'Devolución' },
        ]}
        activa={momento}
        onCambiar={setMomento}
      />

      <GrupoCampos
        titulo="Agregar fotos"
        explicacion={
          momento === 'ENTREGA'
            ? 'Cómo se entrega la unidad. Son opcionales: elige la zona y agrega las que quieras.'
            : 'Cómo se recibe la unidad al terminar. Son opcionales: elige la zona y agrega las que quieras.'
        }
      >
        <Fichas
          grupo="Zona"
          opciones={ZONAS.map((zona) => ({ clave: zona, etiqueta: zona }))}
          elegida={chip}
          onElegir={(zona) => {
            setChip(zona);
            setErrorZona(null);
          }}
        />
        {chip === 'Otra' ? (
          <CampoTexto
            etiqueta="Nombre de la zona"
            valor={otra}
            onCambio={setOtra}
            keyboardType="default"
            autoCapitalize="sentences"
            returnKeyType="done"
          />
        ) : null}
        {errorZona ? <Aviso mensaje={errorZona} /> : null}
        <OpcionesFoto onElegida={agregar} antesDeElegir={() => zonaValida() !== null} />
      </GrupoCampos>

      {enCola.length > 0 ? (
        <View style={estilos.grupo}>
          <Titular nivel="seccion">Por subir</Titular>
          <View testID="cola-fotos">
            {enCola.map((item) => (
              <View key={item.clave} style={estilos.item}>
                <View
                  accessible
                  accessibilityLabel={`${item.zona}, ${TEXTO_ESTADO[item.estado]}`}
                  accessibilityLiveRegion="polite"
                  style={estilos.filaItem}
                >
                  <PortadaInmueble url={item.foto.uri} variante="miniatura" />
                  <View style={estilos.textos}>
                    <Text style={estilos.zona}>{item.zona}</Text>
                    <Text style={estilos.nota}>{ESTADO_VISIBLE[item.estado]}</Text>
                  </View>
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
                    <BotonTexto titulo="Reintentar" onPress={() => void reintentar(item)} />
                  ) : null}
                  {item.estado !== 'subiendo' && item.estado !== 'subida' ? (
                    <BotonTexto
                      titulo="Quitar"
                      onPress={() => setFotos((a) => a.filter((f) => f.clave !== item.clave))}
                    />
                  ) : null}
                </View>
              </View>
            ))}
          </View>
        </View>
      ) : null}

      <View style={estilos.grupo}>
        <Titular nivel="seccion">Fotos subidas</Titular>
        {lista.isPending ? <EsqueletoCarga filas={2} /> : null}
        {lista.isError && lista.data === undefined ? (
          <ErrorConReintento error={lista.error} onReintentar={() => void lista.refetch()} />
        ) : null}
        {lista.data !== undefined && subidas.length === 0 ? (
          <EstadoVacio titulo="Aún no hay fotos." />
        ) : null}
        {agruparPorZona(subidas).map((grupo) => (
          <View
            key={grupo.zona}
            testID="grupo-zona"
            accessibilityLabel={`${grupo.zona}, ${grupo.fotos.length === 1 ? '1 foto' : `${grupo.fotos.length} fotos`}`}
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
      </View>
    </PantallaV5>
  );
}

const estilos = StyleSheet.create({
  grupo: { gap: 12 },
  item: { gap: 6, paddingVertical: 12, borderTopWidth: 1, borderTopColor: v5.colores.divisor },
  filaItem: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  textos: { flex: 1, gap: 2 },
  zona: { fontFamily: fuentes.extranegrita, fontSize: 16, color: v5.colores.tinta },
  nota: { fontFamily: fuentes.media, fontSize: 14, color: v5.colores.texto },
  acciones: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 22 },
  grupoZona: { gap: 8 },
  cuadricula: { flexDirection: 'row', flexWrap: 'wrap', columnGap: '2%', rowGap: 12 },
  celda: { width: '32%', gap: 4 },
  fecha: { fontFamily: v2.fuentes.mono, fontSize: 12, color: v5.colores.textoTer },
});

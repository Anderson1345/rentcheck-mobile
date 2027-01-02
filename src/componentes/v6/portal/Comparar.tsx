import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ErrorApi } from '../../../api/cliente';
import { esCodigo } from '../../../api/errores';
import type { AnuncioPublico, Comparacion } from '../../../api/portal';
import { useComparacion, useHistoriaDelLugar } from '../../../consultas/portal';
import { codigoDeAnuncio, dondeQueda } from '../../../portal/anuncio';
import { nombresDe, renglonesComparados, resumenDeHistoria, textoDiferencia } from '../../../portal/comparar';
import { rutaAnuncio } from '../../../portal/rutas';
import { useSesion } from '../../../sesion/SesionProvider';
import { tipografiaV6, v6 } from '../../../tema';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { hoyBogota } from '../../../utilidades/fechas';
import { useVolver } from '../../navegacion/useVolver';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { Boton } from '../Boton';
import { CabeceraMomento, CabeceraTitulo } from '../Cabeceras';
import { ErrorConReintento } from '../ErrorConReintento';
import { Esqueleto } from '../Esqueleto';
import { Lugar } from '../Lugar';
import { dibujoDeUnidad } from '../lugares';
import { Pantalla } from '../Pantalla';
import { Apoyo } from '../Textos';
import { NoSeVe } from './NoSeVe';
import { respaldoDeAnuncio, rutaDeBuscar } from './rutas';

/** Dos anuncios, uno al lado del otro, con cuánto cambia el total. También abre desde un enlace y sin cuenta. */
export function Comparar() {
  const params = useLocalSearchParams<{ a?: string; b?: string }>();
  const [a, b] = [codigoDeAnuncio(params.a), codigoDeAnuncio(params.b)];
  const { estado } = useSesion();
  const volver = useVolver(respaldoDeAnuncio(estado));
  const distintos = a !== null && b !== null && a !== b;
  const { consulta, renovar } = useComparacion(a ?? '', b ?? '', distintos);
  const { data, error, isPending, refetch } = consulta;

  if (a === null || b === null) return <NoSeVe porque="sin-codigo" />;
  if (!distintos) return <NoSePueden titulo="Es el mismo lugar" bajada="Escoge dos distintos para compararlos." />;
  if (esCodigo(error, 'NO_ENCONTRADO')) return <FaltaUno a={a} b={b} error={error} />;
  return (
    <Pantalla
      testID="comparar"
      cabecera={<CabeceraTitulo titulo="¿Cuál te conviene?" bajada={data && textoDiferencia(data)} onVolver={volver} />}
      pie={data && estado !== 'arrendador' ? <Preguntar comparacion={data} /> : undefined}
    >
      <AvisoSinConexion hayDatos={data !== undefined} />
      {data ? (
        <Tabla comparacion={data} renovar={renovar} />
      ) : isPending ? (
        <Esqueleto filas={5} />
      ) : (
        <ErrorConReintento que="los dos lugares" error={error} onReintentar={() => void refetch()} />
      )}
    </Pantalla>
  );
}

function Preguntar({ comparacion: { a, b } }: { comparacion: Comparacion }) {
  const router = useRouter();
  const nombres = nombresDe(a, b);
  return (
    <View style={estilos.dos}>
      {[a, b].map((x, i) => (
        <Boton
          key={x.codigo}
          testID={`preguntar-${x.codigo}`}
          compacto
          titulo="Preguntar"
          accessibilityLabel={`Preguntar por ${nombres[i]}`}
          onPress={() => router.push(rutaAnuncio(x.codigo, 'preguntar'))}
          style={estilos.mitad}
        />
      ))}
    </View>
  );
}

function Tabla({ comparacion, renovar }: { comparacion: Comparacion; renovar: () => void }) {
  const router = useRouter();
  const { a, b } = comparacion;
  const nombres = nombresDe(a, b);
  const historiaA = useHistoriaDelLugar(a.codigo);
  const historiaB = useHistoriaDelLugar(b.codigo);
  const contada = [historiaA, historiaB].map((h) => (h.data ? resumenDeHistoria(h.data) : null));
  // Solo si hay algo que contar. Del otro se dice por qué no sale.
  const historia = [historiaA, historiaB].map(
    (h, i) => contada[i] ?? (h.data ? 'Nada registrado' : h.isPending ? 'Cargando…' : 'No cargó'),
  );
  return (
    <View>
      <View style={[estilos.dos, estilos.lugares]}>
        {[a, b].map((x) => (
          <UnLugar key={x.codigo} anuncio={x} renovar={renovar} onPress={() => router.push(rutaAnuncio(x.codigo))} />
        ))}
      </View>
      <Renglon
        nombre="Al mes, con todo"
        nombres={nombres}
        a={centavosAPesosTexto(a.al_mes.total_centavos)}
        b={centavosAPesosTexto(b.al_mes.total_centavos)}
        grande
      />
      {renglonesComparados(a, b, hoyBogota()).map(({ clave, ...r }) => (
        <Renglon key={clave} testID={`comparar-${clave}`} nombres={nombres} {...r} />
      ))}
      {contada.some((t) => t !== null) ? (
        <Renglon testID="comparar-historia" nombre="Historia en RentCheck" nombres={nombres} a={historia[0]} b={historia[1]} />
      ) : null}
      <Apoyo style={estilos.nota}>
        Los valores y los datos los dice quien arrienda. Los servicios son un estimado y pueden variar.
      </Apoyo>
    </View>
  );
}

function UnLugar({ anuncio, onPress, renovar }: { anuncio: AnuncioPublico; onPress: () => void; renovar: () => void }) {
  const foto = anuncio.fotos[0]?.miniatura_url;
  return (
    <Pressable
      testID={`anuncio-${anuncio.codigo}`}
      accessibilityRole="button"
      accessibilityLabel={`Ver ${anuncio.titulo}, ${dondeQueda(anuncio)}`}
      onPress={onPress}
      style={({ pressed }) => [estilos.mitad, estilos.lugar, pressed && estilos.presionado]}
    >
      <Lugar key={foto} uri={foto} dibujo={dibujoDeUnidad(anuncio.tipo)} tamano="tarjeta" renovar={renovar} style={estilos.foto} />
      <Text maxFontSizeMultiplier={1.3} style={estilos.titulo}>
        {anuncio.titulo}
      </Text>
      <Text maxFontSizeMultiplier={1.3} style={estilos.nombre}>
        {dondeQueda(anuncio)}
      </Text>
    </Pressable>
  );
}

function Renglon({
  nombre,
  nombres,
  a,
  b,
  grande = false,
  testID,
}: {
  nombre: string;
  /** De cada lugar, para el lector de pantalla. */
  nombres: [string, string];
  a: string;
  b: string;
  grande?: boolean;
  testID?: string;
}) {
  return (
    <View
      testID={testID}
      accessible
      accessibilityLabel={`${nombre}. ${nombres[0]}: ${a}. ${nombres[1]}: ${b}`}
      style={estilos.renglon}
    >
      <Text style={estilos.nombre}>{nombre}</Text>
      <View style={estilos.dos}>
        {[a, b].map((valor, i) => (
          <Text
            key={i}
            // Una cifra no se parte: con letra grande crece hasta donde cabe en la mitad.
            {...(valor.startsWith('$') ? { numberOfLines: 1, adjustsFontSizeToFit: true, minimumFontScale: 0.7 } : {})}
            maxFontSizeMultiplier={grande ? 1 : 1.25}
            style={[estilos.mitad, grande ? estilos.total : estilos.valor]}
          >
            {valor}
          </Text>
        ))}
      </View>
    </View>
  );
}

/** Alguno ya no está: cuál, y seguir con el otro. El servidor manda los códigos; a la persona se le dice su puesto. */
function FaltaUno({ a, b, error }: { a: string; b: string; error: unknown }) {
  const codigos = error instanceof ErrorApi ? (error.detalles as { codigos?: unknown } | undefined)?.codigos : undefined;
  const faltan = [a, b].filter((codigo) => !Array.isArray(codigos) || codigos.includes(codigo));
  if (faltan.length !== 1) {
    return <NoSePueden titulo="Ya no están disponibles" bajada="No se pueden comparar. Puedes buscar otros." />;
  }
  return (
    <NoSePueden
      titulo={faltan[0] === a ? 'El primero ya no está disponible' : 'El segundo ya no está disponible'}
      bajada="El otro todavía se puede ver."
      queda={faltan[0] === a ? b : a}
    />
  );
}

function NoSePueden({ titulo, bajada, queda }: { titulo: string; bajada: string; queda?: string }) {
  const router = useRouter();
  const { estado } = useSesion();
  const volver = useVolver(respaldoDeAnuncio(estado));
  return (
    <Pantalla
      testID="no-se-pueden-comparar"
      cabecera={<CabeceraMomento tema="gris" dibujo="letrero" titulo={titulo} bajada={bajada} onVolver={volver} />}
      pie={
        queda ? (
          <Boton titulo="Ver el otro" onPress={() => router.replace(rutaAnuncio(queda))} />
        ) : (
          <Boton titulo="Buscar lugares" onPress={() => router.dismissTo(rutaDeBuscar(estado))} />
        )
      }
    />
  );
}

const c = v6.colores;
const estilos = StyleSheet.create({
  dos: { flexDirection: 'row', gap: 12 },
  mitad: { flex: 1, minWidth: 0 },
  lugares: { alignItems: 'flex-start', paddingBottom: 18 },
  lugar: { gap: 2 },
  presionado: { opacity: 0.6 },
  foto: { height: 'auto', aspectRatio: 1.39, marginBottom: 8 },
  titulo: { ...tipografiaV6.etiqueta, color: c.tinta },
  renglon: { gap: 2, paddingVertical: 12, borderTopWidth: 1.5, borderTopColor: c.separador },
  nombre: { ...tipografiaV6.apoyo, color: c.apoyo },
  valor: { ...tipografiaV6.dato, fontVariant: ['tabular-nums'], color: c.tinta },
  total: { ...tipografiaV6.pendiente, color: c.tinta },
  nota: { paddingTop: 14, borderTopWidth: 1.5, borderTopColor: c.separador },
});

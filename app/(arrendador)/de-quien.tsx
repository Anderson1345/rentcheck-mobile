import { type Href, Redirect, useLocalSearchParams, useRouter } from 'expo-router';

import { type AccionArrendador, ACCIONES, vigente } from '@/busqueda/acciones';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { Caras, type DatosCara } from '@/componentes/v6/Caras';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { caraDeContrato, casaDeContrato } from '@/componentes/v6/contratos/caraDeContrato';
import { dibujoDeInmueble, dibujoDeUnidad } from '@/componentes/v6/lugares';
import { Pantalla } from '@/componentes/v6/Pantalla';
import { useContratos } from '@/consultas/contratos';
import { claveFotoUnidad, useInmuebles } from '@/consultas/inmuebles';
import { claveCachePortada } from '@/inmuebles/claveImagen';

const PREGUNTA = { arriendo: '¿De quién?', inmueble: '¿De cuál inmueble?', lugar: '¿Cuál lugar?' } as const;
const NO_HAY = {
  arriendo: 'No tienes arriendos para esto',
  inmueble: 'Ningún inmueble tiene varias unidades',
  lugar: 'Todavía no tienes lugares',
} as const;
type ConPregunta = Extract<AccionArrendador, { necesita: 'arriendo' | 'inmueble' | 'lugar' }>;

/** ¿De quién? (¿de cuál inmueble?, ¿cuál lugar?), para lo que necesita saberlo. Con uno solo no se pregunta. */
export default function DeQuien() {
  const { accion: clave } = useLocalSearchParams<{ accion?: string }>();
  const accion = ACCIONES.find((a): a is ConPregunta => a.clave === clave && a.necesita !== null);
  if (!accion) return <Redirect href={'/que-hacer' as unknown as Href} />;
  return <Escoger accion={accion} />;
}

function Escoger({ accion }: { accion: ConPregunta }) {
  const router = useRouter();
  const volver = useVolver('/que-hacer' as unknown as Href);
  const contratos = useContratos();
  const inmuebles = useInmuebles();
  const falta = [contratos, inmuebles].filter((q) => q.data === undefined);
  const pantalla = (cuerpo: React.ReactNode) => (
    <Pantalla
      cabecera={
        <CabeceraTitulo
          titulo={PREGUNTA[accion.necesita]}
          bajada={accion.nombre}
          onVolver={volver}
        />
      }
    >
      {cuerpo}
    </Pantalla>
  );
  if (falta.length > 0) {
    const falla = falta.find((q) => !q.isPending);
    return pantalla(
      falla ? (
        <ErrorConReintento
          que="tus arriendos"
          error={falla.error}
          onReintentar={() => void Promise.all(falta.map((q) => q.refetch()))}
        />
      ) : (
        <Esqueleto filas={3} />
      ),
    );
  }

  const casas = inmuebles.data ?? [];
  const opciones: (Omit<DatosCara, 'onPress'> & { ruta: Href })[] = [];
  if (accion.necesita === 'arriendo') {
    for (const c of (contratos.data ?? []).filter(accion.aplica ?? vigente)) {
      const { casa } = casaDeContrato(c, casas);
      opciones.push({
        ...caraDeContrato(c, casas),
        ruta: accion.ruta({ contratoId: c.id, inmuebleId: casa?.id ?? '', unidadId: c.unidad.id }),
      });
    }
  } else if (accion.necesita === 'lugar') {
    const ocupadas = new Set((contratos.data ?? []).filter(vigente).map((c) => c.unidad.id));
    const unidades = casas.flatMap((i) => (i.unidades ?? []).map((u, orden) => ({ i, u, orden })));
    for (const { i, u, orden } of [
      ...unidades.filter(({ u }) => !ocupadas.has(u.id)),
      ...unidades.filter(({ u }) => ocupadas.has(u.id)),
    ]) {
      opciones.push({
        clave: u.id,
        nombre: u.nombre,
        uri: u.foto_principal_url,
        claveCache: u.foto_principal_url ? claveCachePortada(claveFotoUnidad(u.id), u.foto_principal_url) : undefined,
        dibujo: dibujoDeUnidad(u.tipo, orden),
        accessibilityLabel: `${u.nombre}, ${i.direccion}`,
        ruta: accion.ruta({ inmuebleId: i.id, unidadId: u.id }),
      });
    }
  } else {
    // Un recibo se reparte entre varias unidades.
    for (const i of casas.filter((x) => (x.unidades?.length ?? 0) > 1)) {
      opciones.push({
        clave: i.id,
        nombre: i.direccion,
        uri: i.foto_portada_url,
        dibujo: dibujoDeInmueble(i.unidades),
        ruta: accion.ruta(i.id),
      });
    }
  }
  if (opciones.length === 1) return <Redirect href={opciones[0].ruta} />;
  if (opciones.length === 0) {
    return pantalla(
      <EstadoVacio
        dibujo={accion.dibujo}
        titulo={
          (accion.necesita === 'arriendo' ? accion.sinNadie : undefined) ?? NO_HAY[accion.necesita]
        }
      />,
    );
  }
  return pantalla(
    <Caras caras={opciones.map(({ ruta, ...cara }) => ({ ...cara, onPress: () => router.push(ruta) }))} />,
  );
}

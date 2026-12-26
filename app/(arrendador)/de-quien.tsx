import { type Href, Redirect, useLocalSearchParams, useRouter } from 'expo-router';

import { type AccionArrendador, ACCIONES, vigente } from '@/busqueda/acciones';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { Caras, type DatosCara } from '@/componentes/v6/Caras';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { dibujoDeInmueble, dibujoDeUnidad } from '@/componentes/v6/lugares';
import { Pantalla } from '@/componentes/v6/Pantalla';
import { useContratos } from '@/consultas/contratos';
import { useInmuebles } from '@/consultas/inmuebles';

type ConPregunta = Extract<AccionArrendador, { necesita: 'arriendo' | 'inmueble' }>;

/** ¿De quién? (o ¿de cuál inmueble?), para lo que necesita saberlo. Con uno solo no se pregunta. */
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
  const deArriendo = accion.necesita === 'arriendo';
  const pantalla = (cuerpo: React.ReactNode) => (
    <Pantalla
      cabecera={
        <CabeceraTitulo
          titulo={deArriendo ? '¿De quién?' : '¿De cuál inmueble?'}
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
      const casa = casas.find((i) => i.unidades?.some((u) => u.id === c.unidad.id));
      const orden = casa?.unidades?.findIndex((u) => u.id === c.unidad.id) ?? 0;
      opciones.push({
        clave: c.id,
        nombre: c.inquilino.nombre,
        uri: casa?.unidades?.[orden]?.foto_principal_url,
        dibujo: dibujoDeUnidad(c.unidad.tipo, orden),
        accessibilityLabel: `${c.inquilino.nombre}, ${c.unidad.nombre}`,
        ruta: accion.ruta({ contratoId: c.id, inmuebleId: casa?.id ?? '', unidadId: c.unidad.id }),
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
          accion.necesita === 'arriendo'
            ? (accion.sinNadie ?? 'No tienes arriendos para esto')
            : 'Ningún inmueble tiene varias unidades'
        }
      />,
    );
  }
  return pantalla(
    <Caras caras={opciones.map(({ ruta, ...cara }) => ({ ...cara, onPress: () => router.push(ruta) }))} />,
  );
}

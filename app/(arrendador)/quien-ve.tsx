import { type Href, useRouter } from 'expo-router';

import { useVolver } from '@/componentes/navegacion/useVolver';
import { Enlace } from '@/componentes/v6/Acciones';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { Fila } from '@/componentes/v6/Listas';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { Apoyo } from '@/componentes/v6/Textos';
import { useIaActiva, usePortalActivo } from '@/consultas/capacidades';
import { useEnlaces } from '@/consultas/enlaces';
import { grupoDeEnlace } from '@/pagos/enlaces';
import { rutaBloqueados } from '@/portal/rutas';

/** Quién ve lo tuyo (EA1-C): los enlaces que enviaste y lo que guardamos de ti. Con portal, a quién bloqueaste. */
export default function QuienVeLoTuyo() {
  const router = useRouter();
  const volver = useVolver('/mas-arrendador');
  // Sin respuesta no se dice cuántos: la fila sirve igual.
  const enlaces = useEnlaces().data;
  const iaActiva = useIaActiva();
  const portal = usePortalActivo();
  const abiertos = Array.isArray(enlaces)
    ? enlaces.filter((e) => grupoDeEnlace(e) === 'abiertos').length
    : 0;
  return (
    <Pantalla cabecera={<CabeceraTitulo titulo="Quién ve lo tuyo" onVolver={volver} />}>
      <Grupo>
        <Fila
          testID="ver-enlaces"
          dibujo="sobre"
          titulo="Enlaces que enviaste"
          detalle={abiertos > 0 ? `${abiertos} ${abiertos === 1 ? 'abierto' : 'abiertos'}` : undefined}
          tono="azul"
          onPress={() => router.push('/enlaces' as unknown as Href)}
        />
        <Fila
          testID="tus-datos"
          dibujo="candado"
          titulo="Tus datos"
          detalle="Qué guardamos y cómo borrar la cuenta"
          onPress={() => router.push('/tus-datos' as Href)}
        />
      </Grupo>
      <Apoyo>
        {iaActiva
          ? 'El asistente usa IA y solo consulta; no cambia nada.'
          : 'El asistente está desactivado.'}
      </Apoyo>
      {portal ? (
        <Enlace testID="bloqueados" titulo="Personas bloqueadas" onPress={() => router.push(rutaBloqueados('arrendador'))} />
      ) : null}
    </Pantalla>
  );
}

import { type Href, useRouter } from 'expo-router';
import { useState } from 'react';

import type { Inmueble } from '@/api/inmuebles';
import { CampanaAlertas } from '@/componentes/v6/alertas/CampanaAlertas';
import { AvisoSinConexion } from '@/componentes/v6/AvisoSinConexion';
import { Enlace } from '@/componentes/v6/Acciones';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraMomento, type PropsBarra } from '@/componentes/v6/Cabeceras';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { EscenaMomento } from '@/componentes/v6/EscenaMomento';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { AccesoBuscar } from '@/componentes/v6/inicio/AccesoBuscar';
import { EscenaDeHoy, PuertasDeHoy } from '@/componentes/v6/inicio/Hoy';
import { Pantalla } from '@/componentes/v6/Pantalla';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useInmuebles } from '@/consultas/inmuebles';
import { usePanelArrendador } from '@/consultas/panel';
import { useCola } from '@/inicio/useCola';
import { useDelPortal } from '@/inicio/useDelPortal';
import { primerNombre } from '@/pagos/presentacion';
import { useSesion } from '@/sesion/SesionProvider';

// Inicio de quien arrienda (EA1-C): lo primero de hoy con su botón, cuatro puertas y «Busca o pregunta algo». Sin
// unidades todavía, una sola pregunta. Todo sale del Panel del servidor, sin recalcular nada. Se refresca al enfocar (si
// los datos ya están viejos) y al arrastrar; no hay intervalo.
export default function PanelArrendador() {
  const router = useRouter();
  const { usuario } = useSesion();
  const consulta = usePanelArrendador();
  const { data: panel } = consulta;
  const sinUnidades = panel !== undefined && panel.ocupacion.unidades === 0;
  // Solo a quien apenas empieza le hacen falta: para saber si ya tiene un inmueble al que agregarle su unidad.
  const inmuebles = useInmuebles(sinUnidades);
  const portal = useDelPortal(panel !== undefined && !sinUnidades);
  const cola = useCola(panel, portal, { enInicio: true });
  const [refrescando, setRefrescando] = useState(false);
  useRefrescarAlEnfocar(inmuebles);
  useRefrescarAlEnfocar(consulta);

  async function arrastrar() {
    setRefrescando(true);
    try {
      await Promise.all([consulta.refetch(), sinUnidades ? inmuebles.refetch() : null, portal.refrescar()]);
    } finally {
      setRefrescando(false);
    }
  }

  const nombre = primerNombre(usuario?.nombre ?? '');
  const barra: PropsBarra = {
    raiz: nombre ? `Hola, ${nombre}` : 'Hola',
    derecha: <CampanaAlertas rol="arrendador" />,
  };
  const empieza = sinUnidades && !inmuebles.isPending;
  const lista = panel !== undefined && (!sinUnidades || empieza);

  return (
    <Pantalla
      enPestana
      refrescando={refrescando}
      onRefrescar={() => void arrastrar()}
      cabecera={
        !lista ? (
          <CabeceraMomento tema="ambar" {...barra} />
        ) : empieza ? (
          <Empezar inmuebles={inmuebles.data ?? []} derecha={barra.derecha} />
        ) : (
          <EscenaDeHoy panel={panel} cola={cola} sinMasPeticiones={portal.sinMasPeticiones} {...barra} />
        )
      }
    >
      <AvisoSinConexion hayDatos={panel !== undefined} />
      {lista ? (
        <>
          {empieza ? null : <PuertasDeHoy panel={panel} cola={cola} />}
          <AccesoBuscar onPress={() => router.push('/que-hacer' as unknown as Href)} />
        </>
      ) : panel === undefined && !consulta.isPending ? (
        <ErrorConReintento que="lo que te toca hoy" error={consulta.error} onReintentar={() => void consulta.refetch()} />
      ) : (
        <Esqueleto filas={4} />
      )}
    </Pantalla>
  );
}

/** Quien apenas empieza. Con un inmueble ya creado, sigue agregarle su unidad. */
function Empezar({ inmuebles, derecha }: { inmuebles: readonly Inmueble[]; derecha: PropsBarra['derecha'] }) {
  const router = useRouter();
  const primero = inmuebles[0];
  const destino: Href = !primero
    ? '/inmueble/nuevo'
    : inmuebles.length === 1
      ? { pathname: '/inmueble/[id]/unidad/nueva', params: { id: primero.id } }
      : '/inmuebles';
  return (
    <EscenaMomento
      testID="empezar"
      tema="ambar"
      escena="decidir"
      raiz="RentCheck"
      derecha={derecha}
      titulo="¿Ya le arriendas a alguien?"
      bajada="En 3 pasos quedan sus pagos y sus recibos"
    >
      <Boton
        titulo="Sí, ya vive alguien ahí"
        onPress={() => router.push('/contrato/existente' as unknown as Href)}
      />
      <Boton variante="secundario" titulo="No, tengo un lugar libre" onPress={() => router.push(destino)} />
      <Enlace
        testID="me-invitaron"
        titulo="Me mandaron una invitación"
        onPress={() => router.push('/invitacion' as Href)}
      />
    </EscenaMomento>
  );
}

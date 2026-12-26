import { type Href, useRouter } from 'expo-router';
import { useState } from 'react';

import type { Inmueble } from '@/api/inmuebles';
import { CampanaAlertas } from '@/componentes/v6/alertas/CampanaAlertas';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { AvisoSinConexion } from '@/componentes/v6/AvisoSinConexion';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraMomento } from '@/componentes/v6/Cabeceras';
import { AccesoAsistente } from '@/componentes/v6/inicio/AccesoAsistente';
import { HoyTeToca } from '@/componentes/v6/inicio/HoyTeToca';
import { RecaudoDelMes } from '@/componentes/v6/inicio/RecaudoDelMes';
import { Fila, Pasos } from '@/componentes/v6/Listas';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { Seccion } from '@/componentes/v6/Textos';
import { useIaActiva } from '@/consultas/capacidades';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useInmuebles } from '@/consultas/inmuebles';
import { usePanelArrendador } from '@/consultas/panel';
import { primerNombre } from '@/pagos/presentacion';
import { nombreDelMes } from '@/panel/presentacion';
import { useSesion } from '@/sesion/SesionProvider';

// Inicio del arrendador (v6, pantallas 9 y 10): lo recibido del mes y lo que toca hacer hoy, con lo primero como
// acción principal. Sin unidades todavía, los tres pasos para empezar. Todo sale del Panel del servidor, sin
// recalcular nada. Se refresca al enfocar (si los datos ya están viejos) y al arrastrar; no hay intervalo.
export default function PanelArrendador() {
  const router = useRouter();
  const { usuario } = useSesion();
  const consulta = usePanelArrendador();
  const inmuebles = useInmuebles();
  const { data: panel } = consulta;
  const iaActiva = useIaActiva();
  const [refrescando, setRefrescando] = useState(false);
  useRefrescarAlEnfocar(inmuebles);
  useRefrescarAlEnfocar(consulta);

  async function arrastrar() {
    setRefrescando(true);
    try {
      await Promise.all([consulta.refetch(), inmuebles.refetch()]);
    } finally {
      setRefrescando(false);
    }
  }

  const nombre = primerNombre(usuario?.nombre ?? '');
  const saludo = nombre ? `Hola, ${nombre}` : 'Hola';
  const avisos = <CampanaAlertas rol="arrendador" />;
  const sinUnidades = panel !== undefined && panel.ocupacion.unidades === 0;
  const empieza = sinUnidades && !inmuebles.isPending;

  const asistente = iaActiva ? (
    <AccesoAsistente onPress={() => router.push('/asistente-arrendador')} />
  ) : null;

  let cuerpo;
  if (panel === undefined && !consulta.isPending) {
    cuerpo = (
      <ErrorConReintento que="lo que te toca hoy" error={consulta.error} onReintentar={() => void consulta.refetch()} />
    );
  } else if (panel === undefined || (sinUnidades && !empieza)) {
    cuerpo = <Esqueleto filas={4} />;
  } else {
    cuerpo = (
      <>
        {empieza ? <TresPasos inmuebles={inmuebles.data ?? []} /> : <HoyTeToca panel={panel} />}
        {asistente}
      </>
    );
  }

  return (
    <Pantalla
      enPestana
      refrescando={refrescando}
      onRefrescar={() => void arrastrar()}
      cabecera={
        empieza ? (
          <CabeceraMomento
            tema="ambar"
            raiz="RentCheck"
            derecha={avisos}
            titulo={saludo}
            bajada="Empecemos con tu primer inmueble"
            dibujo="edificio"
          />
        ) : (
          <CabeceraMomento tema="ambar" raiz={saludo} derecha={avisos}>
            {panel ? (
              <RecaudoDelMes
                mes={nombreDelMes(panel.calculado_para.slice(0, 7))}
                recaudo={panel.recaudo}
              />
            ) : null}
          </CabeceraMomento>
        )
      }
    >
      <AvisoSinConexion hayDatos={panel !== undefined} />
      {cuerpo}
    </Pantalla>
  );
}

/** Quien apenas empieza: qué hacer y en qué orden. Con un inmueble ya creado, sigue agregarle su unidad. */
function TresPasos({ inmuebles }: { inmuebles: readonly Inmueble[] }) {
  const router = useRouter();
  const primero = inmuebles[0];
  const destino: Href = !primero
    ? '/inmueble/nuevo'
    : inmuebles.length === 1
      ? { pathname: '/inmueble/[id]/unidad/nueva', params: { id: primero.id } }
      : '/inmuebles';
  return (
    <Grupo testID="tres-pasos">
      <Seccion>Tres pasos y listo</Seccion>
      <Pasos
        pasos={[
          { dibujo: 'casa', cuando: 'Primero', que: 'Agrega tu inmueble' },
          { dibujo: 'contrato', cuando: 'Después', que: 'Haz el contrato' },
          { dibujo: 'recibo', cuando: 'Cada mes', que: 'Recibe pagos y da recibos' },
        ]}
      />
      <Boton
        titulo={primero ? 'Agregar una unidad' : 'Agregar mi inmueble'}
        icono="mas"
        onPress={() => router.push(destino)}
      />
      <Fila
        testID="ya-arriendo"
        dibujo="llave"
        titulo="Ya le arriendo a alguien"
        detalle="Sin hacer otro contrato, en 3 pasos"
        onPress={() => router.push('/contrato/existente' as unknown as Href)}
      />
    </Grupo>
  );
}

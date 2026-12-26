import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import type { SolicitudInquilino } from '@/api/mantenimiento';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { type AdjuntoFresco, AdjuntoSolicitud } from '@/componentes/v6/arreglos/AdjuntoArreglo';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { enDosLineas } from '@/componentes/v6/arreglos/FilaDeArreglo';
import { Burbuja } from '@/componentes/v6/Burbuja';
import { CabeceraLugar, CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { diaYMes } from '@/componentes/v6/inquilino/formato';
import { Pasos, type PasoV6 } from '@/componentes/v6/Listas';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { Apoyo, Cuerpo, Seccion } from '@/componentes/v6/Textos';
import { esNoEncontrado } from '@/consultas/inquilino';
import { useMiSolicitud } from '@/consultas/mantenimiento';
import { dibujoDeArreglo } from '@/mantenimiento/presentacion';

/** Qué ha pasado y qué falta. El servidor solo da la fecha en que se pidió: las demás no se inventan. */
function pasosDe(s: SolicitudInquilino): PasoV6[] {
  return [
    { dibujo: 'sobre', cuando: `El ${diaYMes(s.creado_en)}`, que: 'Lo enviaste' },
    {
      dibujo: 'herramientas',
      cuando: s.estado === 'PENDIENTE' ? 'Aún no empieza' : 'Después',
      que: s.estado === 'RESUELTO' ? 'Lo arreglaron' : 'Tu arrendador lo arregla',
      apagado: s.estado === 'PENDIENTE',
    },
    {
      dibujo: 'medalla',
      cuando: s.estado === 'RESUELTO' ? 'Terminado' : 'Te avisamos',
      que: 'Queda listo',
      apagado: s.estado !== 'RESUELTO',
    },
  ];
}

const URGENCIA = { ALTO: 'Lo pediste urgente', MEDIO: 'Lo pediste para pronto', BAJO: 'Puede esperar' };

// Un arreglo pedido (v6, pantalla 86; nombre propio: dos grupos de rutas no pueden compartir URL). Solo lectura.
// El adjunto vuelve a pedir la solicitud antes de mostrarse o abrirse: su URL firmada caduca.
export default function DetalleSolicitudInquilino() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const volver = useVolver('/solicitudes');
  const consulta = useMiSolicitud(id);
  const [refrescando, setRefrescando] = useState(false);

  async function arrastrar() {
    setRefrescando(true);
    try {
      await consulta.refetch();
    } finally {
      setRefrescando(false);
    }
  }

  const solicitud = consulta.data;
  if (solicitud === undefined) {
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo="Arreglo" onVolver={volver} />}>
        {consulta.isPending ? (
          <Esqueleto filas={3} />
        ) : esNoEncontrado(consulta.error) ? (
          <EstadoVacio
            dibujo="herramientas"
            titulo="No encontramos este arreglo"
            detalle="Puede que ya no exista o que no tengas acceso."
          />
        ) : (
          <ErrorConReintento que="el arreglo" error={consulta.error} onReintentar={() => void consulta.refetch()} />
        )}
      </Pantalla>
    );
  }

  const cabecera = {
    tema: 'durazno',
    dibujo: dibujoDeArreglo(solicitud.descripcion),
    descripcion: 'Foto del arreglo',
    titulo: enDosLineas(solicitud.descripcion),
    onVolver: volver,
  } as const;
  const adjunto = {
    solicitudId: solicitud.id,
    tipo: solicitud.adjunto_tipo,
    url: solicitud.adjunto_url,
    // Con throwOnError un fallo de red llega al adjunto como "No pudimos abrir el adjunto".
    obtenerFresco: async (): Promise<AdjuntoFresco | undefined> =>
      (await consulta.refetch({ throwOnError: true })).data,
  };
  return (
    <Pantalla
      refrescando={refrescando}
      onRefrescar={() => void arrastrar()}
      cabecera={
        solicitud.adjunto_tipo === 'IMAGEN' ? (
          <AdjuntoSolicitud {...adjunto} cabecera={cabecera} />
        ) : (
          <CabeceraLugar {...cabecera} uri={null} />
        )
      }
    >
      <Grupo testID="como-va">
        <Seccion>Cómo va</Seccion>
        <Pasos pasos={pasosDe(solicitud)} />
      </Grupo>
      <Grupo testID="protagonista-solicitud">
        <Seccion>Lo que escribiste</Seccion>
        <Burbuja>
          <Cuerpo>{solicitud.descripcion}</Cuerpo>
        </Burbuja>
        <Apoyo>{URGENCIA[solicitud.urgencia]}</Apoyo>
      </Grupo>
      {solicitud.adjunto_tipo !== 'IMAGEN' ? <AdjuntoSolicitud {...adjunto} /> : null}
    </Pantalla>
  );
}

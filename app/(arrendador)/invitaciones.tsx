import { type Href, useRouter } from 'expo-router';

import type { InvitacionTomada } from '@/api/invitaciones';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { AvisoSinConexion } from '@/componentes/v6/AvisoSinConexion';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { Fila } from '@/componentes/v6/Listas';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { Apoyo } from '@/componentes/v6/Textos';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useInvitacionesTomadas } from '@/consultas/invitaciones';
import { formatearFechaLarga } from '@/utilidades/fechas';

function comoVa(i: InvitacionTomada): { detalle: string; tono: 'azul' | 'verde' | 'apoyo' } {
  const cuando = i.resuelta_en ? ` el ${formatearFechaLarga(i.resuelta_en)}` : '';
  switch (i.estado) {
    case 'TOMADA':
      return {
        detalle: `Falta que responda. La enviaste el ${formatearFechaLarga(i.tomada_en)}`,
        tono: 'azul',
      };
    case 'ACEPTADA':
      return { detalle: `Dijo que sí${cuando}`, tono: 'verde' };
    case 'NO_ES':
      return { detalle: `Dijo que no eres quien le arrienda${cuando}`, tono: 'apoyo' };
    case 'ANULADA':
      return { detalle: 'La anuló', tono: 'apoyo' };
    default:
      return { detalle: 'Por verificar', tono: 'apoyo' };
  }
}

// Las invitaciones que tomó quien arrienda y qué le respondieron.
export default function InvitacionesTomadas() {
  const router = useRouter();
  const volver = useVolver('/contratos-arrendador');
  const consulta = useInvitacionesTomadas();
  useRefrescarAlEnfocar(consulta);
  const lista = consulta.data;
  return (
    <Pantalla
      cabecera={<CabeceraTitulo titulo="Invitaciones que tomaste" onVolver={volver} />}
      pie={
        <Boton
          testID="abrir-otra"
          titulo="Abrir una invitación"
          onPress={() => router.push('/invitacion' as Href)}
        />
      }
    >
      <AvisoSinConexion hayDatos={lista !== undefined} />
      {lista === undefined ? (
        consulta.isPending ? (
          <Esqueleto filas={3} />
        ) : (
          <ErrorConReintento
            que="tus invitaciones"
            error={consulta.error}
            onReintentar={() => void consulta.refetch()}
          />
        )
      ) : lista.length === 0 ? (
        <EstadoVacio
          dibujo="sobre"
          titulo="No has tomado ninguna"
          detalle="Si quien vive en tu lugar te mandó un enlace, ábrelo aquí."
        />
      ) : (
        <Grupo>
          {lista.map((i) => (
            <Fila
              key={i.id}
              testID={`tomada-${i.id}`}
              dibujo="sobre"
              titulo={i.lugar}
              {...comoVa(i)}
              onPress={
                i.contrato_id
                  ? () =>
                      router.push({
                        pathname: '/contrato/[id]',
                        params: { id: i.contrato_id ?? '' },
                      })
                  : undefined
              }
            />
          ))}
          {lista.some((i) => i.estado === 'TOMADA') ? (
            <Apoyo>
              Para corregir algo mientras no respondan, abre otra vez el enlace que te mandaron.
            </Apoyo>
          ) : null}
        </Grupo>
      )}
    </Pantalla>
  );
}

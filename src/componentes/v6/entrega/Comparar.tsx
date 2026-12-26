// Cómo se entregó y cómo quedó, zona por zona. Las fotos y las notas son las del servidor; aquí no se concluye nada.
import type { NotaDeEntrega } from '../../../api/entrega';
import { useCompararEntrega } from '../../../consultas/entrega';
import { useRefrescarAlEnfocar } from '../../../consultas/enfoque';
import { conMayuscula } from '../../../pagos/presentacion';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { useVolver } from '../../navegacion/useVolver';
import { AntesYDespues, type FotoConFecha } from '../AntesYDespues';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { CabeceraTitulo } from '../Cabeceras';
import { ErrorConReintento } from '../ErrorConReintento';
import { EstadoVacio } from '../EstadoVacio';
import { Esqueleto } from '../Esqueleto';
import { AvisoV6 } from '../Listas';
import { Grupo, Pantalla } from '../Pantalla';
import type { Arriendo } from '../servicios/ConArriendo';
import { Apoyo, Seccion } from '../Textos';
import { pantallaDeFotos } from './VerActa';

export function Comparar({ arriendo }: { arriendo: Arriendo }) {
  const { rol, contratoId, otra, lugar } = arriendo;
  const consulta = useCompararEntrega(rol, contratoId);
  useRefrescarAlEnfocar(consulta);
  const volver = useVolver(pantallaDeFotos(arriendo));
  const datos = consulta.data;
  const foto = (
    f:
      | { id: string; foto_url: string | null; tomada_en: string | null; creado_en: string }
      | undefined,
  ): FotoConFecha | null =>
    f
      ? { id: f.id, url: f.foto_url, fecha: formatearFechaLarga(f.tomada_en ?? f.creado_en) }
      : null;
  const anoto = (cuando: string, notas: readonly NotaDeEntrega[]) =>
    notas.length > 0
      ? `${rol === 'arrendador' ? `${conMayuscula(otra)} anotó` : 'Anotaste'} al ${cuando}: ${notas.map((n) => `«${n.texto}»`).join(', ')}`
      : null;
  return (
    <Pantalla
      cabecera={
        <CabeceraTitulo titulo="Así se entregó y así quedó" bajada={lugar} onVolver={volver} />
      }
    >
      <AvisoSinConexion hayDatos={datos !== undefined} />
      {datos === undefined ? (
        consulta.isPending ? (
          <Esqueleto filas={4} />
        ) : (
          <ErrorConReintento
            que="las fotos"
            error={consulta.error}
            onReintentar={() => void consulta.refetch()}
          />
        )
      ) : datos.zonas.length === 0 ? (
        <EstadoVacio
          dibujo="camara"
          titulo="Todavía no hay fotos para comparar"
          detalle="Salen cuando se envíen la entrega y la devolución."
        />
      ) : (
        <>
          {datos.zonas.map((z) => {
            // De a dos: si de un lado hay menos, se dice que no hay foto y no se inventa.
            const pares = Math.max(z.entrega.length, z.devolucion.length);
            const notas = [
              anoto(
                'recibir',
                z.entrega.flatMap((f) => f.notas),
              ),
              anoto(
                'devolver',
                z.devolucion.flatMap((f) => f.notas),
              ),
            ].filter((n) => n !== null);
            return (
              <Grupo key={z.zona} testID="zona-comparada">
                <Seccion>{z.zona}</Seccion>
                {Array.from({ length: pares }, (_, i) => (
                  <AntesYDespues
                    key={z.entrega[i]?.id ?? z.devolucion[i]?.id}
                    zona={z.zona}
                    antes={foto(z.entrega[i])}
                    despues={foto(z.devolucion[i])}
                    onRenovar={() => void consulta.refetch({ cancelRefetch: false })}
                  />
                ))}
                {notas.map((n) => (
                  <Apoyo key={n}>{n}</Apoyo>
                ))}
              </Grupo>
            );
          })}
          <AvisoV6
            dibujo="balanza"
            titulo="Mírenlas los dos"
            texto="RentCheck no dice quién causó un daño."
          />
        </>
      )}
    </Pantalla>
  );
}

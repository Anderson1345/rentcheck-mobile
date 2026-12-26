import { type Href, useRouter } from 'expo-router';

import type { MiArriendoResumen } from '@/api/miArriendo';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { AvisoSinConexion } from '@/componentes/v6/AvisoSinConexion';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { Fila } from '@/componentes/v6/Listas';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { rutaPropia } from '@/componentes/v6/propio/rutas';
import { Seccion } from '@/componentes/v6/Textos';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useMisArriendos } from '@/consultas/miArriendo';
import { elegirArriendoPropio } from '@/miArriendo/elegido';
import { estaCompartido, MAXIMO_ARRIENDOS } from '@/miArriendo/textos';
import { centavosAPesosTexto } from '@/utilidades/dinero';

// Los arriendos que lleva quien vive ahí por su cuenta. Con contrato, esta es su entrada, desde Cuenta.
export default function MisArriendos() {
  const router = useRouter();
  const volver = useVolver('/mas' as Href);
  const consulta = useMisArriendos();
  useRefrescarAlEnfocar(consulta);
  const activos = (consulta.data ?? []).filter((a) => a.estado === 'ACTIVO');
  const cerrados = (consulta.data ?? []).filter((a) => a.estado !== 'ACTIVO');
  const compartido = activos.some((a) => estaCompartido(a.invitacion));
  const lleno = activos.length >= MAXIMO_ARRIENDOS;
  const fila = (a: MiArriendoResumen) => (
    <Fila
      key={a.id}
      testID={`propio-${a.id}`}
      dibujo="cuaderno"
      titulo={a.lugar}
      detalle={
        a.invitacion?.estado === 'TOMADA'
          ? 'Alguien tomó tu invitación. Falta tu respuesta'
          : a.estado === 'ACTIVO'
            ? `${centavosAPesosTexto(a.valor_centavos)}, el día ${a.dia_pago}`
            : a.estado === 'PASO_A_CONTRATO'
              ? 'Ya es un contrato'
              : 'Lo dejaste de llevar'
      }
      tono={a.invitacion?.estado === 'TOMADA' ? 'azul' : 'apoyo'}
      onPress={() => {
        if (a.estado === 'ACTIVO') elegirArriendoPropio(a.id);
        router.push(rutaPropia(a.id));
      }}
    />
  );
  return (
    <Pantalla
      cabecera={
        <CabeceraTitulo
          titulo="Lo que llevas tú"
          bajada={compartido ? undefined : 'Solo lo ves tú'}
          onVolver={volver}
        />
      }
      pie={
        consulta.data ? (
          <Boton
            testID="llevar-otro"
            icono="mas"
            titulo={activos.length === 0 ? 'Llevar mi arriendo' : 'Llevar otro'}
            detalle={
              lleno
                ? `Puedes llevar hasta ${MAXIMO_ARRIENDOS}. Termina alguno para empezar otro`
                : undefined
            }
            deshabilitado={lleno}
            onPress={() => router.push('/mi-arriendo/nuevo' as Href)}
          />
        ) : undefined
      }
    >
      <AvisoSinConexion hayDatos={consulta.data !== undefined} />
      {consulta.data === undefined ? (
        consulta.isPending ? (
          <Esqueleto filas={3} />
        ) : (
          <ErrorConReintento
            que="tus arriendos"
            error={consulta.error}
            onReintentar={() => void consulta.refetch()}
          />
        )
      ) : consulta.data.length === 0 ? (
        <EstadoVacio
          dibujo="cuaderno"
          titulo="Lleva tu arriendo tú"
          detalle="Anotas tus pagos y guardas pruebas, aunque quien te arrienda no use RentCheck."
        />
      ) : (
        <>
          {activos.length > 0 ? <Grupo>{activos.map(fila)}</Grupo> : null}
          {cerrados.length > 0 ? (
            <Grupo testID="propios-cerrados">
              <Seccion>Para mirar</Seccion>
              {cerrados.map(fila)}
            </Grupo>
          ) : null}
        </>
      )}
    </Pantalla>
  );
}

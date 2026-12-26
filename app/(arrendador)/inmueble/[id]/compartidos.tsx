import { type Href, useLocalSearchParams, useRouter } from 'expo-router';

import { useVolver } from '@/componentes/navegacion/useVolver';
import { AvisoSinConexion } from '@/componentes/v6/AvisoSinConexion';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { Fila } from '@/componentes/v6/Listas';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { rutaServicioCompartido } from '@/componentes/v6/reparto/rutas';
import { Apoyo } from '@/componentes/v6/Textos';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useReglas } from '@/consultas/reparto';
import { mesYAnio, plural } from '@/panel/presentacion';
import { SERVICIOS_REPARTIBLES, textoMetodo } from '@/servicios/reparto';
import { servicioConMayuscula, textoServicio } from '@/servicios/textos';

/** Los recibos que llegan uno solo para varias unidades (v6, pantalla 24). */
export default function RecibosCompartidos() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const volver = useVolver({ pathname: '/inmueble/[id]', params: { id } } as unknown as Href);
  const consulta = useReglas(id);
  useRefrescarAlEnfocar(consulta);
  const reglas = Array.isArray(consulta.data) ? consulta.data : undefined;
  return (
    <Pantalla
      cabecera={
        <CabeceraTitulo
          titulo="Recibos que se reparten"
          bajada="Llega uno solo y lo pagan entre varios"
          onVolver={volver}
        />
      }
    >
      <AvisoSinConexion hayDatos={reglas !== undefined} />
      {reglas === undefined ? (
        consulta.isPending ? (
          <Esqueleto filas={4} />
        ) : (
          <ErrorConReintento que="los recibos que se reparten" error={consulta.error} onReintentar={() => void consulta.refetch()} />
        )
      ) : (
        <Grupo>
          {SERVICIOS_REPARTIBLES.map((servicio) => {
            const suyas = reglas.filter((r) => r.servicio === servicio);
            const regla = suyas.find((r) => r.rige_hoy) ?? suyas.at(0);
            const unidades = regla?.participantes.filter((p) => p.unidad_id !== null).length ?? 0;
            return (
              <Fila
                key={servicio}
                testID={`compartido-${servicio}`}
                dibujo={textoServicio(servicio).dibujo}
                titulo={
                  regla
                    ? `${servicioConMayuscula(servicio)}, para ${unidades} ${plural(unidades, 'unidad', 'unidades')}`
                    : textoServicio(servicio).nombre
                }
                detalle={
                  regla
                    ? `Se reparte ${textoMetodo(regla.metodo)}${regla.rige_hoy ? '' : ` desde ${mesYAnio(regla.desde).toLowerCase()}`}`
                    : 'Falta decir cómo se reparte'
                }
                onPress={() => router.push(rutaServicioCompartido(id, servicio))}
              />
            );
          })}
        </Grupo>
      )}
      <Apoyo>La administración no se reparte aquí: se dice en cada unidad quién la paga.</Apoyo>
    </Pantalla>
  );
}

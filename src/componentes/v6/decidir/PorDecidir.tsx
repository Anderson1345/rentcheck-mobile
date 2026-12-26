// Los contratos por decidir (v6, pantalla 108), en el orden del servidor: primero el que se vence antes.
import { useRouter } from 'expo-router';
import { useState } from 'react';

import type { ContratoPorDecidir } from '../../../api/decidir';
import { ErrorApi } from '../../../api/cliente';
import { MENSAJE_AUN_NO_DISPONIBLE } from '../../../api/errores';
import { usePorDecidir } from '../../../consultas/decidir';
import { useRefrescarAlEnfocar } from '../../../consultas/enfoque';
import { comoHaPagado, dibujoDelContrato, hastaCuando } from '../../../decidir/textos';
import { plural } from '../../../panel/presentacion';
import { useVolver } from '../../navegacion/useVolver';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { CabeceraTitulo } from '../Cabeceras';
import { ErrorConReintento } from '../ErrorConReintento';
import { Esqueleto } from '../Esqueleto';
import { EstadoVacio } from '../EstadoVacio';
import { AvisoV6, Fila } from '../Listas';
import { Lugar } from '../Lugar';
import { Grupo, Pantalla } from '../Pantalla';
import { PorTandas } from '../PorTandas';
import { rutaDecidir } from './rutas';

/** El servidor de antes toma «por-decidir» por el id de un contrato. */
const noLoTiene = (error: unknown) =>
  error instanceof ErrorApi && (error.status === 404 || error.status === 400);

export function ErrorPorDecidir({ consulta }: { consulta: ReturnType<typeof usePorDecidir> }) {
  return noLoTiene(consulta.error) ? (
    <EstadoVacio dibujo="calendario" titulo={MENSAJE_AUN_NO_DISPONIBLE} />
  ) : (
    <ErrorConReintento que="los contratos por decidir" error={consulta.error} onReintentar={() => void consulta.refetch()} />
  );
}

export function PorDecidir() {
  const volver = useVolver('/panel');
  const router = useRouter();
  const consulta = usePorDecidir();
  useRefrescarAlEnfocar(consulta);
  const [refrescando, setRefrescando] = useState(false);
  const contratos = Array.isArray(consulta.data) ? consulta.data : undefined;
  const n = contratos?.length ?? 0;

  async function arrastrar() {
    setRefrescando(true);
    try {
      await consulta.refetch();
    } finally {
      setRefrescando(false);
    }
  }

  return (
    <Pantalla
      testID="por-decidir"
      refrescando={refrescando}
      onRefrescar={() => void arrastrar()}
      cabecera={
        <CabeceraTitulo
          titulo={n > 0 ? `${n} ${plural(n, 'contrato', 'contratos')} por decidir` : 'Por decidir'}
          bajada={n > 0 ? 'Están cerca de terminar y no has dicho si siguen' : undefined}
          onVolver={volver}
        />
      }
    >
      <AvisoSinConexion hayDatos={contratos !== undefined} />
      {contratos === undefined ? (
        consulta.isPending ? (
          <Esqueleto filas={3} />
        ) : (
          <ErrorPorDecidir consulta={consulta} />
        )
      ) : n === 0 ? (
        <EstadoVacio
          dibujo="calendario_ok"
          titulo="No tienes nada por decidir"
          detalle="Cuando un contrato esté cerca de terminar, sale aquí."
        />
      ) : (
        <>
          <Grupo>
            <PorTandas filas={contratos}>
              {(aLaVista) =>
                aLaVista.map((c) => (
                  <FilaPorDecidir
                    key={c.contrato_id}
                    contrato={c}
                    onPress={() => router.push(rutaDecidir(c.contrato_id))}
                  />
                ))
              }
            </PorTandas>
          </Grupo>
          <AvisoV6
            dibujo="reloj"
            titulo={n === 1 ? 'Si no decides, se renueva solo' : 'Si no decides, se renuevan solos'}
            texto="Por el mismo tiempo que tenían."
          />
        </>
      )}
    </Pantalla>
  );
}

function FilaPorDecidir({ contrato: c, onPress }: { contrato: ContratoPorDecidir; onPress: () => void }) {
  const pagos = comoHaPagado(c.pagos);
  return (
    <Fila
      testID={`decidir-${c.contrato_id}`}
      imagen={<Lugar uri={c.foto_url ?? null} dibujo={dibujoDelContrato(c)} />}
      titulo={c.inquilino_nombre}
      detalle={[c.unidad, pagos.texto, hastaCuando(c)].join('\n')}
      tono={pagos.tono === 'rojo' ? 'rojo' : undefined}
      onPress={onPress}
    />
  );
}

import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';

import type { ContratoDetalle } from '@/api/contratos';
import { AccionNoDisponible, CargaContrato } from '@/componentes/contratos/AccionesContrato';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { AvisoSinConexion } from '@/componentes/v6/AvisoSinConexion';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { Fila } from '@/componentes/v6/Listas';
import { Pantalla } from '@/componentes/v6/Pantalla';
import { accionesDisponibles, puedeSolicitarTerminacion } from '@/contratos/acciones';
import { mesYAnio } from '@/contratos/presentacion';
import { primerNombre } from '@/pagos/presentacion';

const TITULO = '¿Cómo termina?';

/** De común acuerdo o no renovar: solo lo que el servidor permite hoy. Cada una explica qué pasa antes de confirmar. */
export default function ComoTermina() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <CargaContrato id={id} titulo={TITULO}>
      {(contrato) => <Formas contrato={contrato} />}
    </CargaContrato>
  );
}

function Formas({ contrato: c }: { contrato: ContratoDetalle }) {
  const router = useRouter();
  const params = { id: c.id };
  const volver = useVolver({ pathname: '/contrato/[id]', params });
  const acuerdo = puedeSolicitarTerminacion(c);
  const { darAviso } = accionesDisponibles(c);
  if (!acuerdo && !darAviso) return <AccionNoDisponible />;
  return (
    <Pantalla
      cabecera={
        <CabeceraTitulo
          titulo={TITULO}
          bajada={`Contrato de ${primerNombre(c.inquilino.nombre)}, ${c.unidad.nombre}`}
          onVolver={volver}
        />
      }
    >
      <AvisoSinConexion hayDatos />
      <View testID="formas-de-terminar" style={{ gap: 8 }}>
        {acuerdo ? (
          <Fila
            testID="opcion-solicitarTerminacion"
            dibujo="caja"
            titulo="De común acuerdo"
            detalle="Los dos aceptan la fecha"
            onPress={() => router.push({ pathname: '/contrato/[id]/terminacion', params })}
          />
        ) : null}
        {darAviso ? (
          <Fila
            testID="opcion-darAviso"
            dibujo="calendario_x"
            titulo="No renovar"
            detalle={`Va hasta ${mesYAnio(c.fecha_fin)} y termina`}
            onPress={() => router.push({ pathname: '/contrato/[id]/aviso', params })}
          />
        ) : null}
      </View>
    </Pantalla>
  );
}

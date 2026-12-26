import { type Href, useLocalSearchParams, useRouter } from 'expo-router';

import type { ContratoDetalle } from '@/api/contratos';
import { CargaContrato } from '@/componentes/contratos/AccionesContrato';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { Enlace } from '@/componentes/v6/Acciones';
import { AvisoSinConexion } from '@/componentes/v6/AvisoSinConexion';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { Pantalla } from '@/componentes/v6/Pantalla';
import { Puertas } from '@/componentes/v6/Puertas';
import { admitePazYSalvo } from '@/contratos/pazYSalvo';
import { esPlantillaVivienda } from '@/contratos/plantilla';
import { primerNombre } from '@/pagos/presentacion';

const TITULO = 'Papeles';

/** Los papeles que salen de un contrato, y el código con que entra quien vive ahí. */
export default function PapelesDelContrato() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <CargaContrato id={id} titulo={TITULO}>
      {(contrato) => <Papeles contrato={contrato} />}
    </CargaContrato>
  );
}

function Papeles({ contrato: c }: { contrato: ContratoDetalle }) {
  const router = useRouter();
  const volver = useVolver({ pathname: '/contrato/[id]', params: { id: c.id } });
  const abrir = (pantalla: string) =>
    router.push({
      pathname: `/contrato/[id]/${pantalla}`,
      params: { id: c.id },
    } as unknown as Href);
  return (
    <Pantalla
      cabecera={
        <CabeceraTitulo
          titulo={TITULO}
          bajada={`Del contrato de ${primerNombre(c.inquilino.nombre)}`}
          onVolver={volver}
        />
      }
    >
      <AvisoSinConexion hayDatos />
      <Puertas
        puertas={[
          admitePazYSalvo(c.estado) && {
            clave: 'paz',
            titulo: 'Paz y salvo',
            dibujo: 'medalla',
            onPress: () => abrir('paz-y-salvo'),
          },
          c.estado !== 'CANCELADO' && {
            clave: 'expediente',
            titulo: 'Todo en un PDF',
            dibujo: 'carpeta',
            onPress: () => abrir('expediente'),
          },
          esPlantillaVivienda(c.tipo_plantilla) && {
            clave: 'empresa',
            titulo: 'Hoja para la empresa',
            dibujo: 'factura',
            accessibilityLabel: 'Hoja para la empresa de servicios',
            onPress: () => abrir('hoja-empresa'),
          },
          c.estado !== 'CANCELADO' && {
            clave: 'cartas',
            titulo: 'Cartas guardadas',
            dibujo: 'sobre',
            onPress: () => abrir('cartas'),
          },
        ]}
      />
      <Enlace testID="su-codigo" titulo="Su código para entrar" onPress={() => abrir('acceso')} />
    </Pantalla>
  );
}

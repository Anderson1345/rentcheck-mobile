// Los avisos del contrato: no renovación y terminación anticipada en curso, con «Revisar la solicitud» solo cuando el
// servidor lo permite (puede_confirmar). Cancelar lo propio está en «Cambiar o terminar».
import { useRouter } from 'expo-router';

import type { ContratoDetalle } from '../../../api/contratos';
import { opcionesContrato } from '../../../contratos/opcionesContrato';
import { AvisosContrato } from '../../contratos/LecturaContrato';
import { Boton } from '../Boton';
import { Grupo } from '../Pantalla';

export function AvisosDelContrato({ contrato }: { contrato: ContratoDetalle }) {
  const router = useRouter();
  const hayAviso =
    contrato.aviso_no_renovacion?.estado === 'DADO' ||
    (contrato.terminacion_anticipada?.estado ?? 'NINGUNA') !== 'NINGUNA';
  if (!hayAviso) return null;
  return (
    <Grupo testID="avisos-contrato">
      <AvisosContrato
        aviso={contrato.aviso_no_renovacion}
        terminacion={contrato.terminacion_anticipada}
      />
      {opcionesContrato(contrato).some((o) => o.clave === 'confirmarTerminacion') ? (
        <Boton
          testID="confirmar-terminacion"
          titulo="Revisar la solicitud"
          detalle="Tú decides si la aceptas"
          onPress={() =>
            router.push({ pathname: '/contrato/[id]/terminacion', params: { id: contrato.id } })
          }
        />
      ) : null}
    </Grupo>
  );
}

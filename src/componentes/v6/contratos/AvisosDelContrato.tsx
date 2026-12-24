// Los avisos del contrato: no renovación y terminación anticipada en curso, con «Revisar la solicitud» o
// «Cancelar mi solicitud» solo cuando el servidor lo permite (puede_confirmar, puede_cancelar).
import { useRouter } from 'expo-router';

import { cancelarTerminacion, type ContratoDetalle } from '../../../api/contratos';
import { opcionesContrato } from '../../../contratos/opcionesContrato';
import { useAccionContrato } from '../../../contratos/useAccionContrato';
import { Aviso } from '../../Aviso';
import { confirmarAccion, MensajeAccion } from '../../contratos/AccionesContrato';
import { AvisosContrato } from '../../contratos/LecturaContrato';
import { Boton } from '../Boton';
import { Grupo } from '../Pantalla';

export function AvisosDelContrato({ contrato }: { contrato: ContratoDetalle }) {
  const router = useRouter();
  const cancelacion = useAccionContrato(contrato.id, 'cancelarTerminacion');
  const claves = opcionesContrato(contrato)
    .filter((o) => o.donde === 'aviso')
    .map((o) => o.clave);
  const ocupado = cancelacion.fase === 'enviando' || cancelacion.fase === 'verificando';
  const hayAviso =
    contrato.aviso_no_renovacion?.estado === 'DADO' ||
    (contrato.terminacion_anticipada?.estado ?? 'NINGUNA') !== 'NINGUNA';
  if (!hayAviso && cancelacion.fase === 'inactivo' && !cancelacion.error) return null;

  return (
    <Grupo testID="avisos-contrato">
      <AvisosContrato
        aviso={contrato.aviso_no_renovacion}
        terminacion={contrato.terminacion_anticipada}
      />
      {claves.includes('confirmarTerminacion') ? (
        <Boton
          testID="confirmar-terminacion"
          titulo="Revisar la solicitud"
          detalle="Tú decides si la aceptas"
          onPress={() =>
            router.push({ pathname: '/contrato/[id]/terminacion', params: { id: contrato.id } })
          }
        />
      ) : null}
      {claves.includes('cancelarTerminacion') ? (
        <Boton
          testID="cancelar-terminacion"
          titulo="Cancelar mi solicitud"
          tituloCargando="Enviando…"
          variante="secundario"
          icono="cerrar"
          cargando={ocupado}
          onPress={() =>
            confirmarAccion(
              'Cancelar solicitud',
              'La solicitud de terminación se cancelará y el contrato seguirá su curso.',
              'Cancelar solicitud',
              () => void cancelacion.iniciar(() => cancelarTerminacion(contrato.id)),
            )
          }
        />
      ) : null}
      <MensajeAccion
        fase={cancelacion.fase}
        error={cancelacion.error}
        onVerificar={() => void cancelacion.verificar()}
        recargable={cancelacion.recargable}
        onRecargar={() => void cancelacion.recargar()}
      />
      {cancelacion.fase === 'exito' ? (
        <Aviso tono="exito" mensaje="Solicitud cancelada." />
      ) : null}
    </Grupo>
  );
}

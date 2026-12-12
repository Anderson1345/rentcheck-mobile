// Los avisos del documento: no renovación y terminación anticipada en curso, con «Confirmar» o «Cancelar»
// solo cuando el servidor lo permite (puede_confirmar, puede_cancelar).
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { cancelarTerminacion, type ContratoDetalle } from '../../../api/contratos';
import { opcionesContrato } from '../../../contratos/opcionesV5';
import { useAccionContrato } from '../../../contratos/useAccionContrato';
import { Aviso } from '../../Aviso';
import { confirmarAccion, MensajeAccion } from '../../contratos/AccionesContrato';
import { AvisosContrato } from '../../contratos/LecturaContrato';
import { Boton } from '../Boton';

export function AvisosDelContrato({ contrato }: { contrato: ContratoDetalle }) {
  const router = useRouter();
  const cancelacion = useAccionContrato(contrato.id, 'cancelarTerminacion');
  const claves = opcionesContrato(contrato)
    .filter((o) => o.donde === 'aviso')
    .map((o) => o.clave);
  const ocupado = cancelacion.fase === 'enviando' || cancelacion.fase === 'verificando';

  return (
    <View style={estilos.grupo}>
      <AvisosContrato
        aviso={contrato.aviso_no_renovacion}
        terminacion={contrato.terminacion_anticipada}
      />
      {claves.includes('confirmarTerminacion') ? (
        <Boton
          testID="confirmar-terminacion"
          titulo="Confirmar terminación"
          variante="ladrillo"
          onPress={() =>
            router.push({ pathname: '/contrato/[id]/terminacion', params: { id: contrato.id } })
          }
        />
      ) : null}
      {claves.includes('cancelarTerminacion') ? (
        <Boton
          testID="cancelar-terminacion"
          titulo="Cancelar solicitud"
          tituloCargando="Enviando…"
          variante="linea"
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
    </View>
  );
}

const estilos = StyleSheet.create({
  grupo: { gap: 10 },
});

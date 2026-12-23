// Acciones del inquilino sobre su contrato (E6-B; v5 desde RD5-9). Lo que se ofrece sale de los booleanos del
// servidor (puede_confirmar, puede_cancelar, puede_dar) y solo con el contrato ACTIVO: la app no calcula plazos
// ni permisos. La verificación tras "sin respuesta" es la de useAccionContrato (con el detalle y las claves del
// portal); aquí no se repite.

import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import {
  cancelarAvisoInquilino,
  cancelarTerminacionInquilino,
  type ContratoInquilinoDetalle,
} from '../../api/inquilino';
import { FUENTE_INQUILINO } from '../../consultas/inquilino';
import { accionesInquilino } from '../../contratos/acciones';
import { useAccionContrato } from '../../contratos/useAccionContrato';
import { Aviso } from '../Aviso';
import { confirmarAccion, MensajeAccion } from '../contratos/AccionesContrato';
import { FilaAccionContrato } from '../contratos/FilaAccionContrato';
import { Boton } from '../v5/Boton';
import { Titular } from '../v5/Titular';

const ocupado = (fase: string) => fase === 'enviando' || fase === 'verificando';

/** Lo que pasó con una acción que se confirma aquí (verificando, error, éxito). */
function Desenlace({
  accion,
  exito,
}: {
  accion: ReturnType<typeof useAccionContrato>;
  exito: string;
}) {
  return (
    <>
      <MensajeAccion
        fase={accion.fase}
        error={accion.error}
        onVerificar={() => void accion.verificar()}
        recargable={accion.recargable}
        onRecargar={() => void accion.recargar()}
      />
      {accion.fase === 'exito' ? <Aviso tono="exito" mensaje={exito} /> : null}
    </>
  );
}

/** «Cancelar mi solicitud» de terminación, con su confirmación. */
function useCancelarSolicitud(id: string) {
  const accion = useAccionContrato(id, 'cancelarTerminacion', FUENTE_INQUILINO);
  function pedir() {
    if (ocupado(accion.fase)) return;
    confirmarAccion(
      'Cancelar mi solicitud',
      'La solicitud de terminación se cancelará y el contrato seguirá su curso.',
      'Cancelar solicitud',
      () => void accion.iniciar(() => cancelarTerminacionInquilino(id)),
    );
  }
  return { accion, pedir };
}

/**
 * «Cancelar mi solicitud» en la pantalla de terminación. Siempre montado: el mensaje de éxito sobrevive
 * aunque el botón desaparezca.
 */
export function CancelarSolicitud({ contrato }: { contrato: ContratoInquilinoDetalle }) {
  const { accion, pedir } = useCancelarSolicitud(contrato.contratoId);
  return (
    <View style={estilos.grupo}>
      {accionesInquilino(contrato).cancelarTerminacion ? (
        <Boton
          titulo="Cancelar mi solicitud"
          tituloCargando="Cancelando…"
          variante="linea"
          cargando={ocupado(accion.fase)}
          onPress={pedir}
        />
      ) : null}
      <Desenlace accion={accion} exito="Solicitud cancelada." />
    </View>
  );
}

/**
 * «Gestionar contrato», al final de Mi contrato: cada acción es una fila con una línea que explica qué hace.
 * Pedir o confirmar la terminación y dar el aviso llevan a su pantalla (mesa de decisión); cancelar lo propio
 * se confirma aquí. Siempre montado: los mensajes de éxito sobreviven aunque las filas desaparezcan.
 */
export function AccionesInquilino({ contrato }: { contrato: ContratoInquilinoDetalle }) {
  const router = useRouter();
  const id = contrato.contratoId;
  const a = accionesInquilino(contrato);
  const solicitud = useCancelarSolicitud(id);
  const aviso = useAccionContrato(id, 'cancelarAviso', FUENTE_INQUILINO);
  const irATerminacion = () =>
    router.push({ pathname: '/mi-contrato/[id]/terminacion', params: { id } });

  function cancelarAviso() {
    if (ocupado(aviso.fase)) return;
    confirmarAccion(
      'Cancelar aviso',
      'El contrato seguirá su curso: sin aviso, se prorroga automáticamente por el mismo término.',
      'Cancelar aviso',
      () => void aviso.iniciar(() => cancelarAvisoInquilino(id)),
    );
  }

  return (
    <View testID="gestionar-contrato" style={estilos.grupo}>
      {Object.values(a).some(Boolean) ? (
        <View>
          <Titular nivel="seccion">Gestionar contrato</Titular>
          {a.solicitarTerminacion ? (
            <FilaAccionContrato
              titulo="Solicitar terminación"
              explicacion="Pide terminar antes de la fecha de fin, de mutuo acuerdo."
              tono="legal"
              onPress={irATerminacion}
            />
          ) : null}
          {a.confirmarTerminacion ? (
            <FilaAccionContrato
              titulo="Confirmar terminación"
              explicacion="Tu arrendador la pidió. Es irreversible."
              tono="legal"
              onPress={irATerminacion}
            />
          ) : null}
          {a.cancelarTerminacion ? (
            <FilaAccionContrato
              titulo="Cancelar mi solicitud"
              explicacion="Retira tu solicitud de terminación; el contrato sigue."
              navega={false}
              onPress={solicitud.pedir}
            />
          ) : null}
          {a.darAviso ? (
            <FilaAccionContrato
              titulo="Dar aviso de no renovación"
              explicacion="Avisa que el contrato no se renovará al terminar."
              tono="legal"
              onPress={() => router.push({ pathname: '/mi-contrato/[id]/aviso', params: { id } })}
            />
          ) : null}
          {a.cancelarAviso ? (
            <FilaAccionContrato
              titulo="Cancelar aviso"
              explicacion="Sin aviso, el contrato se prorroga solo al terminar."
              navega={false}
              onPress={cancelarAviso}
            />
          ) : null}
        </View>
      ) : null}
      <Desenlace accion={solicitud.accion} exito="Solicitud cancelada." />
      <Desenlace accion={aviso} exito="Aviso cancelado." />
    </View>
  );
}

const estilos = StyleSheet.create({
  grupo: { gap: 10 },
});

// Lo que está en curso sobre el contrato del inquilino (E6-B; v6): el aviso de no renovación y la solicitud de
// terminación, con lo que el servidor permite hacer (puede_confirmar, puede_cancelar). La app no calcula plazos ni
// permisos. La verificación tras «sin respuesta» es la de useAccionContrato, con el detalle y las claves del portal.
import { useRouter } from 'expo-router';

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
import { AvisosContrato } from '../contratos/LecturaContrato';
import { Boton } from '../v6/Boton';
import { Grupo } from '../v6/Pantalla';

type Accion = ReturnType<typeof useAccionContrato>;
const ocupado = (fase: string) => fase === 'enviando' || fase === 'verificando';
const hayQueDecir = ({ fase, error }: Accion) => fase !== 'inactivo' || Boolean(error);

/** Lo que pasó con una acción que se confirma aquí (verificando, error, éxito). */
function Desenlace({ accion, exito }: { accion: Accion; exito: string }) {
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

/** Cancelar lo propio: la solicitud de terminación o el aviso de no renovación, con su confirmación. */
function useCancelar(contrato: ContratoInquilinoDetalle) {
  const id = contrato.contratoId;
  const permite = accionesInquilino(contrato);
  const solicitud = useAccionContrato(id, 'cancelarTerminacion', FUENTE_INQUILINO);
  const aviso = useAccionContrato(id, 'cancelarAviso', FUENTE_INQUILINO);
  const contenido = (
    <>
      {permite.cancelarTerminacion ? (
        <Boton
          titulo="Cancelar mi solicitud"
          tituloCargando="Cancelando…"
          variante="secundario"
          icono="cerrar"
          cargando={ocupado(solicitud.fase)}
          onPress={() =>
            confirmarAccion(
              'Cancelar mi solicitud',
              'La solicitud de terminación se cancelará y el contrato seguirá su curso.',
              'Cancelar solicitud',
              () => void solicitud.iniciar(() => cancelarTerminacionInquilino(id)),
            )
          }
        />
      ) : null}
      {permite.cancelarAviso ? (
        <Boton
          titulo="Cancelar mi aviso"
          tituloCargando="Cancelando…"
          variante="secundario"
          icono="cerrar"
          cargando={ocupado(aviso.fase)}
          onPress={() =>
            confirmarAccion(
              'Cancelar aviso',
              'El contrato seguirá su curso: sin aviso, se prorroga automáticamente por el mismo término.',
              'Cancelar aviso',
              () => void aviso.iniciar(() => cancelarAvisoInquilino(id)),
            )
          }
        />
      ) : null}
      <Desenlace accion={solicitud} exito="Solicitud cancelada." />
      <Desenlace accion={aviso} exito="Aviso cancelado." />
    </>
  );
  return { contenido, algoQueDecir: hayQueDecir(solicitud) || hayQueDecir(aviso) };
}

/**
 * El aviso y la solicitud en curso, con lo que se puede hacer. Va siempre montado: el mensaje de éxito sobrevive
 * aunque el botón desaparezca.
 */
export function EnCursoInquilino({
  contrato,
  conRevisar = true,
}: {
  contrato: ContratoInquilinoDetalle;
  /** En la propia pantalla de terminación no se ofrece ir a ella. */
  conRevisar?: boolean;
}) {
  const router = useRouter();
  const { contenido, algoQueDecir } = useCancelar(contrato);
  const hayAviso =
    contrato.aviso_no_renovacion.estado === 'DADO' ||
    contrato.terminacion_anticipada.estado !== 'NINGUNA';
  if (!hayAviso && !algoQueDecir) return null;
  return (
    <Grupo testID="en-curso">
      <AvisosContrato
        aviso={contrato.aviso_no_renovacion}
        terminacion={contrato.terminacion_anticipada}
      />
      {conRevisar && accionesInquilino(contrato).confirmarTerminacion ? (
        <Boton
          testID="confirmar-terminacion"
          titulo="Revisar la solicitud"
          detalle="Tú decides si la aceptas"
          onPress={() =>
            router.push({
              pathname: '/mi-contrato/[id]/terminacion',
              params: { id: contrato.contratoId },
            })
          }
        />
      ) : null}
      {contenido}
    </Grupo>
  );
}

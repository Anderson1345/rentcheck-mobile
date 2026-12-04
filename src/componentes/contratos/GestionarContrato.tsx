import { useRouter } from 'expo-router';
import { type ReactNode, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  cancelarAvisoNoRenovacion,
  cancelarProgramado as cancelarProgramadoApi,
  cancelarTerminacion,
  confirmarTerminacion,
  type ContratoDetalle,
} from '../../api/contratos';
import {
  accionesDisponibles,
  puedeCorregir,
  puedeSolicitarTerminacion,
  textoConfirmarTerminacion,
} from '../../contratos/acciones';
import { type FaseAccion, useAccionContrato } from '../../contratos/useAccionContrato';
import { v2 } from '../../tema';
import { Aviso } from '../Aviso';
import { EtiquetaGrupo } from '../v2/EtiquetaGrupo';
import { confirmarAccion, MensajeAccion } from './AccionesContrato';
import { AccionLegalMantener } from './AccionLegalMantener';
import { FilaAccionContrato } from './FilaAccionContrato';

interface Fila {
  clave: string;
  titulo: string;
  explicacion: string;
  /** `legal`: acción con efecto legal (va en el grupo de ladrillo). */
  legal?: boolean;
  onPress: () => void;
  /** Lleva a otra pantalla (flecha); las que se confirman aquí no la llevan. */
  navega?: boolean;
}

/** Lo que se pierde al cancelar un contrato programado (texto legal de siempre). */
const TEXTO_CANCELAR_PROGRAMADO =
  'El contrato quedará Cancelado, no se borra nada, el código de acceso dejará de servir y las fechas quedan libres para otro contrato.';

const ocupado = (fase: FaseAccion) => fase === 'enviando' || fase === 'verificando';

/**
 * Acciones del detalle (RD3-2): «Cambiar el contrato» (filas finas) y «Acción con efecto legal» (en
 * ladrillo). Qué aparece lo decide la lógica que ya existía (accionesDisponibles, puedeSolicitarTerminacion,
 * puedeCorregir y los booleanos puede_* del servidor). Las que tienen formulario llevan a su pantalla; las
 * irreversibles que se hacen aquí (confirmar la terminación, cancelar un programado) piden mantener
 * presionado 1,5 s con su texto legal a la vista; las reversibles se confirman con la alerta de siempre.
 */
export function GestionarContrato({ contrato }: { contrato: ContratoDetalle }) {
  const router = useRouter();
  const a = accionesDisponibles(contrato);
  const t = contrato.terminacion_anticipada;
  const solicitada = t?.estado === 'SOLICITADA';
  const cancelarAviso = useAccionContrato(contrato.id, 'cancelarAviso');
  const cancelarProgramado = useAccionContrato(contrato.id, 'cancelarProgramado');
  const confirmarTerm = useAccionContrato(contrato.id, 'confirmarTerminacion');
  const cancelarTerm = useAccionContrato(contrato.id, 'cancelarTerminacion');

  // Cancelado el programado, se vuelve a la lista con el estado ya actualizado.
  useEffect(() => {
    if (cancelarProgramado.fase === 'exito') router.replace('/contratos-arrendador');
  }, [cancelarProgramado.fase, router]);

  const ir = (
    pathname:
      | '/contrato/[id]/incremento'
      | '/contrato/[id]/prorroga'
      | '/contrato/[id]/aviso'
      | '/contrato/[id]/terminacion'
      | '/contrato/[id]/corregir'
      | '/contrato/[id]/corregir-inquilino',
  ) => router.push({ pathname, params: { id: contrato.id } });

  const filas: Fila[] = [];
  if (a.incremento) {
    filas.push({
      clave: 'incremento',
      titulo: 'Aplicar incremento',
      explicacion: 'Sube el canon con el IPC del año anterior.',
      navega: true,
      onPress: () => ir('/contrato/[id]/incremento'),
    });
  }
  if (a.prorroga) {
    filas.push({
      clave: 'prorroga',
      titulo: 'Prorrogar contrato',
      explicacion: 'Extiende la fecha de fin por un nuevo período.',
      navega: true,
      onPress: () => ir('/contrato/[id]/prorroga'),
    });
  }
  if (a.darAviso) {
    filas.push({
      clave: 'darAviso',
      legal: true,
      titulo: 'Dar aviso de no renovación',
      explicacion: 'Avisa que el contrato no se renovará al terminar.',
      navega: true,
      onPress: () => ir('/contrato/[id]/aviso'),
    });
  }
  if (a.cancelarAviso) {
    filas.push({
      clave: 'cancelarAviso',
      legal: true,
      titulo: 'Cancelar aviso',
      explicacion: 'Sin aviso, el contrato se prorroga solo al terminar.',
      onPress: () => {
        if (ocupado(cancelarAviso.fase)) return;
        confirmarAccion(
          'Cancelar aviso',
          'El contrato seguirá su curso: sin aviso, se prorroga automáticamente por el mismo término.',
          'Cancelar aviso',
          () => void cancelarAviso.iniciar(() => cancelarAvisoNoRenovacion(contrato.id)),
        );
      },
    });
  }
  if (puedeSolicitarTerminacion(contrato)) {
    filas.push({
      clave: 'solicitarTerminacion',
      legal: true,
      titulo: 'Solicitar terminación anticipada',
      explicacion: 'Pide terminar antes de la fecha de fin, de mutuo acuerdo.',
      navega: true,
      onPress: () => ir('/contrato/[id]/terminacion'),
    });
  }
  if (solicitada && t?.puede_cancelar) {
    filas.push({
      clave: 'cancelarTerminacion',
      legal: true,
      titulo: 'Cancelar solicitud',
      explicacion: 'Retira tu solicitud de terminación; el contrato sigue.',
      onPress: () => {
        if (ocupado(cancelarTerm.fase)) return;
        confirmarAccion(
          'Cancelar solicitud',
          'La solicitud de terminación se cancelará y el contrato seguirá su curso.',
          'Cancelar solicitud',
          () => void cancelarTerm.iniciar(() => cancelarTerminacion(contrato.id)),
        );
      },
    });
  }
  if (puedeCorregir(contrato)) {
    filas.push(
      {
        clave: 'corregir',
        titulo: 'Corregir datos',
        explicacion: 'Mientras el inquilino no vincule el contrato.',
        navega: true,
        onPress: () => ir('/contrato/[id]/corregir'),
      },
      {
        clave: 'corregirInquilino',
        titulo: 'Corregir datos del inquilino',
        explicacion: 'Nombre, cédula y teléfono que escribiste.',
        navega: true,
        onPress: () => ir('/contrato/[id]/corregir-inquilino'),
      },
    );
  }
  // Lo que pasó con las acciones que se confirman aquí (verificando, error, éxito).
  const mensajes: ReactNode[] = [
    [cancelarAviso, 'Aviso cancelado.'] as const,
    [confirmarTerm, 'Terminación confirmada.'] as const,
    [cancelarTerm, 'Solicitud cancelada.'] as const,
    [cancelarProgramado, null] as const,
  ].map(([accion, exito], indice) => (
    <View key={indice} style={estilos.grupo}>
      <MensajeAccion
        fase={accion.fase}
        error={accion.error}
        onVerificar={() => void accion.verificar()}
        recargable={accion.recargable}
        onRecargar={() => void accion.recargar()}
      />
      {exito && accion.fase === 'exito' ? <Aviso tono="exito" mensaje={exito} /> : null}
    </View>
  ));

  const cambios = filas.filter((f) => !f.legal);
  const legales = filas.filter((f) => f.legal);
  const puedeConfirmarTerm = solicitada && t?.puede_confirmar === true;
  const hayLegal = legales.length > 0 || puedeConfirmarTerm || a.cancelarProgramado;
  if (cambios.length === 0 && !hayLegal) return <>{mensajes}</>;
  return (
    <View style={estilos.seccion}>
      {cambios.length > 0 ? (
        <View testID="cambiar-contrato">
          <EtiquetaGrupo>Cambiar el contrato</EtiquetaGrupo>
          {cambios.map((f) => (
            <FilaAccionContrato
              key={f.clave}
              titulo={f.titulo}
              explicacion={f.explicacion}
              navega={f.navega === true}
              onPress={f.onPress}
            />
          ))}
        </View>
      ) : null}
      {hayLegal ? (
        <View testID="accion-legal" style={estilos.legal}>
          <EtiquetaGrupo color={v2.colores.ladrilloTexto}>Acción con efecto legal</EtiquetaGrupo>
          {legales.map((f) => (
            <FilaAccionContrato
              key={f.clave}
              tono="legal"
              titulo={f.titulo}
              explicacion={f.explicacion}
              navega={f.navega === true}
              onPress={f.onPress}
            />
          ))}
          {puedeConfirmarTerm ? (
            <AccionLegalMantener
              explicacion={`La otra parte pidió terminar. ${textoConfirmarTerminacion(t?.fecha_efectiva)}`}
              titulo="Mantén para confirmar la terminación"
              accessibilityLabel="Mantén presionado para confirmar la terminación"
              fase={confirmarTerm.fase}
              onConfirmar={() => {
                if (ocupado(confirmarTerm.fase)) return;
                void confirmarTerm.iniciar(() => confirmarTerminacion(contrato.id));
              }}
              testID="mantener-confirmar-terminacion"
            />
          ) : null}
          {a.cancelarProgramado ? (
            <AccionLegalMantener
              explicacion={TEXTO_CANCELAR_PROGRAMADO}
              titulo="Mantén para cancelar el contrato"
              accessibilityLabel="Mantén presionado para cancelar el contrato programado"
              fase={cancelarProgramado.fase}
              onConfirmar={() => {
                if (ocupado(cancelarProgramado.fase)) return;
                void cancelarProgramado.iniciar(() => cancelarProgramadoApi(contrato.id));
              }}
              testID="mantener-cancelar-programado"
            />
          ) : null}
        </View>
      ) : null}
      {mensajes}
    </View>
  );
}

const estilos = StyleSheet.create({
  seccion: { gap: 22 },
  grupo: { gap: 8 },
  legal: { gap: 4 },
});

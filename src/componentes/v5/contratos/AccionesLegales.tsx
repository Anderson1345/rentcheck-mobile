// Las acciones con efecto legal que pueden hacer las dos partes: dar el aviso de no renovación y pedir o
// confirmar la terminación. El formulario, la consecuencia y el texto obligatorio son los mismos para los dos
// roles; cada pantalla pone su acción (useAccionContrato con su fuente) y qué se envía.
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { ResumenTerminacionContrato } from '../../../api/contratos';
import {
  ADVERTENCIA_TERMINACION,
  textoConfirmarTerminacion,
  textoResumenSolicitud,
} from '../../../contratos/acciones';
import type { FaseAccion } from '../../../contratos/useAccionContrato';
import { formatearFechaLarga, hoyBogota } from '../../../utilidades/fechas';
import { CampoTexto } from '../../CampoTexto';
import { MensajeAccion, ResumenCambio } from '../../contratos/AccionesContrato';
import { SelectorFecha } from '../../contratos/SelectorFecha';
import { Ayuda } from '../formulario/Controles';
import {
  Consecuencia,
  MesaDecision,
  type PropsPapelContrato,
  TextoObligatorio,
} from './MesaDecision';
import { PieDecision } from './PieDecision';

const MAXIMO_MOTIVO = 1000;
const CEJA = 'Tiene efecto legal';
const PARTE = { ARRENDADOR: 'El arrendador', INQUILINO: 'El inquilino' } as const;

/** Lo que estas pantallas necesitan de useAccionContrato. */
export interface AccionLegal {
  fase: FaseAccion;
  error: string | null;
  recargable: boolean;
  verificar: () => unknown;
  recargar: () => unknown;
}

const ocupada = (accion: AccionLegal) =>
  accion.fase === 'enviando' || accion.fase === 'verificando';

function Mensaje({ accion }: { accion: AccionLegal }) {
  return (
    <MensajeAccion
      fase={accion.fase}
      error={accion.error}
      onVerificar={() => void accion.verificar()}
      recargable={accion.recargable}
      onRecargar={() => void accion.recargar()}
    />
  );
}

/** El motivo es dato del contrato: solo vive en la pantalla, nunca se registra. */
function CampoMotivo({
  etiqueta,
  valor,
  onCambio,
  error,
}: {
  etiqueta: string;
  valor: string;
  onCambio: (texto: string) => void;
  error?: string;
}) {
  return (
    <View style={estilos.grupo}>
      <CampoTexto
        etiqueta={etiqueta}
        valor={valor}
        onCambio={onCambio}
        error={error}
        keyboardType="default"
        autoCapitalize="sentences"
        maxLength={MAXIMO_MOTIVO}
        returnKeyType="done"
      />
      <Ayuda>{`${valor.length} / ${MAXIMO_MOTIVO}`}</Ayuda>
    </View>
  );
}

/** Aviso de no renovación, con motivo opcional. */
export function DarAviso({
  accion,
  onEnviar,
  ...papel
}: PropsPapelContrato & { accion: AccionLegal; onEnviar: (motivo: string) => void }) {
  const [motivo, setMotivo] = useState('');
  const [marcada, setMarcada] = useState(false);
  return (
    <MesaDecision
      {...papel}
      ceja={CEJA}
      titulo="Aviso de no renovación"
      pie={
        accion.fase === 'incierto' ? null : (
          <PieDecision
            titulo="Dar aviso"
            variante="ladrillo"
            marcada={marcada}
            onMarcar={setMarcada}
            enviando={ocupada(accion)}
            onConfirmar={() => {
              if (marcada) onEnviar(motivo);
            }}
          />
        )
      }
    >
      <ResumenCambio
        filas={[
          { etiqueta: 'Fecha de fin', valor: formatearFechaLarga(papel.contrato.fecha_fin) },
          { etiqueta: 'Al llegar esa fecha', valor: 'el contrato vence y no se prorroga' },
        ]}
      />
      <CampoMotivo etiqueta="Motivo (opcional)" valor={motivo} onCambio={setMotivo} />
      <Consecuencia>
        Al llegar la fecha de fin, el contrato vencerá y no se prorrogará.
      </Consecuencia>
      <TextoObligatorio>
        Sin aviso, el contrato se prorroga automáticamente por el mismo término.
      </TextoObligatorio>
      <Mensaje accion={accion} />
    </MesaDecision>
  );
}

/** Terminación por mutuo acuerdo: es una SOLICITUD, la otra parte la confirma. */
export function SolicitarTerminacion({
  accion,
  onEnviar,
  ...papel
}: PropsPapelContrato & {
  accion: AccionLegal;
  /** El motivo ya recortado y la fecha elegida ("2026-10-31"). */
  onEnviar: (motivo: string, fecha: string) => void;
}) {
  const hoy = useMemo(() => hoyBogota(), []);
  const [motivo, setMotivo] = useState('');
  const [fecha, setFecha] = useState(hoy);
  const [errorMotivo, setErrorMotivo] = useState<string | null>(null);
  const [marcada, setMarcada] = useState(false);

  function enviar() {
    if (!marcada) return;
    const texto = motivo.trim();
    if (texto === '') {
      setErrorMotivo('Escribe el motivo de la terminación.');
      return;
    }
    setErrorMotivo(null);
    onEnviar(texto, fecha);
  }

  return (
    <MesaDecision
      {...papel}
      ceja={CEJA}
      titulo="Solicitar terminación anticipada"
      pie={
        accion.fase === 'incierto' ? null : (
          <PieDecision
            titulo="Solicitar terminación"
            variante="ladrillo"
            marcada={marcada}
            onMarcar={setMarcada}
            enviando={ocupada(accion)}
            onConfirmar={enviar}
          />
        )
      }
    >
      <ResumenCambio
        filas={[
          { etiqueta: 'Fecha de fin actual', valor: formatearFechaLarga(papel.contrato.fecha_fin) },
          { etiqueta: 'Fecha efectiva', valor: formatearFechaLarga(fecha) },
          { etiqueta: 'Después', valor: 'la otra parte debe confirmarla' },
        ]}
      />
      <CampoMotivo
        etiqueta="Motivo"
        valor={motivo}
        onCambio={setMotivo}
        error={errorMotivo ?? undefined}
      />
      <SelectorFecha
        etiqueta="Fecha efectiva"
        valor={fecha}
        hoy={hoy}
        onCambio={(nueva) => {
          // Cambió lo que se acepta: hay que volver a marcar.
          setMarcada(false);
          setFecha(nueva);
        }}
      />
      <Consecuencia testID="resumen-solicitud">
        {textoResumenSolicitud(fecha, motivo.trim() || '…')}
      </Consecuencia>
      <TextoObligatorio>{ADVERTENCIA_TERMINACION}</TextoObligatorio>
      <Mensaje accion={accion} />
    </MesaDecision>
  );
}

/** Confirmar la terminación que pidió la otra parte: es irreversible. */
export function ConfirmarTerminacion({
  terminacion: t,
  accion,
  onConfirmar,
  ...papel
}: PropsPapelContrato & {
  terminacion: ResumenTerminacionContrato | undefined;
  accion: AccionLegal;
  onConfirmar: () => void;
}) {
  const [marcada, setMarcada] = useState(false);
  return (
    <MesaDecision
      {...papel}
      ceja={CEJA}
      titulo="Confirmar la terminación"
      pie={
        accion.fase === 'incierto' ? null : (
          <PieDecision
            titulo="Confirmar terminación"
            variante="ladrillo"
            marcada={marcada}
            onMarcar={setMarcada}
            enviando={ocupada(accion)}
            onConfirmar={() => {
              if (marcada) onConfirmar();
            }}
          />
        )
      }
    >
      {t ? (
        <ResumenCambio
          titulo="Lo que se pidió"
          filas={[
            {
              etiqueta: 'La pidió',
              valor: t.solicitada_por ? PARTE[t.solicitada_por] : 'una de las partes',
            },
            ...(t.motivo ? [{ etiqueta: 'Motivo', valor: t.motivo }] : []),
            ...(t.fecha_efectiva
              ? [{ etiqueta: 'Fecha efectiva', valor: formatearFechaLarga(t.fecha_efectiva) }]
              : []),
          ]}
        />
      ) : null}
      <Consecuencia>
        {`La otra parte pidió terminar. ${textoConfirmarTerminacion(t?.fecha_efectiva)}`}
      </Consecuencia>
      <TextoObligatorio>{ADVERTENCIA_TERMINACION}</TextoObligatorio>
      <Mensaje accion={accion} />
    </MesaDecision>
  );
}

/** «Terminación confirmada · efectiva el 31 de enero de 2027», con la fecha que da el servidor. */
export function textoConfirmada(
  ...fuentes: ({ terminacion_anticipada?: ResumenTerminacionContrato } | null | undefined)[]
): string {
  const fecha = fuentes.find((f) => f?.terminacion_anticipada)?.terminacion_anticipada
    ?.fecha_efectiva;
  return fecha
    ? `Terminación confirmada · efectiva el ${formatearFechaLarga(fecha)}`
    : 'Terminación confirmada';
}

const estilos = StyleSheet.create({
  grupo: { gap: 6 },
});

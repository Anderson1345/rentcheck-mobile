import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { confirmarTerminacion, type ContratoDetalle, solicitarTerminacion } from '@/api/contratos';
import { CampoTexto } from '@/componentes/CampoTexto';
import {
  AccionNoDisponible,
  MensajeAccion,
  ResumenCambio,
} from '@/componentes/contratos/AccionesContrato';
import { SelectorFecha } from '@/componentes/contratos/PasoFechas';
import { Texto } from '@/componentes/Texto';
import {
  CargaDecision,
  Consecuencia,
  MesaDecision,
  TextoObligatorio,
} from '@/componentes/v5/contratos/MesaDecision';
import { PieDecision } from '@/componentes/v5/contratos/PieDecision';
import { LineaResultado, ResultadoAccion } from '@/componentes/v5/contratos/ResultadoAccion';
import {
  ADVERTENCIA_TERMINACION,
  puedeSolicitarTerminacion,
  textoConfirmarTerminacion,
  textoResumenSolicitud,
} from '@/contratos/acciones';
import { opcionesContrato } from '@/contratos/opcionesV5';
import { useAccionContrato } from '@/contratos/useAccionContrato';
import { colores, espaciado } from '@/tema';
import { formatearFechaLarga, hoyBogota } from '@/utilidades/fechas';

const MAXIMO_MOTIVO = 1000;
const PARTE = { ARRENDADOR: 'El arrendador', INQUILINO: 'El inquilino' } as const;

// Terminación anticipada (v5, mesa de decisión). Con el contrato ACTIVO y sin solicitud se pide la
// terminación (puedeSolicitarTerminacion): es una SOLICITUD, la otra parte la confirma. Si la pidió la otra
// parte y el servidor lo permite (puede_confirmar), esta misma pantalla la confirma.
export default function TerminacionAnticipada() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const solicitud = useAccionContrato(id, 'solicitarTerminacion');
  const confirmacion = useAccionContrato<Awaited<ReturnType<typeof confirmarTerminacion>>>(
    id,
    'confirmarTerminacion',
  );
  const hoy = useMemo(() => hoyBogota(), []);
  // El motivo es dato del contrato: solo vive aquí, nunca se registra.
  const [motivo, setMotivo] = useState('');
  const [fecha, setFecha] = useState(hoy);
  const [errorMotivo, setErrorMotivo] = useState<string | null>(null);
  const [marcada, setMarcada] = useState(false);

  return (
    <CargaDecision id={id}>
      {(contrato) => {
        if (solicitud.fase === 'exito') {
          return (
            <ResultadoAccion titulo="Solicitud enviada">
              <LineaResultado>
                {`${contrato.inquilino.nombre} debe confirmarla. Hasta entonces el contrato sigue igual.`}
              </LineaResultado>
            </ResultadoAccion>
          );
        }
        if (confirmacion.fase === 'exito') {
          return (
            <ResultadoAccion sello titulo={textoConfirmada(confirmacion, contrato)} />
          );
        }

        // Una vez intentada, la confirmación se queda a la vista aunque el detalle cambie: hay que leer
        // el error del servidor.
        const porConfirmar =
          confirmacion.fase !== 'inactivo' ||
          confirmacion.error !== null ||
          opcionesContrato(contrato).some((o) => o.clave === 'confirmarTerminacion');
        if (porConfirmar && solicitud.fase === 'inactivo') return confirmar(contrato);

        // Antes de actuar, la pantalla solo se ofrece cuando el detalle la ofrecería.
        if (solicitud.fase === 'inactivo' && !puedeSolicitarTerminacion(contrato)) {
          return <AccionNoDisponible />;
        }
        return solicitar(contrato);
      }}
    </CargaDecision>
  );

  function confirmar(contrato: ContratoDetalle) {
    const t = contrato.terminacion_anticipada;
    const ocupado = confirmacion.fase === 'enviando' || confirmacion.fase === 'verificando';
    return (
      <MesaDecision
        contrato={contrato}
        ceja="Tiene efecto legal"
        titulo="Confirmar la terminación"
        pie={
          confirmacion.fase === 'incierto' ? null : (
            <PieDecision
              titulo="Confirmar terminación"
              variante="ladrillo"
              marcada={marcada}
              onMarcar={setMarcada}
              enviando={ocupado}
              onConfirmar={() => {
                if (!marcada) return;
                void confirmacion.iniciar(() => confirmarTerminacion(id));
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
        <MensajeAccion
          fase={confirmacion.fase}
          error={confirmacion.error}
          onVerificar={() => void confirmacion.verificar()}
          recargable={confirmacion.recargable}
          onRecargar={() => void confirmacion.recargar()}
        />
      </MesaDecision>
    );
  }

  function solicitar(contrato: ContratoDetalle) {
    const ocupado = solicitud.fase === 'enviando' || solicitud.fase === 'verificando';
    function enviar() {
      if (!marcada) return;
      const texto = motivo.trim();
      if (texto === '') {
        setErrorMotivo('Escribe el motivo de la terminación.');
        return;
      }
      setErrorMotivo(null);
      void solicitud.iniciar(() => solicitarTerminacion(id, texto, fecha));
    }
    return (
      <MesaDecision
        contrato={contrato}
        ceja="Tiene efecto legal"
        titulo="Solicitar terminación anticipada"
        pie={
          solicitud.fase === 'incierto' ? null : (
            <PieDecision
              titulo="Solicitar terminación"
              variante="ladrillo"
              marcada={marcada}
              onMarcar={setMarcada}
              enviando={ocupado}
              onConfirmar={enviar}
            />
          )
        }
      >
        <ResumenCambio
          filas={[
            { etiqueta: 'Fecha de fin actual', valor: formatearFechaLarga(contrato.fecha_fin) },
            { etiqueta: 'Fecha efectiva', valor: formatearFechaLarga(fecha) },
            { etiqueta: 'Después', valor: 'la otra parte debe confirmarla' },
          ]}
        />
        <View style={estilos.grupo}>
          <CampoTexto
            etiqueta="Motivo"
            valor={motivo}
            onCambio={setMotivo}
            error={errorMotivo ?? undefined}
            keyboardType="default"
            autoCapitalize="sentences"
            maxLength={MAXIMO_MOTIVO}
            returnKeyType="done"
          />
          <Texto variante="secundario" color={colores.textoSecundario}>
            {`${motivo.length} / ${MAXIMO_MOTIVO}`}
          </Texto>
        </View>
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
        <MensajeAccion
          fase={solicitud.fase}
          error={solicitud.error}
          onVerificar={() => void solicitud.verificar()}
          recargable={solicitud.recargable}
          onRecargar={() => void solicitud.recargar()}
        />
      </MesaDecision>
    );
  }
}

/** «Terminación confirmada · efectiva el 31 de enero de 2027», con la fecha que responde el servidor. */
function textoConfirmada(
  confirmacion: { resultado: unknown; despues: ContratoDetalle | null },
  contrato: ContratoDetalle,
): string {
  const respuesta = confirmacion.resultado as Partial<ContratoDetalle> | null;
  const fecha = (
    respuesta?.terminacion_anticipada ??
    confirmacion.despues?.terminacion_anticipada ??
    contrato.terminacion_anticipada
  )?.fecha_efectiva;
  return fecha
    ? `Terminación confirmada · efectiva el ${formatearFechaLarga(fecha)}`
    : 'Terminación confirmada';
}

const estilos = StyleSheet.create({
  grupo: { gap: espaciado.xs },
});

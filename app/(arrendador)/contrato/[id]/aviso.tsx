import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { type ContratoDetalle, darAvisoNoRenovacion } from '@/api/contratos';
import { CampoTexto } from '@/componentes/CampoTexto';
import {
  AccionNoDisponible,
  MensajeAccion,
  ResumenCambio,
} from '@/componentes/contratos/AccionesContrato';
import { Texto } from '@/componentes/Texto';
import {
  CargaDecision,
  Consecuencia,
  MesaDecision,
  TextoObligatorio,
} from '@/componentes/v5/contratos/MesaDecision';
import { PieDecision } from '@/componentes/v5/contratos/PieDecision';
import { LineaResultado, ResultadoAccion } from '@/componentes/v5/contratos/ResultadoAccion';
import { accionesDisponibles } from '@/contratos/acciones';
import { useAccionContrato } from '@/contratos/useAccionContrato';
import { colores, espaciado } from '@/tema';
import { formatearFechaLarga } from '@/utilidades/fechas';

const MAXIMO_MOTIVO = 1000;

// Aviso de no renovación (v5, mesa de decisión): el contrato arriba, lo que pasa al llegar la fecha de fin,
// el motivo opcional y el pie fijo. Solo cuando el servidor lo permite (puede_dar), como en el detalle.
export default function AvisoNoRenovacion() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const accion = useAccionContrato(id, 'darAviso');
  // El motivo es dato del contrato: solo vive aquí, nunca se registra.
  const [motivo, setMotivo] = useState('');
  const [marcada, setMarcada] = useState(false);
  const ocupado = accion.fase === 'enviando' || accion.fase === 'verificando';

  return (
    <CargaDecision id={id}>
      {(contrato) => {
        if (accion.fase === 'exito') {
          const respuesta = accion.resultado as Partial<ContratoDetalle> | null;
          const dadoEn = (
            respuesta?.aviso_no_renovacion ?? accion.despues?.aviso_no_renovacion
          )?.dado_en;
          return (
            <ResultadoAccion sello titulo="Aviso de no renovación dado.">
              {dadoEn ? (
                <LineaResultado>{`Registrado el ${formatearFechaLarga(dadoEn)}.`}</LineaResultado>
              ) : null}
            </ResultadoAccion>
          );
        }

        // Antes de actuar, la pantalla solo se ofrece cuando el detalle la ofrecería.
        if (accion.fase === 'inactivo' && !accionesDisponibles(contrato).darAviso) {
          return <AccionNoDisponible />;
        }

        return (
          <MesaDecision
            contrato={contrato}
            ceja="Tiene efecto legal"
            titulo="Aviso de no renovación"
            pie={
              accion.fase === 'incierto' ? null : (
                <PieDecision
                  titulo="Dar aviso"
                  variante="ladrillo"
                  marcada={marcada}
                  onMarcar={setMarcada}
                  enviando={ocupado}
                  onConfirmar={() => {
                    if (!marcada) return;
                    void accion.iniciar(() => darAvisoNoRenovacion(id, motivo));
                  }}
                />
              )
            }
          >
            <ResumenCambio
              filas={[
                { etiqueta: 'Fecha de fin', valor: formatearFechaLarga(contrato.fecha_fin) },
                {
                  etiqueta: 'Al llegar esa fecha',
                  valor: 'el contrato vence y no se prorroga',
                },
              ]}
            />
            <View style={estilos.grupo}>
              <CampoTexto
                etiqueta="Motivo (opcional)"
                valor={motivo}
                onCambio={setMotivo}
                keyboardType="default"
                autoCapitalize="sentences"
                maxLength={MAXIMO_MOTIVO}
                returnKeyType="done"
              />
              <Texto variante="secundario" color={colores.textoSecundario}>
                {`${motivo.length} / ${MAXIMO_MOTIVO}`}
              </Texto>
            </View>
            <Consecuencia>
              Al llegar la fecha de fin, el contrato vencerá y no se prorrogará.
            </Consecuencia>
            <TextoObligatorio>
              Sin aviso, el contrato se prorroga automáticamente por el mismo término.
            </TextoObligatorio>
            <MensajeAccion
              fase={accion.fase}
              error={accion.error}
              onVerificar={() => void accion.verificar()}
              recargable={accion.recargable}
              onRecargar={() => void accion.recargar()}
            />
          </MesaDecision>
        );
      }}
    </CargaDecision>
  );
}

const estilos = StyleSheet.create({
  grupo: { gap: espaciado.xs },
});

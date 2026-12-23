import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { aplicarIncremento } from '@/api/contratos';
import { ErrorApi } from '@/api/cliente';
import { mensajeDeErrorAccion } from '@/api/errores';
import { Aviso } from '@/componentes/Aviso';
import { CampoTexto } from '@/componentes/CampoTexto';
import {
  AccionNoDisponible,
  MensajeAccion,
  ResumenCambio,
} from '@/componentes/contratos/AccionesContrato';
import { ControlSegmentado } from '@/componentes/ControlSegmentado';
import { Titular } from '@/componentes/v5/Titular';
import { Ayuda } from '@/componentes/v5/formulario/Controles';
import { CargaDecision, MesaDecision } from '@/componentes/v5/contratos/MesaDecision';
import { PieDecision } from '@/componentes/v5/contratos/PieDecision';
import { LineaResultado, ResultadoAccion } from '@/componentes/v5/contratos/ResultadoAccion';
import { HojaTope } from '@/componentes/v5/nuevo-contrato/Hojas';
import { useVistaPreviaIncremento } from '@/consultas/vistasPrevias';
import { accionesDisponibles, formatearPorcentaje, parsearPorcentaje } from '@/contratos/acciones';
import { numeroDe } from '@/contratos/detallesError';
import { esPlantillaVivienda } from '@/contratos/plantilla';
import { useAccionContrato } from '@/contratos/useAccionContrato';
import { RETRASO_VISTA_PREVIA_MS, useValorConRetraso } from '@/contratos/vistaPrevia';
import { espaciado } from '@/tema';
import { centavosAPesosTexto } from '@/utilidades/dinero';
import { formatearFechaLarga } from '@/utilidades/fechas';

const OPCIONES = [
  { valor: 'ipc', etiqueta: 'IPC del año anterior' },
  { valor: 'otro', etiqueta: 'Otro porcentaje' },
] as const;

/** Lo que dice la fila "Incremento" del resumen según lo elegido, mientras no hay vista previa. */
function textoIncremento(modo: 'ipc' | 'otro', texto: string): string {
  if (modo === 'ipc') return 'IPC del año anterior';
  if (texto.trim() === '') return 'Escribe el porcentaje';
  const resultado = parsearPorcentaje(texto);
  return 'error' in resultado
    ? 'Revisa el porcentaje'
    : `${formatearPorcentaje(resultado.valor)} %`;
}

// Incremento anual (v5, mesa de decisión; vista previa P1-A2): el contrato arriba, el resumen (canon
// actual, el incremento y el canon nuevo con la fecha desde la que rige, que calcula el servidor antes de
// confirmar), la opción y el porcentaje, los avisos de siempre y el pie fijo con la casilla. Mientras la
// vista previa carga, o si el servidor la rechaza, no se puede confirmar. Solo con el contrato ACTIVO, como
// en el detalle (accionesDisponibles). El POST no cambia.
export default function IncrementoContrato() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const accion = useAccionContrato<Awaited<ReturnType<typeof aplicarIncremento>>>(id, 'incremento');
  const [modo, setModo] = useState<'ipc' | 'otro'>('ipc');
  const [texto, setTexto] = useState('');
  const [errorLocal, setErrorLocal] = useState<string | null>(null);
  const [marcada, setMarcada] = useState(false);
  // El canon nuevo supera el tope legal: se muestra y se pide confirmar ese mismo porcentaje (D-23).
  const [tope, setTope] = useState<{
    canonCentavos: number;
    topeCentavos: number | null;
    porcentaje: number | undefined;
  } | null>(null);

  // Lo que se le pide al servidor: undefined = IPC; un número; null = lo escrito no se puede leer.
  let escrito: number | undefined | null = undefined;
  if (modo === 'otro') {
    const resultado = parsearPorcentaje(texto);
    escrito = 'error' in resultado ? null : resultado.valor;
  }
  const solicitado = useValorConRetraso(escrito, modo === 'otro' ? RETRASO_VISTA_PREVIA_MS : 0);
  const vista = useVistaPreviaIncremento(
    id,
    solicitado.valor ?? undefined,
    solicitado.valor !== null,
  );
  // Un valor ilegible no se pide ni se espera: el resumen solo dice qué corregir.
  const legible = escrito !== null;
  const calculando = legible && (solicitado.esperando || vista.isPending || vista.isFetching);
  const errorVista = legible && !calculando && vista.isError ? vista.error : null;
  const previa = legible && !calculando && !errorVista ? vista.data : undefined;

  const ocupado = accion.fase === 'enviando' || accion.fase === 'verificando';

  return (
    <CargaDecision id={id}>
      {(contrato) => {
        if (accion.fase === 'exito') {
          const incremento = accion.resultado?.incremento_ipc;
          const anterior = incremento?.canon_anterior_centavos ?? accion.antes?.canon_centavos;
          const nuevo = incremento?.canon_nuevo_centavos ?? accion.despues?.canon_centavos;
          const porcentaje = formatearPorcentaje(incremento?.porcentaje_ipc_aplicado);
          return (
            <ResultadoAccion sello titulo="Incremento aplicado">
              {anterior !== undefined && nuevo !== undefined ? (
                <LineaResultado>
                  {`${centavosAPesosTexto(anterior)} → ${centavosAPesosTexto(nuevo)}`}
                </LineaResultado>
              ) : null}
              {porcentaje ? (
                <LineaResultado>{`Porcentaje aplicado: ${porcentaje} %`}</LineaResultado>
              ) : null}
              <LineaResultado>
                Se generó un otrosí: lo verás en los documentos del contrato.
              </LineaResultado>
            </ResultadoAccion>
          );
        }

        // Antes de actuar, la pantalla solo se ofrece cuando el detalle la ofrecería.
        if (accion.fase === 'inactivo' && !accionesDisponibles(contrato).incremento) {
          return <AccionNoDisponible />;
        }

        const vivienda = esPlantillaVivienda(contrato.tipo_plantilla);
        // Un valor ilegible deja el botón activo: al tocarlo, el campo explica qué corregir.
        const sinVistaPrevia = legible && (calculando || errorVista !== null);

        function aplicar() {
          let porcentaje: number | undefined;
          if (modo === 'otro') {
            const resultado = parsearPorcentaje(texto);
            if ('error' in resultado) {
              setErrorLocal(resultado.error);
              return;
            }
            porcentaje = resultado.valor;
          }
          setErrorLocal(null);
          // Sin la vista previa de ESTE valor no se confirma.
          if (!previa || !marcada) return;
          enviar(porcentaje, previa.canon_nuevo_centavos);
        }

        function enviar(porcentaje: number | undefined, canonNuevo: number, confirmado = false) {
          void accion.iniciar(
            () => aplicarIncremento(id, porcentaje, confirmado),
            undefined,
            (falla) => {
              if (!(falla instanceof ErrorApi) || falla.codigo !== 'CANON_SUPERA_TOPE_LEGAL')
                return false;
              setTope({
                canonCentavos: numeroDe(falla.detalles, 'canon_centavos') ?? canonNuevo,
                topeCentavos: numeroDe(falla.detalles, 'tope_centavos'),
                porcentaje,
              });
              return true;
            },
          );
        }

        const filas = [
          { etiqueta: 'Canon actual', valor: centavosAPesosTexto(contrato.canon_centavos) },
          previa
            ? { etiqueta: 'Incremento', valor: `${formatearPorcentaje(previa.porcentaje)} %` }
            : { etiqueta: 'Incremento', valor: textoIncremento(modo, texto) },
          {
            etiqueta: 'Canon nuevo',
            valor: previa
              ? centavosAPesosTexto(previa.canon_nuevo_centavos)
              : calculando
                ? 'Calculando…'
                : errorVista
                  ? 'No disponible'
                  : 'Se calcula al elegir el porcentaje',
          },
          ...(previa
            ? [{ etiqueta: 'Rige desde', valor: formatearFechaLarga(previa.fecha_efectiva) }]
            : []),
        ];

        return (
          <MesaDecision
            contrato={contrato}
            ceja="Cambiar el contrato"
            titulo="Incremento anual"
            pie={
              accion.fase === 'incierto' ? null : (
                <PieDecision
                  titulo="Aplicar incremento"
                  variante="tinta"
                  marcada={marcada}
                  onMarcar={setMarcada}
                  enviando={ocupado}
                  bloqueado={sinVistaPrevia}
                  onConfirmar={aplicar}
                />
              )
            }
          >
            <ResumenCambio filas={filas} />
            {errorVista ? <Aviso mensaje={mensajeDeErrorAccion(errorVista)} /> : null}

            <View style={estilos.grupo}>
              <Titular nivel="seccion">Incremento</Titular>
              <ControlSegmentado
                opciones={OPCIONES}
                valor={modo}
                onCambio={(nuevo) => {
                  // Cambió lo que se acepta: hay que volver a marcar.
                  setMarcada(false);
                  setModo(nuevo);
                }}
              />
              {modo === 'ipc' ? (
                <Ayuda>IPC del año anterior (lo calcula el servidor)</Ayuda>
              ) : (
                <CampoTexto
                  etiqueta="Porcentaje"
                  valor={texto}
                  onCambio={(nuevo) => {
                    setMarcada(false);
                    setTexto(nuevo);
                  }}
                  error={errorLocal ?? undefined}
                  keyboardType="decimal-pad"
                  returnKeyType="done"
                  ayuda="Hasta 2 decimales, mayor que 0 y máximo 100."
                />
              )}
              {vivienda ? <Ayuda>No puede superar el IPC del año anterior.</Ayuda> : null}
              <Ayuda>Se genera un otrosí.</Ayuda>
            </View>

            <Aviso
              tono="advertencia"
              mensaje="Los períodos futuros que ya estén pagados por adelantado con el canon anterior quedarán debiendo la diferencia."
            />
            <MensajeAccion
              fase={accion.fase}
              error={accion.error}
              onVerificar={() => void accion.verificar()}
              recargable={accion.recargable}
              onRecargar={() => void accion.recargar()}
            />
            {tope ? (
              <HojaTope
                titulo="¿Aplicar este incremento?"
                confirmar="Aplicar con este canon"
                cambiar="Cambiar el porcentaje"
                canonCentavos={tope.canonCentavos}
                topeCentavos={tope.topeCentavos}
                onConfirmar={() => {
                  setTope(null);
                  enviar(tope.porcentaje, tope.canonCentavos, true);
                }}
                onCambiar={() => setTope(null)}
                onCerrar={() => setTope(null)}
              />
            ) : null}
          </MesaDecision>
        );
      }}
    </CargaDecision>
  );
}

const estilos = StyleSheet.create({
  grupo: { gap: espaciado.sm },
});

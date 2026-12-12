import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { prorrogar } from '@/api/contratos';
import { mensajeDeErrorAccion } from '@/api/errores';
import { Aviso } from '@/componentes/Aviso';
import { CampoTexto } from '@/componentes/CampoTexto';
import {
  AccionNoDisponible,
  MensajeAccion,
  OpcionesRadio,
  ResumenCambio,
} from '@/componentes/contratos/AccionesContrato';
import { EncabezadoSeccion } from '@/componentes/EncabezadoSeccion';
import { Texto } from '@/componentes/Texto';
import { CargaDecision, MesaDecision } from '@/componentes/v5/contratos/MesaDecision';
import { PieDecision } from '@/componentes/v5/contratos/PieDecision';
import { LineaResultado, ResultadoAccion } from '@/componentes/v5/contratos/ResultadoAccion';
import { useVistaPreviaProrroga } from '@/consultas/vistasPrevias';
import { accionesDisponibles, parsearMeses } from '@/contratos/acciones';
import { useAccionContrato } from '@/contratos/useAccionContrato';
import { RETRASO_VISTA_PREVIA_MS, useValorConRetraso } from '@/contratos/vistaPrevia';
import { colores, espaciado } from '@/tema';
import { formatearFechaLarga } from '@/utilidades/fechas';

const OPCIONES = [
  { valor: 'inicial', etiqueta: 'Mismo término inicial' },
  { valor: '6', etiqueta: '6 meses' },
  { valor: '12', etiqueta: '12 meses' },
  { valor: '24', etiqueta: '24 meses' },
  { valor: 'otro', etiqueta: 'Otro' },
] as const;

type Opcion = (typeof OPCIONES)[number]['valor'];

const textoMeses = (meses: number) => (meses === 1 ? '1 mes' : `${meses} meses`);

/** Lo que dice la fila "Prórroga" del resumen según lo elegido. */
function textoProrroga(opcion: Opcion, texto: string): string {
  if (opcion === 'inicial') return 'Mismo término inicial';
  if (opcion !== 'otro') return textoMeses(Number(opcion));
  if (texto.trim() === '') return 'Escribe los meses';
  const resultado = parsearMeses(texto);
  return 'error' in resultado ? 'Revisa los meses' : textoMeses(resultado.valor);
}

// Prórroga (v5, mesa de decisión; vista previa P1-A2): el contrato arriba, el resumen (fecha de fin actual,
// la duración y la nueva fecha de fin, que calcula el servidor antes de confirmar; el canon no cambia), las
// opciones y el pie fijo con la casilla. Al escribir los meses se vuelve a pedir la vista previa con un
// pequeño retraso; mientras carga, o si el servidor la rechaza, no se puede confirmar. Solo con el contrato
// ACTIVO, como en el detalle (accionesDisponibles). El POST no cambia.
export default function ProrrogaContrato() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const accion = useAccionContrato<Awaited<ReturnType<typeof prorrogar>>>(id, 'prorroga');
  const [opcion, setOpcion] = useState<Opcion>('inicial');
  const [texto, setTexto] = useState('');
  const [errorLocal, setErrorLocal] = useState<string | null>(null);
  const [marcada, setMarcada] = useState(false);
  const ocupado = accion.fase === 'enviando' || accion.fase === 'verificando';

  // Lo que se le pide al servidor: undefined = el término inicial; un número; null = lo escrito no se
  // puede leer.
  let escrito: number | undefined | null = undefined;
  if (opcion === 'otro') {
    const resultado = parsearMeses(texto);
    escrito = 'error' in resultado ? null : resultado.valor;
  } else if (opcion !== 'inicial') {
    escrito = Number(opcion);
  }
  const solicitado = useValorConRetraso(escrito, opcion === 'otro' ? RETRASO_VISTA_PREVIA_MS : 0);
  const vista = useVistaPreviaProrroga(
    id,
    solicitado.valor ?? undefined,
    solicitado.valor !== null,
  );
  // Un valor ilegible no se pide ni se espera: el resumen solo dice qué corregir.
  const legible = escrito !== null;
  const calculando = legible && (solicitado.esperando || vista.isPending || vista.isFetching);
  const errorVista = legible && !calculando && vista.isError ? vista.error : null;
  const previa = legible && !calculando && !errorVista ? vista.data : undefined;
  const sinVistaPrevia = legible && (calculando || errorVista !== null);

  return (
    <CargaDecision id={id}>
      {(contrato) => {
        if (accion.fase === 'exito') {
          const fin = accion.resultado?.prorroga.fecha_fin_nueva ?? accion.despues?.fecha_fin;
          return (
            <ResultadoAccion sello titulo="Contrato prorrogado">
              {fin ? (
                <LineaResultado>{`Nueva fecha de fin: ${formatearFechaLarga(fin)}`}</LineaResultado>
              ) : null}
              <LineaResultado>
                Se generó un otrosí: lo verás en los documentos del contrato.
              </LineaResultado>
            </ResultadoAccion>
          );
        }

        // Antes de actuar, la pantalla solo se ofrece cuando el detalle la ofrecería.
        if (accion.fase === 'inactivo' && !accionesDisponibles(contrato).prorroga) {
          return <AccionNoDisponible />;
        }

        function aplicar() {
          let meses: number | undefined;
          if (opcion === 'otro') {
            const resultado = parsearMeses(texto);
            if ('error' in resultado) {
              setErrorLocal(resultado.error);
              return;
            }
            meses = resultado.valor;
          } else if (opcion !== 'inicial') {
            meses = Number(opcion);
          }
          setErrorLocal(null);
          // Sin la vista previa de ESTE valor no se confirma.
          if (!previa || !marcada) return;
          void accion.iniciar(() => prorrogar(id, meses));
        }

        return (
          <MesaDecision
            contrato={contrato}
            ceja="Cambiar el contrato"
            titulo="Prórroga"
            pie={
              accion.fase === 'incierto' ? null : (
                <PieDecision
                  titulo="Prorrogar"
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
            <ResumenCambio
              filas={[
                { etiqueta: 'Fecha de fin actual', valor: formatearFechaLarga(contrato.fecha_fin) },
                {
                  etiqueta: 'Prórroga',
                  valor: previa ? textoMeses(previa.meses) : textoProrroga(opcion, texto),
                },
                {
                  etiqueta: 'Nueva fecha de fin',
                  valor: previa
                    ? formatearFechaLarga(previa.fecha_fin_nueva)
                    : calculando
                      ? 'Calculando…'
                      : errorVista
                        ? 'No disponible'
                        : 'Se calcula al elegir los meses',
                },
                { etiqueta: 'Canon', valor: 'no cambia' },
              ]}
            />
            {errorVista ? <Aviso mensaje={mensajeDeErrorAccion(errorVista)} /> : null}

            <View style={estilos.grupo}>
              <EncabezadoSeccion titulo="Duración" />
              <OpcionesRadio
                opciones={OPCIONES}
                valor={opcion}
                onCambio={(nueva) => {
                  // Cambió lo que se acepta: hay que volver a marcar.
                  setMarcada(false);
                  setOpcion(nueva);
                }}
              />
              {opcion === 'otro' ? (
                <CampoTexto
                  etiqueta="Meses"
                  valor={texto}
                  onCambio={(nuevo) => {
                    setMarcada(false);
                    setTexto(nuevo);
                  }}
                  error={errorLocal ?? undefined}
                  keyboardType="number-pad"
                  maxLength={2}
                  returnKeyType="done"
                  ayuda="De 1 a 60 meses."
                />
              ) : null}
              <Texto variante="secundario" color={colores.textoSecundario}>
                Se genera un otrosí; el canon no cambia.
              </Texto>
            </View>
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
  grupo: { gap: espaciado.sm },
});

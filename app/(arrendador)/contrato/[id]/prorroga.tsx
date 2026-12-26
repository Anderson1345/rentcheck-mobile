import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { esFallaDeConexion } from '@/api/cliente';
import { prorrogar } from '@/api/contratos';
import { mensajeDeErrorAccion } from '@/api/errores';
import { Aviso } from '@/componentes/Aviso';
import { CampoTexto } from '@/componentes/CampoTexto';
import {
  AccionNoDisponible,
  CargaContrato,
  MensajeAccion,
} from '@/componentes/contratos/AccionesContrato';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { CabeceraMomento } from '@/componentes/v6/Cabeceras';
import { AvisoSinConexion } from '@/componentes/v6/AvisoSinConexion';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { PieDecision } from '@/componentes/v6/contratos/PieDecision';
import { LineaResultado, ResultadoAccion } from '@/componentes/v6/contratos/ResultadoAccion';
import { AvisoV6, Pasos } from '@/componentes/v6/Listas';
import { Opciones } from '@/componentes/v6/Opciones';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { Seccion } from '@/componentes/v6/Textos';
import { useVistaPreviaProrroga } from '@/consultas/vistasPrevias';
import { accionesDisponibles, parsearMeses } from '@/contratos/acciones';
import { mesYAnio } from '@/contratos/presentacion';
import { useAccionContrato } from '@/contratos/useAccionContrato';
import { RETRASO_VISTA_PREVIA_MS, useValorConRetraso } from '@/contratos/vistaPrevia';
import { primerNombre } from '@/pagos/presentacion';
import { yaExistia } from '@/existente/reglas';
import { centavosAPesosTexto } from '@/utilidades/dinero';
import { formatearFechaLarga } from '@/utilidades/fechas';

const OPCIONES = [
  { clave: 'inicial', etiqueta: 'Lo mismo que al inicio' },
  { clave: '6', etiqueta: '6 meses' },
  { clave: '12', etiqueta: '12 meses' },
  { clave: '24', etiqueta: '24 meses' },
  { clave: 'otro', etiqueta: 'Otro' },
] as const;

type Opcion = (typeof OPCIONES)[number]['clave'];

const textoMeses = (meses: number) => (meses === 1 ? '1 mes' : `${meses} meses`);

// Alargar el contrato (v6, pantalla 46): hasta cuándo iría, que calcula el servidor antes de confirmar (el canon no
// cambia), las opciones y el pie fijo con la casilla. Al escribir los meses se vuelve a pedir la vista previa con un
// pequeño retraso; mientras carga, o si el servidor la rechaza, no se puede confirmar. Solo con el contrato ACTIVO,
// como en el detalle (accionesDisponibles). El POST no cambia.
export default function ProrrogaContrato() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const volver = useVolver('/contratos-arrendador');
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
    <CargaContrato id={id} titulo="Alargar el contrato">
      {(contrato) => {
        if (accion.fase === 'exito') {
          const fin = accion.resultado?.prorroga.fecha_fin_nueva ?? accion.despues?.fecha_fin;
          return (
            <ResultadoAccion dibujo="calendario_ok" titulo="El contrato quedó alargado">
              {fin ? (
                <LineaResultado>{`Ahora va hasta el ${formatearFechaLarga(fin)}.`}</LineaResultado>
              ) : null}
              <LineaResultado>
                {yaExistia(contrato)
                  ? 'Quedó anotado. Aquí no sale un otrosí: el contrato no es de RentCheck.'
                  : 'Se generó un otrosí: lo verás en los documentos del contrato.'}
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

        const nombre = primerNombre(contrato.inquilino.nombre);
        return (
          <Pantalla
            cabecera={
              <CabeceraMomento
                tema="cielo"
                titulo={
                  previa ? `Iría hasta ${mesYAnio(previa.fecha_fin_nueva)}` : 'Alargar el contrato'
                }
                bajada={`Hoy termina el ${formatearFechaLarga(contrato.fecha_fin)}`}
                dibujo="calendario"
                onVolver={volver}
              />
            }
            pie={
              accion.fase === 'incierto' ? undefined : (
                <PieDecision
                  titulo="Alargar el contrato"
                  detalle={`Con ${nombre}`}
                  marcada={marcada}
                  onMarcar={setMarcada}
                  enviando={ocupado}
                  bloqueado={sinVistaPrevia}
                  onConfirmar={aplicar}
                />
              )
            }
          >
            <AvisoSinConexion hayDatos />
            <Grupo>
              <Seccion>¿Cuánto tiempo más?</Seccion>
              <Opciones
                accessibilityLabel="¿Cuánto tiempo más?"
                opciones={OPCIONES}
                elegida={opcion}
                onElegir={(nueva) => {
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
              {esFallaDeConexion(errorVista) ? (
                <ErrorConReintento
                  que="hasta cuándo iría"
                  error={errorVista}
                  onReintentar={() => void vista.refetch()}
                />
              ) : errorVista ? (
                <Aviso mensaje={mensajeDeErrorAccion(errorVista)} />
              ) : null}
            </Grupo>

            <View testID="vista-previa">
              <Pasos
                sueltos
                pasos={[
                  {
                    dibujo: 'bandera',
                    cuando: 'Nueva fecha final',
                    que: previa
                      ? `El ${formatearFechaLarga(previa.fecha_fin_nueva)}`
                      : calculando
                        ? 'Calculando…'
                        : errorVista
                          ? 'No disponible'
                          : 'Escribe los meses',
                  },
                  ...(previa
                    ? [
                        {
                          dibujo: 'calendario',
                          cuando: 'Se alarga',
                          que: textoMeses(previa.meses),
                        } as const,
                      ]
                    : []),
                  {
                    dibujo: 'billetes',
                    cuando: 'Arriendo',
                    que: `${centavosAPesosTexto(contrato.canon_centavos)}, no cambia`,
                  },
                  { dibujo: 'contrato', cuando: 'Queda por escrito', que: yaExistia(contrato) ? 'En la historia, sin otrosí' : 'Se genera un otrosí' },
                ]}
              />
            </View>
            <AvisoV6 dibujo="reloj" texto="Se puede en los últimos 3 meses del contrato." />
            <MensajeAccion
              fase={accion.fase}
              error={accion.error}
              onVerificar={() => void accion.verificar()}
              recargable={accion.recargable}
              onRecargar={() => void accion.recargar()}
            />
          </Pantalla>
        );
      }}
    </CargaContrato>
  );
}

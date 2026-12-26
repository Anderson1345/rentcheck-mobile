import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { aplicarIncremento } from '@/api/contratos';
import { ErrorApi, esFallaDeConexion } from '@/api/cliente';
import { mensajeDeErrorAccion } from '@/api/errores';
import { Aviso } from '@/componentes/Aviso';
import { CampoTexto } from '@/componentes/CampoTexto';
import {
  AccionNoDisponible,
  CargaContrato,
  MensajeAccion,
} from '@/componentes/contratos/AccionesContrato';
import { HojaTope } from '@/componentes/v6/nuevo-contrato/Hojas';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { CabeceraCifra } from '@/componentes/v6/Cabeceras';
import { AvisoSinConexion } from '@/componentes/v6/AvisoSinConexion';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { PieDecision } from '@/componentes/v6/contratos/PieDecision';
import { LineaResultado, ResultadoAccion } from '@/componentes/v6/contratos/ResultadoAccion';
import { AvisoV6, Pasos } from '@/componentes/v6/Listas';
import { Opciones } from '@/componentes/v6/Opciones';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { Seccion } from '@/componentes/v6/Textos';
import { useVistaPreviaIncremento } from '@/consultas/vistasPrevias';
import { accionesDisponibles, formatearPorcentaje, parsearPorcentaje } from '@/contratos/acciones';
import { numeroDe } from '@/contratos/detallesError';
import { esPlantillaVivienda } from '@/contratos/plantilla';
import { useAccionContrato } from '@/contratos/useAccionContrato';
import { RETRASO_VISTA_PREVIA_MS, useValorConRetraso } from '@/contratos/vistaPrevia';
import { primerNombre } from '@/pagos/presentacion';
import { yaExistia } from '@/existente/reglas';
import { centavosAPesosTexto } from '@/utilidades/dinero';
import { formatearFechaLarga } from '@/utilidades/fechas';

// Subir el arriendo (v6, pantalla 45): cuánto pasaría a pagar, desde cuándo y cuánto es, que calcula el servidor
// antes de confirmar; la opción y el porcentaje, los avisos de siempre y el pie fijo con la casilla. Mientras la
// vista previa carga, o si el servidor la rechaza, no se puede confirmar. Solo con el contrato ACTIVO, como en el
// detalle (accionesDisponibles). El POST no cambia.
export default function IncrementoContrato() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const volver = useVolver('/contratos-arrendador');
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
    <CargaContrato id={id} titulo="Subir el arriendo">
      {(contrato) => {
        if (accion.fase === 'exito') {
          const incremento = accion.resultado?.incremento_ipc;
          const anterior = incremento?.canon_anterior_centavos ?? accion.antes?.canon_centavos;
          const nuevo = incremento?.canon_nuevo_centavos ?? accion.despues?.canon_centavos;
          const porcentaje = formatearPorcentaje(incremento?.porcentaje_ipc_aplicado);
          return (
            <ResultadoAccion dibujo="subir" titulo="Quedó la subida">
              {anterior !== undefined && nuevo !== undefined ? (
                <LineaResultado>
                  {`Pasa de ${centavosAPesosTexto(anterior)} a ${centavosAPesosTexto(nuevo)} al mes.`}
                </LineaResultado>
              ) : null}
              {porcentaje ? (
                <LineaResultado>{`Subió ${porcentaje} %.`}</LineaResultado>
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

        const nombre = primerNombre(contrato.inquilino.nombre);
        const hoyPaga = centavosAPesosTexto(contrato.canon_centavos);
        const mas = previa ? previa.canon_nuevo_centavos - contrato.canon_centavos : 0;
        return (
          <Pantalla
            cabecera={
              previa ? (
                <CabeceraCifra
                  frase={`${nombre} pasaría a pagar`}
                  cifra={centavosAPesosTexto(previa.canon_nuevo_centavos)}
                  explicacion={`Hoy paga ${hoyPaga}. Son ${centavosAPesosTexto(mas)} más.`}
                  onVolver={volver}
                />
              ) : (
                <CabeceraCifra
                  frase={`${nombre} paga hoy`}
                  cifra={hoyPaga}
                  explicacion={
                    calculando
                      ? 'Calculando cuánto pagaría…'
                      : errorVista
                        ? 'No pudimos calcular cuánto pagaría.'
                        : 'Escribe un porcentaje para ver cuánto pagaría.'
                  }
                  onVolver={volver}
                />
              )
            }
            pie={
              accion.fase === 'incierto' ? undefined : (
                <PieDecision
                  titulo="Subir el arriendo"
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
              <Seccion>¿Cuánto quieres subir?</Seccion>
              <Opciones
                accessibilityLabel="¿Cuánto quieres subir?"
                opciones={[
                  {
                    clave: 'ipc',
                    etiqueta: 'IPC del año anterior',
                    detalle: vivienda ? 'El máximo' : 'Lo que subieron los precios',
                  },
                  {
                    clave: 'otro',
                    etiqueta: 'Otro porcentaje',
                    detalle: vivienda ? 'Menos que eso' : 'Lo escribes tú',
                  },
                ]}
                elegida={modo}
                onElegir={(nuevo) => {
                  // Cambió lo que se acepta: hay que volver a marcar.
                  setMarcada(false);
                  setModo(nuevo);
                }}
              />
              {modo === 'otro' ? (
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
              ) : null}
              {esFallaDeConexion(errorVista) ? (
                <ErrorConReintento
                  que="cuánto pagaría"
                  error={errorVista}
                  onReintentar={() => void vista.refetch()}
                />
              ) : errorVista ? (
                <Aviso mensaje={mensajeDeErrorAccion(errorVista)} />
              ) : null}
            </Grupo>

            {previa ? (
              <View testID="vista-previa">
                <Pasos
                  sueltos
                  pasos={[
                    {
                      dibujo: 'subir',
                      cuando: 'Sube',
                      que: `${formatearPorcentaje(previa.porcentaje)} %`,
                    },
                    {
                      dibujo: 'calendario',
                      cuando: 'Empieza',
                      que: `El ${formatearFechaLarga(previa.fecha_efectiva)}`,
                    },
                    {
                      dibujo: 'contrato',
                      cuando: 'Queda por escrito',
                      que: yaExistia(contrato) ? 'En la historia, sin otrosí' : 'Se genera un otrosí',
                    },
                  ]}
                />
              </View>
            ) : null}
            {vivienda ? (
              <AvisoV6
                dibujo="escudo"
                texto="En vivienda no puede subir más que el IPC del año anterior. La app lo calcula."
              />
            ) : null}
            <Aviso
              tono="advertencia"
              mensaje="Si ya pagó por adelantado meses que vienen, esos quedarán debiendo la diferencia."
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
          </Pantalla>
        );
      }}
    </CargaContrato>
  );
}

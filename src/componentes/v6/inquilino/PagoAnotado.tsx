// «¿Le diste esto a Rodrigo?» (v6, pantalla 146): un pago que anotó quien arrienda y al que falta decir si está bien.
// Responder no cambia la cuenta; decir que no fue así deja las dos versiones.
import { useState } from 'react';

import { type PagoRespuesta, responderPago } from '../../../api/pagos';
import { useActualizarMiPago } from '../../../consultas/pagos';
import { useEnvio } from '../../../consultas/useEnvio';
import { comoSePago } from '../../../pagos/desacuerdo';
import { esEfectivo, esSaldoAnterior, queCubre, textoMedio } from '../../../pagos/situacion';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { Aviso } from '../../Aviso';
import { Boton } from '../Boton';
import { CabeceraCifra } from '../Cabeceras';
import { LineaResultado, ResultadoAccion } from '../contratos/ResultadoAccion';
import { AvisoV6, Fila, Pasos } from '../Listas';
import { Grupo, Pantalla } from '../Pantalla';
import { Seccion } from '../Textos';
import { nombreDelMes, nombreOArrendador } from './formato';
import { HojaContar } from './HojaContar';

interface Props {
  pago: PagoRespuesta;
  nombre: string | null;
  onVolver: () => void;
  onVerRecibo: () => void;
  onInicio: () => void;
  /** Dijo que está bien: la pantalla se queda aquí aunque el pago ya no espere respuesta. */
  onConfirmado: () => void;
  refrescando: boolean;
  onRefrescar: () => void;
}

export function PagoAnotado({
  pago,
  nombre,
  onVolver,
  onVerRecibo,
  onInicio,
  onConfirmado,
  refrescando,
  onRefrescar,
}: Props) {
  const envio = useEnvio('inquilino');
  const actualizar = useActualizarMiPago(pago.contrato_id);
  const [contando, setContando] = useState(false);
  const [confirmado, setConfirmado] = useState(false);
  const quien = nombreOArrendador(nombre);
  const efectivo = esEfectivo(pago);
  const medio = textoMedio(pago.medio);

  if (confirmado) {
    return (
      <ResultadoAccion
        dibujo="recibo"
        titulo="Listo, quedó confirmado"
        acciones={
          <>
            <Boton titulo="Volver al inicio" onPress={onInicio} />
            <Boton variante="secundario" titulo="Ver el recibo" onPress={onVerRecibo} />
          </>
        }
      >
        <LineaResultado>
          {`Dijiste que está bien el pago de ${centavosAPesosTexto(pago.monto_centavos)}. ${nombre ?? 'Tu arrendador'} lo ve en su cuenta.`}
        </LineaResultado>
      </ResultadoAccion>
    );
  }

  return (
    <>
      <Pantalla
        testID="pago-anotado"
        refrescando={refrescando}
        onRefrescar={onRefrescar}
        cabecera={
          <CabeceraCifra
            onVolver={onVolver}
            frase={efectivo ? `¿Le diste esto a ${quien}?` : `¿Le pagaste esto a ${quien}?`}
            cifra={centavosAPesosTexto(pago.monto_centavos)}
            explicacion={`Anotó que pagaste ${[queCubre(pago), comoSePago(pago)].filter(Boolean).join(' ')}`}
          />
        }
        pie={
          <>
            {envio.error && !contando ? <Aviso mensaje={envio.error} /> : null}
            <Boton
              testID="esta-bien"
              titulo="Está bien"
              icono="visto"
              cargando={envio.enviando && !contando}
              tituloCargando="Enviando…"
              onPress={() =>
                void envio.enviar(() => responderPago(pago.id, { respuesta: 'CONFIRMO' }), {
                  alExito: (respuesta) => {
                    setConfirmado(true);
                    onConfirmado();
                    actualizar(respuesta);
                  },
                })
              }
            />
            <Boton
              testID="no-fue-asi"
              variante="secundario"
              titulo="No fue así"
              icono="cerrar"
              deshabilitado={envio.enviando}
              onPress={() => {
                envio.setError(null);
                setContando(true);
              }}
            />
          </>
        }
      >
        <AvisoV6
          dibujo="recibo"
          titulo="Tu recibo ya está listo"
          texto="Si algo no está bien, dilo ahora. Queda con la fecha de hoy."
        />
        <Grupo>
          <Seccion>Lo que anotó</Seccion>
          <Pasos
            sueltos
            pasos={[
              esSaldoAnterior(pago)
                ? { dibujo: 'calendario', cuando: 'Qué cubre', que: 'Lo que debías de antes' }
                : {
                    dibujo: 'calendario',
                    cuando: 'Mes',
                    que: `${nombreDelMes(pago.periodo)} de ${pago.periodo.slice(0, 4)}`,
                  },
              { dibujo: 'reloj', cuando: 'Cuándo', que: formatearFechaLarga(pago.fecha_reportada) },
              ...(medio ? [{ dibujo: 'billetes' as const, cuando: 'Cómo', que: medio }] : []),
              ...(efectivo
                ? [
                    {
                      dibujo: 'cedula' as const,
                      cuando: 'Quién entregó',
                      que: pago.entregado_por ?? 'Tú',
                    },
                  ]
                : []),
              ...(efectivo && pago.recibido_por
                ? [{ dibujo: 'cedula' as const, cuando: 'Quién recibió', que: pago.recibido_por }]
                : []),
            ]}
          />
        </Grupo>
        <Fila dibujo="recibosolo" titulo="Ver el recibo" detalle="Se puede guardar" onPress={onVerRecibo} />
      </Pantalla>
      <HojaNoFueAsi
        pago={pago}
        quien={quien}
        visible={contando}
        envio={envio}
        onCerrar={() => setContando(false)}
      />
    </>
  );
}

/** «No fue así»: abre las dos versiones. También corrige lo que se respondió desde un enlace. */
export function HojaNoFueAsi({
  pago,
  quien,
  visible,
  envio,
  onCerrar,
}: {
  pago: PagoRespuesta;
  quien: string;
  visible: boolean;
  envio: ReturnType<typeof useEnvio>;
  onCerrar: () => void;
}) {
  const actualizar = useActualizarMiPago(pago.contrato_id);
  return (
    <HojaContar
      visible={visible}
      titulo="¿No fue así?"
      explicacion={`Quedan las dos versiones: la tuya y la de ${quien}. El pago sigue contando mientras lo aclaran.`}
      boton="Decir que no fue así"
      enviando={envio.enviando}
      error={envio.error}
      onCerrar={onCerrar}
      onEnviar={(texto) =>
        void envio.enviar(
          () =>
            responderPago(pago.id, {
              respuesta: 'NO_FUE_ASI',
              ...(texto.trim() ? { texto: texto.trim() } : {}),
            }),
          {
            alExito: (respuesta) => {
              onCerrar();
              actualizar(respuesta);
            },
          },
        )
      }
    />
  );
}

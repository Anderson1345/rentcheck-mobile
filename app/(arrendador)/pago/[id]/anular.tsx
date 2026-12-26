import { useLocalSearchParams, useRouter } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { View } from 'react-native';

import { ErrorApi } from '@/api/cliente';
import { anularPago, type MotivoAnulacionPago, type PagoRespuesta } from '@/api/pagos';
import { Aviso } from '@/componentes/Aviso';
import { CampoTexto } from '@/componentes/CampoTexto';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { PieDecision } from '@/componentes/v6/contratos/PieDecision';
import { LineaResultado, ResultadoAccion } from '@/componentes/v6/contratos/ResultadoAccion';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { Pasos } from '@/componentes/v6/Listas';
import { OpcionConCirculo } from '@/componentes/v6/Opciones';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { Seccion } from '@/componentes/v6/Textos';
import { usePago } from '@/consultas/pagos';
import { useEnvio } from '@/consultas/useEnvio';
import {
  MAXIMO_MENSAJE_ANULACION,
  MOTIVOS_ANULACION,
  validarAnulacion,
} from '@/pagos/anulacion';
import { primerNombre } from '@/pagos/presentacion';
import {
  deLoQueCubre,
  esSaldoAnterior,
  tituloDeLoQueCubre,
} from '@/pagos/situacion';
import { centavosAPesosTexto } from '@/utilidades/dinero';

const TITULO = '¿Por qué lo anulas?';

// Anular un pago aprobado (v6, pantalla 141). No se borra nada: el recibo queda «Anulado» y el mes vuelve a su cuenta.
export default function AnularPago() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const volver = useVolver('/pagos-arrendador');
  const consulta = usePago(id);
  const [anulado, setAnulado] = useState<PagoRespuesta | null>(null);
  const { data: pago } = consulta;

  if (anulado) return <Anulado pago={anulado} />;
  const marco = (contenido: ReactNode) => (
    <Pantalla cabecera={<CabeceraTitulo titulo={TITULO} onVolver={volver} />}>{contenido}</Pantalla>
  );
  if (pago === undefined) {
    const noExiste = consulta.error instanceof ErrorApi && consulta.error.status === 404;
    return marco(
      noExiste ? (
        <EstadoVacio
          dibujo="recibosolo"
          titulo="Pago no encontrado"
          detalle="Este pago no existe o no tienes acceso a él."
        />
      ) : consulta.isPending ? (
        <Esqueleto filas={4} />
      ) : (
        <ErrorConReintento que="el pago" error={consulta.error} onReintentar={() => void consulta.refetch()} />
      ),
    );
  }
  if (pago.estado !== 'APROBADO') {
    return marco(
      <EstadoVacio
        dibujo="recibosolo"
        titulo={pago.estado === 'ANULADO' ? 'Este pago ya está anulado' : 'Este pago no está aprobado'}
        detalle="Solo se anula un pago aprobado."
        accion={{ titulo: 'Ver el pago', onPress: volver }}
      />,
    );
  }
  return <Formulario pago={pago} onVolver={volver} onAnulado={setAnulado} />;
}

function Formulario({
  pago,
  onVolver,
  onAnulado,
}: {
  pago: PagoRespuesta;
  onVolver: () => void;
  onAnulado: (pago: PagoRespuesta) => void;
}) {
  const envio = useEnvio('arrendador');
  const [motivo, setMotivo] = useState<MotivoAnulacionPago | null>(null);
  const [mensaje, setMensaje] = useState('');
  const [entiendo, setEntiendo] = useState(false);
  const nombre = primerNombre(pago.contrato.inquilino.nombre);

  function anular() {
    const validado = validarAnulacion(motivo, mensaje);
    if (validado.error !== undefined) {
      envio.setError(validado.error);
      return;
    }
    void envio.enviar(() => anularPago(pago.id, validado.cuerpo), { alExito: onAnulado });
  }

  return (
    <Pantalla
      testID="anular-pago"
      cabecera={
        <CabeceraTitulo
          titulo={TITULO}
          bajada={`Pago ${deLoQueCubre(pago)}, ${nombre}, ${centavosAPesosTexto(pago.monto_centavos)}`}
          onVolver={onVolver}
        />
      }
      pie={
        <>
          {envio.error ? <Aviso mensaje={envio.error} /> : null}
          <PieDecision
            marcada={entiendo}
            onMarcar={setEntiendo}
            titulo="Anular el pago"
            variante="rojo"
            icono="cerrar"
            enviando={envio.enviando}
            onConfirmar={anular}
          />
        </>
      }
    >
      <View accessibilityRole="radiogroup">
        {MOTIVOS_ANULACION.map((m) => (
          <OpcionConCirculo
            key={m.valor}
            titulo={m.etiqueta}
            elegida={m.valor === motivo}
            onElegir={() => {
              setMotivo(m.valor);
              envio.setError(null);
            }}
          />
        ))}
      </View>
      <CampoTexto
        etiqueta={`Cuéntale algo más a ${nombre}`}
        valor={mensaje}
        onCambio={(t) => {
          setMensaje(t);
          envio.setError(null);
        }}
        ayuda={motivo === 'OTRO' ? 'Con «Otro motivo» es obligatorio.' : 'Es opcional.'}
        keyboardType="default"
        autoCapitalize="sentences"
        maxLength={MAXIMO_MENSAJE_ANULACION}
        multiline
      />
      <Grupo>
        <Seccion>Qué va a pasar</Seccion>
        <Pasos
          pasos={[
            { dibujo: 'recibosolo', cuando: 'El recibo', que: 'Dice «Anulado», no se borra' },
            {
              dibujo: 'calendario',
              cuando: tituloDeLoQueCubre(pago),
              que: esSaldoAnterior(pago)
                ? 'El abono deja de contar'
                : 'Este pago deja de contar para el mes',
            },
            { dibujo: 'campana', cuando: nombre, que: 'Recibe el aviso y el motivo' },
          ]}
        />
      </Grupo>
    </Pantalla>
  );
}

function Anulado({ pago }: { pago: PagoRespuesta }) {
  const router = useRouter();
  const nombre = primerNombre(pago.contrato.inquilino.nombre);
  const sinPagar =
    !esSaldoAnterior(pago) &&
    (pago.periodo_cuenta?.estado === 'VENCIDO' || pago.periodo_cuenta?.estado === 'PENDIENTE');
  return (
    <ResultadoAccion
      dibujo="calendario_x"
      titulo="El pago quedó anulado"
      acciones={
        <>
          <Boton titulo="Volver a Pagos" onPress={() => router.dismissTo('/pagos-arrendador')} />
          <Boton
            variante="secundario"
            titulo={`Ver los pagos de ${nombre}`}
            onPress={() =>
              router.replace({
                pathname: '/contrato/[id]/estado-cuenta',
                params: { id: pago.contrato_id },
              })
            }
          />
        </>
      }
    >
      <LineaResultado>
        {`${sinPagar ? `${tituloDeLoQueCubre(pago)} vuelve a estar sin pagar y el` : 'El'} recibo dice «Anulado». A ${nombre} le llega el aviso con el motivo.`}
      </LineaResultado>
    </ResultadoAccion>
  );
}

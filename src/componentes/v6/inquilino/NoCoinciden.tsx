// «No coinciden», para quien vive ahí (v6, pantalla 147): las dos versiones, agregar una prueba y lo que puede ceder.
import { type ReactNode, useState } from 'react';

import {
  agregarVersionPago,
  type Desacuerdo,
  type PagoRespuesta,
  resolverDesacuerdoPago,
  type TipoDesacuerdo,
} from '../../../api/pagos';
import { useActualizarMiPago } from '../../../consultas/pagos';
import { useEnvio } from '../../../consultas/useEnvio';
import { comoSePago, cuandoFue, mientrasTanto } from '../../../pagos/desacuerdo';
import { deLoQueCubre } from '../../../pagos/situacion';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { Aviso } from '../../Aviso';
import { CabeceraMomento } from '../Cabeceras';
import { Contacto } from '../Contacto';
import type { NombreDibujo } from '../dibujos';
import { Aclarar } from '../pagos/Aclarar';
import { HojaAprobar } from '../pagos/HojasPago';
import { Pantalla } from '../Pantalla';

interface Ceder {
  resolucion: 'ME_EQUIVOQUE' | 'SI_FUE_ASI' | 'ESTA_BIEN';
  dibujo: NombreDibujo;
  titulo: string;
  detalle: string;
  pregunta: string;
  explicacion: string;
}

const CEDER: Record<TipoDesacuerdo, Ceder> = {
  NO_LO_RECIBI: {
    resolucion: 'ME_EQUIVOQUE',
    dibujo: 'sobre',
    titulo: 'Me equivoqué',
    detalle: 'Quitas el pago que anotaste',
    pregunta: '¿Te equivocaste?',
    explicacion: 'El pago que anotaste queda sin contar y se cierra el tema.',
  },
  NO_LO_ENTREGUE: {
    resolucion: 'SI_FUE_ASI',
    dibujo: 'recibo',
    titulo: 'Sí fue así',
    detalle: 'El pago queda como lo anotó',
    pregunta: '¿Sí fue así?',
    explicacion: 'El pago queda como está anotado y se cierra el tema.',
  },
  NO_DEBIO_ANULARSE: {
    resolucion: 'ESTA_BIEN',
    dibujo: 'recibosolo',
    titulo: 'Está bien',
    detalle: 'El pago queda anulado',
    pregunta: '¿Está bien que se anulara?',
    explicacion: 'El pago queda anulado y se cierra el tema.',
  },
  SALDO_NO_ES_ASI: {
    resolucion: 'ESTA_BIEN',
    dibujo: 'recibosolo',
    titulo: 'Está bien',
    detalle: 'El saldo queda como está',
    pregunta: '¿El saldo está bien?',
    explicacion: 'El saldo queda como está y se cierra el tema.',
  },
};

/** Cuándo fue cada cosa, debajo de lo que dice cada quien. */
export function cuandoDeCadaQuien(pago: PagoRespuesta, desacuerdo: Desacuerdo) {
  const elPago = formatearFechaLarga(pago.fecha_reportada);
  const abierto = cuandoFue(desacuerdo.abierto_en);
  if (desacuerdo.tipo === 'NO_LO_RECIBI') {
    return {
      INQUILINO: `Anotaste que fue el ${elPago}${pago.recibido_por ? `, a ${pago.recibido_por}` : ''}`,
      ARRENDADOR: abierto,
    };
  }
  return {
    ARRENDADOR:
      desacuerdo.tipo === 'NO_DEBIO_ANULARSE' && pago.anulado_en
        ? cuandoFue(pago.anulado_en)
        : `Anotó que fue el ${elPago}`,
    INQUILINO: abierto,
  };
}

interface Props {
  pago: PagoRespuesta;
  desacuerdo: Desacuerdo;
  /** Nombre completo y teléfono de quien arrienda, si el detalle los trae. */
  arrendador: { nombre: string; telefono?: string | null } | undefined;
  /** Su primer nombre o «Tu arrendador». */
  otra: string;
  onVolver: () => void;
  refrescando: boolean;
  onRefrescar: () => void;
  /** El comprobante y los datos. */
  children: ReactNode;
}

export function NoCoinciden({
  pago,
  desacuerdo,
  arrendador,
  otra,
  onVolver,
  refrescando,
  onRefrescar,
  children,
}: Props) {
  const envio = useEnvio('inquilino');
  const actualizar = useActualizarMiPago(pago.contrato_id);
  const [cediendo, setCediendo] = useState(false);
  // Un tipo que la app no conozca no ofrece cerrarlo.
  const ceder: Ceder | undefined = CEDER[desacuerdo.tipo];
  return (
    <>
      <Pantalla
        testID="pago-en-desacuerdo"
        refrescando={refrescando}
        onRefrescar={onRefrescar}
        cabecera={
          <CabeceraMomento
            tema="gris"
            titulo={`No coinciden en el pago ${deLoQueCubre(pago)}`}
            bajada={[centavosAPesosTexto(pago.monto_centavos), comoSePago(pago)]
              .filter(Boolean)
              .join(', ')}
            onVolver={onVolver}
          />
        }
        pie={
          arrendador?.telefono ? (
            <Contacto nombre={arrendador.nombre} telefono={arrendador.telefono} />
          ) : undefined
        }
      >
        <Aclarar
          desacuerdo={desacuerdo}
          rol="inquilino"
          otra={otra}
          cuando={cuandoDeCadaQuien(pago, desacuerdo)}
          mientrasTanto={`${mientrasTanto(pago, desacuerdo.tipo)} RentCheck guarda las dos versiones y no decide quién tiene la razón.`}
          acciones={
            ceder
              ? [
                  {
                    clave: 'ceder',
                    dibujo: ceder.dibujo,
                    titulo: ceder.titulo,
                    detalle: ceder.detalle,
                    onPress: () => setCediendo(true),
                  },
                ]
              : []
          }
          onAgregar={async (texto, foto) =>
            actualizar(await agregarVersionPago('inquilino', pago.id, texto, foto))
          }
        />
        {children}
      </Pantalla>
      {ceder ? (
        <HojaAprobar
          visible={cediendo}
          titulo={ceder.pregunta}
          boton={ceder.titulo}
          resumen={ceder.explicacion}
          mensajes={envio.error ? <Aviso mensaje={envio.error} /> : null}
          enviando={envio.enviando}
          onConfirmar={() =>
            void envio.enviar(
              () => resolverDesacuerdoPago('inquilino', pago.id, ceder.resolucion),
              {
                alExito: (respuesta) => {
                  setCediendo(false);
                  actualizar(respuesta);
                },
              },
            )
          }
          onCancelar={() => {
            if (!envio.enviando) setCediendo(false);
          }}
        />
      ) : null}
    </>
  );
}

// «Falta que Rodrigo confirme» (v6, pantalla 145): lo que se pagó en efectivo quedó anotado, pero no cuenta como
// pagado hasta que quien arrienda diga que lo recibió. Recordárselo abre WhatsApp con un mensaje normal.
import { type ReactNode, useState } from 'react';
import { Linking } from 'react-native';

import type { PagoCreado } from '../../../api/pagos';
import { numeroWhatsApp, urlWhatsApp } from '../../../cobro/whatsapp';
import { cuandoFue } from '../../../pagos/desacuerdo';
import { deLoQueCubre, tituloDeLoQueCubre } from '../../../pagos/situacion';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { Aviso } from '../../Aviso';
import { Boton } from '../Boton';
import { CabeceraMomento } from '../Cabeceras';
import { AvisoV6, Pasos } from '../Listas';
import { Grupo, Pantalla } from '../Pantalla';
import { Seccion } from '../Textos';

interface Props {
  pago: Pick<PagoCreado, 'periodo' | 'concepto' | 'monto_centavos' | 'creado_en'>;
  /** Primer nombre de quien arrienda, si se sabe. */
  nombre: string | null;
  telefono: string | null | undefined;
  onVolver: () => void;
  refrescando?: boolean;
  onRefrescar?: () => void;
  children?: ReactNode;
}

export function EfectivoPorConfirmar({
  pago,
  nombre,
  telefono,
  onVolver,
  refrescando,
  onRefrescar,
  children,
}: Props) {
  const [error, setError] = useState(false);
  const quien = nombre ?? 'quien te arrienda';
  const Quien = nombre ?? 'Quien te arrienda';
  const monto = centavosAPesosTexto(pago.monto_centavos);
  const whatsapp = numeroWhatsApp(telefono);

  function recordar() {
    if (!whatsapp) return;
    setError(false);
    const mensaje = `Hola${nombre ? `, ${nombre}` : ''}. Anoté en RentCheck el pago ${deLoQueCubre(pago)} por ${monto} en efectivo. Cuando puedas, entra y di si lo recibiste. Gracias.`;
    void Linking.openURL(urlWhatsApp(whatsapp, mensaje)).catch(() => setError(true));
  }

  return (
    <Pantalla
      testID="falta-que-confirme"
      refrescando={refrescando}
      onRefrescar={onRefrescar}
      cabecera={
        <CabeceraMomento
          tema="azulSuave"
          dibujo="reloj"
          titulo={`Falta que ${quien} confirme`}
          bajada={`${tituloDeLoQueCubre(pago)}, ${monto} en efectivo`}
          onVolver={onVolver}
        />
      }
      pie={
        whatsapp ? (
          <>
            {error ? <Aviso mensaje="No se pudo abrir WhatsApp." /> : null}
            <Boton
              testID="recordarselo"
              titulo="Recordárselo"
              detalle="Se abre WhatsApp con el mensaje"
              icono="whatsapp"
              onPress={recordar}
            />
          </>
        ) : undefined
      }
    >
      <Grupo>
        <Seccion>Cómo va</Seccion>
        <Pasos
          pasos={[
            { dibujo: 'billetes', cuando: cuandoFue(pago.creado_en), que: 'Anotaste el pago' },
            { dibujo: 'celular', cuando: 'Falta', que: `${Quien} dice si la recibió`, apagado: true },
            { dibujo: 'recibo', cuando: 'Al final', que: 'Te llega el recibo', apagado: true },
          ]}
        />
      </Grupo>
      <AvisoV6
        dibujo="escudo"
        titulo="Todavía no cuenta como pagado"
        texto="Pero ya quedó escrito cuándo lo dijiste."
      />
      {children}
    </Pantalla>
  );
}

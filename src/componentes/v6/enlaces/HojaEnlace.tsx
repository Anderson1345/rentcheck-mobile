// «Enviar por enlace»: se escoge para qué, se crea y se abre compartir de una vez. La dirección solo existe aquí, en
// memoria: al cerrar la hoja se pierde y el servidor no la vuelve a dar.
import { useState } from 'react';
import { Share, View } from 'react-native';

import { crearEnlace, type EnlaceCreado, type PropositoEnlace } from '../../../api/enlaces';
import type { PagoRespuesta } from '../../../api/pagos';
import { useEnvio } from '../../../consultas/useEnvio';
import { mensajeDeEnlace } from '../../../pagos/enlaces';
import { primerNombre } from '../../../pagos/presentacion';
import { esperaRespuesta } from '../../../pagos/situacion';
import { tipografiaV6 } from '../../../tema';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { Aviso } from '../../Aviso';
import { Boton } from '../Boton';
import { HojaInferior } from '../HojaInferior';
import { AvisoV6, Fila } from '../Listas';
import { Grupo } from '../Pantalla';
import { Cuerpo, Seccion } from '../Textos';

interface Props {
  pago: PagoRespuesta;
  onCerrar: () => void;
  onVerTodos: () => void;
}

export function HojaEnlace({ pago, onCerrar, onVerTodos }: Props) {
  const envio = useEnvio('arrendador');
  const [creado, setCreado] = useState<EnlaceCreado | null>(null);
  const [sinCompartir, setSinCompartir] = useState(false);
  const nombre = primerNombre(pago.contrato.inquilino.nombre);

  async function compartir(enlace: EnlaceCreado) {
    setSinCompartir(false);
    try {
      await Share.share({ message: mensajeDeEnlace(enlace, nombre, enlace.url) });
    } catch {
      setSinCompartir(true);
    }
  }

  const crear = (proposito: PropositoEnlace) =>
    // No lleva clave: sin respuesta puede haber quedado uno que nadie vio, y se ve en la lista.
    void envio.enviar(() => crearEnlace(pago.id, proposito), {
      repetible: false,
      alExito: (enlace) => {
        setCreado(enlace);
        void compartir(enlace);
      },
    });

  return (
    <HojaInferior
      visible
      onCerrar={() => {
        if (!envio.enviando) onCerrar();
      }}
      accessibilityLabel="Enviar por enlace"
      testID="hoja-enlace"
    >
      {creado ? (
        <Grupo>
          <Seccion style={tipografiaV6.titulo}>El enlace está listo</Seccion>
          <Cuerpo>{`Abre hasta el ${formatearFechaLarga(creado.vence_en)}. Cuando cierres esto ya no se puede volver a ver: tendrías que crear otro.`}</Cuerpo>
          {sinCompartir ? <Aviso mensaje="No pudimos abrir el menú para compartir." /> : null}
          <Boton
            testID="compartir-enlace"
            titulo={`Enviar a ${nombre}`}
            icono="compartir"
            onPress={() => void compartir(creado)}
          />
          <Boton variante="secundario" titulo="Listo" onPress={onCerrar} />
        </Grupo>
      ) : (
        <Grupo>
          <Seccion style={tipografiaV6.titulo}>Enviar por enlace</Seccion>
          <Cuerpo>{`${nombre} lo abre sin tener cuenta.`}</Cuerpo>
          <View style={{ gap: 8 }}>
            <Fila
              testID="enlace-VER_RECIBO"
              dibujo="recibo"
              titulo="Que vea el recibo"
              detalle="Solo lo puede ver"
              onPress={envio.enviando ? undefined : () => crear('VER_RECIBO')}
            />
            {esperaRespuesta(pago) ? (
              <Fila
                testID="enlace-RESPONDER_PAGO"
                dibujo="medalla"
                titulo="Que diga si está bien"
                detalle="Lo ve y responde una sola vez"
                onPress={envio.enviando ? undefined : () => crear('RESPONDER_PAGO')}
              />
            ) : null}
          </View>
          {envio.enviando ? <Cuerpo>Creando el enlace…</Cuerpo> : null}
          {envio.error ? <Aviso mensaje={envio.error} /> : null}
          <AvisoV6
            dibujo="candado"
            titulo="Quien lo tenga puede abrirlo"
            texto="Ve solo ese pago. Sin cédulas ni direcciones, y deja de servir solo."
          />
          <Fila
            testID="ver-enlaces"
            dibujo="enlace"
            titulo="Enlaces que enviaste"
            detalle="Mirarlos o anularlos"
            onPress={envio.enviando ? undefined : onVerTodos}
          />
        </Grupo>
      )}
    </HojaInferior>
  );
}

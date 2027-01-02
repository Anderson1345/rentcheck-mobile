import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';

import {
  bloquearDesdeConversacion,
  desbloquearDesdeConversacion,
  type RolDeConversacion,
} from '../../../api/conversaciones';
import { useEnvio } from '../../../consultas/useEnvio';
import { aQuien } from '../../../portal/cuidado';
import { rutaAnuncio } from '../../../portal/rutas';
import { Aviso } from '../../Aviso';
import { Enlace } from '../Acciones';
import { ConfirmarBloqueo } from './ConfirmarBloqueo';

export interface PropsCuidado {
  rol: RolDeConversacion;
  conversacionId: string;
  /** El del anuncio: reportar es de quien busca y va sobre el anuncio. */
  codigo: string;
  /** El primer nombre de la otra persona. */
  nombre: string;
  /** La bloqueé yo (`la_bloqueaste`). */
  bloqueada: boolean;
  /** Para cerrar el menú antes de abrir otra pantalla o al terminar. */
  cerrar: () => void;
  /** Se abrió o se dejó la pregunta de bloquear: lo demás del menú se esconde. */
  alPreguntar?: (preguntando: boolean) => void;
}

/** Reportar, bloquear y quitar el bloqueo, dentro del menú «···» del chat. */
export function CuidadoEnLaCharla({ rol, conversacionId, codigo, nombre, bloqueada, cerrar, alPreguntar }: PropsCuidado) {
  const router = useRouter();
  const envio = useEnvio(rol);
  const [confirmando, ponerConfirmando] = useState(false);
  const setConfirmando = (si: boolean) => {
    ponerConfirmando(si);
    alPreguntar?.(si);
  };
  /** Lo último que se pidió. Si la respuesta se perdió pero quedó, la conversación lo dice al refrescarse. */
  const [pedido, setPedido] = useState<boolean | null>(null);

  const quedo = pedido !== null && pedido === bloqueada;
  useEffect(() => {
    if (quedo) cerrar();
    // Una sola vez, al quedar: `cerrar` puede cambiar en cada pintada.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quedo]);

  const dejar = (bloquear: boolean) => {
    setPedido(bloquear);
    void envio.enviar(
      () => (bloquear ? bloquearDesdeConversacion : desbloquearDesdeConversacion)(rol, conversacionId),
      { alExito: cerrar },
    );
  };

  if (confirmando && !bloqueada) {
    return (
      <ConfirmarBloqueo
        rol={rol}
        nombre={nombre}
        conversaron
        enviando={envio.enviando}
        error={envio.error}
        onBloquear={() => dejar(true)}
        onCancelar={() => {
          envio.setError(null);
          setConfirmando(false);
        }}
      />
    );
  }
  const quien = aQuien(nombre);
  return (
    <>
      {rol === 'inquilino' ? (
        <Enlace
          alInicio
          testID="reportar-anuncio"
          titulo="Reportar el anuncio"
          onPress={() => {
            cerrar();
            router.push(rutaAnuncio(codigo, 'reportar'));
          }}
        />
      ) : null}
      {bloqueada ? (
        <Enlace
          alInicio
          testID="quitar-bloqueo"
          titulo={envio.enviando ? 'Un momento…' : `Quitar el bloqueo a ${quien}`}
          deshabilitado={envio.enviando}
          onPress={() => dejar(false)}
        />
      ) : (
        <Enlace alInicio testID="pedir-bloqueo" titulo={`Bloquear a ${quien}`} onPress={() => setConfirmando(true)} />
      )}
      {envio.error ? <Aviso mensaje={envio.error} /> : null}
    </>
  );
}

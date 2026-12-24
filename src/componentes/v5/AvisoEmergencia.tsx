import { useState } from 'react';
import { Linking } from 'react-native';

import { AvisoV6 } from '../v6/Listas';
import { Boton } from '../v6/Boton';
import { Grupo } from '../v6/Pantalla';
import { Apoyo } from '../v6/Textos';

/** Texto exacto: no se cambia. */
export const TEXTO_EMERGENCIA =
  '¿Huele a gas, hay fuego o se está inundando? Llama primero al 123, o al 164 si es gas.';

/** Va antes de pedir o atender un arreglo: lo urgente de verdad no espera al arrendador. */
export function AvisoEmergencia({
  conLlamadas = false,
}: {
  /** Agrega «Llamar al 123» y «Llamar al 164»: abren el teléfono con el número puesto, sin marcar. */
  conLlamadas?: boolean;
}) {
  const aviso = <AvisoV6 dibujo="alerta" tono="rojo" texto={TEXTO_EMERGENCIA} />;
  if (!conLlamadas) return aviso;
  return (
    <Grupo>
      {aviso}
      <Llamadas />
    </Grupo>
  );
}

function Llamadas() {
  const [fallo, setFallo] = useState(false);
  const llamar = (numero: string) => {
    setFallo(false);
    Linking.openURL(`tel:${numero}`).catch(() => setFallo(true));
  };
  return (
    <>
      {['123', '164'].map((numero) => (
        <Boton
          key={numero}
          titulo={`Llamar al ${numero}`}
          icono="telefono"
          variante={numero === '123' ? 'rojo' : 'secundario'}
          onPress={() => llamar(numero)}
        />
      ))}
      {fallo ? (
        <Apoyo accessibilityLiveRegion="polite">
          No pudimos abrir el teléfono. Marca el 123, o el 164 si es gas.
        </Apoyo>
      ) : null}
    </>
  );
}

import { useState } from 'react';

/**
 * Un texto del borrador que en pantalla se ve repartido en campos. Mientras se escribe manda lo de la pantalla (con sus
 * espacios); si el texto cambia por fuera (al retomar un borrador), se vuelve a leer.
 */
export function useTextoRepartido<T>(
  texto: string,
  leer: (texto: string) => T,
  escribir: (partes: T) => string,
  onCambio: (texto: string) => void,
): [T, (partes: T) => void] {
  const [estado, setEstado] = useState(() => ({ texto, partes: leer(texto) }));
  if (estado.texto !== texto) setEstado({ texto, partes: leer(texto) });
  return [
    estado.partes,
    (partes) => {
      const nuevo = escribir(partes);
      setEstado({ texto: nuevo, partes });
      if (nuevo !== texto) onCambio(nuevo);
    },
  ];
}

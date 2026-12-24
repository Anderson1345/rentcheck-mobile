import * as Clipboard from 'expo-clipboard';
import { useRef } from 'react';

const NO_SE_PUDO = 'No pudimos pegar el código. Puedes escribirlo.';

/**
 * «Pegar código»: lee el portapapeles y solo llena el campo; la persona decide cuándo enviarlo. Si mientras
 * tanto escribió (anotarCambio), lo pegado no lo pisa.
 */
export function usePegarCodigo({
  alPegar,
  alFallar,
}: {
  alPegar: (texto: string) => void;
  alFallar: (mensaje: string) => void;
}) {
  const pegando = useRef(false);
  const cambios = useRef(0);

  async function pegar() {
    if (pegando.current) return;
    const revision = cambios.current;
    pegando.current = true;
    try {
      const texto = await Clipboard.getStringAsync();
      if (texto && revision === cambios.current) alPegar(texto);
    } catch {
      if (revision === cambios.current) alFallar(NO_SE_PUDO);
    } finally {
      pegando.current = false;
    }
  }

  return {
    pegar,
    /** Alguien escribió o envió: lo que se esté pegando ya no aplica. */
    anotarCambio: () => {
      cambios.current += 1;
    },
  };
}

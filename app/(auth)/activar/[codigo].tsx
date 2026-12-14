import { useLocalSearchParams } from 'expo-router';

import { ActivacionV5 } from '@/componentes/v5/acceso/ActivacionV5';
import { validarCodigo } from '@/sesion/codigo';

// Enlace rentcheck://activar/<codigo>: muestra el código ya escrito, pero NO llama al servidor sola
// (cada fallo cuenta para el bloqueo de 15 minutos): la persona toca "Continuar".
export default function ActivarConEnlace() {
  const { codigo } = useLocalSearchParams<{ codigo?: string }>();
  const resultado = validarCodigo(typeof codigo === 'string' ? codigo : '');

  if (!resultado.valido) {
    return <ActivacionV5 avisoInicial="El enlace no es válido. Escribe tu código." />;
  }
  return <ActivacionV5 codigoInicial={resultado.codigo} />;
}

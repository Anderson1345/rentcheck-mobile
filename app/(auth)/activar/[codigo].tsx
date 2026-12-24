import { useLocalSearchParams } from 'expo-router';

import { PantallaCodigo } from '@/componentes/v6/acceso/PantallaCodigo';
import { validarCodigo } from '@/sesion/codigo';

// Enlace rentcheck://activar/<codigo>: abre la pantalla con el código ya escrito, pero NO llama al servidor sola
// (cada fallo cuenta para el bloqueo de 15 minutos): la persona toca «Ver mi contrato».
export default function ActivarConEnlace() {
  const { codigo } = useLocalSearchParams<{ codigo?: string }>();
  const resultado = validarCodigo(typeof codigo === 'string' ? codigo : '');
  return resultado.valido ? (
    <PantallaCodigo codigoInicial={resultado.codigo} />
  ) : (
    <PantallaCodigo avisoInicial="El enlace no es válido. Escribe tu código." />
  );
}

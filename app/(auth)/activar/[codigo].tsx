import { useLocalSearchParams } from 'expo-router';

import { PantallaEntrar } from '@/componentes/v5/acceso/PantallaEntrar';
import { validarCodigo } from '@/sesion/codigo';

// Enlace rentcheck://activar/<codigo>: abre «Con código de inquilino» con el código ya escrito, pero
// NO llama al servidor sola (cada fallo cuenta para el bloqueo de 15 minutos): la persona toca
// «Ver mi contrato».
export default function ActivarConEnlace() {
  const { codigo } = useLocalSearchParams<{ codigo?: string }>();
  const resultado = validarCodigo(typeof codigo === 'string' ? codigo : '');

  if (!resultado.valido) {
    return (
      <PantallaEntrar
        pestana="codigo"
        rol="inquilino"
        avisoInicial="El enlace no es válido. Escribe tu código."
      />
    );
  }
  return <PantallaEntrar pestana="codigo" rol="inquilino" codigoInicial={resultado.codigo} />;
}

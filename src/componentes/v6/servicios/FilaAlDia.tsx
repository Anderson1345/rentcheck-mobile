// La entrada al tablero desde la unidad y desde el inicio de quien vive ahí. Con un servidor que todavía no lo tiene
// queda lo de siempre.
import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';

import type { Rol } from '../../../api/servicios';
import { useRefrescarAlEnfocar } from '../../../consultas/enfoque';
import { useAlDia } from '../../../consultas/servicios';
import { esAlDia, resumenDelMes } from '../../../servicios/textos';
import { Fila } from '../Listas';
import { rutaArriendo } from './ConArriendo';

export function FilaAlDia({
  rol,
  contratoId,
  sinTablero = null,
}: {
  rol: Rol;
  contratoId: string;
  /** Lo que va mientras no hay tablero. */
  sinTablero?: ReactNode;
}) {
  const router = useRouter();
  const consulta = useAlDia(rol, contratoId);
  useRefrescarAlEnfocar(consulta);
  if (!esAlDia(consulta.data)) return <>{sinTablero}</>;
  const { frase, tono } = resumenDelMes(consulta.data);
  return (
    <Fila
      testID="todo-al-dia"
      dibujo="contador"
      titulo="Todo al día"
      detalle={frase}
      tono={tono}
      onPress={() => router.push(rutaArriendo({ rol, contratoId }, 'al-dia'))}
    />
  );
}

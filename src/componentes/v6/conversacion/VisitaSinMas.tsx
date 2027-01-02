import type { ReactNode } from 'react';

import { Boton } from '../Boton';
import { CabeceraMomento } from '../Cabeceras';
import { Pantalla } from '../Pantalla';

/** No hay visita en pie: cómo quedó y a dónde seguir. */
export function VisitaSinMas({
  que,
  volver,
  children,
}: {
  que: { titulo: string; detalle: string } | null;
  volver: () => void;
  /** Lo primero que se puede hacer. */
  children?: ReactNode;
}) {
  return (
    <Pantalla
      testID="sin-visita"
      cabecera={
        <CabeceraMomento
          tema="gris"
          dibujo="calendario_x"
          titulo={que?.titulo ?? 'Todavía no hay visita'}
          bajada={que?.detalle || undefined}
          onVolver={volver}
        />
      }
      pie={
        <>
          {children}
          <Boton variante={children ? 'secundario' : 'principal'} titulo="Volver al chat" onPress={volver} />
        </>
      }
    />
  );
}

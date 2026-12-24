import type { ReactNode } from 'react';

import { v6 } from '../../tema';
import { Grupo } from './Pantalla';
import { Cuerpo, Seccion } from './Textos';

interface Props {
  titulo: string;
  mensaje?: string;
  /** Acciones debajo del texto. */
  children?: ReactNode;
}

/** Lo que se pidió no está (no encontrado, no disponible): qué pasa, por qué y qué hacer. */
export function EstadoMensaje({ titulo, mensaje, children }: Props) {
  return (
    <Grupo>
      <Seccion>{titulo}</Seccion>
      {mensaje ? <Cuerpo color={v6.colores.apoyo}>{mensaje}</Cuerpo> : null}
      {children}
    </Grupo>
  );
}

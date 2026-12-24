import { Boton, type VarianteBotonV6 } from '../Boton';
import { Casilla } from '../Opciones';

interface Props {
  marcada: boolean;
  onMarcar: (marcada: boolean) => void;
  titulo: string;
  /** Qué va a pasar al tocarlo («Julián debe aceptarla»). */
  detalle?: string;
  /** `rojo` solo para lo que tiene efecto legal. */
  variante?: VarianteBotonV6;
  icono?: 'sigue' | 'visto' | 'cerrar';
  enviando: boolean;
  /** Además de la casilla, algo más impide enviar (p. ej. todavía no se sabe cómo quedaría). */
  bloqueado?: boolean;
  onConfirmar: () => void;
}

/** La casilla de acuerdo pegada al botón de la acción: los dos siempre a la vista, en el pie. */
export function PieDecision({
  marcada,
  onMarcar,
  titulo,
  detalle,
  variante = 'principal',
  icono = 'visto',
  enviando,
  bloqueado = false,
  onConfirmar,
}: Props) {
  return (
    <>
      <Casilla
        testID="casilla-entiendo"
        titulo="Entiendo lo que esto significa"
        valor={marcada}
        deshabilitado={enviando}
        onCambiar={onMarcar}
      />
      <Boton
        testID="boton-decision"
        titulo={titulo}
        detalle={detalle}
        tituloCargando="Enviando…"
        variante={variante}
        icono={icono}
        cargando={enviando}
        deshabilitado={!marcada || bloqueado}
        onPress={onConfirmar}
      />
    </>
  );
}

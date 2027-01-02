import type { ErroresDeTexto } from '../../../anuncio/textos';
import type { TextosEscritos } from '../../../consultas/anuncios';
import { CampoTexto } from '../../CampoTexto';
import { GrupoCampos } from '../Formulario';

/** Lo que recibe el servidor. */
const LARGO = { titulo: 60, descripcion: 600 } as const;

interface Props {
  textos: TextosEscritos;
  onCambio: (parte: Partial<TextosEscritos>) => void;
  errores: ErroresDeTexto;
  /** El que sale si no se escribe ninguno. */
  armado?: string;
}

/** El título y la descripción: los dos opcionales. Lo demás del anuncio sale de la ficha. */
export function TextosDelAnuncio({ textos, onCambio, errores, armado }: Props) {
  return (
    <GrupoCampos>
      <CampoTexto
        etiqueta="Título (opcional)"
        valor={textos.titulo}
        onCambio={(titulo) => onCambio({ titulo })}
        error={errores.titulo}
        ayuda={armado ? `Si no escribes uno, sale «${armado}».` : undefined}
        maxLength={LARGO.titulo}
        autoCapitalize="sentences"
      />
      <CampoTexto
        etiqueta="Descripción (opcional)"
        valor={textos.descripcion}
        onCambio={(descripcion) => onCambio({ descripcion })}
        error={errores.descripcion}
        ayuda="Lo que no se ve en las fotos. Sin celular ni dirección."
        maxLength={LARGO.descripcion}
        multiline
        autoCapitalize="sentences"
      />
    </GrupoCampos>
  );
}

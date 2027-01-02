import type { RolDeConversacion } from '../../../api/conversaciones';
import { aQuien, DONDE_SE_QUITA } from '../../../portal/cuidado';
import { Aviso } from '../../Aviso';
import { Enlace } from '../Acciones';
import { Boton } from '../Boton';
import { Grupo } from '../Pantalla';
import { Cuerpo, Seccion } from '../Textos';

interface Props {
  rol: RolDeConversacion;
  /** El primer nombre de la otra persona. */
  nombre: string;
  /** Ya conversaron: puede haber una visita en pie. */
  conversaron: boolean;
  enviando: boolean;
  error: string | null;
  onBloquear: () => void;
  onCancelar: () => void;
}

/** Antes de bloquear: qué cambia y cómo se deshace. Va dentro de una hoja. */
export function ConfirmarBloqueo({ rol, nombre, conversaron, enviando, error, onBloquear, onCancelar }: Props) {
  const quien = aQuien(nombre);
  return (
    <Grupo testID="confirmar-bloqueo">
      <Seccion>{`¿Bloquear a ${quien}?`}</Seccion>
      <Cuerpo>Dejan de poder escribirse, en todas sus conversaciones. No le avisamos.</Cuerpo>
      {/* El servidor deja la visita como está: nadie debe quedarse esperando. */}
      {conversaron ? <Cuerpo>Si tienen una visita, no se cancela sola: cancélala tú.</Cuerpo> : null}
      <Cuerpo>{`Puedes quitar el bloqueo cuando quieras: ${DONDE_SE_QUITA[rol]}.`}</Cuerpo>
      {error ? <Aviso mensaje={error} /> : null}
      <Boton
        testID="bloquear"
        titulo="Bloquear"
        tituloCargando="Bloqueando…"
        cargando={enviando}
        onPress={onBloquear}
      />
      <Enlace titulo="No bloquear" deshabilitado={enviando} onPress={onCancelar} />
    </Grupo>
  );
}

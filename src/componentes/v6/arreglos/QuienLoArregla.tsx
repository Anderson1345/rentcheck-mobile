import { CampoTexto } from '../../CampoTexto';
import { GrupoCampos } from '../Formulario';

export interface QuienArregla {
  nombre: string;
  telefono: string;
}

/** El nombre y el celular de quien arregla. Es de otra persona: solo lo ve quien arrienda. */
export function CamposQuienArregla({
  titulo,
  valor,
  onCambio,
}: {
  titulo: string;
  valor: QuienArregla;
  onCambio: (valor: QuienArregla) => void;
}) {
  return (
    <GrupoCampos titulo={titulo}>
      <CampoTexto
        etiqueta="Nombre"
        etiquetaAccesible="Nombre de quien arregla"
        valor={valor.nombre}
        onCambio={(nombre) => onCambio({ ...valor, nombre })}
        autoCapitalize="words"
        maxLength={80}
      />
      <CampoTexto
        etiqueta="Celular"
        etiquetaAccesible="Celular de quien arregla"
        valor={valor.telefono}
        onCambio={(telefono) => onCambio({ ...valor, telefono })}
        keyboardType="phone-pad"
        maxLength={20}
        ayuda="Por si vuelve a pasar. Solo lo ves tú."
      />
    </GrupoCampos>
  );
}

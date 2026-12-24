import { useState } from 'react';
import { Alert, View } from 'react-native';

import { detalleTecnico, mensajeDeErrorInmueble } from '../../api/errores';
import { v6 } from '../../tema';
import { Aviso } from '../Aviso';
import { DetalleTecnico } from '../DetalleTecnico';
import { Enlace } from '../v6/Acciones';
import { Apoyo } from '../v6/Textos';

interface Props {
  /** «Eliminar unidad». */
  titulo: string;
  /** Lo que se confirma antes de eliminar. */
  mensaje: string;
  explicacion?: string;
  eliminar: () => Promise<unknown>;
  /** true al empezar y false si falla: mientras tanto no se vuelve a consultar lo que se elimina. */
  alCambiar?: (enCurso: boolean) => void;
  alTerminar: () => void;
}

/** Eliminar, al final del formulario y siempre con confirmación. El servidor decide si se puede. */
export function Eliminar({ titulo, mensaje, explicacion, eliminar, alCambiar, alTerminar }: Props) {
  const [error, setError] = useState<{ mensaje: string; detalle: string | null } | null>(null);
  const [enCurso, setEnCurso] = useState(false);

  function confirmar() {
    Alert.alert(titulo, mensaje, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: () => {
          setError(null);
          setEnCurso(true);
          alCambiar?.(true);
          eliminar().then(alTerminar, (falla: unknown) => {
            setEnCurso(false);
            alCambiar?.(false);
            setError({ mensaje: mensajeDeErrorInmueble(falla), detalle: detalleTecnico(falla) });
          });
        },
      },
    ]);
  }

  return (
    <View style={{ gap: 6 }}>
      {error ? (
        <>
          <Aviso mensaje={error.mensaje} />
          <DetalleTecnico detalle={error.detalle} />
        </>
      ) : null}
      <Enlace
        titulo={titulo}
        color={v6.colores.rojo}
        deshabilitado={enCurso}
        onPress={confirmar}
      />
      {explicacion ? <Apoyo>{explicacion}</Apoyo> : null}
    </View>
  );
}

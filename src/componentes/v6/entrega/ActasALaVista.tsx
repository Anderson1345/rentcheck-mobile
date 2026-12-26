// Dentro de «Fotos de entrega», para los dos roles: cómo va la última que se envió y, si hay de los dos momentos, el
// antes y el después. Con un servidor viejo no se ve nada.
import { useRouter } from 'expo-router';

import type { ResumenActa } from '../../../api/entrega';
import type { Momento } from '../../../api/inventario';
import { comoVaElActa, cualActa, porResponder, ultimaEnviada } from '../../../entrega/textos';
import { Enlace } from '../Acciones';
import { Fila } from '../Listas';
import { type Arriendo, rutaArriendo } from '../servicios/ConArriendo';
import { Tira } from '../Tira';

type DeQuien = Pick<Arriendo, 'rol' | 'contratoId' | 'otra'>;

export function ActasALaVista({
  arriendo,
  actas,
  momentos = ['ENTREGA', 'DEVOLUCION'],
}: {
  arriendo: DeQuien;
  actas: readonly ResumenActa[] | undefined;
  momentos?: readonly Momento[];
}) {
  const router = useRouter();
  return momentos.map((momento) => {
    const acta = ultimaEnviada(actas, momento);
    if (!acta) return null;
    const comun = {
      testID: `acta-${momento}`,
      dibujo: momento === 'ENTREGA' ? 'llave' : 'caja',
      onPress: () => router.push(rutaArriendo(arriendo, 'acta', { actaId: acta.id })),
    } as const;
    const como = comoVaElActa(acta, arriendo.rol, arriendo.otra);
    return porResponder(acta) ? (
      <Tira
        key={momento}
        {...comun}
        fondo="azulSuave"
        titulo={cualActa(acta)}
        dato={como}
        tono="azul"
      />
    ) : (
      <Fila key={momento} {...comun} titulo={cualActa(acta)} detalle={como} />
    );
  });
}

/** Solo si ya se envió algo: antes no hay qué comparar. */
export function EnlaceComparar({
  arriendo,
  actas,
}: {
  arriendo: DeQuien;
  actas: readonly ResumenActa[] | undefined;
}) {
  const router = useRouter();
  if (!ultimaEnviada(actas, 'DEVOLUCION')) return null;
  return (
    <Enlace
      testID="comparar-entrega"
      titulo="Ver cómo se entregó y cómo quedó"
      onPress={() => router.push(rutaArriendo(arriendo, 'comparar'))}
    />
  );
}

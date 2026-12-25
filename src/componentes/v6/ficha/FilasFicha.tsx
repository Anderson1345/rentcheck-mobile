// «La ficha de este lugar»: sus fotos y sus datos, a un toque desde la unidad. Con un servidor que todavía no la tiene
// no aparece nada.
import { type Href, useRouter } from 'expo-router';

import { useRefrescarAlEnfocar } from '../../../consultas/enfoque';
import { useFicha } from '../../../consultas/ficha';
import { esFicha, respuestasQueFaltan, textoFaltan } from '../../../ficha/reglas';
import { PortadaInmueble } from '../../inmuebles/PortadaInmueble';
import { textoFotos } from '../contratos/FotosPorZona';
import { Fila } from '../Listas';
import { Grupo } from '../Pantalla';
import { Apoyo, Seccion } from '../Textos';

export function FilasFicha({
  inmuebleId,
  unidadId,
  conTitulo = true,
}: {
  inmuebleId: string;
  unidadId: string;
  conTitulo?: boolean;
}) {
  const router = useRouter();
  const consulta = useFicha(inmuebleId, unidadId);
  useRefrescarAlEnfocar(consulta);
  const ficha = consulta.data;
  if (!esFicha(ficha)) return null;
  const abrir = (cual: 'fotos' | 'ficha') =>
    router.push({
      pathname: `/inmueble/[id]/unidad/[unidadId]/${cual}`,
      params: { id: inmuebleId, unidadId },
    } as unknown as Href);
  const faltan = respuestasQueFaltan(ficha.faltan);
  const primera = ficha.fotos.find((f) => f.foto_url !== null);
  return (
    <Grupo testID="ficha-unidad">
      {conTitulo ? (
        <>
          <Seccion>La ficha de este lugar</Seccion>
          <Apoyo>Se llena una vez. De aquí salen el contrato y la entrega.</Apoyo>
        </>
      ) : null}
      <Fila
        testID="ficha-fotos"
        dibujo="camara"
        imagen={
          primera ? (
            <PortadaInmueble
              url={primera.foto_url}
              variante="miniatura"
              inmuebleId={`ficha:${primera.id}`}
              alFallarUrl={() => void consulta.refetch({ cancelRefetch: false })}
            />
          ) : undefined
        }
        titulo="Fotos"
        detalle={ficha.fotos.length === 0 ? 'Aún no hay' : textoFotos(ficha.fotos.length)}
        tono={ficha.fotos.length === 0 ? 'azul' : 'apoyo'}
        onPress={() => abrir('fotos')}
      />
      <Fila
        testID="ficha-datos"
        dibujo="regla"
        titulo="Datos y lo que incluye"
        detalle={textoFaltan(faltan)}
        tono={faltan > 0 ? 'azul' : 'apoyo'}
        onPress={() => abrir('ficha')}
      />
    </Grupo>
  );
}

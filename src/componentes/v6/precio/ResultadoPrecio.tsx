import type { PrecioSugerido } from '../../../api/precioSugerido';
import {
  notasDelPrecio,
  razonesDelPrecio,
  textoTopeLegal,
} from '../../../precio/presentacion';
import { Enlace } from '../Acciones';
import { AvisoV6, Fila } from '../Listas';
import { Grupo } from '../Pantalla';
import { Apoyo, Cuerpo, Seccion } from '../Textos';
import { GraficaPrecio } from './GraficaPrecio';

export const NO_ES_AVALUO = 'Es una estimación, no un avalúo. El valor lo acuerdan ustedes.';

interface Props {
  precio: PrecioSugerido;
  parecidosCentavos: readonly number[];
  conDescripcion: boolean;
  onEditarInmueble: () => void;
  onEditarUnidad: () => void;
}

/** Lo que respondió el servidor, con cifra o sin ella. La cifra va en la cabecera. */
export function ResultadoPrecio({
  precio,
  parecidosCentavos,
  conDescripcion,
  onEditarInmueble,
  onEditarUnidad,
}: Props) {
  const razones = razonesDelPrecio(precio);
  const tope = textoTopeLegal(precio.tope_legal);
  const notas = notasDelPrecio(precio, conDescripcion);
  const conCifra = precio.sugerido_centavos !== null;
  return (
    <>
      <GraficaPrecio precio={precio} parecidosCentavos={parecidosCentavos} />
      <Grupo testID="por-que-ese-precio">
        <Seccion>{conCifra ? 'Por qué ese precio' : 'Qué falta'}</Seccion>
        <Cuerpo>{precio.explicacion}</Cuerpo>
        {conCifra
          ? razones.map((r) => (
              <Fila key={r.clave} dibujo={r.dibujo} titulo={r.titulo} detalle={r.detalle} />
            ))
          : null}
        {precio.base.area_m2 === null ? (
          <AvisoV6
            dibujo="regla"
            titulo="No sabemos el área de tu unidad"
            texto="Con ella la comparación queda mejor."
          >
            <Enlace alInicio titulo="Agregar el área" onPress={onEditarUnidad} />
          </AvisoV6>
        ) : null}
        {notas.map((nota) => (
          <Apoyo key={nota}>{nota}</Apoyo>
        ))}
      </Grupo>
      <AvisoV6 testID="tope-legal" dibujo="escudo" titulo={tope.titulo} texto={tope.texto}>
        {tope.corregir ? (
          <Enlace alInicio titulo={tope.corregir} onPress={onEditarInmueble} />
        ) : null}
      </AvisoV6>
      <Apoyo>{NO_ES_AVALUO}</Apoyo>
    </>
  );
}

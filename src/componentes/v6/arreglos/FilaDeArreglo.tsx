import type { SolicitudArrendador } from '../../../api/mantenimiento';
import { textoHace } from '../../../inquilino/miPanel';
import { comoEmpezo } from '../../../mantenimiento/detalle';
import { dibujoDeArreglo, nombreDeArreglo, tituloDeArreglo } from '../../../mantenimiento/presentacion';
import { primerNombre } from '../../../pagos/presentacion';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { Dibujo } from '../Dibujo';
import { Fila } from '../Listas';
import { Lugar } from '../Lugar';
import { Grupo } from '../Pantalla';
import { PorTandas } from '../PorTandas';
import { Puertas } from '../Puertas';
import { Seccion } from '../Textos';

/** «Andrés, Apto 102». Sin nombre todavía, solo la unidad. */
export const quienYDonde = ({ inquilino, unidad }: SolicitudArrendador) =>
  [inquilino.nombre ? primerNombre(inquilino.nombre) : null, unidad.nombre]
    .filter(Boolean)
    .join(', ');

/** La foto que mandaron o, si no hay, el dibujo de lo que cuentan. */
export function ImagenDeArreglo({
  arreglo,
  renovar,
  tamano = 62,
}: {
  arreglo: Pick<SolicitudArrendador, 'descripcion' | 'adjunto_tipo' | 'adjunto_url'>;
  renovar: () => void;
  tamano?: 62 | 72;
}) {
  const dibujo = dibujoDeArreglo(arreglo.descripcion);
  if (arreglo.adjunto_tipo !== 'IMAGEN' || !arreglo.adjunto_url) {
    return <Dibujo nombre={dibujo} tamano={tamano} />;
  }
  return (
    <Lugar
      testID="miniatura-solicitud"
      uri={arreglo.adjunto_url}
      dibujo={dibujo}
      tamano={tamano}
      renovar={renovar}
    />
  );
}

const esUrgente = ({ estado, urgencia }: SolicitudArrendador) => estado !== 'RESUELTO' && urgencia === 'ALTO';

const cuandoFue = (arreglo: SolicitudArrendador) =>
  arreglo.estado === 'RESUELTO'
    ? `${comoEmpezo(arreglo).pedido ? 'Lo reportó' : 'Lo anotaste'} el ${formatearFechaLarga(comoEmpezo(arreglo).cuando)}`
    : `${esUrgente(arreglo) ? 'Urgente, ' : ''}${textoHace(arreglo.creado_en)}`;

/** Lo que oye quien usa el lector de pantalla: todo lo que contaron, de quién es y desde cuándo. */
const etiquetaDeArreglo = (arreglo: SolicitudArrendador) =>
  [
    arreglo.titulo,
    arreglo.descripcion,
    quienYDonde(arreglo),
    cuandoFue(arreglo),
    arreglo.adjunto_tipo === 'VIDEO' ? 'tiene video' : null,
  ]
    .filter(Boolean)
    .join(', ');

/** Con más que estos, las figuras no dejan ver la lista completa: van en filas. */
const MAXIMO_EN_FIGURAS = 6;

/**
 * Un grupo de arreglos: de a tres, cada uno con la figura de lo que se dañó. En filas si son muchos o si dos se
 * llamarían igual.
 */
export function GrupoDeArreglos({
  titulo,
  arreglos,
  onAbrir,
  renovar,
  testID,
}: {
  titulo: string;
  arreglos: readonly SolicitudArrendador[];
  onAbrir: (arreglo: SolicitudArrendador) => void;
  renovar: () => void;
  testID?: string;
}) {
  if (arreglos.length === 0) return null;
  const nombres = arreglos.map((a) => `${nombreDeArreglo(a)}, ${a.unidad.nombre}`);
  const enFilas = arreglos.length > MAXIMO_EN_FIGURAS || new Set(nombres).size < nombres.length;
  return (
    <Grupo testID={testID}>
      <Seccion>{titulo}</Seccion>
      {enFilas ? (
        <PorTandas filas={arreglos}>
          {(aLaVista) =>
            aLaVista.map((a) => (
              <FilaDeArreglo key={a.id} arreglo={a} renovar={renovar} onPress={() => onAbrir(a)} />
            ))
          }
        </PorTandas>
      ) : (
        <Puertas
          testID={testID ? `${testID}-figuras` : undefined}
          porFila={3}
          alInicio
          puertas={arreglos.map((a) => ({
            clave: a.id,
            dibujo: dibujoDeArreglo(a.descripcion),
            titulo: nombreDeArreglo(a),
            dato: esUrgente(a) ? `Urgente, ${a.unidad.nombre}` : a.unidad.nombre,
            tono: esUrgente(a) ? 'rojo' : 'apoyo',
            accessibilityLabel: etiquetaDeArreglo(a),
            onPress: () => onAbrir(a),
          }))}
        />
      )}
    </Grupo>
  );
}

export function FilaDeArreglo({
  arreglo,
  onPress,
  renovar,
}: {
  arreglo: SolicitudArrendador;
  onPress: () => void;
  renovar: () => void;
}) {
  const cuando = cuandoFue(arreglo);
  return (
    <Fila
      testID="fila-arreglo"
      titulo={enDosLineas(tituloDeArreglo(arreglo))}
      accessibilityLabel={etiquetaDeArreglo(arreglo)}
      detalle={[
        quienYDonde(arreglo),
        arreglo.adjunto_tipo === 'VIDEO' ? `${cuando}, con video` : cuando,
      ].join('\n')}
      tono={esUrgente(arreglo) ? 'rojo' : 'apoyo'}
      imagen={<ImagenDeArreglo arreglo={arreglo} renovar={renovar} />}
      onPress={onPress}
    />
  );
}

const LARGO = 60;

/** El título o lo primero que contaron, sin partir una palabra. */
export function enDosLineas(descripcion: string): string {
  const texto = descripcion.replace(/\s+/g, ' ').trim();
  if (texto.length <= LARGO) return texto;
  const corte = texto.lastIndexOf(' ', LARGO);
  return `${texto.slice(0, corte > 20 ? corte : LARGO).replace(/[,.;:]$/, '')}…`;
}

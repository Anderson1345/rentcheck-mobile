import type { SolicitudArrendador } from '../../../api/mantenimiento';
import { textoHace } from '../../../inquilino/miPanel';
import { dibujoDeArreglo } from '../../../mantenimiento/presentacion';
import { primerNombre } from '../../../pagos/presentacion';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { Dibujo } from '../Dibujo';
import { Fila } from '../Listas';
import { Lugar } from '../Lugar';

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

export function FilaDeArreglo({
  arreglo,
  onPress,
  renovar,
}: {
  arreglo: SolicitudArrendador;
  onPress: () => void;
  renovar: () => void;
}) {
  const terminado = arreglo.estado === 'RESUELTO';
  const urgente = !terminado && arreglo.urgencia === 'ALTO';
  const cuando = terminado
    ? `Lo reportó el ${formatearFechaLarga(arreglo.creado_en)}`
    : `${urgente ? 'Urgente, ' : ''}${textoHace(arreglo.creado_en)}`;
  return (
    <Fila
      testID="fila-arreglo"
      titulo={enDosLineas(arreglo.descripcion)}
      accessibilityLabel={[
        arreglo.descripcion,
        quienYDonde(arreglo),
        cuando,
        arreglo.adjunto_tipo === 'VIDEO' ? 'tiene video' : null,
      ]
        .filter(Boolean)
        .join(', ')}
      detalle={[
        quienYDonde(arreglo),
        arreglo.adjunto_tipo === 'VIDEO' ? `${cuando}, con video` : cuando,
      ].join('\n')}
      tono={urgente ? 'rojo' : 'apoyo'}
      imagen={<ImagenDeArreglo arreglo={arreglo} renovar={renovar} />}
      onPress={onPress}
    />
  );
}

const LARGO = 60;

/** El servidor no manda título: lo primero que contaron, sin partir una palabra. */
export function enDosLineas(descripcion: string): string {
  const texto = descripcion.replace(/\s+/g, ' ').trim();
  if (texto.length <= LARGO) return texto;
  const corte = texto.lastIndexOf(' ', LARGO);
  return `${texto.slice(0, corte > 20 ? corte : LARGO).replace(/[,.;:]$/, '')}…`;
}

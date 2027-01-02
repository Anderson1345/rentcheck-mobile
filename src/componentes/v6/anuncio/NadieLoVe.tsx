import { useRouter } from 'expo-router';

import type { AnuncioPropio } from '../../../api/anuncios';
import { rutaMiAnuncio } from '../../../portal/rutas';
import { useVolver } from '../../navegacion/useVolver';
import { Boton } from '../Boton';
import { CabeceraTitulo } from '../Cabeceras';
import { EstadoVacio } from '../EstadoVacio';
import { Pantalla } from '../Pantalla';

/** Compartir o imprimir algo que ahora no abre no sirve: se dice, y se lleva a donde se arregla. */
export function NadieLoVe({ anuncio, titulo }: { anuncio: AnuncioPropio; titulo: string }) {
  const router = useRouter();
  const volver = useVolver(rutaMiAnuncio(anuncio.id));
  const cerrado = anuncio.situacion === 'CERRADO';
  return (
    <Pantalla
      cabecera={<CabeceraTitulo titulo={titulo} onVolver={volver} />}
      pie={<Boton titulo="Ver mi anuncio" onPress={() => router.replace(rutaMiAnuncio(anuncio.id))} />}
    >
      <EstadoVacio
        dibujo="letrero"
        titulo={cerrado ? 'Este anuncio ya se cerró' : 'Ahora nadie lo ve'}
        detalle={cerrado ? 'Puedes publicar otro.' : 'Cuando se vuelva a ver, lo puedes compartir.'}
      />
    </Pantalla>
  );
}

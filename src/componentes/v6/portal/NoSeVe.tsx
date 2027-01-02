import { useRouter } from 'expo-router';

import { ErrorApi } from '../../../api/cliente';
import { esRutaDesconocida } from '../../../api/errores';
import { useSesion } from '../../../sesion/SesionProvider';
import { useVolver } from '../../navegacion/useVolver';
import { Boton } from '../Boton';
import { CabeceraMomento } from '../Cabeceras';
import { Pantalla } from '../Pantalla';
import { respaldoDeAnuncio, rutaDeBuscar } from './rutas';

export type PorQueNoSeVe = 'arrendado' | 'no-disponible' | 'sin-codigo';

/** null: se ve, o falló por otra cosa. El servidor contesta lo mismo para uno que no existe y uno que ya no está. */
export function porQueNoSeVe(codigo: string | null, error: unknown): PorQueNoSeVe | null {
  if (codigo === null) return 'sin-codigo';
  if (!(error instanceof ErrorApi) || error.status !== 404 || esRutaDesconocida(error)) return null;
  return error.codigo === 'ANUNCIO_ARRENDADO' ? 'arrendado' : 'no-disponible';
}

const TEXTO: Record<PorQueNoSeVe, { titulo: string; bajada: string; boton: string }> = {
  arrendado: { titulo: 'Ya se arrendó', bajada: 'Puede haber otros parecidos.', boton: 'Buscar parecidos' },
  'no-disponible': {
    titulo: 'Ya no está disponible',
    bajada: 'Puede que lo hayan quitado, o que el enlace no sea correcto.',
    boton: 'Buscar otros lugares',
  },
  'sin-codigo': {
    titulo: 'Ese enlace no es de un anuncio',
    bajada: 'Pídelo otra vez o busca el lugar aquí.',
    boton: 'Buscar lugares',
  },
};

/** Un anuncio que no se puede ver: qué pasó y a dónde seguir. */
export function NoSeVe({ porque }: { porque: PorQueNoSeVe }) {
  const router = useRouter();
  const { estado } = useSesion();
  const volver = useVolver(respaldoDeAnuncio(estado));
  const { titulo, bajada, boton } = TEXTO[porque];
  return (
    <Pantalla
      testID={`no-se-ve-${porque}`}
      cabecera={<CabeceraMomento tema="gris" dibujo="letrero" titulo={titulo} bajada={bajada} onVolver={volver} />}
      pie={<Boton titulo={boton} onPress={() => router.dismissTo(rutaDeBuscar(estado))} />}
    />
  );
}

import { useRouter } from 'expo-router';

import { MiAnuncio } from '@/componentes/v6/anuncio/MiAnuncio';
import { ConMiAnuncio } from '@/componentes/v6/anuncio/ConMiAnuncio';

/** Cómo va un anuncio y qué toca hacer. */
export default function PantallaMiAnuncio() {
  const router = useRouter();
  return (
    <ConMiAnuncio titulo="Tu anuncio">
      {(anuncio, lista) => (
        <MiAnuncio
          key={anuncio.id}
          anuncio={anuncio}
          // De la misma unidad puede haber otro, publicado después de cerrar este.
          vigente={lista.data.find((a) => a.unidad_id === anuncio.unidad_id && a.situacion !== 'CERRADO') ?? null}
          refrescar={() => lista.refetch({ cancelRefetch: false })}
          ir={router.push}
        />
      )}
    </ConMiAnuncio>
  );
}

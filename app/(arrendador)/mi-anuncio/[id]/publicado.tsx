import { Redirect, useRouter } from 'expo-router';

import { ConMiAnuncio } from '@/componentes/v6/anuncio/ConMiAnuncio';
import { Boton } from '@/componentes/v6/Boton';
import { LineaResultado, ResultadoAccion } from '@/componentes/v6/contratos/ResultadoAccion';
import { rutaMiAnuncio } from '@/portal/rutas';

/** Ya está publicado: lo que sigue es compartirlo. */
export default function Publicado() {
  const router = useRouter();
  return (
    <ConMiAnuncio titulo="Tu anuncio">
      {(anuncio) => {
        const { id, fotos_que_no_salen: fotos } = anuncio;
        // Se pausó o se cerró después, o se llegó tarde por un enlace: lo cierto está en el anuncio.
        if (anuncio.situacion !== 'VISIBLE') return <Redirect href={rutaMiAnuncio(id)} />;
        const conUbicacion = fotos.filter((f) => f.razon === 'CON_UBICACION').length;
        return (
          <ResultadoAccion
            dibujo="letrero"
            titulo="Ya está publicado"
            acciones={
              <>
                <Boton
                  testID="compartir"
                  icono="compartir"
                  titulo="Compartir"
                  onPress={() => router.push(rutaMiAnuncio(id, 'compartir'))}
                />
                <Boton
                  testID="ver-mi-anuncio"
                  variante="secundario"
                  titulo="Ver mi anuncio"
                  onPress={() => router.replace(rutaMiAnuncio(id))}
                />
              </>
            }
          >
            <LineaResultado>
              Te avisamos cuando alguien pregunte. Si lo compartes, llega más rápido.
            </LineaResultado>
            {conUbicacion > 0 ? (
              <LineaResultado>
                {conUbicacion === 1
                  ? 'Una foto no salió porque dice dónde se tomó. Súbela otra vez.'
                  : `${conUbicacion} fotos no salieron porque dicen dónde se tomaron. Súbelas otra vez.`}
              </LineaResultado>
            ) : null}
          </ResultadoAccion>
        );
      }}
    </ConMiAnuncio>
  );
}

import { useRouter } from 'expo-router';
import { useState } from 'react';

import { type AnuncioPropio, pausarAnuncio, quitarAnuncio } from '@/api/anuncios';
import { textoPreguntaron } from '@/anuncio/textos';
import { Aviso } from '@/componentes/Aviso';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { Enlace } from '@/componentes/v6/Acciones';
import { ConMiAnuncio } from '@/componentes/v6/anuncio/ConMiAnuncio';
import { NadieLoVe } from '@/componentes/v6/anuncio/NadieLoVe';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraMomento } from '@/componentes/v6/Cabeceras';
import { Fila } from '@/componentes/v6/Listas';
import { Pantalla } from '@/componentes/v6/Pantalla';
import { PieDecision } from '@/componentes/v6/contratos/PieDecision';
import { useAnotarAnuncio } from '@/consultas/anuncios';
import { useEnvio } from '@/consultas/useEnvio';
import { rutaMiAnuncio } from '@/portal/rutas';

const TITULO = 'Quitar el anuncio';

/** No se deshace: cierra las conversaciones y cancela las visitas. */
export default function QuitarAnuncio() {
  return (
    <ConMiAnuncio titulo={TITULO}>
      {(anuncio) =>
        // La respuesta se perdió o se quitó en otro teléfono: ya no hay nada que quitar.
        anuncio.situacion === 'CERRADO' ? (
          <NadieLoVe anuncio={anuncio} titulo={TITULO} />
        ) : (
          <Quitar key={anuncio.id} anuncio={anuncio} />
        )
      }
    </ConMiAnuncio>
  );
}

function Quitar({ anuncio }: { anuncio: AnuncioPropio }) {
  const router = useRouter();
  const volver = useVolver(rutaMiAnuncio(anuncio.id));
  const envio = useEnvio('arrendador');
  const anotar = useAnotarAnuncio();
  const [marcada, setMarcada] = useState(false);
  const hayGente = anuncio.preguntaron > 0;
  const sePausa = anuncio.situacion === 'VISIBLE' || anuncio.situacion === 'POR_CONFIRMAR';
  return (
    <Pantalla
      testID="quitar-el-anuncio"
      cabecera={
        <CabeceraMomento
          tema="rojoSuave"
          dibujo="letrero"
          titulo={TITULO}
          bajada={anuncio.unidad_nombre}
          onVolver={volver}
        />
      }
      pie={
        <>
          {envio.error ? <Aviso mensaje={envio.error} /> : null}
          <PieDecision
            marcada={marcada}
            onMarcar={setMarcada}
            variante="rojo"
            titulo="Quitar el anuncio"
            detalle="No se puede deshacer"
            enviando={envio.enviando}
            onConfirmar={() =>
              void envio.enviar(() => quitarAnuncio(anuncio.id), {
                alExito: (nuevo) => {
                  // Antes de anotarlo: así no alcanza a decir «ya se cerró» en esta pantalla.
                  router.dismissTo(rutaMiAnuncio(anuncio.id));
                  anotar(nuevo);
                },
              })
            }
          />
          <Boton variante="secundario" titulo="Dejarlo" deshabilitado={envio.enviando} onPress={volver} />
        </>
      }
    >
      <Fila dibujo="letrero" titulo="Nadie lo vuelve a ver" detalle="El enlace y el letrero dejan de abrirlo" />
      <Fila
        dibujo="mensajes"
        titulo="Se cierran las conversaciones"
        detalle={hayGente ? `${textoPreguntaron(anuncio.preguntaron)}. Les avisamos` : undefined}
      />
      <Fila dibujo="calendario_x" titulo="Se cancelan las visitas pendientes" />
      {sePausa ? (
        <Enlace
          testID="mejor-pausar"
          titulo="Mejor lo pongo en pausa"
          deshabilitado={envio.enviando}
          onPress={() => void envio.enviar(() => pausarAnuncio(anuncio.id), { alExito: (n) => (anotar(n), volver()) })}
        />
      ) : null}
    </Pantalla>
  );
}

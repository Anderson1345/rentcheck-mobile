import { useState } from 'react';

import { type AnuncioPropio, cambiarTextos } from '@/api/anuncios';
import { type ErroresDeTexto, erroresDeTexto } from '@/anuncio/textos';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { ConMiAnuncio } from '@/componentes/v6/anuncio/ConMiAnuncio';
import { NadieLoVe } from '@/componentes/v6/anuncio/NadieLoVe';
import { TextosDelAnuncio } from '@/componentes/v6/anuncio/TextosDelAnuncio';
import { Formulario } from '@/componentes/v6/Formulario';
import { useAnotarAnuncio } from '@/consultas/anuncios';
import { useEnvio } from '@/consultas/useEnvio';
import { rutaMiAnuncio } from '@/portal/rutas';

const TITULO = 'Título y descripción';

/** Lo único que se escribe en un anuncio: lo demás sale de la ficha. */
export default function TextosDeMiAnuncio() {
  return (
    <ConMiAnuncio titulo={TITULO}>
      {(anuncio) =>
        anuncio.situacion === 'CERRADO' ? (
          <NadieLoVe anuncio={anuncio} titulo={TITULO} />
        ) : (
          <Textos key={anuncio.id} anuncio={anuncio} />
        )
      }
    </ConMiAnuncio>
  );
}

const oNada = (texto: string) => texto.trim() || null;

function Textos({ anuncio }: { anuncio: AnuncioPropio }) {
  const respaldo = rutaMiAnuncio(anuncio.id);
  const volver = useVolver(respaldo);
  const envio = useEnvio('arrendador');
  const anotar = useAnotarAnuncio();
  // Lo que había al abrir: si el anuncio se vuelve a pedir, lo escrito no cambia.
  const [antes] = useState({ titulo: anuncio.titulo_escrito, descripcion: anuncio.descripcion });
  const [textos, setTextos] = useState({ titulo: antes.titulo ?? '', descripcion: antes.descripcion ?? '' });
  const [errores, setErrores] = useState<ErroresDeTexto>({});

  function guardar() {
    const titulo = oNada(textos.titulo);
    const descripcion = oNada(textos.descripcion);
    const cambios = {
      ...(titulo === antes.titulo ? {} : { titulo }),
      ...(descripcion === antes.descripcion ? {} : { descripcion }),
    };
    if (Object.keys(cambios).length === 0) return volver();
    return void envio.enviar(() => cambiarTextos(anuncio.id, cambios), {
      alExito: (nuevo) => {
        anotar(nuevo);
        volver();
      },
      atender: (falla) => {
        const enTextos = erroresDeTexto(falla);
        if (!enTextos) return false;
        setErrores(enTextos);
        return true;
      },
    });
  }

  return (
    <Formulario
      titulo={TITULO}
      bajada={anuncio.unidad_nombre}
      respaldo={respaldo}
      accion={{ titulo: 'Guardar', onPress: guardar }}
      enviando={envio.enviando}
      error={envio.error}
    >
      <TextosDelAnuncio
        textos={textos}
        onCambio={(parte) => {
          setTextos((t) => ({ ...t, ...parte }));
          setErrores((e) => ({
            titulo: 'titulo' in parte ? undefined : e.titulo,
            descripcion: 'descripcion' in parte ? undefined : e.descripcion,
          }));
        }}
        errores={errores}
        armado={anuncio.titulo_escrito === null ? anuncio.titulo : undefined}
      />
    </Formulario>
  );
}

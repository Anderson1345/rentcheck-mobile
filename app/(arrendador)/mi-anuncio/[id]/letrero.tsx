import { useRouter } from 'expo-router';
import { useState } from 'react';

import { type AnuncioPropio, rutaLetrero } from '@/api/anuncios';
import { enlaceDelAnuncio, tituloDelLetrero } from '@/anuncio/textos';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { Enlace } from '@/componentes/v6/Acciones';
import { ConMiAnuncio } from '@/componentes/v6/anuncio/ConMiAnuncio';
import { NadieLoVe } from '@/componentes/v6/anuncio/NadieLoVe';
import { PapelDelLetrero } from '@/componentes/v6/anuncio/PapelDelLetrero';
import { AvisoSinConexion } from '@/componentes/v6/AvisoSinConexion';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { DescargarPdf } from '@/componentes/v6/DescargarPdf';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { AvisoV6 } from '@/componentes/v6/Listas';
import { BarraOpciones } from '@/componentes/v6/Opciones';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { Seccion } from '@/componentes/v6/Textos';
import { useVistaPrevia } from '@/consultas/anuncios';
import { rutaMiAnuncio, rutaPublicar } from '@/portal/rutas';
import { centavosAPesosTexto } from '@/utilidades/dinero';

const TITULO = 'Pégalo en la ventana';
const SI_O_NO = [
  { clave: 'si', etiqueta: 'Sí' },
  { clave: 'no', etiqueta: 'No' },
] as const;

/** El letrero «Se arrienda»: la hoja la hace el servidor cada vez que se pide. */
export default function LetreroDelAnuncio() {
  return (
    <ConMiAnuncio titulo={TITULO}>
      {(anuncio) =>
        // En pausa o con un dato por completar todavía se puede imprimir; cerrado, no.
        anuncio.situacion === 'CERRADO' ? (
          <NadieLoVe anuncio={anuncio} titulo={TITULO} />
        ) : (
          <Letrero key={anuncio.id} anuncio={anuncio} />
        )
      }
    </ConMiAnuncio>
  );
}

function Letrero({ anuncio }: { anuncio: AnuncioPropio }) {
  const router = useRouter();
  const volver = useVolver(rutaMiAnuncio(anuncio.id, 'compartir'));
  const consulta = useVistaPrevia(anuncio.inmueble_id, anuncio.unidad_id);
  const [pedido, setConPrecio] = useState(true);
  // Con la ficha a medias el total no está completo y el servidor no lo imprime.
  const sinTotal = anuncio.no_se_ve_por.includes('FICHA_INCOMPLETA');
  const conPrecio = pedido && !sinTotal;
  const previa = consulta.data;
  return (
    <Pantalla
      testID="letrero"
      cabecera={
        <CabeceraTitulo
          titulo={TITULO}
          bajada="Quien pase caminando lo escanea. Tu celular no sale"
          onVolver={volver}
        />
      }
      pie={
        previa ? (
          <DescargarPdf
            key={String(conPrecio)}
            testID="descargar-letrero"
            variante="principal"
            ruta={rutaLetrero(anuncio.id, conPrecio)}
            archivo="letrero-se-arrienda.pdf"
            titulo="Descargar o enviar"
            detalle="Tamaño carta, en blanco y negro sirve"
          />
        ) : undefined
      }
    >
      <AvisoSinConexion hayDatos={previa !== undefined} />
      {previa ? (
        <>
          <PapelDelLetrero
            que={tituloDelLetrero(previa)}
            precio={conPrecio ? centavosAPesosTexto(previa.al_mes.total_centavos) : null}
            enlace={enlaceDelAnuncio(anuncio.codigo)}
          />
          {sinTotal ? (
            <AvisoV6
              dibujo="billetes"
              titulo="Sale sin el precio"
              texto="Falta un dato del lugar para saber cuánto se paga al mes."
            >
              <Enlace
                alInicio
                titulo="Ver qué falta"
                onPress={() => router.push(rutaPublicar(anuncio.inmueble_id, anuncio.unidad_id, 'faltan'))}
              />
            </AvisoV6>
          ) : (
            <Grupo>
              <Seccion>¿Mostrar el precio?</Seccion>
              <BarraOpciones
                rol="radio"
                testID="con-precio"
                accessibilityLabel="¿Mostrar el precio?"
                opciones={SI_O_NO}
                activa={conPrecio ? 'si' : 'no'}
                onCambiar={(valor) => setConPrecio(valor === 'si')}
              />
            </Grupo>
          )}
          <AvisoV6
            dibujo="letrero"
            titulo="Se apaga solo"
            texto={`Cuando lo arriendes con RentCheck, el código dirá «Ya se arrendó».${conPrecio ? ' Si cambias el precio, imprime otro.' : ''}`}
          />
        </>
      ) : consulta.isPending ? (
        <Esqueleto filas={4} />
      ) : (
        <ErrorConReintento que="el letrero" error={consulta.error} onReintentar={() => void consulta.refetch()} />
      )}
    </Pantalla>
  );
}

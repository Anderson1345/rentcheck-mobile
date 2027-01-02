import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';

import { type AnuncioDeUnidad, publicarAnuncio } from '@/api/anuncios';
import { pudoLlegar } from '@/api/cliente';
import { detalleDeError, esCodigo } from '@/api/errores';
import type { AnuncioPublico } from '@/api/portal';
import { type ErroresDeTexto, erroresDeTexto } from '@/anuncio/textos';
import { Aviso } from '@/componentes/Aviso';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { AsiSeVe } from '@/componentes/v6/anuncio/AsiSeVe';
import { CambiarAlgo } from '@/componentes/v6/anuncio/CambiarAlgo';
import { AvisoSinConexion } from '@/componentes/v6/AvisoSinConexion';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { rutaUnidad } from '@/componentes/v6/inmuebles/puertas';
import { AvisoV6 } from '@/componentes/v6/Listas';
import { Pantalla } from '@/componentes/v6/Pantalla';
import { ConPortal } from '@/componentes/v6/portal/ConPortal';
import { useAnotarAnuncio, useAnuncioDeUnidad, useTextosPorPublicar, useVistaPrevia } from '@/consultas/anuncios';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useEnvio } from '@/consultas/useEnvio';
import { rutaMiAnuncio, rutaPublicar } from '@/portal/rutas';
import { BorradorIdempotente } from '@/utilidades/borradorIdempotente';

/** Así lo verán: el anuncio completo antes de publicarlo, y después, para revisarlo. */
export default function AsiLoVeran() {
  return (
    <ConPortal>
      <Carga />
    </ConPortal>
  );
}

function Carga() {
  const { id, unidadId } = useLocalSearchParams<{ id: string; unidadId: string }>();
  const volver = useVolver(rutaUnidad(id, unidadId));
  const consulta = useAnuncioDeUnidad(id, unidadId);
  const previa = useVistaPrevia(id, unidadId);
  useRefrescarAlEnfocar(consulta);
  useRefrescarAlEnfocar(previa);
  if (!consulta.data || !previa.data?.al_mes) {
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo="Así lo verán" onVolver={volver} />}>
        {(consulta.isPending || previa.isPending) && !consulta.isError && !previa.isError ? (
          <Esqueleto filas={4} />
        ) : (
          <ErrorConReintento
            que="cómo se verá"
            error={previa.error ?? consulta.error}
            onReintentar={() => {
              if (!consulta.data) void consulta.refetch();
              if (!previa.data) void previa.refetch();
            }}
          />
        )}
      </Pantalla>
    );
  }
  return (
    <Previa
      hay={consulta.data}
      previa={previa.data}
      donde={[id, unidadId]}
      volver={volver}
      renovar={() => void previa.refetch({ cancelRefetch: false })}
    />
  );
}

interface Props {
  hay: AnuncioDeUnidad;
  previa: AnuncioPublico;
  donde: [string, string];
  volver: () => void;
  renovar: () => void;
}

const oNada = (texto: string) => texto.trim() || null;

function Previa({ hay, previa, donde, volver, renovar }: Props) {
  const router = useRouter();
  const [id, unidadId] = donde;
  const { anuncio } = hay;
  const envio = useEnvio('arrendador');
  const anotar = useAnotarAnuncio();
  // La misma clave mientras no cambie lo que se manda: repetir no publica dos.
  const [borrador] = useState(() => new BorradorIdempotente());
  const { textos, escribir, borrar } = useTextosPorPublicar(unidadId);
  const [errores, setErrores] = useState<ErroresDeTexto>({});
  const [cambiando, setCambiando] = useState(false);
  const [enDuda, setEnDuda] = useState(false);

  function alPublicar(anuncioId: string) {
    borrar();
    // Hacia atrás queda la unidad, que ya dice cómo va, y no el formulario.
    router.dismissTo(rutaUnidad(id, unidadId));
    router.push(rutaMiAnuncio(anuncioId, 'publicado'));
  }

  function publicar() {
    const cuerpo = { titulo: oNada(textos.titulo), descripcion: oNada(textos.descripcion) };
    setEnDuda(false);
    void envio.enviar(() => publicarAnuncio(id, unidadId, cuerpo, borrador.claveDe({ unidadId, ...cuerpo })), {
      alExito: (nuevo) => {
        anotar(nuevo);
        alPublicar(nuevo.id);
      },
      atender: (falla) => {
        setEnDuda(pudoLlegar(falla));
        const enTextos = erroresDeTexto(falla);
        if (enTextos) {
          setErrores(enTextos);
          setCambiando(true);
          return true;
        }
        const yaHay = esCodigo(falla, 'ANUNCIO_YA_PUBLICADO') ? detalleDeError(falla, 'anuncio_id') : null;
        if (yaHay) {
          router.replace(rutaMiAnuncio(yaHay));
          return true;
        }
        if (esCodigo(falla, 'ANUNCIO_INCOMPLETO')) {
          // Si se venía de ahí, se vuelve a esa misma.
          router.dismissTo(rutaPublicar(id, unidadId, 'faltan'));
          return true;
        }
        return false;
      },
    });
  }

  // Se perdió la respuesta, pero al volver a mirar el anuncio está: sí quedó.
  const quedo = enDuda && anuncio ? anuncio.id : null;
  useEffect(() => {
    if (quedo) alPublicar(quedo);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo cuando aparece
  }, [quedo]);

  const visto: AnuncioPublico = anuncio
    ? previa
    : { ...previa, titulo: oNada(textos.titulo) ?? previa.titulo, descripcion: oNada(textos.descripcion) };
  const noTodavia = esCodigo(envio.falla, 'ANUNCIO_EN_REVISION', 'UNIDAD_OCUPADA') || (!anuncio && hay.ocupada);
  const conErrores = Object.values(errores).some(Boolean);

  return (
    <Pantalla
      testID="asi-lo-veran"
      // Lo escrito queda guardado mientras se publica o se sale.
      conBorrador
      cabecera={
        <CabeceraTitulo
          titulo={anuncio?.se_ve ? 'Así lo ven' : 'Así lo verán'}
          bajada="Tu dirección y tu celular no salen"
          onVolver={volver}
        />
      }
      pie={
        <>
          {envio.error ? <Aviso mensaje={envio.error} /> : null}
          {conErrores && !cambiando ? (
            <Aviso mensaje="El título o la descripción traen un dato que no va en el anuncio. Quítalo en «Cambiar algo»." />
          ) : null}
          {anuncio ? null : (
            <Boton
              testID="publicar"
              titulo="Publicar"
              tituloCargando="Publicando…"
              cargando={envio.enviando}
              deshabilitado={noTodavia}
              onPress={publicar}
            />
          )}
          <Boton
            testID="cambiar-algo"
            variante="secundario"
            titulo="Cambiar algo"
            deshabilitado={envio.enviando}
            onPress={() => setCambiando(true)}
          />
        </>
      }
    >
      <AvisoSinConexion hayDatos />
      {!anuncio && hay.ocupada ? (
        <AvisoV6
          dibujo="llave"
          titulo="Todavía no se puede publicar"
          texto="Podrás hacerlo cuando el arriendo tenga fecha de salida."
        />
      ) : null}
      <AsiSeVe anuncio={visto} renovar={renovar} />
      {cambiando ? (
        <CambiarAlgo
          inmuebleId={id}
          unidadId={unidadId}
          anuncioId={anuncio?.id ?? null}
          textos={textos}
          onCambio={(parte) => {
            escribir(parte);
            setErrores((antes) => ({
              titulo: 'titulo' in parte ? undefined : antes.titulo,
              descripcion: 'descripcion' in parte ? undefined : antes.descripcion,
            }));
          }}
          errores={errores}
          armado={previa.titulo}
          onCerrar={() => setCambiando(false)}
        />
      ) : null}
    </Pantalla>
  );
}

import { type Href, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import {
  actualizarFotoFicha,
  type FotoFicha,
  ordenarFotosFicha,
  quitarFotoFicha,
  subirFotoFicha,
} from '@/api/ficha';
import { Aviso } from '@/componentes/Aviso';
import { CampoTexto } from '@/componentes/CampoTexto';
import { confirmarAccion } from '@/componentes/contratos/AccionesContrato';
import { PortadaInmueble } from '@/componentes/inmuebles/PortadaInmueble';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { Enlace } from '@/componentes/v6/Acciones';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { Formulario } from '@/componentes/v6/Formulario';
import { Interruptor } from '@/componentes/v6/Opciones';
import { HojaInferior } from '@/componentes/v6/HojaInferior';
import { AvisoV6 } from '@/componentes/v6/Listas';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { Apoyo, Cuerpo, Seccion } from '@/componentes/v6/Textos';
import { useAnuncioDeUnidad } from '@/consultas/anuncios';
import { usePortalActivo } from '@/consultas/capacidades';
import { useFicha } from '@/consultas/ficha';
import { useEnvio } from '@/consultas/useEnvio';
import { ZONA_MAXIMO } from '@/contratos/zonas';
import { esFicha, moverFoto } from '@/ficha/reglas';
import { textoFotoNoSale } from '@/portal/textos';
import { prepararFoto } from '@/utilidades/comprobante';
import { formatearFechaLarga } from '@/utilidades/fechas';
import { generarClaveIdempotencia } from '@/utilidades/idempotencia';
import { hacerMiniatura } from '@/utilidades/miniatura';
import { elegirFoto, mensajeDeResultadoFoto } from '@/utilidades/foto';

/** Una foto de la ficha (v6, pantalla 94): cómo se llama el espacio, si se ve, su puesto, repetirla o quitarla. */
export default function FotoDelLugar() {
  const { id, unidadId, fotoId } = useLocalSearchParams<{
    id: string;
    unidadId: string;
    fotoId: string;
  }>();
  const respaldo = {
    pathname: '/inmueble/[id]/unidad/[unidadId]/fotos',
    params: { id, unidadId },
  } as unknown as Href;
  const volver = useVolver(respaldo);
  const consulta = useFicha(id, unidadId);
  const ficha = esFicha(consulta.data) ? consulta.data : undefined;
  const foto = ficha?.fotos.find((f) => f.id === fotoId);

  if (!ficha || !foto) {
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo="La foto" onVolver={volver} />}>
        {ficha ? (
          <EstadoVacio
            dibujo="camara"
            titulo="Esta foto ya no está"
            detalle="Puede que la hayas quitado."
          />
        ) : consulta.isPending ? (
          <Esqueleto filas={3} />
        ) : (
          <ErrorConReintento que="la foto" error={consulta.error} onReintentar={() => void consulta.refetch()} />
        )}
      </Pantalla>
    );
  }
  return (
    <UnaFoto
      foto={foto}
      ids={ficha.fotos.map((f) => f.id)}
      donde={[id, unidadId]}
      respaldo={respaldo}
      volver={volver}
      refrescar={() => consulta.refetch()}
    />
  );
}

function UnaFoto({
  foto,
  ids,
  donde,
  respaldo,
  volver,
  refrescar,
}: {
  foto: FotoFicha;
  /** Todas las de la ficha, en su orden. */
  ids: readonly string[];
  donde: readonly [string, string];
  respaldo: Href;
  volver: () => void;
  refrescar: () => Promise<unknown>;
}) {
  const envio = useEnvio('arrendador');
  const [espacio, setEspacio] = useState(foto.espacio);
  const [visible, setVisible] = useState(foto.visible);
  const [errorEspacio, setErrorEspacio] = useState<string | undefined>();
  const [aviso, setAviso] = useState<string | null>(null);
  const puesto = ids.indexOf(foto.id);
  const portal = usePortalActivo();
  const publicar = useAnuncioDeUnidad(...donde, portal).data;
  const suRazon = publicar?.fotos_que_no_salen?.find((f) => f.id === foto.id)?.razon;
  // La ubicación se le quita al publicar: solo se dice si ya está publicado y no se pudo.
  const conUbicacion = portal && suRazon === 'CON_UBICACION' && Boolean(publicar?.anuncio);
  const habitada = portal && foto.visible && foto.con_alguien_viviendo === true;
  const [mirando, setMirando] = useState(false);

  const mostrarHabitada = (mostrar: boolean) =>
    void envio.enviar(() => actualizarFotoFicha(...donde, foto.id, { mostrar_habitada: mostrar }), {
      alExito: () => setMirando(false),
      atender: () => (setMirando(false), false),
    });

  function guardar() {
    const nombre = espacio.trim();
    if (nombre === '') {
      setErrorEspacio('Escribe qué espacio es.');
      return;
    }
    const cambios = {
      ...(nombre === foto.espacio ? {} : { espacio: nombre }),
      ...(visible === foto.visible ? {} : { visible }),
    };
    if (Object.keys(cambios).length === 0) {
      volver();
      return;
    }
    void envio.enviar(() => actualizarFotoFicha(...donde, foto.id, cambios), { alExito: volver });
  }

  function mover(pasos: 1 | -1) {
    const nuevo = moverFoto(ids, foto.id, pasos);
    if (nuevo) void envio.enviar(() => ordenarFotosFicha(...donde, nuevo));
  }

  /** Primero sube la nueva: si algo falla, la de antes sigue ahí. */
  async function repetir() {
    if (envio.enviando) return;
    const elegida = await elegirFoto('camara');
    if (elegida.tipo !== 'elegida') {
      setAviso(mensajeDeResultadoFoto(elegida));
      return;
    }
    setAviso(null);
    void envio.enviar(
      async () => {
        const lista = await prepararFoto(elegida.archivo);
        const nueva = await subirFotoFicha(
          ...donde,
          { ...lista, name: 'ficha.jpg' },
          foto.espacio,
          generarClaveIdempotencia(),
          portal ? await hacerMiniatura(lista) : null,
        );
        if (!foto.visible) await actualizarFotoFicha(...donde, nueva.id, { visible: false });
        await quitarFotoFicha(...donde, foto.id);
        await ordenarFotosFicha(
          ...donde,
          ids.map((id) => (id === foto.id ? nueva.id : id)),
        );
      },
      // Sin respuesta puede haberse subido: se mira la lista antes de repetir.
      { repetible: false, alExito: volver, atender: () => (void refrescar(), false) },
    );
  }

  const quitar = () =>
    confirmarAccion(
      'Quitar la foto',
      'Sale de la ficha. Si ya la pusiste en una entrega, ahí se queda.',
      'Quitar',
      () => void envio.enviar(() => quitarFotoFicha(...donde, foto.id), { alExito: volver }),
      true,
    );

  return (
    <Formulario
      titulo={foto.espacio}
      bajada={`Tomada el ${formatearFechaLarga(foto.tomada_en)}`}
      respaldo={respaldo}
      accion={{ titulo: 'Guardar', onPress: guardar }}
      enviando={envio.enviando}
      error={envio.error}
    >
      <PortadaInmueble
        url={foto.foto_url}
        variante="grande"
        inmuebleId={`ficha:${foto.id}`}
        descripcion={`Foto de ${foto.espacio}`}
        alFallarUrl={() => void refrescar()}
        ampliable
      />
      <CampoTexto
        etiqueta="¿Qué espacio es?"
        valor={espacio}
        onCambio={(texto) => {
          setEspacio(texto);
          setErrorEspacio(undefined);
        }}
        error={errorEspacio}
        maxLength={ZONA_MAXIMO}
        autoCapitalize="sentences"
      />
      <Interruptor
        titulo="Se ve"
        detalle={`Si la ocultas, no se escoge sola para la entrega${portal ? ' ni sale en el anuncio' : ''}`}
        valor={visible}
        deshabilitado={envio.enviando}
        onCambiar={setVisible}
      />
      {habitada && !foto.mostrar_habitada ? (
        <AvisoV6
          testID="no-sale-habitada"
          dibujo="candado"
          titulo="No sale en el anuncio"
          texto={`${textoFotoNoSale('CON_ALGUIEN_VIVIENDO')}.`}
        >
          <Enlace
            alInicio
            testID="mirar-para-mostrar"
            titulo="Mirarla y mostrarla"
            deshabilitado={envio.enviando}
            onPress={() => setMirando(true)}
          />
        </AvisoV6>
      ) : habitada ? (
        <AvisoV6
          testID="sale-habitada"
          dibujo="letrero"
          titulo="Puede salir en el anuncio"
          texto="Se tomó cuando alguien vivía ahí, y dijiste que se puede mostrar."
        >
          <Enlace
            alInicio
            testID="no-mostrar"
            titulo="No mostrarla"
            deshabilitado={envio.enviando}
            onPress={() => mostrarHabitada(false)}
          />
        </AvisoV6>
      ) : conUbicacion ? (
        <AvisoV6
          testID="no-sale-ubicacion"
          dibujo="pin"
          titulo="No sale en el anuncio"
          texto={`${textoFotoNoSale('CON_UBICACION')}.`}
        />
      ) : null}
      {mirando ? (
        <HojaInferior
          visible
          onCerrar={() => {
            if (!envio.enviando) setMirando(false);
          }}
          accessibilityLabel="Mostrar la foto en el anuncio"
          testID="hoja-mostrar-foto"
        >
          <Grupo>
            <Seccion>¿Se puede mostrar?</Seccion>
            <PortadaInmueble
              url={foto.foto_url}
              variante="grande"
              inmuebleId={`ficha:${foto.id}`}
              descripcion={`Foto de ${foto.espacio}`}
              ampliable
            />
            <Cuerpo>
              La va a ver cualquiera. Mira que no salgan personas, papeles ni cosas de quien vivía ahí. Toca la foto para
              acercarla.
            </Cuerpo>
            <Boton
              testID="si-mostrarla"
              titulo="Sí, mostrarla"
              tituloCargando="Guardando…"
              cargando={envio.enviando}
              // Sin verla no se muestra.
              deshabilitado={!foto.foto_url}
              onPress={() => mostrarHabitada(true)}
            />
            <Enlace titulo="Dejarla por fuera" deshabilitado={envio.enviando} onPress={() => setMirando(false)} />
          </Grupo>
        </HojaInferior>
      ) : null}
      <Grupo>
        <Apoyo>{`Es la ${puesto + 1} de ${ids.length}`}</Apoyo>
        {puesto > 0 ? (
          <Enlace
            alInicio
            titulo="Ponerla antes"
            deshabilitado={envio.enviando}
            onPress={() => mover(-1)}
          />
        ) : null}
        {puesto < ids.length - 1 ? (
          <Enlace
            alInicio
            titulo="Ponerla después"
            deshabilitado={envio.enviando}
            onPress={() => mover(1)}
          />
        ) : null}
        <Boton
          variante="secundario"
          titulo="Repetir la foto"
          icono="camara"
          deshabilitado={envio.enviando}
          onPress={() => void repetir()}
        />
        {aviso ? <Aviso tono="advertencia" mensaje={aviso} /> : null}
        <Enlace titulo="Quitar la foto" deshabilitado={envio.enviando} onPress={quitar} />
      </Grupo>
    </Formulario>
  );
}

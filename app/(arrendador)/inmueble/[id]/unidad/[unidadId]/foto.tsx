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
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { Apoyo } from '@/componentes/v6/Textos';
import { useFicha } from '@/consultas/ficha';
import { useEnvio } from '@/consultas/useEnvio';
import { ZONA_MAXIMO } from '@/contratos/zonas';
import { esFicha, moverFoto } from '@/ficha/reglas';
import { prepararFoto } from '@/utilidades/comprobante';
import { formatearFechaLarga } from '@/utilidades/fechas';
import { generarClaveIdempotencia } from '@/utilidades/idempotencia';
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
        detalle="Si la ocultas, no se escoge sola para la entrega"
        valor={visible}
        deshabilitado={envio.enviando}
        onCambiar={setVisible}
      />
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

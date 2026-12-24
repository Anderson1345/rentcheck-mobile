import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { View } from 'react-native';

import { mensajeDeError } from '../../api/errores';
import type { Inmueble } from '../../api/inmuebles';
import { clavesInmuebles, useQuitarPortada, useSubirPortada } from '../../consultas/inmuebles';
import { Aviso } from '../Aviso';
import { HojaInferior } from '../v6/HojaInferior';
import { Enlace } from '../v6/Acciones';
import { Boton } from '../v6/Boton';
import { dibujoDeInmueble } from '../v6/lugares';
import { Grupo } from '../v6/Pantalla';
import { Cuerpo, Seccion } from '../v6/Textos';
import { SeccionFoto } from './SeccionFoto';
import { useSubidaFoto } from './useSubidaFoto';

/** La portada de un inmueble: ponerla, cambiarla, verla en grande y quitarla (con confirmación). */
export function PortadaEditable({ inmueble }: { inmueble: Inmueble }) {
  const subirPortada = useSubirPortada(inmueble.id);
  const quitarPortada = useQuitarPortada(inmueble.id);
  // No se suscribe al inmueble: al eliminarlo, volvería a pedirlo y daría 404.
  const cliente = useQueryClient();
  const subida = useSubidaFoto((foto) => subirPortada.mutateAsync(foto));
  const [confirmar, setConfirmar] = useState(false);
  const [errorQuitar, setErrorQuitar] = useState<string | null>(null);
  const quitando = useRef(false);

  async function quitar() {
    if (quitando.current || subida.subiendo || !inmueble.foto_portada_url) return;
    quitando.current = true;
    setErrorQuitar(null);
    try {
      await quitarPortada.mutateAsync();
      subida.descartar();
    } catch (falla) {
      setErrorQuitar(mensajeDeError(falla));
    } finally {
      setConfirmar(false);
      quitando.current = false;
    }
  }
  function cerrar() {
    if (!quitando.current) setConfirmar(false);
  }

  return (
    <View style={{ gap: 12 }}>
      <SeccionFoto
        url={inmueble.foto_portada_url}
        claveCache={inmueble.id}
        cachePolicy="memory"
        dibujo={dibujoDeInmueble(inmueble.unidades)}
        descripcion={`Foto de portada de ${inmueble.direccion}`}
        nota={
          inmueble.foto_portada_url
            ? undefined
            : 'Es opcional. Mientras no haya foto, usamos este dibujo.'
        }
        subida={subida}
        deshabilitado={quitarPortada.isPending}
        onElegida={(foto) => {
          if (quitando.current) return;
          setErrorQuitar(null);
          void subida.elegir(foto);
        }}
        onQuitar={inmueble.foto_portada_url ? () => setConfirmar(true) : undefined}
        alFallarUrl={() =>
          void cliente.refetchQueries(
            { queryKey: clavesInmuebles.detalle(inmueble.id), exact: true },
            { cancelRefetch: false },
          )
        }
      />
      {errorQuitar ? <Aviso mensaje={errorQuitar} /> : null}
      <HojaInferior
        testID="hoja-quitar-portada"
        visible={confirmar}
        onCerrar={cerrar}
        accessibilityLabel="Confirmar quitar foto de portada"
      >
        <Grupo>
          <Seccion>¿Quitar la foto de portada?</Seccion>
          <Cuerpo>Podrás agregar otra foto cuando quieras.</Cuerpo>
          <Boton
            titulo="Sí, quitar foto"
            tituloCargando="Quitando foto…"
            cargando={quitarPortada.isPending}
            onPress={() => void quitar()}
          />
          <Enlace titulo="Cancelar" deshabilitado={quitarPortada.isPending} onPress={cerrar} />
        </Grupo>
      </HojaInferior>
    </View>
  );
}

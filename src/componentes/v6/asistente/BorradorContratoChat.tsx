import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { View } from 'react-native';

import { claveDeMensaje, type MensajeChat } from '@/asistente/conversacion';
import { cambiarMensaje, entregar } from '@/asistente/memoria';
import type { BorradorDeContrato } from '@/asistente/respuesta';
import { datosDelContrato, textoDeFaltantes } from '@/asistente/textos';
import { HojaInferior } from '@/componentes/v6/HojaInferior';
import { clavesContratos } from '@/consultas/contratos';
import { clavesInmuebles } from '@/consultas/inmuebles';
import { guardarBorrador, leerBorrador } from '@/contratos/borrador';
import { borradorDesdeAsistente } from '@/contratos/borradorAsistente';
import { hoyBogota } from '@/utilidades/fechas';

import { Enlace } from '../Acciones';
import { Boton } from '../Boton';
import { useBorradorContrato } from '../nuevo-contrato/useBorradorContrato';
import { OpcionConCirculo } from '../Opciones';
import { Grupo } from '../Pantalla';
import { Apoyo, Cuerpo, Seccion } from '../Textos';
import { DatoBorrador, ErrorBorrador, MarcoBorrador, Ojo } from './MarcoBorrador';

interface Props {
  mensaje: MensajeChat;
  borrador: BorradorDeContrato;
  reemplazado: boolean;
}

/**
 * El contrato que se armó con una frase. Desde aquí no se crea nada: «Revisar contrato» abre el formulario de
 * siempre con los datos puestos y «Guardar borrador» lo deja en el teléfono para después.
 */
export function BorradorContratoChat({ mensaje, borrador, reemplazado }: Props) {
  const router = useRouter();
  const cliente = useQueryClient();
  const { borrador: enTelefono, arrendadorId } = useBorradorContrato();
  const [hoja, setHoja] = useState<'revisar' | 'guardar' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ocupado = useRef(false);

  const clave = claveDeMensaje(mensaje);
  const guardado = enTelefono?.delAsistente === clave;
  const { uso } = mensaje;
  const activo = !uso && !reemplazado;
  const elegida = borrador.opciones_unidad.find((o) => o.unidad_id === mensaje.elegido) ?? null;
  const faltaUnidad = borrador.datos.unidad_id === null && elegida === null;
  const falta = textoDeFaltantes(borrador, elegida !== null);

  const preparar = () => borradorDesdeAsistente(borrador, elegida, hoyBogota(), clave);

  /** Una acción a la vez: un doble toque no abre dos pantallas ni guarda dos veces. */
  async function unaVez(accion: () => Promise<void>) {
    if (ocupado.current) return;
    ocupado.current = true;
    try {
      await accion();
    } finally {
      ocupado.current = false;
    }
  }

  const continuarGuardado = () => router.push('/contrato/nuevo?continuar=1');

  function usarNuevo() {
    entregar({ tipo: 'CONTRATO', borrador: preparar() });
    // El formulario arranca con lo último del servidor: la unidad pudo ocuparse desde la respuesta.
    void cliente.invalidateQueries({ queryKey: clavesInmuebles.lista });
    void cliente.invalidateQueries({ queryKey: clavesContratos.todos, exact: true });
    router.push('/contrato/nuevo?desde=asistente');
  }

  const revisar = () =>
    unaVez(async () => {
      setError(null);
      const actual = arrendadorId ? await leerBorrador(arrendadorId) : null;
      if (actual?.delAsistente === clave) continuarGuardado();
      else if (actual) setHoja('revisar');
      else usarNuevo();
    });

  const guardar = (reemplazar: boolean) =>
    unaVez(async () => {
      setError(null);
      if (!reemplazar && arrendadorId && (await leerBorrador(arrendadorId))) {
        setHoja('guardar');
        return;
      }
      setHoja(null);
      const resultado = arrendadorId ? await guardarBorrador(arrendadorId, preparar()) : 'FALLO';
      if (resultado !== 'GUARDADO') setError('No pudimos guardar el borrador en este teléfono.');
    });

  return (
    <MarcoBorrador
      titulo={uso ? 'Contrato creado' : 'Contrato por revisar'}
      estado={
        uso
          ? 'Ya está en Contratos'
          : reemplazado
            ? 'Reemplazado por uno más reciente'
            : 'Aún no se ha creado'
      }
      datos={datosDelContrato(borrador, elegida).map((dato) => (
        <DatoBorrador key={dato.nombre} {...dato} />
      ))}
    >
      {activo ? (
        <>
          {borrador.datos.unidad_id === null && borrador.opciones_unidad.length > 0 && !guardado ? (
            <Grupo>
              <Cuerpo>{faltaUnidad ? 'Elige la unidad' : 'Unidad elegida'}</Cuerpo>
              <View accessibilityRole="radiogroup" testID="opciones-unidad">
                {borrador.opciones_unidad.map((opcion) => (
                  <OpcionConCirculo
                    key={opcion.unidad_id}
                    titulo={opcion.unidad}
                    detalle={
                      [opcion.direccion, opcion.libre ? null : 'Ya tiene contrato'].filter(Boolean).join(', ') ||
                      undefined
                    }
                    elegida={opcion.unidad_id === mensaje.elegido}
                    onElegir={() => cambiarMensaje(mensaje.id, () => ({ elegido: opcion.unidad_id }))}
                  />
                ))}
              </View>
            </Grupo>
          ) : null}
          {falta ? <Apoyo>{falta}</Apoyo> : null}
          {borrador.avisos.map(({ mensaje: aviso }) => (
            <Ojo key={aviso}>{`Ojo: ${aviso}`}</Ojo>
          ))}
          <Boton titulo="Revisar contrato" onPress={() => void revisar()} />
          {guardado ? (
            <Boton
              titulo="Guardado en Contratos"
              icono="visto"
              variante="secundario"
              accessibilityLabel="Guardado en Contratos. Ver"
              onPress={() => router.push('/contratos-arrendador')}
            />
          ) : (
            <Boton
              titulo="Guardar borrador"
              icono="visto"
              variante="secundario"
              onPress={() => void guardar(false)}
            />
          )}
          {error ? <ErrorBorrador mensaje={error} /> : null}
          <Apoyo>Guardarlo lo deja en este teléfono; no crea el contrato.</Apoyo>
        </>
      ) : uso?.tipo === 'CONTRATO_CREADO' ? (
        <Boton
          titulo="Ver contrato"
          variante="secundario"
          onPress={() => router.push({ pathname: '/contrato/[id]', params: { id: uso.contratoId } })}
        />
      ) : null}

      {hoja ? (
        <HojaInferior
          visible
          onCerrar={() => setHoja(null)}
          accessibilityLabel="Ya tienes un borrador guardado"
        >
          <Grupo>
            <Seccion>Ya tienes un borrador guardado</Seccion>
            {hoja === 'revisar' ? (
              <>
                <Cuerpo>
                  Es otro contrato a medias. Si usas el nuevo, el guardado sigue en Contratos mientras no
                  guardes otro encima.
                </Cuerpo>
                <Boton
                  titulo="Usar el nuevo"
                  onPress={() => {
                    setHoja(null);
                    usarNuevo();
                  }}
                />
                <Boton
                  titulo="Continuar el guardado"
                  variante="secundario"
                  onPress={() => {
                    setHoja(null);
                    continuarGuardado();
                  }}
                />
                <Enlace titulo="Cancelar" onPress={() => setHoja(null)} />
              </>
            ) : (
              <>
                <Cuerpo>Solo se guarda uno. Si guardas este, el anterior se borra.</Cuerpo>
                <Boton titulo="Reemplazar el guardado" icono="visto" onPress={() => void guardar(true)} />
                <Boton
                  titulo="Dejar el que está"
                  icono="cerrar"
                  variante="secundario"
                  onPress={() => setHoja(null)}
                />
              </>
            )}
          </Grupo>
        </HojaInferior>
      ) : null}
    </MarcoBorrador>
  );
}

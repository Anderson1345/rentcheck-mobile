import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { claveDeMensaje, type MensajeChat } from '@/asistente/conversacion';
import { cambiarMensaje, entregar } from '@/asistente/memoria';
import type { BorradorDeContrato } from '@/asistente/respuesta';
import { datosDelContrato, textoDeFaltantes } from '@/asistente/textos';
import { HojaInferior } from '@/componentes/v2/HojaInferior';
import { clavesContratos } from '@/consultas/contratos';
import { clavesInmuebles } from '@/consultas/inmuebles';
import { guardarBorrador, leerBorrador } from '@/contratos/borrador';
import { borradorDesdeAsistente } from '@/contratos/borradorAsistente';
import { hoyBogota } from '@/utilidades/fechas';

import { Boton } from '../Boton';
import { BotonTexto } from '../BotonTexto';
import { estilosPaso, FilaEleccion, MensajeError } from '../formulario/Controles';
import { useBorradorContrato } from '../../v6/nuevo-contrato/useBorradorContrato';
import { Titular } from '../Titular';
import { DatoBorrador, estilosBorrador, MarcoBorrador } from './MarcoBorrador';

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
    >
      {datosDelContrato(borrador, elegida).map((dato) => (
        <DatoBorrador key={dato.nombre} {...dato} />
      ))}

      {activo ? (
        <>
          {borrador.datos.unidad_id === null && borrador.opciones_unidad.length > 0 && !guardado ? (
            <View accessibilityRole="radiogroup" testID="opciones-unidad">
              <Text style={estilosPaso.etiqueta}>
                {faltaUnidad ? 'Elige la unidad' : 'Unidad elegida'}
              </Text>
              {borrador.opciones_unidad.map((opcion) => (
                <FilaEleccion
                  key={opcion.unidad_id}
                  elegida={opcion.unidad_id === mensaje.elegido}
                  accessibilityLabel={[
                    opcion.unidad,
                    opcion.direccion,
                    opcion.libre ? null : 'Ya tiene contrato',
                  ]
                    .filter(Boolean)
                    .join(', ')}
                  onElegir={() => cambiarMensaje(mensaje.id, () => ({ elegido: opcion.unidad_id }))}
                >
                  <Text style={estilosPaso.titulo}>{opcion.unidad}</Text>
                  {opcion.direccion ? (
                    <Text style={estilosPaso.detalle}>{opcion.direccion}</Text>
                  ) : null}
                  {opcion.libre ? null : <Text style={estilosBorrador.aviso}>Ya tiene contrato</Text>}
                </FilaEleccion>
              ))}
            </View>
          ) : null}
          {falta ? <Text style={estilosBorrador.nota}>{falta}</Text> : null}
          {borrador.avisos.map(({ mensaje: aviso }) => (
            <Text key={aviso} style={estilosBorrador.aviso}>{`Ojo: ${aviso}`}</Text>
          ))}
          <View style={estilosBorrador.botones}>
            <Boton titulo="Revisar contrato" onPress={() => void revisar()} />
            {guardado ? (
              <Boton
                titulo="Guardado en Contratos"
                icono="aprobar"
                variante="linea"
                accessibilityLabel="Guardado en Contratos. Ver"
                onPress={() => router.push('/contratos-arrendador')}
              />
            ) : (
              <Boton titulo="Guardar borrador" variante="linea" onPress={() => void guardar(false)} />
            )}
            {error ? <MensajeError mensaje={error} /> : null}
            <Text style={estilosBorrador.nota}>
              Guardarlo lo deja en este teléfono; no crea el contrato.
            </Text>
          </View>
        </>
      ) : uso?.tipo === 'CONTRATO_CREADO' ? (
        <BotonTexto
          titulo="Ver contrato"
          icono="flecha"
          iconoAlFinal
          onPress={() => router.push({ pathname: '/contrato/[id]', params: { id: uso.contratoId } })}
        />
      ) : null}

      {hoja ? (
        <HojaInferior
          visible
          onCerrar={() => setHoja(null)}
          accessibilityLabel="Ya tienes un borrador guardado"
        >
          <View style={estilosBorrador.hoja}>
            <Titular nivel="seccion">Ya tienes un borrador guardado</Titular>
            {hoja === 'revisar' ? (
              <>
                <Text style={estilosBorrador.nota}>
                  Es otro contrato a medias. Si usas el nuevo, el guardado sigue en Contratos mientras no
                  guardes otro encima.
                </Text>
                <Boton
                  titulo="Usar el nuevo"
                  onPress={() => {
                    setHoja(null);
                    usarNuevo();
                  }}
                />
                <Boton
                  titulo="Continuar el guardado"
                  variante="linea"
                  onPress={() => {
                    setHoja(null);
                    continuarGuardado();
                  }}
                />
                <BotonTexto titulo="Cancelar" onPress={() => setHoja(null)} style={estilos.centrado} />
              </>
            ) : (
              <>
                <Text style={estilosBorrador.nota}>
                  Solo se guarda uno. Si guardas este, el anterior se borra.
                </Text>
                <Boton titulo="Reemplazar el guardado" onPress={() => void guardar(true)} />
                <Boton
                  titulo="Dejar el que está"
                  variante="linea"
                  onPress={() => setHoja(null)}
                />
              </>
            )}
          </View>
        </HojaInferior>
      ) : null}
    </MarcoBorrador>
  );
}

const estilos = StyleSheet.create({ centrado: { alignSelf: 'center' } });

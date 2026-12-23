import { useRouter } from 'expo-router';
import { Text, View } from 'react-native';

import { claveDeMensaje, type MensajeChat } from '@/asistente/conversacion';
import { cambiarMensaje, entregar } from '@/asistente/memoria';
import type { BorradorDeArreglo } from '@/asistente/respuesta';

import { urgenciaArreglo } from '../arreglos/textos';
import { Boton } from '../Boton';
import { estilosPaso, FilaEleccion } from '../formulario/Controles';
import { DatoBorrador, estilosBorrador, MarcoBorrador } from './MarcoBorrador';

interface Props {
  mensaje: MensajeChat;
  borrador: BorradorDeArreglo;
  reemplazado: boolean;
}

/** La solicitud que se armó con lo que contó el inquilino; se envía desde «Nueva solicitud», no desde aquí. */
export function BorradorArregloChat({ mensaje, borrador, reemplazado }: Props) {
  const router = useRouter();
  const opciones = borrador.opciones_contrato;
  const elegida = opciones.find((o) => o.contrato_id === mensaje.elegido);
  const contratoId = borrador.contrato_id ?? elegida?.contrato_id ?? null;
  const unidad = borrador.unidad ?? elegida?.unidad;
  const enviada = mensaje.uso !== undefined;

  function revisar() {
    if (contratoId === null) return;
    entregar({
      tipo: 'ARREGLO',
      clave: claveDeMensaje(mensaje),
      contratoId,
      descripcion: borrador.descripcion,
      urgencia: borrador.urgencia,
    });
    router.push('/nueva-solicitud?desde=asistente');
  }

  return (
    <MarcoBorrador
      titulo={enviada ? 'Solicitud enviada' : 'Solicitud por revisar'}
      estado={
        enviada
          ? 'Tu arrendador ya la puede ver'
          : reemplazado
            ? 'Reemplazada por una más reciente'
            : 'Aún no se ha enviado'
      }
    >
      {unidad ? <DatoBorrador nombre="Unidad" valor={unidad} /> : null}
      <DatoBorrador nombre="Qué pasa" valor={borrador.descripcion} />
      <DatoBorrador nombre="Urgencia" valor={urgenciaArreglo[borrador.urgencia]} />
      {enviada || reemplazado ? null : (
        <>
          {borrador.contrato_id === null && opciones.length > 0 ? (
            <View accessibilityRole="radiogroup" testID="opciones-contrato">
              <Text style={estilosPaso.etiqueta}>
                {elegida ? 'Unidad elegida' : 'Elige la unidad'}
              </Text>
              {opciones.map((o) => (
                <FilaEleccion
                  key={o.contrato_id}
                  elegida={o.contrato_id === mensaje.elegido}
                  accessibilityLabel={[o.unidad, o.direccion].filter(Boolean).join(', ')}
                  onElegir={() => cambiarMensaje(mensaje.id, () => ({ elegido: o.contrato_id }))}
                >
                  <Text style={estilosPaso.titulo}>{o.unidad}</Text>
                  {o.direccion ? <Text style={estilosPaso.detalle}>{o.direccion}</Text> : null}
                </FilaEleccion>
              ))}
            </View>
          ) : null}
          <View style={estilosBorrador.botones}>
            <Boton
              titulo="Revisar solicitud"
              variante="ambar"
              deshabilitado={contratoId === null}
              onPress={revisar}
            />
            <Text style={estilosBorrador.nota}>Ahí puedes agregar una foto antes de enviarla.</Text>
          </View>
        </>
      )}
    </MarcoBorrador>
  );
}

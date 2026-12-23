import { useRouter } from 'expo-router';
import { type ReactNode, useEffect } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';

import type { MensajeChat } from '@/asistente/conversacion';
import { cambiarMensaje } from '@/asistente/memoria';
import type { BorradorDeCobros, CobroPropuesto } from '@/asistente/respuesta';
import { puedeContactar } from '@/cobro/horario';
import { type Moroso, useRecordatorioMoroso } from '@/cobro/useRecordatorio';
import {
  AvisoFueraDeHorario,
  NotaRecordatorio,
  TEXTO_SIN_TELEFONO,
  useAhora,
} from '@/componentes/cobro/BotonRecordatorio';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { usePanelArrendador } from '@/consultas/panel';
import {
  abrioWhatsApp,
  marcaDeFila,
  noAbrio,
  type Recorrido,
  RECORRIDO_INICIAL,
  textoAtraso,
  volvio,
} from '@/inicio/cobrar';
import { fuentes, v5 } from '@/tema';
import { centavosAPesosTexto } from '@/utilidades/dinero';

import { BotonTexto } from '../BotonTexto';
import { Cifra } from '../Cifra';
import { MensajeError } from '../formulario/Controles';
import { IconoV5 } from '../iconos/IconoV5';
import { TEXTO_YA_ABIERTO_HOY } from '../inicio/FilaMoroso';
import { DatoBorrador, estilosBorrador, MarcoBorrador } from './MarcoBorrador';

interface Props {
  mensaje: MensajeChat;
  borrador: BorradorDeCobros;
  reemplazado: boolean;
}

/**
 * Los cobros que preparó el asistente. Cada «Escribir» es un toque de la persona, uno por contrato, con las
 * mismas reglas de Cobrar (src/cobro/useRecordatorio). El teléfono, el saldo y el mensaje salen del Panel de
 * ahora, no del borrador: entre la respuesta y el toque alguien pudo pagar.
 */
export function BorradorCobrosChat({ mensaje, borrador, reemplazado }: Props) {
  const router = useRouter();
  const consulta = usePanelArrendador();
  useRefrescarAlEnfocar(consulta);
  const { data: panel } = consulta;
  const ahora = useAhora();
  const recorrido = mensaje.recorrido ?? RECORRIDO_INICIAL;
  const { id } = mensaje;

  // Volver a la app (o a esta pantalla) después de abrir WhatsApp.
  useEffect(() => {
    const cerrar = () =>
      cambiarMensaje(id, (m) => (m.recorrido ? { recorrido: volvio(m.recorrido) } : {}));
    cerrar();
    const suscripcion = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') cerrar();
    });
    return () => suscripcion.remove();
  }, [id]);

  const cambiarRecorrido = (cambio: (r: Recorrido) => Recorrido) =>
    cambiarMensaje(id, (m) => ({ recorrido: cambio(m.recorrido ?? RECORRIDO_INICIAL) }));

  const deudas = new Map(panel?.morosos.map((m) => [m.contrato_id, m]));
  // El Panel trae hasta 50: si hay más, no estar en la lista no prueba que ya no deba.
  const listaRecortada = panel !== undefined && panel.mora.contratos > panel.morosos.length;
  const vigentes = borrador.contratos.map((c) => c.contrato_id).filter((c) => deudas.has(c));
  const abiertos = recorrido.abiertos.length;
  const total = borrador.contratos.length;
  const completo = abiertos > 0 && borrador.contratos.every((c) => recorrido.abiertos.includes(c.contrato_id));

  return (
    <MarcoBorrador
      titulo={completo ? 'Abierto en WhatsApp' : 'Cobros listos para enviar'}
      estado={
        reemplazado
          ? 'Reemplazado por uno más reciente'
          : completo
            ? 'El envío lo terminas allá'
            : abiertos > 0
              ? `Abierto en WhatsApp: ${abiertos} de ${total}`
              : 'Aún no se ha enviado'
      }
    >
      <DatoBorrador nombre="Total por cobrar" valor={centavosAPesosTexto(borrador.total_centavos)} />
      {!reemplazado && !puedeContactar(ahora) ? <AvisoFueraDeHorario /> : null}
      <View>
        {borrador.contratos.map((cobro) => {
          const { contrato_id: contratoId } = cobro;
          const deuda = deudas.get(contratoId);
          const marca = marcaDeFila(recorrido, vigentes, contratoId);
          if (deuda && !reemplazado) {
            return (
              <CobroConDeuda
                key={contratoId}
                cobro={cobro}
                deuda={deuda}
                ahora={ahora}
                marca={marca}
                onAbriendo={() => cambiarRecorrido((r) => abrioWhatsApp(r, contratoId))}
                onNoAbrio={() => cambiarRecorrido(noAbrio)}
              />
            );
          }
          return (
            <Cobro key={contratoId} cobro={cobro} marca={marca === 'abierto' ? marca : null}>
              {panel === undefined || reemplazado ? null : (
                <Text style={estilosBorrador.nota}>
                  {listaRecortada
                    ? 'No pudimos confirmar si aún debe. Míralo en Pagos.'
                    : 'Ya no debe: no hace falta escribirle.'}
                </Text>
              )}
            </Cobro>
          );
        })}
      </View>
      {panel === undefined && !reemplazado ? (
        consulta.isPending ? (
          <Text style={estilosBorrador.nota}>Buscando los teléfonos…</Text>
        ) : (
          <>
            <MensajeError mensaje="No pudimos traer los teléfonos." />
            <BotonTexto titulo="Reintentar" onPress={() => void consulta.refetch()} />
          </>
        )
      ) : null}
      {borrador.omitidos > 0 ? (
        <Text style={estilosBorrador.nota}>
          {borrador.omitidos === 1
            ? 'Queda 1 contrato por fuera de esta lista.'
            : `Quedan ${borrador.omitidos} contratos por fuera de esta lista.`}
        </Text>
      ) : null}
      {reemplazado ? null : (
        <>
          <BotonTexto
            titulo="Ver todos en Cobrar"
            icono="flecha"
            iconoAlFinal
            onPress={() => router.push('/cobrar')}
          />
          <NotaRecordatorio />
        </>
      )}
    </MarcoBorrador>
  );
}

type Marca = 'abierto' | 'sigue' | null;

/** Una fila: quién, dónde, cuánto y hace cuánto. Con el Panel a mano, las cifras son las de ahora. */
function Cobro({ cobro, deuda, marca, children }: {
  cobro: CobroPropuesto;
  deuda?: Moroso;
  marca: Marca;
  children?: ReactNode;
}) {
  const saldo = centavosAPesosTexto(deuda?.monto_centavos ?? cobro.saldo_centavos);
  const atraso = textoAtraso(deuda?.periodos ?? cobro.periodos, deuda?.dias_mora ?? cobro.dias_mora);
  const nombre = cobro.inquilino ?? cobro.unidad;
  return (
    <View
      testID={`cobro-${cobro.contrato_id}`}
      style={[estilos.fila, marca === 'sigue' && estilos.sigue]}
    >
      {marca === 'sigue' ? <Text style={estilosBorrador.aviso}>Sigue</Text> : null}
      <View
        accessible
        accessibilityLabel={[nombre, cobro.inquilino ? cobro.unidad : null, saldo, atraso]
          .filter(Boolean)
          .join(', ')}
        style={estilos.datos}
      >
        <View style={estilos.quien}>
          <Text style={estilos.nombre}>{nombre}</Text>
          {cobro.inquilino ? <Text style={estilosBorrador.nota}>{cobro.unidad}</Text> : null}
        </View>
        <View style={estilos.cuanto}>
          <Cifra tamano={16} fuerte color={v5.colores.ladrilloTexto}>
            {saldo}
          </Cifra>
          <Text style={estilos.atraso}>{atraso}</Text>
        </View>
      </View>
      {marca === 'abierto' ? (
        <View style={estilos.abierto}>
          <IconoV5 nombre="aprobar" tamano={16} color={v5.colores.texto} />
          <Text style={estilosBorrador.nota}>Abierto</Text>
        </View>
      ) : null}
      {children}
    </View>
  );
}

function CobroConDeuda({ cobro, deuda, ahora, marca, onAbriendo, onNoAbrio }: {
  cobro: CobroPropuesto;
  deuda: Moroso;
  ahora: Date;
  marca: Marca;
  onAbriendo: () => void;
  onNoAbrio: () => void;
}) {
  const recordatorio = useRecordatorioMoroso(deuda, { ahora, onAbriendo, onNoAbrio });
  const { motivo } = recordatorio;
  return (
    <Cobro cobro={cobro} deuda={deuda} marca={marca}>
      {marca === 'abierto' ? null : (
        <BotonTexto
          titulo="Escribir"
          accessibilityLabel={`Escribir a ${cobro.inquilino ?? cobro.unidad}`}
          deshabilitado={recordatorio.bloqueado}
          onPress={() => void recordatorio.escribir()}
        />
      )}
      {motivo === 'sin_telefono' ? <Text style={estilosBorrador.nota}>{TEXTO_SIN_TELEFONO}</Text> : null}
      {motivo === 'ya_enviado' && marca !== 'abierto' ? (
        <Text style={estilosBorrador.nota}>{TEXTO_YA_ABIERTO_HOY}</Text>
      ) : null}
      {recordatorio.fallo ? <MensajeError mensaje="No pudimos abrir WhatsApp." /> : null}
    </Cobro>
  );
}

const estilos = StyleSheet.create({
  fila: {
    paddingVertical: 10,
    gap: 4,
    borderTopWidth: 1,
    borderTopColor: v5.colores.divisor,
  },
  sigue: { backgroundColor: v5.colores.resaltado },
  datos: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', columnGap: 12, rowGap: 2 },
  quien: { flexGrow: 1, flexShrink: 1, flexBasis: 120 },
  cuanto: { flexShrink: 1 },
  nombre: { fontFamily: fuentes.extranegrita, fontSize: 16, lineHeight: 22, color: v5.colores.tinta },
  atraso: { fontFamily: fuentes.negrita, fontSize: 14, lineHeight: 20, color: v5.colores.ladrilloTexto },
  abierto: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});

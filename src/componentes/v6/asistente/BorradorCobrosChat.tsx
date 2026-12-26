import { useRouter } from 'expo-router';
import { type ReactNode, useEffect } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';

import type { MensajeChat } from '@/asistente/conversacion';
import { cambiarMensaje } from '@/asistente/memoria';
import type { BorradorDeCobros, CobroPropuesto } from '@/asistente/respuesta';
import { puedeContactar } from '@/cobro/horario';
import { type Moroso, useRecordatorioMoroso } from '@/cobro/useRecordatorio';
import type { CuotaPorCobrar } from '@/cobro/whatsapp';
import {
  AvisoFueraDeHorario,
  NotaRecordatorio,
  TEXTO_SIN_TELEFONO,
  TEXTO_YA_ABIERTO_HOY,
  useAhora,
} from '@/componentes/v6/Recordatorio';
import { useConectando, useSinInternet } from '@/consultas/conexion';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { usePanelArrendador } from '@/consultas/panel';
import {
  abrioWhatsApp, cuotaVencidaDe,
  marcaDeFila,
  noAbrio,
  type Recorrido,
  RECORRIDO_INICIAL,
  textoAtraso,
  volvio,
} from '@/inicio/cobrar';
import { tipografiaV6, v6 } from '@/tema';
import { centavosAPesosTexto } from '@/utilidades/dinero';

import { Enlace } from '../Acciones';
import { Boton } from '../Boton';
import { fraseDeEspera } from '../MensajeConexion';
import { Apoyo } from '../Textos';
import { DatoBorrador, ErrorBorrador, MarcoBorrador } from './MarcoBorrador';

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
  const conectando = useConectando();
  const sinInternet = useSinInternet();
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
      datos={<DatoBorrador nombre="Total por cobrar" valor={centavosAPesosTexto(borrador.total_centavos)} />}
    >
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
                cuota={cuotaVencidaDe(panel, contratoId)}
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
                <Apoyo>
                  {listaRecortada
                    ? 'No pudimos confirmar si aún debe. Míralo en Pagos.'
                    : 'Ya no debe: no hace falta escribirle.'}
                </Apoyo>
              )}
            </Cobro>
          );
        })}
      </View>
      {panel === undefined && !reemplazado ? (
        consulta.isPending ? (
          <Apoyo>{conectando ? fraseDeEspera(sinInternet) : 'Buscando los teléfonos…'}</Apoyo>
        ) : (
          <>
            <ErrorBorrador mensaje="No pudimos traer los teléfonos." />
            <Enlace titulo="Reintentar" alInicio onPress={() => void consulta.refetch()} />
          </>
        )
      ) : null}
      {borrador.omitidos > 0 ? (
        <Apoyo>
          {borrador.omitidos === 1
            ? 'Queda 1 contrato por fuera de esta lista.'
            : `Quedan ${borrador.omitidos} contratos por fuera de esta lista.`}
        </Apoyo>
      ) : null}
      {reemplazado ? null : (
        <>
          <Enlace titulo="Ver todos en Pagos" alInicio onPress={() => router.push('/pagos-arrendador')} />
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
      {marca === 'sigue' ? <Text style={estilos.marca}>Sigue</Text> : null}
      <View
        accessible
        accessibilityLabel={[nombre, cobro.inquilino ? cobro.unidad : null, saldo, atraso]
          .filter(Boolean)
          .join(', ')}
        style={estilos.datos}
      >
        <View style={estilos.quien}>
          <Text style={estilos.nombre}>{nombre}</Text>
          {cobro.inquilino ? <Apoyo>{cobro.unidad}</Apoyo> : null}
        </View>
        <View style={estilos.cuanto}>
          <Text numberOfLines={1} style={estilos.saldo}>
            {saldo}
          </Text>
          <Text style={estilos.atraso}>{atraso}</Text>
        </View>
      </View>
      {marca === 'abierto' ? <Text style={estilos.marca}>Abierto</Text> : null}
      {children}
    </View>
  );
}

function CobroConDeuda({ cobro, deuda, cuota, ahora, marca, onAbriendo, onNoAbrio }: {
  cobro: CobroPropuesto;
  deuda: Moroso;
  /** Con un acuerdo se habla de la cuota vencida. */
  cuota: CuotaPorCobrar | null;
  ahora: Date;
  marca: Marca;
  onAbriendo: () => void;
  onNoAbrio: () => void;
}) {
  const recordatorio = useRecordatorioMoroso(deuda, { ahora, cuota, onAbriendo, onNoAbrio });
  const { motivo } = recordatorio;
  return (
    <Cobro cobro={cobro} deuda={deuda} marca={marca}>
      {cuota ? (
        <Apoyo>{`Tiene un acuerdo: se le cobra la cuota ${cuota.numero}, ${centavosAPesosTexto(cuota.falta_centavos)}.`}</Apoyo>
      ) : null}
      {marca === 'abierto' ? null : (
        <Boton
          titulo="Escribir"
          icono="whatsapp"
          variante="secundario"
          accessibilityLabel={`Escribir a ${cobro.inquilino ?? cobro.unidad}`}
          deshabilitado={recordatorio.bloqueado}
          onPress={() => void recordatorio.escribir()}
        />
      )}
      {motivo === 'sin_telefono' ? <Apoyo>{TEXTO_SIN_TELEFONO}</Apoyo> : null}
      {motivo === 'ya_enviado' && marca !== 'abierto' ? (
        <Apoyo>{TEXTO_YA_ABIERTO_HOY}</Apoyo>
      ) : null}
      {recordatorio.fallo ? <ErrorBorrador mensaje="No pudimos abrir WhatsApp." /> : null}
    </Cobro>
  );
}

const c = v6.colores;
const estilos = StyleSheet.create({
  fila: { gap: 8, paddingVertical: 14, borderTopWidth: 1, borderTopColor: c.guia },
  sigue: { marginHorizontal: -12, paddingHorizontal: 12, borderRadius: 18, backgroundColor: c.ambarSuave },
  datos: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', columnGap: 12, rowGap: 2 },
  quien: { flexGrow: 1, flexShrink: 1, flexBasis: 120 },
  cuanto: { flexShrink: 1 },
  nombre: { ...tipografiaV6.fila, color: c.tinta },
  saldo: { ...tipografiaV6.fila, fontVariant: ['tabular-nums'], color: c.rojo },
  atraso: { ...tipografiaV6.apoyo, fontFamily: tipografiaV6.fila.fontFamily, color: c.rojo },
  marca: { ...tipografiaV6.etiqueta, color: c.tinta },
});

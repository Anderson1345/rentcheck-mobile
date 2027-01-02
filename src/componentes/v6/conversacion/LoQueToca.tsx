// Lo que sigue, debajo del último mensaje: un solo botón negro, la visita y el WhatsApp.
import { type Href, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import type { Conversacion, ConversacionArrienda, ConversacionBusca, EstadoVisita, RolDeConversacion } from '../../../api/conversaciones';
import { yaPaso } from '../../../conversacion/horas';
import { conQuien, enFrase, esDeArrienda, textoChoque, visitaEnPalabras } from '../../../conversacion/textos';
import { rutaCharla } from '../../../portal/rutas';
import { Boton } from '../Boton';
import type { NombreDibujo } from '../dibujos';
import { Apoyo } from '../Textos';
import { Tira } from '../Tira';
import { useAhora } from './useAhora';
import { Whatsapp } from './Whatsapp';

const DIBUJO: Record<EstadoVisita, NombreDibujo> = {
  PROPUESTA: 'calendario',
  CONFIRMADA: 'calendario_ok',
  NINGUNO_SIRVE: 'calendario_x',
  CANCELADA: 'calendario_x',
  REEMPLAZADA: 'calendario',
  NO_VINO: 'calendario_x',
};

/** El contrato que salió de aquí: quien arrienda lo ve con los demás; quien preguntó, aquí hasta que lo acepte. */
export function rutaDelContrato(c: Conversacion[RolDeConversacion]): Href | null {
  if (c.contrato && esDeArrienda(c)) return { pathname: '/contrato/[id]', params: { id: c.contrato.id } };
  if (c.contrato?.aceptado_en) return { pathname: '/mi-contrato/[id]', params: { id: c.contrato.id } };
  return c.contrato || c.toca === 'ACEPTAR_CONTRATO' ? rutaCharla('inquilino', c.id, 'contrato') : null;
}

interface Props<R extends RolDeConversacion> {
  rol: R;
  charla: Conversacion[R];
  /** Se puede escribir y proponer. Si no, solo se mira. */
  sePuede: boolean;
  /** Hay algo por salir: todavía no se sabe qué sigue. */
  enviando: boolean;
}

export function LoQueToca<R extends RolDeConversacion>({ rol, charla, sePuede, enviando }: Props<R>) {
  const router = useRouter();
  const ahora = useAhora();
  const visita = visitaEnPalabras(charla, rol, ahora);
  const otra = enFrase(conQuien(charla).nombre, rol);
  const boton = esDeArrienda(charla)
    ? deQuienArrienda(charla, sePuede, ahora, otra)
    : deQuienBusca(charla as ConversacionBusca, sePuede);
  const choque = esDeArrienda(charla) ? textoChoque(charla.visita?.con_otra_visita ?? []) : null;
  return (
    <View testID="lo-que-toca" style={estilos.grupo}>
      {visita && charla.visita ? (
        <Tira
          testID="tarjeta-visita"
          fondo="azulSuave"
          dibujo={DIBUJO[charla.visita.estado] ?? 'calendario'}
          titulo={visita.titulo}
          dato={[visita.detalle, choque].filter(Boolean).join('. ') || undefined}
          onPress={() => router.push(rutaCharla(rol, charla.id, 'visita'))}
        />
      ) : null}
      {boton ? (
        <Boton
          titulo={boton.titulo}
          detalle={boton.detalle}
          icono={boton.agendar ? 'agendar' : undefined}
          onPress={() => router.push(boton.a)}
        />
      ) : null}
      {sePuede && !enviando && !boton && !visita && charla.toca === 'ESPERAR' ? (
        <Apoyo testID="te-avisamos" style={estilos.alCentro}>
          Te avisamos cuando responda.
        </Apoyo>
      ) : null}
      {sePuede ? <Whatsapp rol={rol} charla={charla} otra={otra} /> : null}
    </View>
  );
}

interface Sigue {
  titulo: string;
  detalle?: string;
  a: Href;
  agendar?: boolean;
}

function deQuienArrienda(c: ConversacionArrienda, sePuede: boolean, ahora: number, otra: string): Sigue | null {
  const contrato = rutaDelContrato(c);
  if (contrato) return { titulo: 'Ver el contrato', detalle: c.contrato?.aceptado_en ? undefined : `Falta que ${otra} lo acepte`, a: contrato };
  if (!sePuede) return null;
  const proponer = rutaCharla('arrendador', c.id, 'proponer');
  switch (c.visita?.estado) {
    case 'CONFIRMADA':
      return c.visita.escogido && yaPaso(c.visita.escogido, ahora)
        ? { titulo: `Arrendarle a ${otra}`, a: rutaCharla('arrendador', c.id, 'contrato') }
        : null;
    case 'PROPUESTA':
      return c.visita.horarios.every((h) => yaPaso(h, ahora)) ? { titulo: 'Proponer otros horarios', agendar: true, a: proponer } : null;
    case 'NINGUNO_SIRVE':
      return { titulo: 'Proponer otros horarios', agendar: true, a: proponer };
    default:
      return { titulo: 'Proponer una visita', agendar: true, a: proponer };
  }
}

function deQuienBusca(c: ConversacionBusca, sePuede: boolean): Sigue | null {
  const contrato = rutaDelContrato(c);
  if (contrato) {
    return c.contrato?.aceptado_en
      ? { titulo: 'Ver mi arriendo', a: contrato }
      : { titulo: 'Ver el contrato', detalle: 'Tu contrato está listo', a: contrato };
  }
  return sePuede && c.toca === 'ESCOGER_HORARIO' ? { titulo: 'Escoger un horario', a: rutaCharla('inquilino', c.id, 'visita') } : null;
}

const estilos = StyleSheet.create({
  grupo: { gap: 18 },
  alCentro: { textAlign: 'center' },
});

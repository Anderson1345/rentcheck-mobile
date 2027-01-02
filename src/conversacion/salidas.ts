// Lo que se abre en otra app del teléfono. La dirección solo viaja a la de mapas, que es a donde la persona pidió ir: nunca a
// una ruta de la app, a un archivo ni a los registros (R35).
import { Linking, Platform } from 'react-native';

import type { VisitaBusca } from '../api/conversaciones';

type Lugar = Pick<NonNullable<VisitaBusca['lugar']>, 'direccion' | 'ciudad'>;
const donde = ({ direccion, ciudad }: Lugar) => encodeURIComponent(`${direccion}, ${ciudad}`);
export const enlaceDeMapas = (lugar: Lugar, sistema: string = Platform.OS): string =>
  sistema === 'android' ? `geo:0,0?q=${donde(lugar)}` : sistema === 'ios' ? `maps://?q=${donde(lugar)}` : enMapasDelNavegador(lugar);
const enMapasDelNavegador = (lugar: Lugar) => `https://www.google.com/maps/search/?api=1&query=${donde(lugar)}`;

/** Segundos desde el 1 de enero de 2001, como los cuenta el calendario del iPhone. */
const DESDE_2001_S = 978_307_200;
/** El calendario del teléfono en ese día. No lleva la dirección ni con quién es. */
export const enlaceDeCalendario = (instante: string, sistema: string = Platform.OS): string =>
  sistema === 'ios'
    ? `calshow:${Math.floor(Date.parse(instante) / 1000) - DESDE_2001_S}`
    : `content://com.android.calendar/time/${Date.parse(instante)}`;

/** Sin app de mapas, en el navegador. Rechaza si no abrió ninguna. */
export const abrirMapas = (lugar: Lugar): Promise<unknown> =>
  Linking.openURL(enlaceDeMapas(lugar)).catch(() => Linking.openURL(enMapasDelNavegador(lugar)));
export const abrirCalendario = (instante: string): Promise<unknown> => Linking.openURL(enlaceDeCalendario(instante));

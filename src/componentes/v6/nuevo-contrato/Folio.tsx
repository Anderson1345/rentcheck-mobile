import { StyleSheet, Text, View } from 'react-native';

import { esPlantillaVivienda } from '../../../contratos/plantilla';
import { type BorradorContrato, normalizarDocumento } from '../../../contratos/esquemas';
import { tipografiaV6, v6 } from '../../../tema';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { Dibujo } from '../Dibujo';
import { PASO_NUEVO } from './pasos';

const c = v6.colores;
const POR_LLENAR = '_________';
/** Los párrafos que se ven a la vez: el que se está llenando y los de antes, sin empujar la pregunta hacia abajo. */
const VISIBLES = 2;

interface Dato {
  dato: string;
  testID?: string;
}
type Trozo = string | Dato;

export interface DatosFolio {
  arrendador: string;
  unidad: string;
  direccion: string;
  inquilino: string;
  cedula: string;
  valores: BorradorContrato;
}

const dato = (texto: string, testID?: string): Dato => ({ dato: texto.trim(), testID });
const fecha = (texto: string) => (texto ? formatearFechaLarga(texto) : '');

/** Una frase por paso: el contrato se escribe con cada respuesta. */
function parrafos({ arrendador, unidad, direccion, inquilino, cedula, valores: v }: DatosFolio): Trozo[][] {
  const deposito =
    v.plantilla && !esPlantillaVivienda(v.plantilla) && v.depositoCentavos ? v.depositoCentavos : null;
  const respaldo = v.datosFiador.trim();
  const reglas = v.condiciones.trim();
  const pago = [v.formaPago.toLowerCase(), v.datosRecaudo.trim()].filter(Boolean).join(', ');
  return [
    [`${arrendador} entrega en arriendo `, dato(unidad), ', en ', dato(direccion), '.'],
    ['Lo recibe ', dato(inquilino), ', con cédula ', dato(cedula), '.'],
    [
      'El arriendo es de ',
      dato(v.canonCentavos === null ? '' : centavosAPesosTexto(v.canonCentavos)),
      ' cada mes.',
      ...(deposito ? [' Entrega un depósito de ', dato(centavosAPesosTexto(deposito)), '.'] : []),
    ],
    [
      'Va del ',
      dato(fecha(v.fechaInicio), 'fecha-inicio'),
      ' al ',
      dato(fecha(v.fechaFin), 'fecha-fin'),
      '. Se paga el día ',
      dato(v.diaPago),
      ' de cada mes.',
    ],
    [v.formaPago === 'Efectivo' ? 'El pago se hace en ' : 'El pago se hace por ', dato(pago), '.'],
    respaldo ? ['Responde: ', dato(respaldo), '.'] : ['No lleva codeudor, fiador ni póliza.'],
    reglas ? ['También acuerdan: ', dato(reglas)] : ['Lleva las reglas normales de la plantilla.'],
  ];
}

export const documentoDe = (v: BorradorContrato) => normalizarDocumento(v.documento);

const enVoz = (trozos: Trozo[]) =>
  trozos.map((t) => (typeof t === 'string' ? t : t.dato || 'por llenar')).join('');

/** El contrato en papel mientras se arma: lo de este paso va resaltado. `entero`: todo hasta ese paso, con lo que ya se sabe
 *  resaltado. */
export function Folio({ paso, datos, entero = false }: { paso: number; datos: DatosFolio; entero?: boolean }) {
  const todos = parrafos(datos).slice(0, paso + 1);
  const desde = entero ? 0 : Math.max(0, todos.length - VISIBLES);
  return (
    <View
      testID="folio"
      accessible
      accessibilityLabel={`Así va el contrato. ${todos.slice(desde).map(enVoz).join(' ')}`}
      style={estilos.papel}
    >
      <Text style={estilos.titulo}>Contrato de arrendamiento</Text>
      {todos.slice(desde).map((trozos, i) => {
        const actual = entero || desde + i === paso;
        return (
          <Text key={desde + i} style={[estilos.parrafo, actual && { color: c.tinta }]}>
            {trozos.map((t, j) =>
              typeof t === 'string' ? (
                t
              ) : (
                <Text
                  key={j}
                  testID={t.testID}
                  style={[estilos.dato, actual && (!entero || t.dato !== '') && estilos.resaltado]}
                >
                  {t.dato || POR_LLENAR}
                </Text>
              ),
            )}
          </Text>
        );
      })}
      {/* Nunca al lado de una cifra de plata: el lápiz solo sale mientras el papel no la tiene. */}
      {paso < PASO_NUEVO.ARRIENDO ? (
        <>
          <View style={estilos.renglon} />
          <View style={[estilos.renglon, estilos.corto]} />
          <Dibujo nombre="lapiz" tamano={60} style={estilos.lapiz} />
        </>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  papel: {
    marginHorizontal: 6,
    paddingTop: 18,
    paddingBottom: 18,
    paddingHorizontal: 20,
    gap: 8,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
    backgroundColor: c.fondo,
    boxShadow: '0 10px 26px rgba(70,45,0,0.2)',
  },
  titulo: {
    ...tipografiaV6.etiqueta,
    paddingBottom: 6,
    borderBottomWidth: 2,
    borderBottomColor: c.tinta,
    color: c.tinta,
  },
  parrafo: { ...tipografiaV6.apoyo, lineHeight: 24, color: c.apoyo },
  dato: { fontFamily: tipografiaV6.etiqueta.fontFamily, color: c.tinta },
  resaltado: { backgroundColor: c.ambar },
  renglon: { height: 7, marginRight: 40, borderRadius: 4, backgroundColor: c.gris },
  corto: { marginRight: 130 },
  lapiz: { position: 'absolute', right: -6, bottom: -4 },
});

import { Pressable, StyleSheet, Text, View } from 'react-native';

import { CampoTexto } from '../../CampoTexto';
import type { BorradorContrato, ErroresPaso } from '../../../contratos/esquemas';
import { v5 } from '../../../tema';
import { CampoDinero } from '../../CampoDinero';
import { BotonTexto } from '../BotonTexto';
import { Ceja } from '../Ceja';
import { Cifra } from '../Cifra';
import { IconoV5 } from '../iconos/IconoV5';
import { Ayuda, estilosPaso } from '../formulario/Controles';
import { AVISO_PLANTILLAS } from './textos';

export interface FilaRevision {
  clave: 'unidad' | 'inquilino' | 'arriendo' | 'fechas' | 'pago';
  ceja: string;
  valor: string;
  detalle: string;
  paso: number;
}

interface Props {
  filas: FilaRevision[];
  /** La fila que se acaba de cambiar (se resalta un instante). */
  resaltada: FilaRevision['clave'] | null;
  onCambiar: (paso: number) => void;
  /** Lo que pasa al tocar «Crear contrato». */
  efectos: string[];
  valores: BorradorContrato;
  errores: ErroresPaso;
  cambiar: (parcial: Partial<BorradorContrato>) => void;
  vivienda: boolean;
  garantiasAbiertas: boolean;
  onAlternarGarantias: () => void;
}

/** Paso 6: todo en filas con «Cambiar», lo opcional plegado y lo que va a pasar. */
export function PasoRevisarV5({
  filas,
  resaltada,
  onCambiar,
  efectos,
  valores,
  errores,
  cambiar,
  vivienda,
  garantiasAbiertas,
  onAlternarGarantias,
}: Props) {
  return (
    <View style={estilosPaso.grupo}>
      <View style={estilos.filas}>
        {filas.map((fila) => (
          <View
            key={fila.clave}
            testID={`resumen-${fila.clave}`}
            style={[estilos.fila, resaltada === fila.clave && estilos.resaltada]}
          >
            <View style={estilos.textos}>
              <Ceja>{fila.ceja}</Ceja>
              <Text style={estilosPaso.titulo}>{fila.valor}</Text>
              {fila.detalle ? <Text style={estilosPaso.detalle}>{fila.detalle}</Text> : null}
            </View>
            <BotonTexto
              titulo="Cambiar"
              accessibilityLabel={`Cambiar ${fila.ceja.toLowerCase()}`}
              onPress={() => onCambiar(fila.paso)}
            />
          </View>
        ))}
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Garantías y condiciones"
        accessibilityState={{ expanded: garantiasAbiertas }}
        onPress={onAlternarGarantias}
        style={estilos.plegable}
      >
        <View style={estilos.textos}>
          <Text style={estilosPaso.titulo}>Garantías y condiciones</Text>
          <Text style={estilosPaso.detalle}>Opcional · codeudor, fiador, póliza o condiciones</Text>
        </View>
        <View style={garantiasAbiertas ? estilos.girada : null}>
          <IconoV5 nombre="adelante" tamano={18} grosor={2.2} />
        </View>
      </Pressable>
      {garantiasAbiertas ? (
        <View style={estilosPaso.grupo}>
          <CampoTexto
            etiqueta="Codeudor, fiador o póliza"
            valor={valores.datosFiador}
            onCambio={(datosFiador) => cambiar({ datosFiador })}
            autoCapitalize="sentences"
          />
          <CampoTexto
            etiqueta="Condiciones particulares"
            valor={valores.condiciones}
            onCambio={(condiciones) => cambiar({ condiciones })}
            autoCapitalize="sentences"
            multiline
            ayuda="Si lo dejas vacío, el contrato usa un texto por defecto."
          />
          {vivienda ? (
            <Ayuda>En vivienda no se puede pedir depósito en dinero (Ley 820, art. 16).</Ayuda>
          ) : (
            <CampoDinero
              etiqueta="Depósito (opcional)"
              valorCentavos={valores.depositoCentavos}
              onCambio={(depositoCentavos) => cambiar({ depositoCentavos })}
              error={errores.depositoCentavos}
            />
          )}
        </View>
      ) : null}

      <Ceja>Al tocar «Crear contrato» pasa esto</Ceja>
      {efectos.map((efecto, indice) => (
        <View key={efecto} style={estilos.efecto}>
          <Cifra tamano={13} color={v5.colores.textoTer}>
            {String(indice + 1).padStart(2, '0')}
          </Cifra>
          <Text style={[estilosPaso.detalle, estilos.textoEfecto]}>{efecto}</Text>
        </View>
      ))}
      <Ayuda>{AVISO_PLANTILLAS}</Ayuda>
    </View>
  );
}

const estilos = StyleSheet.create({
  filas: { borderTopWidth: 1, borderTopColor: v5.colores.divisor },
  fila: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: v5.colores.divisor,
  },
  resaltada: { backgroundColor: v5.colores.resaltado },
  textos: { flex: 1, minWidth: 0, gap: 2 },
  plegable: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 64,
    borderBottomWidth: 1,
    borderBottomColor: v5.colores.divisor,
  },
  girada: { transform: [{ rotate: '90deg' }] },
  efecto: { flexDirection: 'row', gap: 10 },
  textoEfecto: { flex: 1, color: v5.colores.tinta, lineHeight: 21 },
});

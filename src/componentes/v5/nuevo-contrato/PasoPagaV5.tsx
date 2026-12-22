import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { CampoTexto } from '../../CampoTexto';
import { useInquilinos } from '../../../consultas/contratos';
import type { BorradorContrato, ErroresPaso } from '../../../contratos/esquemas';
import { v5 } from '../../../tema';
import { BotonTexto } from '../BotonTexto';
import { TarjetaLlave } from '../TarjetaLlave';
import { Ayuda, estilosPaso, FilaEleccion, MensajeError } from '../formulario/Controles';
import { notaDePago, primerNombre, textoDeLlave } from './textos';

interface Props {
  valores: BorradorContrato;
  errores: ErroresPaso;
  /** Llave Bre-B del perfil, si la tiene. */
  llave: string | null;
  nombreArrendador: string;
  cambiar: (parcial: Partial<BorradorContrato>) => void;
}

const EFECTIVO = 'Efectivo';
const FORMAS = [
  { valor: 'Transferencia', linea: 'Desde su banco o billetera digital' },
  { valor: 'Consignación', linea: 'En un banco o corresponsal' },
  { valor: EFECTIVO, linea: 'Te entrega el dinero en mano' },
];

/** Paso 5: la forma de pago y a dónde. La llave del perfil se ofrece como tarjeta. */
export function PasoPagaV5({ valores, errores, llave, nombreArrendador, cambiar }: Props) {
  const efectivo = valores.formaPago === EFECTIVO;
  const deLlave = llave ? textoDeLlave(llave) : null;
  const usaLlave = !efectivo && deLlave !== null && valores.datosRecaudo === deLlave;
  const [otraCuenta, setOtraCuenta] = useState(false);
  // El inquilino ya registrado sale de la misma lista (y caché) del paso «Inquilino».
  const inquilinos = useInquilinos();
  const nombreInquilino =
    valores.modoInquilino === 'existente'
      ? inquilinos.data?.find((q) => q.id === valores.inquilinoId)?.nombre
      : valores.nombre;

  function elegirForma(formaPago: string) {
    if (formaPago === EFECTIVO && deLlave && valores.datosRecaudo === deLlave) {
      cambiar({ formaPago, datosRecaudo: '' });
    } else if (formaPago !== EFECTIVO && deLlave && !valores.datosRecaudo && !otraCuenta) {
      cambiar({ formaPago, datosRecaudo: deLlave });
    } else {
      cambiar({ formaPago });
    }
  }

  return (
    <View style={estilosPaso.grupo}>
      <View accessibilityRole="radiogroup" accessibilityLabel="Forma de pago">
        {FORMAS.map((forma) => (
          <FilaEleccion
            key={forma.valor}
            accessibilityLabel={forma.valor}
            elegida={valores.formaPago === forma.valor}
            onElegir={() => elegirForma(forma.valor)}
          >
            <Text style={estilosPaso.titulo}>{forma.valor}</Text>
            <Text style={estilosPaso.detalle}>{forma.linea}</Text>
          </FilaEleccion>
        ))}
      </View>
      {errores.formaPago ? <MensajeError mensaje="Elige la forma de pago." /> : null}

      {!efectivo && llave && deLlave ? (
        <>
          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ checked: usaLlave }}
            accessibilityLabel={`Usar la llave Bre-B de tu perfil, ${llave}`}
            onPress={() => {
              setOtraCuenta(false);
              cambiar({ datosRecaudo: deLlave });
            }}
            style={[estilos.llave, usaLlave && estilos.llaveElegida]}
          >
            <TarjetaLlave
              llave={llave}
              titular={`${nombreArrendador} · la de tu perfil`}
              conCopiar={false}
            />
          </Pressable>
          <BotonTexto
            titulo="Usar otra cuenta o llave"
            icono="anadir"
            onPress={() => {
              setOtraCuenta(true);
              if (usaLlave) cambiar({ datosRecaudo: '' });
            }}
          />
        </>
      ) : null}

      {usaLlave ? null : (
        <CampoTexto
          etiqueta="Datos de recaudo"
          valor={valores.datosRecaudo}
          onCambio={(datosRecaudo) => cambiar({ datosRecaudo })}
          error={errores.datosRecaudo}
          autoCapitalize="sentences"
          returnKeyType="done"
          ayuda={
            efectivo
              ? 'Dónde o a quién le entrega el dinero. El inquilino lo ve con el contrato activo.'
              : 'El inquilino los verá solo cuando el contrato esté activo.'
          }
        />
      )}
      <Ayuda>{notaDePago(primerNombre(nombreInquilino ?? '') || 'el inquilino')}</Ayuda>
    </View>
  );
}

const estilos = StyleSheet.create({
  llave: { borderRadius: 21, borderWidth: 3, borderColor: 'transparent' },
  llaveElegida: { borderColor: v5.colores.ambar },
});

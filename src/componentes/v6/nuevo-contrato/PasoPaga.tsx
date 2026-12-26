import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { BorradorContrato, ErroresPaso } from '../../../contratos/esquemas';
import { v6 } from '../../../tema';
import { CampoTexto } from '../../CampoTexto';
import { TarjetaLlave } from '../TarjetaLlave';
import { HojaInferior } from '../HojaInferior';
import { Boton } from '../Boton';
import { Dato } from '../Listas';
import { OpcionConCirculo } from '../Opciones';
import { Grupo } from '../Pantalla';
import { Apoyo, Cuerpo, Seccion } from '../Textos';
import { notaDePago, primerNombre, textoDeLlave } from './textos';

interface Props {
  valores: BorradorContrato;
  errores: ErroresPaso;
  /** Llave Bre-B del perfil, si la tiene. */
  llave: string | null;
  nombreArrendador: string;
  nombreInquilino: string;
  cambiar: (parcial: Partial<BorradorContrato>) => void;
}

const EFECTIVO = 'Efectivo';
const FORMAS = [
  { valor: 'Transferencia', linea: 'Desde su banco o billetera' },
  { valor: 'Consignación', linea: 'En un banco o corresponsal' },
  { valor: EFECTIVO, linea: 'Te entrega la plata en la mano' },
];
const CUENTA = 'Banco, tipo y número, o llave';

/** Otra cuenta, solo para este contrato. Nada cambia hasta tocar «Usar esta cuenta». */
function HojaCuenta({
  inicial,
  onUsar,
  onLlave,
  onCerrar,
}: {
  inicial: string;
  onUsar: (cuenta: string) => void;
  onLlave: () => void;
  onCerrar: () => void;
}) {
  const [cuenta, setCuenta] = useState(inicial);
  return (
    <HojaInferior visible onCerrar={onCerrar} accessibilityLabel="¿A dónde te pagan?">
      <Grupo>
        <Seccion>¿A dónde te pagan?</Seccion>
        <CampoTexto
          etiqueta={CUENTA}
          valor={cuenta}
          onCambio={setCuenta}
          placeholder="Ahorros 000-000000-00"
          autoCapitalize="sentences"
          returnKeyType="done"
          ayuda="Solo para este contrato. Tu perfil no cambia."
        />
        <Boton
          titulo="Usar esta cuenta"
          deshabilitado={cuenta.trim() === ''}
          onPress={() => onUsar(cuenta)}
        />
        <Boton titulo="Dejar mi llave Bre-B" variante="secundario" onPress={onLlave} />
      </Grupo>
    </HojaInferior>
  );
}

/** Paso 5: la forma de pago y a dónde. La llave del perfil ya viene puesta. */
export function PasoPaga({
  valores,
  errores,
  llave,
  nombreArrendador,
  nombreInquilino,
  cambiar,
}: Props) {
  const [otraCuenta, setOtraCuenta] = useState(false);
  const efectivo = valores.formaPago === EFECTIVO;
  const deLlave = llave ? textoDeLlave(llave) : null;
  const usaLlave = !efectivo && deLlave !== null && valores.datosRecaudo === deLlave;

  function elegirForma(formaPago: string) {
    if (formaPago === EFECTIVO && deLlave && valores.datosRecaudo === deLlave) {
      cambiar({ formaPago, datosRecaudo: '' });
    } else if (formaPago !== EFECTIVO && deLlave && !valores.datosRecaudo.trim()) {
      cambiar({ formaPago, datosRecaudo: deLlave });
    } else {
      cambiar({ formaPago });
    }
  }

  return (
    <>
      <Grupo>
        <View accessibilityRole="radiogroup" accessibilityLabel="Forma de pago" style={estilos.formas}>
          {FORMAS.map((forma) => (
            <OpcionConCirculo
              key={forma.valor}
              titulo={forma.valor}
              detalle={forma.linea}
              elegida={valores.formaPago === forma.valor}
              onElegir={() => elegirForma(forma.valor)}
            />
          ))}
        </View>
        {errores.formaPago ? (
          <Cuerpo accessibilityLiveRegion="polite" color={v6.colores.rojo}>
            Elige la forma de pago.
          </Cuerpo>
        ) : null}
      </Grupo>

      {!efectivo && llave && deLlave ? (
        <Grupo>
          {usaLlave ? (
            <TarjetaLlave
              ceja="A tu llave Bre-B"
              llave={llave}
              titular={`${nombreArrendador}, la de tu perfil`}
              conCopiar={false}
              accion={{ titulo: 'Usar otra cuenta', onPress: () => setOtraCuenta(true) }}
            />
          ) : (
            <Dato nombre="Te pagan a" valor={valores.datosRecaudo.trim() || 'Falta decir a dónde'} />
          )}
          {!usaLlave && errores.datosRecaudo ? (
            <Cuerpo accessibilityLiveRegion="polite" color={v6.colores.rojo}>
              {errores.datosRecaudo}
            </Cuerpo>
          ) : null}
          {usaLlave ? null : (
            <Boton
              variante="secundario"
              titulo="Cambiar la cuenta"
              onPress={() => setOtraCuenta(true)}
            />
          )}
        </Grupo>
      ) : (
        <CampoTexto
          etiqueta={efectivo ? 'Dónde o a quién le entrega la plata' : CUENTA}
          valor={valores.datosRecaudo}
          onCambio={(datosRecaudo) => cambiar({ datosRecaudo })}
          error={errores.datosRecaudo}
          autoCapitalize="sentences"
          returnKeyType="done"
          ayuda="Quien arrienda lo ve cuando el contrato está activo."
        />
      )}
      <Apoyo>{notaDePago(primerNombre(nombreInquilino) || 'el inquilino')}</Apoyo>

      {otraCuenta && deLlave ? (
        <HojaCuenta
          inicial={usaLlave ? '' : valores.datosRecaudo}
          onCerrar={() => setOtraCuenta(false)}
          onUsar={(datosRecaudo) => {
            setOtraCuenta(false);
            cambiar({ datosRecaudo });
          }}
          onLlave={() => {
            setOtraCuenta(false);
            cambiar({ datosRecaudo: deLlave });
          }}
        />
      ) : null}
    </>
  );
}

const estilos = StyleSheet.create({ formas: { gap: 6 } });

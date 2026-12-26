// Corregir desde cuándo van las cuentas y lo que se debía, mientras el servidor lo permite: sin pagos y sin que la otra
// persona haya entrado.
import { useState } from 'react';
import { View } from 'react-native';

import type { ContratoDetalle } from '../../../api/contratos';
import { esCodigo, mensajeDeErrorEnvio } from '../../../api/errores';
import { corregirSaldoAnterior } from '../../../api/existente';
import { useEnvio } from '../../../consultas/useEnvio';
import { cuentasDesde, type DesdeCuando, opcionesDesde } from '../../../existente/reglas';
import { mesDelPeriodo, primerNombre } from '../../../pagos/presentacion';
import { hoyBogota } from '../../../utilidades/fechas';
import { ErrorDeEnvio } from '../ErrorDeEnvio';
import { Formulario } from '../Formulario';
import { OpcionConCirculo } from '../Opciones';
import { Grupo } from '../Pantalla';
import { Seccion } from '../Textos';
import { CampoDebe } from './PasoDesde';

const ACTUAL = 'ACTUAL';

export function CorregirSaldo({
  contrato,
  saldoCentavos,
  onListo,
  onYaNoSePuede,
}: {
  contrato: ContratoDetalle;
  saldoCentavos: number | null;
  onListo: () => void;
  /** Entró la otra persona, o hubo un pago, mientras se corregía. */
  onYaNoSePuede: (porque: string) => void;
}) {
  const envio = useEnvio('arrendador');
  const [hoy] = useState(() => hoyBogota());
  const [desde, setDesde] = useState<DesdeCuando | typeof ACTUAL>(ACTUAL);
  const [debe, setDebe] = useState(saldoCentavos !== null);
  const [monto, setMonto] = useState(saldoCentavos);
  const [error, setError] = useState<string | undefined>();
  const inicio = contrato.fecha_inicio.slice(0, 10);
  const actual = contrato.cuentas_desde?.slice(0, 10) ?? null;
  const dia = (clave: DesdeCuando) => cuentasDesde({ desde: clave, inicio }, hoy);
  const otras = opcionesDesde(inicio, hoy).filter((o) => dia(o.clave) !== actual);

  function guardar() {
    if (debe && (monto === null || monto < 1)) {
      setError('Escribe cuánto te debe, o marca que no.');
      return;
    }
    void envio.enviar(
      () =>
        corregirSaldoAnterior(contrato.id, {
          saldo_anterior_centavos: debe && monto ? monto : 0,
          ...(desde === ACTUAL ? {} : { cuentas_desde: dia(desde) }),
        }),
      {
        alExito: onListo,
        atender: (falla) => {
          if (esCodigo(falla, 'SALDO_NO_EDITABLE')) onYaNoSePuede(mensajeDeErrorEnvio(falla));
          return false;
        },
      },
    );
  }

  return (
    <Formulario
      titulo="Corregir el saldo de antes"
      bajada={`Se puede hasta que ${primerNombre(contrato.inquilino.nombre)} entre o haya un pago`}
      respaldo="/contratos-arrendador"
      accion={{ titulo: 'Guardar', onPress: guardar }}
      enviando={envio.enviando}
      sobreElBoton={<ErrorDeEnvio envio={envio} rol="arrendador" contratoId={contrato.id} />}
    >
      {actual ? (
        <Grupo>
          <Seccion>¿Desde cuándo llevamos las cuentas?</Seccion>
          <View accessibilityRole="radiogroup" accessibilityLabel="Desde cuándo llevamos las cuentas">
            <OpcionConCirculo
              testID="desde-ACTUAL"
              titulo={`Desde ${mesDelPeriodo(actual)} de ${actual.slice(0, 4)}`}
              detalle="Como está ahora"
              elegida={desde === ACTUAL}
              onElegir={() => setDesde(ACTUAL)}
            />
            {otras.map((o) => (
              <OpcionConCirculo
                key={o.clave}
                testID={`desde-${o.clave}`}
                titulo={o.titulo}
                detalle={o.detalle}
                elegida={desde === o.clave}
                onElegir={() => setDesde(o.clave)}
              />
            ))}
          </View>
        </Grupo>
      ) : null}
      <CampoDebe
        debe={debe}
        saldoCentavos={monto}
        nombre={primerNombre(contrato.inquilino.nombre)}
        error={error}
        onDebe={(si) => {
          setDebe(si);
          setError(undefined);
        }}
        onSaldo={(valor) => {
          setMonto(valor);
          setError(undefined);
          envio.setError(null);
        }}
      />
    </Formulario>
  );
}

// Paso 1: el mes que se va a reportar. Viene elegido el que propone el servidor; los demás son los que hoy se pueden
// reportar.
import type { PeriodoCuenta } from '../../../api/contratos';
import { mesDePeriodo } from '../../../contratos/acciones';
import { mesCorto } from '../../../pagos/presentacion';
import { montoSugerido } from '../../../pagos/reglas';
import { NOTA_REFERENCIA_COMPROBANTE } from '../../../pagos/textos';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { BarraOpciones, Opciones } from '../Opciones';
import { Grupo } from '../Pantalla';
import { Apoyo, Cuerpo, Seccion } from '../Textos';
import { Copiable } from './Copiable';
import { lineaDelMes, nombreDelMes } from './formato';

interface Props {
  periodos: readonly PeriodoCuenta[];
  periodo: PeriodoCuenta;
  hoy: string;
  onCambiar: (clave: string) => void;
}

/** Los meses que se pueden pagar. El año solo se escribe si hay de dos años. */
export function MesesParaEscoger({
  periodos,
  elegido,
  onElegir,
}: {
  periodos: readonly PeriodoCuenta[];
  elegido: string;
  onElegir: (clave: string) => void;
}) {
  const conAnio = new Set(periodos.map((p) => p.periodo.slice(0, 4))).size > 1;
  const elegir = (clave: string) => {
    if (clave !== elegido) onElegir(clave);
  };
  if (periodos.length <= 4 && !conAnio) {
    return (
      <BarraOpciones
        testID="mes"
        rol="radio"
        accessibilityLabel="Qué mes pagaste"
        opciones={periodos.map((p) => ({
          clave: p.periodo,
          etiqueta: mesCorto(p.periodo),
          etiquetaAccesible: mesDePeriodo(p.periodo),
        }))}
        activa={elegido}
        onCambiar={elegir}
      />
    );
  }
  return (
    <Opciones
      testID="mes"
      accessibilityLabel="Qué mes pagaste"
      columnas={4}
      opciones={periodos.map((p) => ({
        clave: p.periodo,
        etiqueta: mesCorto(p.periodo),
        detalle: conAnio ? p.periodo.slice(0, 4) : undefined,
        etiquetaAccesible: mesDePeriodo(p.periodo),
      }))}
      elegida={elegido}
      onElegir={elegir}
    />
  );
}

export function PasoMes({ periodos, periodo, hoy, onCambiar }: Props) {
  return (
    <Grupo testID="resumen-periodo">
      <Seccion>¿Qué mes pagaste?</Seccion>
      {periodos.length > 1 ? (
        <MesesParaEscoger periodos={periodos} elegido={periodo.periodo} onElegir={onCambiar} />
      ) : null}
      <Cuerpo>
        {`${nombreDelMes(periodo.periodo)}: ${centavosAPesosTexto(montoSugerido(periodo))}`}
      </Cuerpo>
      <Apoyo>{`${lineaDelMes(periodo, hoy)}.`}</Apoyo>
      {periodo.referencia ? (
        <>
          <Apoyo>Tu referencia</Apoyo>
          <Copiable
            key={periodo.referencia}
            testID="referencia-pago"
            texto={periodo.referencia}
            nota={NOTA_REFERENCIA_COMPROBANTE}
            boton="Copiar la referencia"
            accessibilityLabel="Copiar referencia de pago"
            copiado="Referencia copiada"
            error="No pudimos copiar la referencia."
          />
        </>
      ) : null}
    </Grupo>
  );
}

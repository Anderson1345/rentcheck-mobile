// Quién paga lo que costó: quien arrienda, la mitad cada uno, la otra persona u otro valor. Proponerlo no lo cobra: lo
// tiene que aceptar.
import { conMayuscula } from '../../../pagos/presentacion';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { CampoDinero } from '../../CampoDinero';
import { CampoTexto } from '../../CampoTexto';
import { GrupoCampos } from '../Formulario';
import { AvisoV6 } from '../Listas';
import { BarraOpciones } from '../Opciones';

export type Parte = 'YO' | 'MITAD' | 'TODO' | 'OTRO';

export interface QuienPagaElegido {
  parte: Parte;
  otroValor: number | null;
  motivo: string;
}

export const MAXIMO_MOTIVO = 200;

/** Lo que pagaría la otra persona. En centavos enteros: la mitad se redondea al peso. */
export function valorDeParte({ parte, otroValor }: QuienPagaElegido, costo: number): number | null {
  if (parte === 'YO') return null;
  if (parte === 'TODO') return costo;
  return parte === 'MITAD' ? Math.floor(costo / 200) * 100 : otroValor;
}

export interface ErroresQuienPaga {
  valor?: string;
  motivo?: string;
}

export function revisarQuienPaga(elegido: QuienPagaElegido, costo: number): ErroresQuienPaga {
  if (elegido.parte === 'YO') return {};
  const valor = valorDeParte(elegido, costo);
  return {
    ...(valor === null || valor < 1
      ? { valor: 'Escribe cuánto le propones pagar.' }
      : valor > costo
        ? { valor: `No puede ser más de lo que costó: ${centavosAPesosTexto(costo)}.` }
        : {}),
    ...(elegido.motivo.trim() ? {} : { motivo: 'Cuéntale por qué se lo propones.' }),
  };
}

export function CampoQuienPaga({
  otra,
  costo,
  valor,
  onCambio,
  errores,
  sinYo = false,
}: {
  otra: string;
  costo: number;
  valor: QuienPagaElegido;
  onCambio: (valor: QuienPagaElegido) => void;
  errores: ErroresQuienPaga;
  /** Ya se decidió proponerle algo. */
  sinYo?: boolean;
}) {
  const opciones: { clave: Parte; etiqueta: string }[] = [
    ...(sinYo ? [] : [{ clave: 'YO' as const, etiqueta: 'Yo' }]),
    { clave: 'MITAD', etiqueta: 'Mitad' },
    { clave: 'TODO', etiqueta: sinYo ? 'Todo' : otra },
    ...(sinYo ? [{ clave: 'OTRO' as const, etiqueta: 'Otro valor' }] : []),
  ];
  const leToca = valorDeParte(valor, costo);
  return (
    <GrupoCampos titulo={sinYo ? `¿Cuánto pagaría ${otra}?` : '¿Quién lo paga?'}>
      <BarraOpciones
        testID="quien-paga"
        rol="radio"
        accessibilityLabel="Quién lo paga"
        opciones={opciones}
        activa={valor.parte}
        onCambiar={(parte) => onCambio({ ...valor, parte })}
      />
      {valor.parte === 'YO' ? (
        <AvisoV6
          dibujo="candado"
          titulo="Queda por tu cuenta"
          texto={`${conMayuscula(otra)} no ve cuánto costó.`}
        />
      ) : (
        <>
          {valor.parte === 'OTRO' ? (
            <CampoDinero
              etiqueta="Valor"
              valorCentavos={valor.otroValor}
              onCambio={(otroValor) => onCambio({ ...valor, otroValor })}
              error={errores.valor}
            />
          ) : null}
          <AvisoV6
            dibujo="balanza"
            titulo={
              leToca
                ? `Le propones pagar ${centavosAPesosTexto(leToca)}`
                : 'Escribe cuánto le propones'
            }
            texto={`${conMayuscula(otra)} decide. Ve lo que costó, la factura y lo que le escribas. Si no acepta, no se le cobra.`}
          />
          <CampoTexto
            etiqueta="¿Por qué se lo propones?"
            valor={valor.motivo}
            onCambio={(motivo) => onCambio({ ...valor, motivo })}
            error={errores.motivo}
            multiline
            maxLength={MAXIMO_MOTIVO}
          />
        </>
      )}
    </GrupoCampos>
  );
}

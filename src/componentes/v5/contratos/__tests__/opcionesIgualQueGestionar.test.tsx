// La hoja «Cambiar o terminar» (v5) ofrece lo mismo que GestionarContrato: se dibuja el componente actual
// con cada combinación de estado, vínculo y permisos, y se compara con opcionesContrato.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import type {
  ContratoDetalle,
  EstadoContratoApi,
  ResumenAviso,
  ResumenTerminacionContrato,
} from '../../../../api/contratos';
import { opcionesContrato } from '../../../../contratos/opcionesV5';
import { AccionLegalMantener } from '../../../contratos/AccionLegalMantener';
import { FilaAccionContrato } from '../../../contratos/FilaAccionContrato';
import { GestionarContrato } from '../../../contratos/GestionarContrato';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
}));
jest.mock('../../../Indicador', () => {
  const { View } = jest.requireActual('react-native');
  return { Indicador: () => <View /> };
});

const ESTADOS: EstadoContratoApi[] = [
  'PROGRAMADO',
  'ACTIVO',
  'VENCIDO',
  'TERMINADO_ANTICIPADAMENTE',
  'CANCELADO',
];
const aviso = (puede_dar: boolean, puede_cancelar: boolean): ResumenAviso => ({
  estado: puede_cancelar ? 'DADO' : 'NINGUNO',
  dado_por: null,
  dado_en: null,
  motivo: null,
  puede_dar,
  puede_cancelar,
});
const AVISOS = [undefined, aviso(false, false), aviso(true, false), aviso(false, true)];
const terminacion = (
  estado: ResumenTerminacionContrato['estado'],
  puede_confirmar = false,
  puede_cancelar = false,
): ResumenTerminacionContrato => ({
  estado,
  solicitada_por: null,
  solicitada_en: null,
  motivo: null,
  fecha_efectiva: '2027-01-31T00:00:00.000Z',
  confirmada_por: null,
  confirmada_en: null,
  puede_confirmar,
  puede_cancelar,
});
const TERMINACIONES = [
  undefined,
  terminacion('NINGUNA'),
  terminacion('SOLICITADA'),
  terminacion('SOLICITADA', true),
  terminacion('SOLICITADA', false, true),
  terminacion('CONFIRMADA'),
];

const CONFIRMABLES: Record<string, string> = {
  'mantener-confirmar-terminacion': 'Confirmar terminación',
  'mantener-cancelar-programado': 'Cancelar contrato',
};

function titulosDeHoy(contrato: ContratoDetalle): string[] {
  const cliente = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  let raiz!: ReactTestRenderer;
  act(() => {
    raiz = create(
      <QueryClientProvider client={cliente}>
        <GestionarContrato contrato={contrato} />
      </QueryClientProvider>,
    );
  });
  const titulos = [
    ...raiz.root.findAllByType(FilaAccionContrato).map((n) => n.props.titulo as string),
    ...raiz.root
      .findAllByType(AccionLegalMantener)
      .map((n) => CONFIRMABLES[n.props.testID as string]),
  ];
  act(() => raiz.unmount());
  return titulos.sort();
}

it('da las mismas opciones que GestionarContrato para cada combinación de datos', () => {
  let combinaciones = 0;
  for (const estado of ESTADOS) {
    for (const vinculado of [true, false]) {
      for (const aviso_no_renovacion of AVISOS) {
        for (const terminacion_anticipada of TERMINACIONES) {
          const contrato = {
            id: 'c1',
            estado,
            vinculado,
            aviso_no_renovacion,
            terminacion_anticipada,
          } as ContratoDetalle;
          const caso = `${estado} ${vinculado} ${JSON.stringify({ aviso_no_renovacion, terminacion_anticipada })}`;
          const nuevas = opcionesContrato(contrato)
            .map((o) => o.titulo)
            .sort();
          expect({ caso, titulos: nuevas }).toEqual({ caso, titulos: titulosDeHoy(contrato) });
          combinaciones += 1;
        }
      }
    }
  }
  expect(combinaciones).toBe(240);
}, 60_000);

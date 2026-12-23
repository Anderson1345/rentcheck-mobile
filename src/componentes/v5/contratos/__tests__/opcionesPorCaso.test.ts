// Qué ofrece «Cambiar o terminar» en cada combinación de estado, vínculo y permisos del servidor: 240 casos
// con su resultado escrito. La matriz se sacó del componente anterior (GestionarContrato) antes de borrarlo
// (RD5-9), así que cualquier diferencia es un cambio de comportamiento.
import type {
  ContratoDetalle,
  EstadoContratoApi,
  ResumenAviso,
  ResumenTerminacionContrato,
} from '../../../../api/contratos';
import { type ClaveOpcion, opcionesContrato } from '../../../../contratos/opcionesV5';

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

const LETRAS: Record<string, { clave: ClaveOpcion; titulo: string }> = {
  I: { clave: 'incremento', titulo: 'Aplicar incremento' },
  P: { clave: 'prorroga', titulo: 'Prorrogar contrato' },
  A: { clave: 'darAviso', titulo: 'Dar aviso de no renovación' },
  a: { clave: 'cancelarAviso', titulo: 'Cancelar aviso' },
  S: { clave: 'solicitarTerminacion', titulo: 'Solicitar terminación anticipada' },
  C: { clave: 'confirmarTerminacion', titulo: 'Confirmar terminación' },
  c: { clave: 'cancelarTerminacion', titulo: 'Cancelar solicitud' },
  D: { clave: 'corregir', titulo: 'Corregir datos' },
  Q: { clave: 'corregirInquilino', titulo: 'Corregir datos del inquilino' },
  K: { clave: 'cancelarProgramado', titulo: 'Cancelar contrato' },
};

// Una fila por elemento de AVISOS y una columna por elemento de TERMINACIONES; «-» es sin opciones.
const ESPERADO: Record<string, readonly string[]> = {
  'PROGRAMADO vinculado': [
    'K K K CK cK K',
    'K K K CK cK K',
    'K K K CK cK K',
    'K K K CK cK K',
  ],
  'PROGRAMADO sin vincular': [
    'DQK DQK DQK CDQK cDQK DQK',
    'DQK DQK DQK CDQK cDQK DQK',
    'DQK DQK DQK CDQK cDQK DQK',
    'DQK DQK DQK CDQK cDQK DQK',
  ],
  'ACTIVO vinculado': [
    'IPS IPS IP IPC IPc IP',
    'IPS IPS IP IPC IPc IP',
    'IPAS IPAS IPA IPAC IPAc IPA',
    'IPaS IPaS IPa IPaC IPac IPa',
  ],
  'ACTIVO sin vincular': [
    'IPSDQ IPSDQ IPDQ IPCDQ IPcDQ IPDQ',
    'IPSDQ IPSDQ IPDQ IPCDQ IPcDQ IPDQ',
    'IPASDQ IPASDQ IPADQ IPACDQ IPAcDQ IPADQ',
    'IPaSDQ IPaSDQ IPaDQ IPaCDQ IPacDQ IPaDQ',
  ],
  'VENCIDO vinculado': [
    '- - - C c -',
    '- - - C c -',
    '- - - C c -',
    '- - - C c -',
  ],
  'VENCIDO sin vincular': [
    '- - - C c -',
    '- - - C c -',
    '- - - C c -',
    '- - - C c -',
  ],
  'TERMINADO_ANTICIPADAMENTE vinculado': [
    '- - - C c -',
    '- - - C c -',
    '- - - C c -',
    '- - - C c -',
  ],
  'TERMINADO_ANTICIPADAMENTE sin vincular': [
    '- - - C c -',
    '- - - C c -',
    '- - - C c -',
    '- - - C c -',
  ],
  'CANCELADO vinculado': [
    '- - - C c -',
    '- - - C c -',
    '- - - C c -',
    '- - - C c -',
  ],
  'CANCELADO sin vincular': [
    '- - - C c -',
    '- - - C c -',
    '- - - C c -',
    '- - - C c -',
  ],
};

const casos = ESTADOS.flatMap((estado) =>
  [true, false].flatMap((vinculado) =>
    AVISOS.flatMap((aviso_no_renovacion, fila) =>
      TERMINACIONES.map((terminacion_anticipada, columna) => {
        const grupo = `${estado} ${vinculado ? 'vinculado' : 'sin vincular'}`;
        return {
          nombre: `${grupo}, aviso ${fila}, terminación ${columna}`,
          letras: ESPERADO[grupo][fila].split(' ')[columna],
          contrato: {
            id: 'c1',
            estado,
            vinculado,
            aviso_no_renovacion,
            terminacion_anticipada,
          } as ContratoDetalle,
        };
      }),
    ),
  ),
);

it('cubre las 240 combinaciones', () => {
  expect(casos).toHaveLength(240);
});

it.each(casos)('$nombre → $letras', ({ contrato, letras }) => {
  const esperadas = letras === '-' ? [] : [...letras].map((l) => LETRAS[l]);
  expect(opcionesContrato(contrato).map(({ clave, titulo }) => ({ clave, titulo }))).toEqual(esperadas);
});

// Las opciones de «Cambiar o terminar» (v5): el helper puro copia las condiciones de GestionarContrato. La
// comparación contra el componente real está en componentes/v5/contratos/__tests__.
import type { ContratoDetalle, ResumenTerminacionContrato } from '../../api/contratos';
import { opcionesContrato } from '../opcionesV5';

const terminacion = (
  extra: Partial<ResumenTerminacionContrato> = {},
): ResumenTerminacionContrato => ({
  estado: 'NINGUNA',
  solicitada_por: null,
  solicitada_en: null,
  motivo: null,
  fecha_efectiva: null,
  confirmada_por: null,
  confirmada_en: null,
  puede_confirmar: false,
  puede_cancelar: false,
  ...extra,
});

const contrato = (extra: Partial<ContratoDetalle> = {}): ContratoDetalle =>
  ({
    id: 'c1',
    estado: 'ACTIVO',
    vinculado: true,
    aviso_no_renovacion: {
      estado: 'NINGUNO',
      dado_por: null,
      dado_en: null,
      motivo: null,
      puede_dar: false,
      puede_cancelar: false,
    },
    terminacion_anticipada: terminacion(),
    ...extra,
  }) as ContratoDetalle;

const claves = (c: ContratoDetalle) => opcionesContrato(c).map((o) => o.clave);

describe('opcionesContrato', () => {
  it('activo vinculado sin permisos extra: incremento, prórroga y solicitar terminación', () => {
    expect(claves(contrato())).toEqual(['incremento', 'prorroga', 'solicitarTerminacion']);
  });

  it('aviso: solo con lo que permite el servidor', () => {
    const con = (puede_dar: boolean, puede_cancelar: boolean) =>
      claves(
        contrato({
          aviso_no_renovacion: {
            estado: 'NINGUNO',
            dado_por: null,
            dado_en: null,
            motivo: null,
            puede_dar,
            puede_cancelar,
          },
        }),
      );
    expect(con(true, false)).toContain('darAviso');
    expect(con(true, false)).not.toContain('cancelarAviso');
    expect(con(false, true)).toContain('cancelarAviso');
    expect(con(false, true)).not.toContain('darAviso');
  });

  it('terminación solicitada: confirmar y cancelar solo con su permiso, y van en el aviso', () => {
    const con = (extra: Partial<ResumenTerminacionContrato>) =>
      opcionesContrato(
        contrato({ terminacion_anticipada: terminacion({ estado: 'SOLICITADA', ...extra }) }),
      );
    const sinPermiso = con({}).map((o) => o.clave);
    expect(sinPermiso).not.toContain('confirmarTerminacion');
    expect(sinPermiso).not.toContain('cancelarTerminacion');
    expect(sinPermiso).not.toContain('solicitarTerminacion');

    const confirma = con({ puede_confirmar: true }).filter((o) => o.donde === 'aviso');
    expect(confirma.map((o) => o.clave)).toEqual(['confirmarTerminacion']);
    const cancela = con({ puede_cancelar: true }).filter((o) => o.donde === 'aviso');
    expect(cancela.map((o) => o.clave)).toEqual(['cancelarTerminacion']);
  });

  it('corregir: solo sin vincular y programado o activo', () => {
    expect(claves(contrato({ vinculado: false }))).toEqual(
      expect.arrayContaining(['corregir', 'corregirInquilino']),
    );
    expect(claves(contrato({ vinculado: false, estado: 'VENCIDO' }))).toEqual([]);
  });

  it('programado: cancelar el contrato; cerrado: nada', () => {
    expect(claves(contrato({ estado: 'PROGRAMADO' }))).toEqual(['cancelarProgramado']);
    for (const estado of ['VENCIDO', 'CANCELADO', 'TERMINADO_ANTICIPADAMENTE'] as const) {
      expect(claves(contrato({ estado }))).toEqual([]);
    }
  });

  it('ladrillo (efecto legal) solo para aviso, terminación y cancelar el contrato', () => {
    const todas = [
      ...opcionesContrato(
        contrato({
          vinculado: false,
          aviso_no_renovacion: {
            estado: 'NINGUNO',
            dado_por: null,
            dado_en: null,
            motivo: null,
            puede_dar: true,
            puede_cancelar: true,
          },
        }),
      ),
      ...opcionesContrato(contrato({ estado: 'PROGRAMADO' })),
    ];
    expect(todas.filter((o) => o.legal).map((o) => o.clave)).toEqual([
      'darAviso',
      'cancelarAviso',
      'solicitarTerminacion',
      'cancelarProgramado',
    ]);
  });
});

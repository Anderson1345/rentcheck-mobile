// Paz y salvo (N1-A): el texto de cada 409 PAZ_Y_SALVO_NO_PROCEDE sale de error.detalles.motivo.
import { ErrorApi } from '../../api/cliente';
import { MENSAJES_ERROR, mensajeDeError } from '../../api/errores';
import {
  mensajeDeErrorPazYSalvo,
  mensajePazYSalvoNoProcede,
  motivoPazYSalvo,
} from '../pazYSalvo';

const conflicto = (detalles?: unknown) =>
  new ErrorApi({
    status: 409,
    codigo: 'PAZ_Y_SALVO_NO_PROCEDE',
    mensaje: 'No procede',
    detalles,
  });

describe('mensajePazYSalvoNoProcede', () => {
  it('DEUDA_VENCIDA: cantidad y total en pesos', () => {
    expect(
      mensajePazYSalvoNoProcede({
        motivo: 'DEUDA_VENCIDA',
        cantidad: 3,
        total_pendiente_centavos: 450_000_000,
      }),
    ).toBe('No se puede emitir: hay 3 períodos vencidos por $ 4.500.000.');
  });

  it('DEUDA_VENCIDA con un solo período, en singular', () => {
    expect(
      mensajePazYSalvoNoProcede({
        motivo: 'DEUDA_VENCIDA',
        cantidad: 1,
        total_pendiente_centavos: 150_000_000,
      }),
    ).toBe('No se puede emitir: hay 1 período vencido por $ 1.500.000.');
  });

  it('DEUDA_VENCIDA sin cifras válidas no inventa números', () => {
    expect(mensajePazYSalvoNoProcede({ motivo: 'DEUDA_VENCIDA' })).toBe(
      'No se puede emitir: el inquilino tiene períodos vencidos.',
    );
  });

  it('PAGO_EN_REVISION', () => {
    expect(mensajePazYSalvoNoProcede({ motivo: 'PAGO_EN_REVISION' })).toBe(
      'Primero revisa el comprobante pendiente.',
    );
  });

  it('ESTADO_CONTRATO', () => {
    expect(mensajePazYSalvoNoProcede({ motivo: 'ESTADO_CONTRATO' })).toBe(
      'Este contrato no admite paz y salvo en su estado actual.',
    );
  });

  it.each([[undefined], [null], [{}], ['texto'], [{ motivo: 'OTRO' }]])(
    'detalles ausentes o desconocidos (%j): mensaje general',
    (detalles) => {
      expect(mensajePazYSalvoNoProcede(detalles)).toBe(
        'No se puede emitir el paz y salvo por ahora.',
      );
    },
  );
});

describe('motivoPazYSalvo y mensajeDeErrorPazYSalvo', () => {
  it('lee el motivo de detalles, no de la raíz del error', () => {
    expect(motivoPazYSalvo({ motivo: 'PAGO_EN_REVISION' })).toBe('PAGO_EN_REVISION');
    expect(motivoPazYSalvo({})).toBeNull();
    expect(motivoPazYSalvo(undefined)).toBeNull();
  });

  it('un 409 PAZ_Y_SALVO_NO_PROCEDE usa el detalle por motivo', () => {
    expect(mensajeDeErrorPazYSalvo(conflicto({ motivo: 'ESTADO_CONTRATO' }))).toBe(
      'Este contrato no admite paz y salvo en su estado actual.',
    );
  });

  it('un 404 dice que no se encontró el contrato', () => {
    expect(
      mensajeDeErrorPazYSalvo(new ErrorApi({ status: 404, codigo: 'NO_ENCONTRADO', mensaje: '' })),
    ).toBe('Contrato no encontrado.');
  });

  it('otros errores usan el diccionario general', () => {
    expect(mensajeDeErrorPazYSalvo(new Error('x'))).toBe(mensajeDeError(new Error('x')));
  });
});

describe('diccionario de errores', () => {
  it('PAGO_NO_APROBADO y PAZ_Y_SALVO_NO_PROCEDE tienen texto en español', () => {
    expect(MENSAJES_ERROR.PAGO_NO_APROBADO).toBe('Solo los pagos aprobados tienen recibo.');
    expect(MENSAJES_ERROR.PAZ_Y_SALVO_NO_PROCEDE).toBe(
      'No se puede emitir el paz y salvo por ahora.',
    );
    expect(mensajeDeError(conflicto())).toBe('No se puede emitir el paz y salvo por ahora.');
  });
});

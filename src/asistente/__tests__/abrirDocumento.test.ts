import { abrirDocumentoDelContrato } from '../abrirDocumento';

const documento = (id: string, version: number, url: string | null) => ({
  id,
  tipo: 'CONTRATO_ORIGINAL' as const,
  version,
  generado_en: '2026-01-01T00:00:00.000Z',
  hash_sha256: null,
  url_firmada: url,
});

describe('abrirDocumentoDelContrato', () => {
  it('pide la lista FRESCA al tocar, descarga con esa URL y un nombre sin datos personales ni la URL', async () => {
    const pedirLista = jest.fn().mockResolvedValue([
      documento('d1', 1, 'https://firmada/vieja'),
      documento('d2', 3, 'https://firmada/nueva'),
    ]);
    const descargar = jest.fn().mockResolvedValue(undefined);

    await expect(
      abrirDocumentoDelContrato('arrendador', 'c1', 'd2', { pedirLista, descargar }),
    ).resolves.toBe(true);

    expect(pedirLista).toHaveBeenCalledWith('c1');
    expect(descargar).toHaveBeenCalledWith('https://firmada/nueva', 'contrato-c1-v3.pdf');
  });

  it('devuelve false (sin descargar) si el documento ya no está o no trae URL', async () => {
    const descargar = jest.fn();
    await expect(
      abrirDocumentoDelContrato('inquilino', 'c1', 'd9', {
        pedirLista: jest.fn().mockResolvedValue([documento('d1', 1, 'https://firmada/x')]),
        descargar,
      }),
    ).resolves.toBe(false);
    await expect(
      abrirDocumentoDelContrato('inquilino', 'c1', 'd1', {
        pedirLista: jest.fn().mockResolvedValue([documento('d1', 1, null)]),
        descargar,
      }),
    ).resolves.toBe(false);
    expect(descargar).not.toHaveBeenCalled();
  });

  it('un fallo de la lista o de la descarga se propaga (la pantalla lo traduce)', async () => {
    const error = new Error('falló');
    await expect(
      abrirDocumentoDelContrato('arrendador', 'c1', 'd1', {
        pedirLista: jest.fn().mockRejectedValue(error),
        descargar: jest.fn(),
      }),
    ).rejects.toBe(error);
    await expect(
      abrirDocumentoDelContrato('arrendador', 'c1', 'd1', {
        pedirLista: jest.fn().mockResolvedValue([documento('d1', 1, 'https://firmada/x')]),
        descargar: jest.fn().mockRejectedValue(error),
      }),
    ).rejects.toBe(error);
  });
});

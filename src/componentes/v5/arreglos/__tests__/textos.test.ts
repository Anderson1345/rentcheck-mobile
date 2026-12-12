import { estadoArreglo, urgenciaArreglo, distintivoArreglo } from '../textos';

it('traduce los tres estados y niveles de urgencia', () => {
  expect(['PENDIENTE', 'EN_PROCESO', 'RESUELTO'].map((e) => estadoArreglo[e as keyof typeof estadoArreglo]))
    .toEqual(['Sin iniciar', 'En arreglo', 'Resuelto']);
  expect([urgenciaArreglo.ALTO, urgenciaArreglo.MEDIO, urgenciaArreglo.BAJO])
    .toEqual(['Urgente', 'Pronto', 'Puede esperar']);
});

it('solo distingue las solicitudes urgentes', () => {
  expect(['ALTO', 'MEDIO', 'BAJO'].map((nivel) => distintivoArreglo(nivel as keyof typeof urgenciaArreglo)))
    .toEqual(['Urgente', undefined, undefined]);
});

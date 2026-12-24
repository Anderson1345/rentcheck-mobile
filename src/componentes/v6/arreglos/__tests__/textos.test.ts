import { urgenciaArreglo } from '../textos';

it('traduce los tres niveles de urgencia', () => {
  expect([urgenciaArreglo.ALTO, urgenciaArreglo.MEDIO, urgenciaArreglo.BAJO]).toEqual([
    'Urgente',
    'Pronto',
    'Puede esperar',
  ]);
});

import { guardarCorreoEnCurso, tomarCorreoEnCurso } from '../correoEnCurso';

it('se toma una sola vez: no queda para la siguiente persona', () => {
  guardarCorreoEnCurso('camilo@ejemplo.com');
  expect(tomarCorreoEnCurso()).toBe('camilo@ejemplo.com');
  expect(tomarCorreoEnCurso()).toBe('');
});

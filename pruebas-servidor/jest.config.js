// Pruebas de la app contra un servidor de verdad en esta misma máquina. Van aparte de `npm test` (los archivos terminan en
// `.servidor.ts(x)`), para que nadie necesite un servidor. Cómo se corren: pruebas-servidor/README.md.
process.env.TZ = process.env.TZ ?? 'America/Bogota';

module.exports = {
  preset: 'jest-expo',
  rootDir: '..',
  testMatch: ['<rootDir>/pruebas-servidor/**/*.servidor.ts?(x)'],
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
  testEnvironment: '<rootDir>/pruebas-servidor/entorno.js',
  globalSetup: '<rootDir>/pruebas-servidor/antesDeTodo.js',
  setupFilesAfterEnv: ['<rootDir>/pruebas-servidor/preparar.ts'],
  testTimeout: 120_000,
  // Un solo servidor con un solo reloj: una prueba a la vez.
  maxWorkers: 1,
  // react-query deja 5 minutos el temporizador de limpieza de cada envío: sin esto, jest acaba y no cierra.
  forceExit: true,
};

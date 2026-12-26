// El entorno de jest-expo, más el `fetch` de Node: el de la prueba lo cambia Expo por uno que no sale a la red.
const Entorno = require('jest-expo/src/preset/nativeEnvironment.js');

module.exports = class extends Entorno {
  constructor(config, contexto) {
    super(config, contexto);
    this.global.deNode = { fetch, FormData, Blob, Date, AbortController, AbortSignal };
  }
};

// Solo para el visor: lo que en el navegador no existe se cambia por un suplente.
const path = require('node:path');

const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const SUPLENTES = {
  'expo-secure-store': 'llavero.js',
  'expo-file-system/legacy': 'archivos.js',
  'expo-sharing': 'compartir.js',
  '@react-native-community/datetimepicker': 'fecha.js',
};
config.resolver.resolveRequest = (contexto, modulo, plataforma) =>
  SUPLENTES[modulo]
    ? { type: 'sourceFile', filePath: path.join(__dirname, 'suplentes', SUPLENTES[modulo]) }
    : contexto.resolveRequest(contexto, modulo, plataforma);
module.exports = config;

// La única dirección admitida es esta misma máquina: nunca Render ni otro servicio.
const LOCAL = /^http:\/\/(127\.0\.0\.1|localhost):\d+\/?$/;

exports.direccionLocal = () => {
  const direccion = process.env.EXPO_PUBLIC_API_URL ?? '';
  if (!LOCAL.test(direccion)) {
    throw new Error(
      `Estas pruebas crean cuentas y datos: solo corren contra un servidor de esta máquina. Pon EXPO_PUBLIC_API_URL=http://127.0.0.1:3000 (ahora es «${direccion}»).`,
    );
  }
  return direccion.replace(/\/$/, '');
};
/** Los archivos de ejemplo y el reloj del servidor de ese puerto. */
exports.carpeta = () => `/tmp/rentcheck-pruebas-${new URL(exports.direccionLocal()).port}`;

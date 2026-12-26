# RentCheck móvil — reglas para agentes

## Stack
Expo (SDK estable actual) + TypeScript estricto + Expo Router + TanStack Query + React Hook Form + Zod + expo-secure-store. Tipos de la API generados en src/api/tipos.gen.ts desde docs/api/openapi.json (npm run api:tipos). No escribir tipos de la API a mano.

## Reglas
- La app no decide reglas de negocio: muestra lo que responde la API y valida formularios solo para ayudar al usuario.
- Dinero en centavos (entero) en todo el código; formatear a pesos solo en la vista (src/utilidades/dinero.ts).
- Token solo en expo-secure-store. Nada sensible en AsyncStorage ni en logs.
- URLs firmadas de archivos: nunca guardarlas; volver a pedir el recurso.
- Errores: mostrar según error.codigo de la API; un mensaje genérico si no hay código.
- Quién contestó (src/api/cliente.ts): el servidor, si es 2xx o trae JSON con `statusCode` y `codigo`. Un 429, 502, 503 o 504 sin eso es del borde de Render (dormido o despertando): `ErrorDespertando`, nunca «Demasiados intentos seguidos», que sale solo con `DEMASIADAS_SOLICITUDES`.
- Una sola petición pregunta si ya despertó (src/api/conexion.ts) y las demás esperan. Nadie más sondea, repite ni pone su propio tiempo de espera.
- Se reenvían solas las lecturas y, de las escrituras y subidas, solo las que devolvió el 429 del borde. Con 502, 503, 504, tiempo agotado o red cortada una escritura pudo quedar: no se reenvía sola; la persona repite con la misma Idempotency-Key.
- Ninguna pantalla muestra su propio error de conexión: usa `Esqueleto`, `ErrorConReintento` (con `que`) y `AvisoSinConexion` dentro de `Pantalla`, que decide y lo dice una sola vez (src/componentes/v6/MarcoConexion.tsx). `useConectando` es para lo que no carga con esas piezas.
- Una lista no pide algo por cada persona: con muchos contratos son muchas peticiones a la vez.
- Imágenes: comprimir con expo-image-manipulator (ancho máximo 1600, JPEG 0.75) antes de subir.
- Asistente: nada se crea, envía ni aprueba desde el chat; prepara un borrador y la persona confirma en la pantalla de siempre. «Creado», «Enviado» o «Abierto» solo cuando la app lo sabe con certeza.
- La conversación y los borradores del asistente viven en src/asistente/memoria.ts (solo en memoria): nunca en la URL, en disco ni en logs. Se borran con la sesión. La única excepción es «Guardar borrador», que usa el borrador de contrato de siempre.
- Escribirle a quien debe pasa siempre por src/cobro/useRecordatorio.ts (horario, una vez al día, número válido); ninguna pantalla repite esas reglas.
- Campos, tarjetas o borradores del asistente que la app no conozca se ignoran sin romper el chat.
- Un pago se muestra por su `situacion` (src/pagos/situacion.ts), nunca solo por `estado`: lo que está por confirmar o en desacuerdo no se ve como pagado. Un valor que la app no conozca se ve neutro.
- En un desacuerdo se muestran las dos versiones iguales; nunca se dice quién tiene la razón.
- Un envío nuevo pasa por src/consultas/useEnvio.ts: uno a la vez, conserva lo escrito y repite con la misma Idempotency-Key.
- Enlaces privados y códigos: se muestran una vez y viven solo en memoria. Nunca en rutas, disco ni logs.
- De un recibo que se reparte, quien vive ahí ve de los demás solo «Otra unidad» y su peso.
- Cuánto se debe lo dice el servidor: lo que toca pagar de un mes es `aPagarCentavos` y la mora es `en_mora`, nunca el canon ni `estado`. Se lee con src/pagos/cuenta.ts.
- Un pago de un arreglo o de una cuota no es de ningún mes (`concepto`): se dice con src/pagos/situacion.ts y se paga con `rutaPagarAparte`.
- Nadie acepta lo que él mismo propuso: ve `EsperaRespuesta` con «Retirar». Aceptar algo que obliga muestra antes qué cambia y cuánto, con `PieDecision` y su casilla.
- Lo que espera respuesta entra en la cola de Inicio: src/inicio/cola.ts (quien arrienda) y src/inquilino/pendientes.ts (quien vive ahí).
- «Mi arriendo» son anotaciones de una sola persona: un mes sin anotar dice «Sin anotar», nunca que se debe. El código de una invitación vive solo en memoria.
- Lo que un servidor viejo no manda es opcional y no tumba la pantalla; una ruta que no conoce dice MENSAJE_AUN_NO_DISPONIBLE.
- Volver usa `useVolver(respaldo)`: se puede llegar por un aviso, sin pantalla anterior. Una pantalla nueva entra en src/__tests__/ea1Pantallas.test.tsx.
- Aspecto y orden vigentes: docs/diseno/ea1c/. Se cambia la pieza de src/componentes/v6, no cada pantalla, y no se crean variantes.
- Una sola cosa grande por pantalla y un solo botón negro. Máximo cuatro puertas por sección, siempre en el mismo orden; la que no aplica no sale. Lo de menos uso va al final, en texto subrayado. La única excepción son las seis de «¿Qué quieres hacer?».
- Un segundo renglón solo dice algo que falta, un valor o una fecha.
- Lo que la app ya sabe sale respondido con «Cambiar» (`RespuestaPuesta`); nunca se manda una respuesta que la persona no vio.
- Una función vive en un solo lugar. Si es una acción, entra también en src/busqueda/acciones.ts: la búsqueda la encuentra sin internet.
- Cifras de plata solo al cobrar, al pagar, dentro de un mes y en «Lo que has recibido». La única flecha es la de «Volver».
- Lo escrito no se pierde al salir: `Pantalla` y `HojaInferior` preguntan (src/componentes/v6/escrito.tsx). La pantalla que guarda sola usa `conBorrador`.
- Pantallas de un rol solo dentro de su grupo de rutas: (arrendador) o (inquilino).
- Textos de interfaz en español de Colombia.
- Las pruebas no pueden depender de la fecha de hoy: usa un reloj simulado o calcula lo esperado de forma independiente; nunca una cadena de fecha fija contra un valor relativo a hoy.

## Verificación antes de reportar
npx tsc --noEmit && npm run lint && npx expo-doctor
Describe el recorrido manual para probar en el teléfono.

## Prohibido
- Modificar ../rentcheck-backend o ../rentcheck-frontend.
- Agregar dependencias que no pida el prompt sin justificarlo en el reporte.
- Push o merge.


## Trabajo en paralelo

Varias IA trabajan a la vez, cada una en su propio *git worktree* (carpeta `carriles\mobile-<carril>` junto a este repositorio), con su rama, su puerto y sus bases. Las herramientas están en `..\_herramientas\` (carpeta hermana de este repositorio) y se ejecutan con `powershell -ExecutionPolicy Bypass -File <script>`: `carril.ps1` (crear, cambiar, cerrar y listar carriles), `verificar-zona.ps1` (comprueba tu zona) e `integrar.ps1` (lo usa Jesús para fusionar).

### (a) El encabezado CARRIL de un prompt
Un prompt que empieza con `CARRIL: B | REPO: ... | RAMA: ... | ZONA: ... | DUEÑO DE COMPARTIDOS: ...` te dice quién eres y qué puedes tocar. `CARRIL` es la letra de tu carril (A es la carpeta principal; B, C y D son worktrees), `ZONA` son los patrones de archivos que puedes modificar o crear y `DUEÑO DE COMPARTIDOS` es el único carril que puede tocar los archivos compartidos de abajo. Trabaja siempre dentro de la carpeta de tu carril, en tu rama, y nunca en `main`.

### (b) Tu zona
Solo puedes **modificar o crear** archivos que casen con los patrones de tu ZONA. Todo lo demás es **solo lectura**, aunque creas que arreglarlo es obvio.

### (c) Archivos compartidos de este repositorio
Solo los toca el dueño indicado en el prompt. Si no eres el dueño, cualquier cambio en ellos cuenta como "fuera de zona" (lo detecta `verificar-zona.ps1`, que lee esta lista).

<!-- COMPARTIDOS:INICIO -->
- `package.json`
- `package-lock.json`
- `app.json`
- `eas.json`
- `jest.config*`
- `babel.config*`
- `docs/api/openapi.json`
- `src/api/tipos.gen.ts`
- `src/api/cliente.ts`
- `src/tema.ts`
- `src/utilidades/errores.ts` — así figura en el encargo; en el repositorio el diccionario de errores vive en `src/api/errores.ts`, que también se vigila
- `src/api/errores.ts`
- `src/utilidades/dinero.ts`
- `src/utilidades/fechas.ts`
- `app/**/_layout.tsx`
- `existentes:src/componentes/**` — los archivos que YA existen en `src/componentes/**`; crear archivos nuevos dentro de tu zona sí se puede
- `src/pruebas/**`
- `AGENTS.md`
- `CLAUDE.md`
- `docs/**`
<!-- COMPARTIDOS:FIN -->

### (d) Si necesitas algo fuera de tu zona
No lo cambies. Escríbelo en el reporte como **PETICIÓN DE CAMBIO**: qué archivo, qué cambio exacto y por qué lo necesitas. El dueño lo aplica.

### (e) Reglas de los carriles B/C/D
No modifican pruebas existentes (solo agregan pruebas nuevas dentro de su zona; si un fixture existente debe cambiar, es una PETICIÓN DE CAMBIO) y no agregan dependencias.

### (f) Puertos y bases por carril
Puertos: la app no abre puertos en los carriles. Solo la carpeta principal (A) podría levantar Expo, y ningún carril B/C/D lo hace.
Bases: no aplica a la app (no hay bases de datos). El `.env` del carril es una copia del de la carpeta principal (`EXPO_PUBLIC_API_URL`) y no se modifica.

### (g) Pruebas por carril
- **Carril A** (verificación completa, desde la carpeta principal): `npx tsc --noEmit; npm run lint; npx expo-doctor; npx jest --maxWorkers=3` (en PowerShell 5.1 se separan con `;`, no con `&&`).
- **Carriles B/C/D**: solo lo de tu zona, con un solo proceso de jest:
  - `npx tsc --noEmit`
  - `npm run lint` (en la app es `expo lint`, sin `--fix`).
  - Pruebas de tu carpeta o archivo: `npx jest --maxWorkers=1 <ruta>` (por ejemplo `npx jest --maxWorkers=1 src/pagos` o `npx jest --maxWorkers=1 src/__tests__/pagosInquilino.test.tsx`; `npx jest --listTests <ruta>` muestra qué archivos casan).
  - No corras la suite completa ni `npx expo-doctor` en B/C/D: eso lo hace el carril A al integrar.

### (h) Antes del commit
Corre `verificar-zona.ps1` con tu zona y pega la salida en el reporte. Desde tu carpeta de carril (`carriles\mobile-<carril>`):

```powershell
powershell -ExecutionPolicy Bypass -File ..\..\_herramientas\verificar-zona.ps1 -Carpeta . -Permitidos "app/(inquilino)/mi-contrato/**","src/pagos/**"
```

Termina con código 1 si hay algún archivo `FUERA DE ZONA`: corrígelo (revierte o conviértelo en PETICIÓN DE CAMBIO) antes de hacer commit. El dueño de los compartidos agrega `-Dueno`.

### (i) Lo que B/C/D nunca hacen
Nunca corren Expo/Metro (`npx expo start`, `npm start`, `npm run android`) ni hacen push, merge o force-push (eso es de Jesús, con `integrar.ps1`).

## Trabajo en la nube
En pausa: el método vigente es el PC (carril A en la carpeta principal y los demás en worktrees, como se describe arriba).

# Reglas del chat guía para la app (R1 a R24)

> Copia de lo que sigue vigente de los encargos EA1 y EA1-C. En aspecto mandan `docs/diseno/ea1c/` y, para lo nuevo, `docs/diseno/ea2/`, por encima de `docs/diseno/v6/`.

**R1. Qué manda.** El servidor manda en datos y reglas (`openapi.json`). El encargo manda en qué va en cada pantalla. Las capturas mandan en el aspecto. Si una captura muestra un dato que el servidor no da, **no se inventa**: se quita y se anota.

**R2. Usa lo que hay.** Las piezas están en `src/componentes/v6/`. Antes de crear una, comprueba que no exista. No se hacen variantes de botón, fila, cabecera ni hoja.

**R3. No se pierde nada.** Todo lo que hoy se puede hacer en una pantalla que se cambia se sigue pudiendo hacer. El inventario es `docs/reportes/EA1C-inventario.md`.

**R4. La maqueta es un ejemplo.** Nombres, valores y fechas son inventados. Las fotos que se ven en las capturas son de ejemplo y no van en la app. Nada de copiar su código.

**R5. Plata.** Todo valor sale del servidor. La app no suma, no reparte y no decide si algo está pagado. Para decir cómo está un pago se usa `situacion`, no `estado`.

**R6. Doble toque.** Todo lo que crea algo manda `Idempotency-Key` si la ruta la acepta: la clave nace al abrir el formulario y se conserva al reintentar. Mientras envía, el botón no se puede volver a tocar.

**R7. Cada pantalla nueva** tiene: cargando, vacío, error con reintento, sin conexión y datos viejos guardados cuando aplique. Los formularios no pierden lo escrito si falla el envío. Lo que tiene efecto legal o no se puede deshacer va con casilla y botón rojo, como hoy.

**R8. Errores.** Todo código nuevo del servidor que la app pueda recibir tiene su texto en `src/api/errores.ts`: qué pasó y qué hacer. Los que traen `detalles` (por ejemplo el pago repetido) llevan a esa cosa.

**R9. Tipos.** Cada enum del servidor que se muestre se recorre con un `Record` completo, para que TypeScript falle si falta un valor. Y en ejecución, un valor que la app no conozca se muestra con un texto neutro: nunca se cae.

**R10. Letra grande** hasta 1,6 y ancho de 360: nada cortado ni encima de otra cosa.

**R11. Privacidad.** Nada de enlaces privados, códigos, cédulas ni direcciones firmadas en registros, en rutas ni en almacenamiento. La dirección de un enlace privado se muestra una vez y vive solo en memoria.

**R12. Textos.** Español de Colombia, cortos, de tú, sin suponer el género. En un desacuerdo, nunca se dice ni se insinúa quién tiene la razón.

**R18. No se pierde nada.** Todo lo que hoy se puede hacer se sigue pudiendo hacer.

**R19. Una cosa grande y máximo cuatro puertas.** Arriba, lo primero que hay que saber, con su botón. Debajo, hasta cuatro objetos con su nombre. Lo de menos uso, en texto subrayado al final. Un botón negro por pantalla.

**R20. Las puertas no cambian de puesto.** Siempre en el mismo orden, haya o no algo pendiente. Si una no aplica a ese caso (paz y salvo en un contrato que no lo admite), no sale. Si queda una suelta, va al centro.

**R21. Segundo renglón solo con algo que falta, un valor o una fecha.** Nunca para explicar el nombre. Si el dato ya está en la parte grande, la puerta no lo repite.

**R22. No se pregunta lo que ya se sabe.** Si la app tiene una respuesta razonable, la muestra puesta, con «Cambiar». Solo queda abierto lo que falta. Una respuesta puesta siempre se ve: nunca se manda algo que la persona no vio.

**R23. Una función, un lugar.** «Busca o pregunta algo» es un índice: lleva a la misma pantalla de siempre, no a otra copia.

**R24. Cifras y flechas.** Las cifras de plata van al cobrar, al pagar, en un mes y en «Lo que has recibido»; no en el Inicio de quien arrienda ni en la cabecera de Pagos. La única flecha es la de «Volver».


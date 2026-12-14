# Ver RentCheck en Expo Go sin PC

Cada vez que se une algo a `main`, GitHub publica solo una versión nueva de la app en **EAS Update** (servicio de Expo). Tú la abres en tu celular Android con **Expo Go**, sin computador ni cable.

## Una sola vez
1. Instala **Expo Go** desde Play Store.
2. Abre Expo Go e inicia sesión con tu cuenta de Expo (`anderson2212`, la dueña del proyecto).
3. En GitHub, en el repositorio: *Settings → Secrets and variables → Actions → New repository secret*. Nombre: `EXPO_TOKEN`. Valor: un token personal creado en expo.dev (*Account settings → Access tokens*). No se lo des a nadie ni lo pegues en un chat.

## Abrir la última versión en Expo Go
**Opción 1 (la más simple):** abre Expo Go. En la pestaña de inicio, bajo tu cuenta, aparece el proyecto **RentCheck**; tócalo y elige la rama `main`. Se descarga la última versión y se abre.

**Opción 2 (con enlace o QR):**
1. Entra a expo.dev con tu cuenta → proyecto *rentcheck* → **Updates** → rama `main`.
2. Abre el update más reciente (el mensaje empieza con las 7 letras del commit).
3. Escanea el código QR con Expo Go, o copia el enlace de esa página y ábrelo en el celular.

La primera petición puede tardar hasta 60 s (el servidor está dormido); la app muestra «Conectando con el servidor…».

## Correr el workflow a mano (app de GitHub)
1. App de GitHub → el repositorio → pestaña **Actions**.
2. Elige **Publicar en EAS Update (Expo Go)**.
3. Toca **Run workflow**, deja la rama `main` y confirma.
4. Cuando termine en verde, abre la app en Expo Go (ver arriba).

## Si sale rojo
- Abre la ejecución en **Actions** y mira el paso que falló (tiene una X roja).
- *Instalar dependencias* o *Publicar update* en rojo: copia las últimas líneas del registro y pásaselas a Claude.
- Mensaje de autenticación (`not logged in`, `token`): el token venció o está mal copiado; crea uno nuevo en expo.dev y reemplaza el secreto `EXPO_TOKEN`.
- Si el aviso amarillo dice **Falta EXPO_TOKEN**, no es un error: no se publicó nada porque el secreto no existe. Agrégalo y corre el workflow a mano.
- Si la app en Expo Go no abre el update, revisa que Expo Go esté actualizado y que sea la versión para SDK 58 (el update y Expo Go deben coincidir en SDK).

## Costo
El plan gratis de EAS Update cubre este uso (una publicación por cada push a `main`, para un puñado de usuarios). Revisa el consumo en expo.dev → *Billing*, y los límites vigentes en la página de precios de Expo.

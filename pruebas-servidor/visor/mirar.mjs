// Mira la app en el navegador, a 360 de ancho, contra el servidor local. Primero: armar.sh y un escenario (sesiones e ids).
//   node pruebas-servidor/visor/mirar.mjs 3000 <escenario.json> [--letra 1.6] [--solo texto] [--a carpeta] [--ancho 360]
// El escenario: { "arrendador": { "sesion": {…}, "rutas": ["/panel", …] }, "inquilino": {…}, "anonimo": {…} }
// Deja una imagen por ruta y dice qué pidió, qué salió por la consola y qué textos se cortan o se salen.
// Para tocar cosas: import { abrirVisor } from './mirar.mjs' y se usa la página de Playwright.
import { Buffer } from 'node:buffer';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const { chromium } = createRequire('/')('playwright');
const ALMACEN = { a: 4999, b: 4998, p: 4997 };
const TIPOS = { html: 'text/html', js: 'text/javascript', css: 'text/css', ttf: 'font/ttf', png: 'image/png', jpg: 'image/jpeg', ico: 'image/x-icon', json: 'application/json' };

/** Sirve la app y pasa /api al servidor local. `red` la vuelve lenta, la apaga o pierde una respuesta. */
function servir(puerto, red) {
  const dist = `/tmp/visor-${puerto}/app/dist`;
  let origen = Math.floor(Math.random() * 16e6);
  const servidor = http.createServer(async (req, res) => {
    if (!req.url.startsWith('/api/')) {
      const pedido = path.join(dist, decodeURIComponent(req.url.split('?')[0]));
      const archivo = fs.existsSync(pedido) && fs.statSync(pedido).isFile() ? pedido : path.join(dist, 'index.html');
      res.writeHead(200, { 'content-type': TIPOS[archivo.split('.').at(-1)] ?? 'application/octet-stream' });
      return fs.createReadStream(archivo).pipe(res);
    }
    const ruta = req.url.slice(4);
    const trozos = [];
    for await (const t of req) trozos.push(t);
    if (red.demora) await new Promise((r) => setTimeout(r, red.demora));
    if (red.apagada) return res.destroy();
    origen += 1;
    const headers = { ...req.headers, host: `127.0.0.1:${puerto}`, 'x-forwarded-for': `10.${(origen >> 16) & 255}.${(origen >> 8) & 255}.${origen & 255}` };
    const alli = http.request({ host: '127.0.0.1', port: puerto, path: ruta, method: req.method, headers }, (r) => {
      if (red.pierde?.test(`${req.method} ${ruta}`)) {
        red.pierde = null;
        r.resume();
        return r.on('end', () => res.destroy());
      }
      res.writeHead(r.statusCode, r.headers);
      return r.pipe(res);
    });
    alli.on('error', () => res.destroy());
    alli.end(Buffer.concat(trozos));
    return undefined;
  });
  return new Promise((listo) => servidor.listen(puerto + 1000, '127.0.0.1', () => listo(servidor)));
}

let abierto = null;
/** Un solo servidor y un solo navegador para todas las páginas de este proceso; `red` es de todas. */
async function compartido(puerto) {
  abierto ??= (async () => {
    const red = { demora: 0, apagada: false, pierde: null };
    return { red, usos: 0, servidor: await servir(puerto, red), navegador: await chromium.launch() };
  })();
  const todo = await abierto;
  todo.usos += 1;
  return todo;
}

export async function abrirVisor({ puerto = 3000, sesion = null, letra = 1, ancho = 360, alto = 740, escala = 1 } = {}) {
  const todo = await compartido(puerto);
  const { red, servidor, navegador } = todo;
  /** Lo que pidió esta página. */
  const lineas = [];
  const contexto = await navegador.newContext({ viewport: { width: ancho, height: alto }, deviceScaleFactor: escala, locale: 'es-CO', timezoneId: 'America/Bogota' });
  await contexto.addInitScript(
    ([s, l]) => {
      localStorage.setItem('letra', String(l));
      if (sessionStorage.puesta) return;
      sessionStorage.puesta = '1';
      localStorage.removeItem('rentcheck_sesion');
      if (s) localStorage.setItem('rentcheck_sesion', JSON.stringify(s));
    },
    [sesion, letra],
  );
  // Las fotos firmadas apuntan a un almacén que no existe: es el de esta máquina.
  await contexto.route(/^https:\/\/nube-[abp]\.supabase\.co\//, async (r) => {
    const local = r.request().url().replace(/^https:\/\/nube-([abp])\.supabase\.co/, (_, c) => `http://127.0.0.1:${ALMACEN[c]}`);
    const f = await fetch(local).catch(() => null);
    return f ? r.fulfill({ status: f.status, contentType: f.headers.get('content-type') ?? undefined, body: Buffer.from(await f.arrayBuffer()) }) : r.abort();
  });
  const pagina = await contexto.newPage();
  const consola = [];
  pagina.on('request', (r) => {
    const i = r.url().indexOf(`:${puerto + 1000}/api/`);
    if (i > 0 && r.method() !== 'OPTIONS') lineas.push(`${r.method()} ${r.url().slice(i + 9)}`);
  });
  pagina.on('console', (m) => m.type() === 'error' && consola.push(m.text().slice(0, 300)));
  pagina.on('pageerror', (e) => consola.push(`SE CAYÓ: ${e.message.slice(0, 300)}`));
  const calma = async (ms = 350) => {
    for (let igual = 0, antes = -1; igual < 2; ) {
      await pagina.waitForTimeout(ms / 2);
      igual = lineas.length === antes ? igual + 1 : 0;
      antes = lineas.length;
    }
  };
  return {
    pagina,
    red,
    lineas,
    consola,
    calma,
    /** Abre una dirección de la app desde cero. */
    async ir(ruta) {
      lineas.length = 0;
      consola.length = 0;
      await pagina.goto(`http://localhost:${puerto + 1000}${ruta}`, { waitUntil: 'load' });
      // Sin sesión casi no se pide nada: hay que esperar a que pinte.
      await pagina.waitForFunction(() => document.body.innerText.trim().length > 5, null, { timeout: 15_000 }).catch(() => undefined);
      await calma();
    },
    /** Textos cortados con puntos o por fuera de los 360, y botones que quedan debajo de otra cosa. */
    problemas: () =>
      pagina.evaluate(() => {
        const visto = (e) => {
          const c = e.getBoundingClientRect();
          return c.width > 0 && c.height > 0 && getComputedStyle(e).visibility !== 'hidden';
        };
        const salen = [];
        for (const e of document.querySelectorAll('div[dir], span, input, textarea')) {
          if (!visto(e) || !(e.textContent || e.value)) continue;
          const c = e.getBoundingClientRect();
          const estilo = getComputedStyle(e);
          const texto = (e.textContent || e.value).slice(0, 60);
          const recorta = estilo.overflowX !== 'visible' || estilo.webkitLineClamp !== 'none';
          if (recorta && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 2)) salen.push(`cortado: ${texto}`);
          let deslizable = false;
          for (let p = e.parentElement; p; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowX) && p.scrollWidth > p.clientWidth + 4) deslizable = true;
          if (!deslizable && (c.right > innerWidth + 1 || c.left < -1)) salen.push(`se sale: ${texto}`);
        }
        return [...new Set(salen)];
      }),
    /** La pantalla entera, con lo que haya que deslizar. */
    async foto(archivo) {
      const alto = await pagina.evaluate(() => {
        const altos = [...document.querySelectorAll('div')]
          .filter((d) => /auto|scroll/.test(getComputedStyle(d).overflowY) && d.clientHeight > 200 && d.getBoundingClientRect().width > 0)
          .map((d) => innerHeight + d.scrollHeight - d.clientHeight);
        return Math.min(Math.max(innerHeight, ...altos), 6000);
      });
      const antes = pagina.viewportSize();
      if (alto > antes.height) await pagina.setViewportSize({ width: antes.width, height: alto });
      await pagina.waitForTimeout(80);
      await pagina.screenshot({ path: archivo });
      if (alto > antes.height) await pagina.setViewportSize(antes);
    },
    async cerrar() {
      await contexto.close();
      todo.usos -= 1;
      if (todo.usos > 0) return;
      abierto = null;
      await navegador.close();
      servidor.closeAllConnections();
      servidor.close();
    },
  };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , puerto, archivo, ...resto] = process.argv;
  const opcion = (n, si) => (resto.includes(n) ? resto[resto.indexOf(n) + 1] : si);
  const letra = Number(opcion('--letra', 1));
  const solo = opcion('--solo', '');
  const carpeta = opcion('--a', `/tmp/visor-${puerto}/fotos-${letra}`);
  fs.mkdirSync(carpeta, { recursive: true });
  const escenario = JSON.parse(fs.readFileSync(archivo, 'utf8'));
  // Cuatro páginas a la vez: con más, el computador se queda corto y las esperas dejan de ser de fiar.
  const cola = Object.entries(escenario).flatMap(([quien, { sesion, rutas }]) =>
    rutas.filter((r) => r.includes(solo)).map((ruta) => ({ quien, sesion, ruta })),
  );
  const base = await compartido(Number(puerto));
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let tarea = cola.shift(); tarea; tarea = cola.shift()) {
        const { quien, sesion, ruta } = tarea;
        const visor = await abrirVisor({ puerto: Number(puerto), sesion, letra, ancho: Number(opcion('--ancho', 360)) });
        await visor.ir(ruta);
        const pedidas = [...visor.lineas];
        const repetidas = pedidas.filter((l, i) => pedidas.indexOf(l) !== i);
        const nombre = `${quien}${ruta.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, 'id').replace(/[/?&=]/g, '_')}`;
        await visor.foto(path.join(carpeta, `${nombre}.png`));
        const dice = [`${pedidas.length} peticiones`, ...repetidas.map((r) => `REPETIDA ${r}`), ...(await visor.problemas()), ...visor.consola];
        console.log(`${quien} ${ruta}\n   ${dice.join('\n   ')}`);
        await visor.cerrar();
      }
    }),
  );
  await base.navegador.close();
  base.servidor.closeAllConnections();
  base.servidor.close();
}

// Cómo se dice lo que respondió el servidor sobre el precio. Aquí no se calcula ningún precio: solo se escogen
// palabras y se ubica cada cifra en la gráfica. Un código que la app no conozca se ignora.
import type { PrecioSugerido, TopeCanonUnidad } from '../api/precioSugerido';
import type { NombreDibujo } from '../componentes/v6/dibujos';
import { centavosAPesosTexto } from '../utilidades/dinero';

export interface Razon {
  clave: string;
  dibujo: NombreDibujo;
  titulo: string;
  detalle: string;
}

const porciento = (n: number) => `${String(Math.abs(n)).replace('.', ',')} %`;

type Ajuste = PrecioSugerido['ajustes'][number];
const AJUSTE: Record<Ajuste['caracteristica'], [NombreDibujo, string]> = {
  PARQUEADERO_DESCUBIERTO: ['parqueadero', 'Tiene parqueadero descubierto'],
  PARQUEADERO_CUBIERTO: ['parqueadero', 'Tiene parqueadero cubierto'],
  AMOBLADO_PARCIAL: ['sofa', 'Tiene algunos muebles'],
  AMOBLADO_COMPLETO: ['sofa', 'Se arrienda con muebles'],
  REMODELADO: ['rodillo', 'Está en buen estado, remodelado'],
  A_REMODELAR: ['herramientas', 'Le hacen falta arreglos'],
  PISO_ALTO_SIN_ASCENSOR: ['edificio', 'Es un piso alto sin ascensor'],
  TRANSPORTE_CERCANO: ['bandera', 'Queda cerca del transporte'],
  ZONAS_COMUNES: ['portal', 'Tiene zonas comunes'],
};

/** «Por qué ese precio»: con qué se comparó y qué lo sube o lo baja. */
export function razonesDelPrecio({ anclas, ajustes }: PrecioSugerido): Razon[] {
  return [
    ...anclas
      .filter((a) => a.cantidad > 0)
      .map((a): Razon => {
        const cuenta = `Cuenta ${porciento(Math.round(a.peso * 100))} en el precio`;
        return a.origen === 'PROPIO'
          ? {
              clave: a.origen,
              dibujo: 'edificio',
              titulo:
                a.cantidad === 1 ? 'Una unidad tuya' : `${a.cantidad} unidades tuyas`,
              detalle: cuenta,
            }
          : {
              clave: a.origen,
              dibujo: 'letrero',
              titulo:
                a.cantidad === 1
                  ? 'Un arriendo que tú conoces'
                  : `${a.cantidad} arriendos que tú conoces`,
              detalle: cuenta,
            };
      }),
    ...ajustes
      .filter((a) => AJUSTE[a.caracteristica] !== undefined)
      .map((a): Razon => {
        const [dibujo, titulo] = AJUSTE[a.caracteristica];
        return {
          clave: a.caracteristica,
          dibujo,
          titulo,
          detalle:
            a.porcentaje === 0
              ? 'No cambia el precio'
              : `${a.porcentaje > 0 ? 'Suma' : 'Baja'} ${porciento(a.porcentaje)}`,
        };
      }),
  ];
}

export interface TextoTopeLegal {
  titulo: string;
  texto: string;
  /** Se arregla en los datos del inmueble. */
  corregir?: string;
}

/** El tope legal, o por qué no hay uno. */
export function textoTopeLegal(tope: TopeCanonUnidad): TextoTopeLegal {
  const avisos = new Set(tope.advertencias);
  if (avisos.has('DATOS_DE_AVALUO_INVALIDOS')) {
    return {
      titulo: 'Revisa el avalúo del inmueble',
      texto: 'Tiene un dato que no cuadra y no podemos calcular bien el tope legal.',
      corregir: 'Corregir el avalúo',
    };
  }
  if (tope.tope_centavos !== null) {
    const maximo = `El máximo para esta vivienda es ${centavosAPesosTexto(tope.tope_centavos)}.`;
    if (tope.tope_centavos === 0) {
      return {
        titulo: 'El tope legal da $0',
        texto: 'Revisa el avalúo que guardaste en el inmueble.',
        corregir: 'Corregir el avalúo',
      };
    }
    if (avisos.has('AVALUO_DE_ANIO_ANTERIOR')) {
      return {
        titulo: 'No pasa del tope legal',
        texto: `${maximo} Sale del avalúo ${tope.avaluo_anio ? `de ${tope.avaluo_anio}` : 'de un año anterior'}: si ya tienes el nuevo, cámbialo.`,
        corregir: 'Cambiar el avalúo',
      };
    }
    if (avisos.has('AVALUO_SIN_ANIO')) {
      return {
        titulo: 'No pasa del tope legal',
        texto: `${maximo} El avalúo guardado no dice de qué año es.`,
        corregir: 'Agregar el año',
      };
    }
    if (tope.base === 'VALOR_COMERCIAL_DECLARADO' || avisos.has('SIN_RESPALDO_CATASTRAL')) {
      return {
        titulo: 'No pasa del tope legal',
        texto: `${maximo} Sale del valor comercial que declaraste, no del avalúo catastral.`,
        corregir: 'Agregar el avalúo',
      };
    }
    return { titulo: 'No pasa del tope legal', texto: maximo };
  }
  switch (tope.motivo_sin_tope) {
    case 'NO_APLICA':
      return {
        titulo: 'Aquí no hay tope legal',
        texto: 'El tope de arriendo solo es para viviendas.',
      };
    case 'SIN_AVALUO':
      return {
        titulo: 'No sabemos cuál es el tope legal',
        texto: 'Falta el avalúo catastral del inmueble. Está en el recibo predial.',
        corregir: 'Agregar el avalúo',
      };
    case 'PARTE_DEL_INMUEBLE':
      return {
        titulo: 'No podemos calcular el tope legal',
        texto:
          'No hay una fórmula oficial para repartirlo cuando se arrienda solo una parte del inmueble.',
      };
    default:
      return {
        titulo: 'No sabemos cuál es el tope legal',
        texto: 'No pudimos calcularlo esta vez.',
      };
  }
}

type Advertencia = PrecioSugerido['advertencias'][number];
const ADVERTENCIA: Partial<Record<Advertencia, string>> = {
  COMPARABLES_DECLARADOS: 'Tiene en cuenta los arriendos que escribiste; nadie los ha comprobado.',
  INCLUYE_ADMINISTRACION: 'El precio incluye la administración.',
  INCLUYE_SERVICIOS: 'El precio incluye los servicios.',
  AJUSTADO_AL_TOPE_LEGAL: 'La cuenta daba más, pero no puede pasar del tope legal.',
};

const CONFIANZA: Partial<Record<PrecioSugerido['confianza'], string>> = {
  ALTA: 'Hay buenos datos para comparar.',
  MEDIA: 'Hay algunos datos para comparar.',
  BAJA: 'Hay pocos datos para comparar: tómalo solo como una guía.',
};

/** Lo que conviene saber de la cifra. «Es una estimación, no un avalúo» va aparte y siempre. */
export function notasDelPrecio(precio: PrecioSugerido, conDescripcion: boolean): string[] {
  const { no_entendido: noEntendido } = precio.caracteristicas;
  return [
    CONFIANZA[precio.confianza],
    ...precio.advertencias.map((a) => ADVERTENCIA[a]),
    conDescripcion && !precio.ia.usada
      ? 'Esta vez no pudimos leer lo que contaste: el precio sale solo de los arriendos parecidos.'
      : undefined,
    conDescripcion && noEntendido.length > 0
      ? `No entendimos esto: ${noEntendido.map((t) => `«${t}»`).join(', ')}.`
      : undefined,
  ].filter((t): t is string => typeof t === 'string');
}

export interface EscalaPrecio {
  /** Posiciones de 0 a 100 sobre la vía. */
  sugerido: number;
  banda: { desde: number; hasta: number };
  parecidos: number[];
  /** null si no hay tope o si queda tan arriba que aplastaría lo demás (se dice en palabras). */
  tope: number | null;
}

/** Con un tope a más de esta vez lo demás, la raya no se dibuja. */
const TOPE_LEJANO = 1.6;

/** Dónde va cada cifra. Sin rango o sin sugerido no hay gráfica. */
export function escalaDelPrecio(
  precio: PrecioSugerido,
  parecidosCentavos: readonly number[],
): EscalaPrecio | null {
  const { rango, sugerido_centavos: sugerido } = precio;
  if (!rango || sugerido === null) return null;
  const cifras = [rango.minimo_centavos, rango.maximo_centavos, sugerido, ...parecidosCentavos];
  const tope = precio.tope_legal.tope_centavos;
  const conTope = tope !== null && tope <= Math.max(...cifras) * TOPE_LEJANO;
  if (conTope) cifras.push(tope);
  const minimo = Math.min(...cifras);
  const maximo = Math.max(...cifras);
  const aire = (maximo - minimo) * 0.08 || maximo * 0.08 || 1;
  const x = (v: number) => ((v - minimo + aire) / (maximo - minimo + aire * 2)) * 100;
  return {
    sugerido: x(sugerido),
    banda: { desde: x(rango.minimo_centavos), hasta: x(rango.maximo_centavos) },
    parecidos: parecidosCentavos.map(x),
    tope: conTope ? x(tope) : null,
  };
}

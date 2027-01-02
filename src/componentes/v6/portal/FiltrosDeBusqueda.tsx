import { type ReactNode, useState } from 'react';

import type { Filtros } from '../../../api/portal';
import { type ParteDeBusqueda, ponerFiltros, sinVacios, useBusqueda } from '../../../portal/busqueda';
import { type Detalle, DETALLES, textoDetalle } from '../../../portal/frase';
import { conMayuscula } from '../../../pagos/presentacion';
import { useSesion } from '../../../sesion/SesionProvider';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { CampoDinero } from '../../CampoDinero';
import { useVolver } from '../../navegacion/useVolver';
import { Enlace } from '../Acciones';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { Boton } from '../Boton';
import { CabeceraTitulo } from '../Cabeceras';
import { Opciones } from '../Opciones';
import { Grupo, Pantalla } from '../Pantalla';
import { Seccion } from '../Textos';
import { EscogerZonas } from './EscogerZonas';
import { OpcionesVarias } from './OpcionesVarias';
import { rutaDeBuscar } from './rutas';

const IGUAL = 'IGUAL';
const TIPOS = [
  { clave: 'APARTAMENTO', etiqueta: 'Apartamento' },
  { clave: 'CASA', etiqueta: 'Casa' },
  { clave: 'HABITACION', etiqueta: 'Habitación' },
  { clave: 'LOCAL', etiqueta: 'Local' },
  { clave: 'PARQUEADERO', etiqueta: 'Parqueadero' },
  { clave: IGUAL, etiqueta: 'Me da igual' },
] as const;
/** A estos no se les cuentan las habitaciones. */
const SIN_HABITACIONES: readonly (string | null | undefined)[] = ['HABITACION', 'LOCAL', 'PARQUEADERO'];

const VALORES = [100_000_000, 150_000_000, 200_000_000, 300_000_000];
const OTRO = 'OTRO';
const OPCIONES_DE_VALOR = [
  ...VALORES.map((v) => ({ clave: String(v), etiqueta: centavosAPesosTexto(v) })),
  { clave: OTRO, etiqueta: 'Otro valor' },
  { clave: IGUAL, etiqueta: 'Me da igual' },
];
/** Lo que se puede escribir en un campo de dinero (CampoDinero). */
const MAXIMO_ESCRITO = 2_147_483_647;

/** Cuántas como mínimo. Una que se pidió con las propias palabras también sale, para poder cambiarla. */
const opcionesDeHabitaciones = (puestas: number | null) => [
  { clave: IGUAL, etiqueta: 'Me da igual' },
  ...[1, 2, 3, 4, ...(puestas !== null && puestas > 4 ? [puestas] : [])].map((n) => ({ clave: String(n), etiqueta: `${n} o más` })),
];

const ORDEN: readonly ParteDeBusqueda[] = ['tipo', 'habitaciones', 'zonas', 'valor', 'detalles'];

/**
 * La única pantalla de filtros: cambia la búsqueda principal o el borrador de un aviso (portal/busqueda.ts). Lo que se tocó
 * en la frase va de primero. No cambia nada hasta «Ver los lugares».
 */
export function FiltrosDeBusqueda() {
  const { estado } = useSesion();
  const volver = useVolver(rutaDeBuscar(estado));
  const busqueda = useBusqueda();
  const { destino, parte } = busqueda.editando;
  const [cambios, setCambios] = useState<Filtros | null>(null);
  // Mientras no se toque nada, lo vigente: al llegar por un enlace, la última búsqueda puede tardar un instante en leerse.
  const f = cambios ?? busqueda[destino];
  const maximo = f.maximo_centavos ?? null;
  const [otroValor, setOtroValor] = useState(false);
  const escribiendo = otroValor || (maximo !== null && !VALORES.includes(maximo));
  const poner = (nuevos: Filtros) => setCambios(sinVacios({ ...f, ...nuevos }));
  const conHabitaciones = !SIN_HABITACIONES.includes(f.tipo) || Boolean(f.habitaciones_minimas);

  const secciones: Record<ParteDeBusqueda, ReactNode> = {
    tipo: (
      <Grupo key="tipo" testID="filtro-tipo">
        <Seccion>¿Qué buscas?</Seccion>
        <Opciones
          testID="tipo"
          accessibilityLabel="¿Qué buscas?"
          opciones={TIPOS}
          elegida={f.tipo ?? IGUAL}
          onElegir={(tipo) =>
            poner({
              tipo: tipo === IGUAL ? null : tipo,
              ...(SIN_HABITACIONES.includes(tipo) ? { habitaciones_minimas: null } : {}),
            })
          }
        />
      </Grupo>
    ),
    habitaciones: conHabitaciones ? (
      <Grupo key="habitaciones" testID="filtro-habitaciones">
        <Seccion>¿Cuántas habitaciones?</Seccion>
        <Opciones
          testID="habitaciones"
          columnas={3}
          accessibilityLabel="¿Cuántas habitaciones?"
          opciones={opcionesDeHabitaciones(f.habitaciones_minimas ?? null)}
          elegida={f.habitaciones_minimas ? String(f.habitaciones_minimas) : IGUAL}
          onElegir={(n) => poner({ habitaciones_minimas: n === IGUAL ? null : Number(n) })}
        />
      </Grupo>
    ) : null,
    zonas: (
      <Grupo key="zonas" testID="filtro-zonas">
        <Seccion>¿En qué barrio o localidad?</Seccion>
        <EscogerZonas filtros={f} onCambiar={poner} />
      </Grupo>
    ),
    valor: (
      <Grupo key="valor" testID="filtro-valor">
        <Seccion>¿Hasta cuánto al mes, con todo?</Seccion>
        <Opciones
          testID="valor"
          accessibilityLabel="¿Hasta cuánto al mes, con todo?"
          opciones={OPCIONES_DE_VALOR}
          elegida={escribiendo ? OTRO : maximo === null ? IGUAL : String(maximo)}
          onElegir={(v) => {
            setOtroValor(v === OTRO);
            if (v !== OTRO) poner({ maximo_centavos: v === IGUAL ? null : Number(v) });
          }}
        />
        {escribiendo ? (
          <CampoDinero
            etiqueta="Hasta este valor"
            valorCentavos={maximo}
            onCambio={(centavos) => {
              setOtroValor(true);
              poner({ maximo_centavos: centavos || null });
            }}
          />
        ) : null}
      </Grupo>
    ),
    detalles: (
      <Grupo key="detalles" testID="filtro-detalles">
        <Seccion>Que…</Seccion>
        <OpcionesVarias<Detalle>
          accessibilityLabel="Que…"
          opciones={DETALLES.map((d) => ({
            clave: d,
            etiqueta: conMayuscula(textoDetalle(d, f[d])),
            elegida: typeof f[d] === 'boolean',
          }))}
          onAlternar={(d) => poner({ [d]: typeof f[d] === 'boolean' ? null : true })}
        />
      </Grupo>
    ),
  };

  return (
    <Pantalla
      testID="filtros"
      cabecera={<CabeceraTitulo titulo="Tu búsqueda" onVolver={volver} />}
      pie={
        <Boton
          titulo={destino === 'principal' ? 'Ver los lugares' : 'Listo'}
          deshabilitado={maximo !== null && maximo > MAXIMO_ESCRITO && escribiendo}
          onPress={() => {
            ponerFiltros(destino, f);
            volver();
          }}
        />
      }
    >
      <AvisoSinConexion hayDatos />
      {[...(parte ? [parte] : []), ...ORDEN.filter((p) => p !== parte)].map((p) => secciones[p])}
      {Object.keys(sinVacios(f)).length > 0 ? (
        <Enlace
          testID="empezar-de-nuevo"
          titulo="Quitar todo"
          onPress={() => {
            setOtroValor(false);
            setCambios({});
          }}
        />
      ) : null}
    </Pantalla>
  );
}

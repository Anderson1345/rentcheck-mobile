import {
  type DetalleArreglo,
  type HechoDelArreglo,
  hechosDelArreglo,
} from '../../../mantenimiento/detalle';
import type { RolArreglo } from '../../../api/mantenimiento';
import { useArchivoFirmado } from '../ArchivoFirmado';
import { diaYMes } from '../inquilino/formato';
import { EntradaDeHistoria } from '../LineaHistoria';
import { Grupo } from '../Pantalla';
import { Seccion } from '../Textos';
import { VerMas } from '../VerMas';

interface Props {
  arreglo: DetalleArreglo;
  rol: RolArreglo;
  /** Primer nombre de la otra persona. */
  otra: string;
  /** Vuelve a pedir el arreglo: las URL de los archivos caducan. */
  refrescar: () => Promise<DetalleArreglo | null | undefined>;
}

/** El archivo de una nota con su URL recién pedida. */
export function archivoDe(arreglo: DetalleArreglo | null | undefined, seguimientoId: string) {
  const s = arreglo?.seguimientos?.find((x) => x.id === seguimientoId);
  return s ? { url: s.archivo_url, tipo: s.archivo_tipo } : null;
}

/** Con más que esto, lo viejo se abre aparte. */
const A_LA_VISTA = 3;

export function LoQueHaPasado({ arreglo, rol, otra, refrescar }: Props) {
  const hechos = hechosDelArreglo(arreglo, rol, otra);
  const antes = hechos.slice(0, -A_LA_VISTA);
  const entrada = (h: HechoDelArreglo, ultima: boolean) => (
    <Entrada key={h.clave} hecho={h} ultima={ultima} refrescar={refrescar} />
  );
  return (
    <Grupo testID="lo-que-ha-pasado">
      <Seccion>Lo que ha pasado</Seccion>
      {antes.length > 0 ? (
        <VerMas titulo={`Ver lo de antes (${antes.length})`} tituloAbierto="Ocultar lo de antes">
          {antes.map((h) => entrada(h, false))}
        </VerMas>
      ) : null}
      {hechos.slice(-A_LA_VISTA).map((h, i, vistos) => entrada(h, i === vistos.length - 1))}
    </Grupo>
  );
}

type Archivo = NonNullable<HechoDelArreglo['archivo']>;
interface PropsEntrada {
  hecho: HechoDelArreglo;
  ultima: boolean;
  refrescar: Props['refrescar'];
}

const comun = (hecho: HechoDelArreglo, ultima: boolean) => ({
  dibujo: hecho.dibujo,
  cuando: diaYMes(hecho.cuando),
  titulo: hecho.que,
  ultima,
});

function Entrada({ hecho, ultima, refrescar }: PropsEntrada) {
  return hecho.archivo ? (
    <ConArchivo hecho={hecho} archivo={hecho.archivo} ultima={ultima} refrescar={refrescar} />
  ) : (
    <EntradaDeHistoria {...comun(hecho, ultima)} detalle={hecho.texto} />
  );
}

function ConArchivo({ hecho, archivo, ultima, refrescar }: PropsEntrada & { archivo: Archivo }) {
  const esFactura = hecho.dibujo === 'factura';
  const { abrir, trabajando, vista } = useArchivoFirmado({
    descripcion: esFactura ? 'Factura del arreglo' : 'Foto del arreglo',
    nombre: esFactura ? 'factura-arreglo' : 'foto-arreglo',
    obtenerFresco: async () => archivoDe(await refrescar(), archivo.seguimientoId),
  });
  const ver = archivo.esFoto ? 'Toca para verla' : 'Toca para abrirla';
  return (
    <>
      <EntradaDeHistoria
        {...comun(hecho, ultima)}
        testID={`archivo-${archivo.seguimientoId}`}
        detalle={[hecho.texto, trabajando ? 'Abriendo…' : ver].filter(Boolean).join('\n')}
        onPress={abrir}
      />
      {vista}
    </>
  );
}

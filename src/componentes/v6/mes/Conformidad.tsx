// «Está bien»: la conformidad de cada parte con un mes que ya terminó. Se acepta lo que se vio; si algo cambió, el
// servidor lo dice y primero se vuelve a mostrar.
import { esCodigo, mensajeDeErrorEnvio } from '../../../api/errores';
import { aceptarCierre, type CierreMes } from '../../../api/historia';
import { useEnvio } from '../../../consultas/useEnvio';
import { textoConforme } from '../../../historia/textos';
import { Aviso } from '../../Aviso';
import { Boton } from '../Boton';
import type { Arriendo } from '../servicios/ConArriendo';

export function Conformidad({
  arriendo: { rol, contratoId },
  mes,
  cierre,
  consulta,
  principal,
  envio,
}: {
  arriendo: Arriendo;
  mes: string;
  cierre: CierreMes;
  consulta: { isFetching: boolean; refetch: () => unknown };
  principal: boolean;
  /** De la pantalla: al cambiar el mes el botón pasa de sitio, y lo que se dijo no se pierde. */
  envio: ReturnType<typeof useEnvio>;
}) {
  const mio = cierre.conformes[rol];
  if (mio.estado === 'VIGENTE') return null;
  function aceptar() {
    void envio.enviar(() => aceptarCierre(rol, contratoId, mes, cierre.huella), {
      atender: (falla) => {
        if (!esCodigo(falla, 'CIERRE_CAMBIO')) return false;
        void consulta.refetch();
        envio.setError(mensajeDeErrorEnvio(falla));
        return true;
      },
    });
  }
  return (
    <>
      {envio.error ? <Aviso mensaje={envio.error} /> : null}
      <Boton
        testID="de-acuerdo"
        variante={principal ? 'principal' : 'secundario'}
        titulo={mio.estado === 'CAMBIO' ? 'Está bien con el cambio' : 'Está bien'}
        detalle="Queda con la fecha de hoy"
        cargando={envio.enviando}
        tituloCargando="Guardando…"
        deshabilitado={consulta.isFetching}
        onPress={aceptar}
      />
    </>
  );
}

/** Solo lo que alguien ya dijo, y lo que falta de la otra parte si yo ya respondí. */
export function loQueDicen({ conformes }: CierreMes, rol: Arriendo['rol'], otra: string): string[] {
  const mio = conformes[rol];
  const suyo = conformes[rol === 'arrendador' ? 'inquilino' : 'arrendador'];
  return [
    mio.estado === 'SIN_RESPONDER' ? null : `Tú: ${textoConforme(mio, true)}`,
    mio.estado !== 'VIGENTE' && suyo.estado === 'SIN_RESPONDER'
      ? null
      : `${otra}: ${textoConforme(suyo, false)}`,
  ].filter((x): x is string => x !== null);
}

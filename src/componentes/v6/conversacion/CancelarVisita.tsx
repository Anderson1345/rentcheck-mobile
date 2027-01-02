import type { Conversacion, RolDeConversacion } from '../../../api/conversaciones';
import { cancelarVisita } from '../../../api/conversaciones';
import { useAnotarCharla } from '../../../consultas/charla';
import type { useEnvio } from '../../../consultas/useEnvio';
import { Aviso } from '../../Aviso';
import { Boton } from '../Boton';
import { HojaInferior } from '../HojaInferior';
import { Grupo } from '../Pantalla';
import { Cuerpo, Seccion } from '../Textos';

interface Props<R extends RolDeConversacion> {
  rol: R;
  charla: Conversacion[R];
  otra: string;
  envio: ReturnType<typeof useEnvio>;
  onCerrar: () => void;
}

/** Cualquiera de los dos. La otra persona se entera de una vez, y se puede poner otra. */
export function CancelarVisita<R extends RolDeConversacion>({ rol, charla, otra, envio, onCerrar }: Props<R>) {
  const anotar = useAnotarCharla(rol, charla.id);
  const { visita } = charla;
  if (!visita) return null;
  return (
    <HojaInferior visible onCerrar={onCerrar} accessibilityLabel="Cancelar la visita" testID="hoja-cancelar">
      <Grupo>
        <Seccion>¿Cancelar la visita?</Seccion>
        <Cuerpo>{`Le avisamos a ${otra}. Si quieren, después pueden poner otra.`}</Cuerpo>
        {envio.error ? <Aviso mensaje={envio.error} /> : null}
        <Boton
          testID="confirmar-cancelar"
          variante="rojo"
          titulo="Cancelar la visita"
          tituloCargando="Cancelando…"
          cargando={envio.enviando}
          onPress={() => void envio.enviar(async () => anotar(await cancelarVisita(rol, charla.id, visita.id)), { alExito: onCerrar })}
        />
        <Boton variante="secundario" titulo="Dejarla como está" deshabilitado={envio.enviando} onPress={onCerrar} />
      </Grupo>
    </HojaInferior>
  );
}

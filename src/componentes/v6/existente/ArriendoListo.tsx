import { useRouter } from 'expo-router';

import type { ArriendoExistente } from '../../../api/existente';
import { codigoExpirado } from '../../../contratos/lectura';
import { primerNombre } from '../../../pagos/presentacion';
import { EnviarCodigo } from '../../contratos/CodigoAcceso';
import { Boton } from '../Boton';
import { LineaResultado, ResultadoAccion } from '../contratos/ResultadoAccion';
import { AvisoV6, Fila } from '../Listas';

/** El arriendo quedó registrado (v6, pantalla 151): invitar a la persona o seguir por ahora sin ella. */
export function ArriendoListo({ arriendo, nombre }: { arriendo: ArriendoExistente; nombre: string }) {
  const router = useRouter();
  const acceso = arriendo.codigo_acceso;
  const suNombre = primerNombre(nombre);
  const params = { id: arriendo.id };
  return (
    <ResultadoAccion
      dibujo="casa"
      titulo={`Listo, ya llevas el arriendo de ${suNombre}`}
      acciones={
        <>
          {acceso && !codigoExpirado(acceso.expira_en) ? (
            <EnviarCodigo
              acceso={acceso}
              nombreInquilino={nombre}
              titulo={`Invitar a ${suNombre}`}
              detalle="Verá sus pagos y recibos"
            />
          ) : null}
          <Boton
            variante="secundario"
            titulo="Por ahora solo yo"
            onPress={() => router.replace({ pathname: '/contrato/[id]', params })}
          />
        </>
      }
    >
      <LineaResultado>
        El acuerdo que tienen sigue igual: aquí no se hizo un contrato nuevo.
      </LineaResultado>
      {arriendo.supera_tope ? (
        <AvisoV6
          testID="supera-tope"
          tono="ambar"
          dibujo="escudo"
          titulo="El arriendo pasa del tope legal"
          texto={`Quedó guardado como lo escribiste. El tope sale del avalúo del inmueble, y ${suNombre} podría reclamarte la diferencia.`}
        />
      ) : null}
      {arriendo.acuerdo === 'ESCRITO' ? (
        <Fila
          dibujo="contrato"
          titulo="Subir el contrato escrito"
          detalle="La foto o el PDF"
          onPress={() => router.push({ pathname: '/contrato/[id]/documentos', params })}
        />
      ) : null}
    </ResultadoAccion>
  );
}

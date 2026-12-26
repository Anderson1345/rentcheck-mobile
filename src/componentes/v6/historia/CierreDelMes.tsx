// Cómo cerró un mes (v6, pantallas 168 y 169), igual para las dos partes. Cada una dice si está de acuerdo; si algo
// cambia después, el servidor lo avisa y se puede volver a mirar.
import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { esCodigo, mensajeDeErrorEnvio } from '../../../api/errores';
import { aceptarCierre, rutaCierrePdf } from '../../../api/historia';
import { useRefrescarAlEnfocar } from '../../../consultas/enfoque';
import { useCierre } from '../../../consultas/historia';
import { useEnvio } from '../../../consultas/useEnvio';
import { esCierre, renglonesDelCierre, textoConforme, todoPagado } from '../../../historia/textos';
import { mesYAnio, nombreDelMes } from '../../../panel/presentacion';
import { textoServicio } from '../../../servicios/textos';
import { Aviso } from '../../Aviso';
import { useVolver } from '../../navegacion/useVolver';
import { Enlace } from '../Acciones';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { Boton } from '../Boton';
import { CabeceraTitulo } from '../Cabeceras';
import { PapelCierre } from '../Cierre';
import { DescargarPdf } from '../DescargarPdf';
import { ErrorConReintento } from '../ErrorConReintento';
import { Esqueleto } from '../Esqueleto';
import { EstadoVacio } from '../EstadoVacio';
import { AvisoV6, Fila, Pasos } from '../Listas';
import { Grupo, Pantalla } from '../Pantalla';
import { type Arriendo, rutaArriendo } from '../servicios/ConArriendo';
import { Apoyo, Seccion } from '../Textos';

export function CierreDelMes({ arriendo }: { arriendo: Arriendo }) {
  const { rol, contratoId, lugar, otra } = arriendo;
  const { mes } = useLocalSearchParams<{ mes: string }>();
  const router = useRouter();
  const volver = useVolver(rutaArriendo(arriendo, 'al-dia', { mes }));
  const consulta = useCierre(rol, contratoId, mes);
  useRefrescarAlEnfocar(consulta);
  const envio = useEnvio(rol);
  const [refrescando, setRefrescando] = useState(false);
  const [corrigiendo, setCorrigiendo] = useState(false);
  const cierre = esCierre(consulta.data) ? consulta.data : undefined;
  const titulo = `Así cerró ${nombreDelMes(mes)}`;

  if (!cierre) {
    const sinTerminar = esCodigo(consulta.error, 'MES_SIN_TERMINAR');
    return (
      <Pantalla
        cabecera={<CabeceraTitulo titulo={sinTerminar ? mesYAnio(mes) : titulo} onVolver={volver} />}
      >
        {sinTerminar ? (
          <EstadoVacio
            dibujo="calendario"
            titulo="El mes todavía no termina"
            detalle="Cuando termine, aquí queda el resumen para que ambas partes lo revisen."
          />
        ) : consulta.isPending ? (
          <Esqueleto filas={5} />
        ) : (
          <ErrorConReintento que="el resumen del mes" error={consulta.error} onReintentar={() => void consulta.refetch()} />
        )}
      </Pantalla>
    );
  }

  const { conformes, aviso } = cierre;
  const mio = conformes[rol];
  const suyo = conformes[rol === 'arrendador' ? 'inquilino' : 'arrendador'];

  async function arrastrar() {
    setRefrescando(true);
    try {
      await consulta.refetch();
    } finally {
      setRefrescando(false);
    }
  }
  function aceptar(huella: string) {
    void envio.enviar(() => aceptarCierre(rol, contratoId, mes, huella), {
      atender: (falla) => {
        if (!esCodigo(falla, 'CIERRE_CAMBIO')) return false;
        // Se acepta lo que se vio: primero se vuelve a mostrar.
        void consulta.refetch();
        envio.setError(mensajeDeErrorEnvio(falla));
        return true;
      },
    });
  }

  return (
    <Pantalla
      testID="cierre-del-mes"
      refrescando={refrescando}
      onRefrescar={() => void arrastrar()}
      cabecera={
        <CabeceraTitulo
          titulo={titulo}
          bajada={[lugar, `${otra} ve lo mismo`].filter(Boolean).join('. ')}
          onVolver={volver}
        />
      }
      pie={
        mio.estado === 'VIGENTE' ? undefined : (
          <>
            {envio.error ? <Aviso mensaje={envio.error} /> : null}
            <Boton
              testID="de-acuerdo"
              titulo={mio.estado === 'CAMBIO' ? 'Estoy de acuerdo con el cambio' : 'Estoy de acuerdo'}
              detalle="Queda con la fecha de hoy"
              icono="visto"
              cargando={envio.enviando}
              tituloCargando="Guardando…"
              deshabilitado={consulta.isFetching}
              onPress={() => aceptar(cierre.huella)}
            />
          </>
        )
      }
    >
      <AvisoSinConexion hayDatos />
      {aviso ? (
        <AvisoV6 testID="cierre-cambio" tono="ambar" dibujo="alerta" titulo={aviso} />
      ) : null}
      <PapelCierre
        renglones={renglonesDelCierre(cierre)}
        sello={todoPagado(cierre) ? 'Todo pagado' : null}
      />
      <Pasos
        sueltos
        pasos={[
          { dibujo: 'cedula', cuando: 'Tú', que: textoConforme(mio, true), apagado: mio.estado !== 'VIGENTE' },
          { dibujo: 'cedula', cuando: otra, que: textoConforme(suyo, false), apagado: suyo.estado !== 'VIGENTE' },
        ]}
      />
      <DescargarPdf ruta={rutaCierrePdf(rol, contratoId, mes)} archivo={`cierre-${mes}.pdf`} />
      {corrigiendo ? (
        <Grupo testID="que-no-esta-bien">
          <Seccion>¿Qué no está bien?</Seccion>
          <Fila
            testID="corregir-arriendo"
            dibujo="billetes"
            titulo="El arriendo o un pago"
            detalle="Abre el pago y cuenta qué pasó"
            onPress={() => router.push(rutaArriendo(arriendo, 'estado-cuenta'))}
          />
          {cierre.servicios
            .filter((s) => s.modo !== 'NO_HAY')
            .map((s) => (
              <Fila
                key={s.servicio}
                testID={`corregir-${s.servicio}`}
                dibujo={textoServicio(s.servicio).dibujo}
                titulo={textoServicio(s.servicio).nombre}
                detalle="Los recibos de ese mes"
                onPress={() =>
                  router.push(rutaArriendo(arriendo, 'servicio', { servicio: s.servicio, mes }))
                }
              />
            ))}
          <Fila
            testID="corregir-arreglos"
            dibujo="herramientas"
            titulo="Un arreglo"
            onPress={() =>
              router.push((rol === 'arrendador' ? '/mantenimiento' : '/solicitudes') as Href)
            }
          />
          <Apoyo>Se corrige allá y este resumen cambia solo.</Apoyo>
        </Grupo>
      ) : (
        <Enlace titulo="Algo no está bien" onPress={() => setCorrigiendo(true)} />
      )}
    </Pantalla>
  );
}

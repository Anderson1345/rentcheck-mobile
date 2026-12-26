// La hoja con los datos del arriendo para la empresa de servicios (v6, pantalla 170), solo de vivienda. No reemplaza
// el formato de la empresa: se dice antes de bajarla.
import { useRouter } from 'expo-router';

import type { ContratoDetalle } from '../../../api/contratos';
import { rutaHojaEmpresaPdf } from '../../../api/historia';
import { esPlantillaVivienda } from '../../../contratos/plantilla';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { useVolver } from '../../navegacion/useVolver';
import { Boton } from '../Boton';
import { CabeceraTitulo } from '../Cabeceras';
import { DescargarPdf } from '../DescargarPdf';
import { EstadoVacio } from '../EstadoVacio';
import { AvisoV6, Dato, Pasos } from '../Listas';
import { Grupo, Pantalla } from '../Pantalla';
import { rutaArriendo } from '../servicios/ConArriendo';
import { Apoyo, Seccion } from '../Textos';

export function HojaEmpresa({ contrato: c }: { contrato: ContratoDetalle }) {
  const router = useRouter();
  const volver = useVolver({ pathname: '/contrato/[id]', params: { id: c.id } });
  if (!esPlantillaVivienda(c.tipo_plantilla)) {
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo="Hoja para la empresa" onVolver={volver} />}>
        <EstadoVacio dibujo="factura" titulo="Esta hoja es solo para arriendos de vivienda" />
      </Pantalla>
    );
  }
  return (
    <Pantalla
      testID="hoja-para-la-empresa"
      cabecera={
        <CabeceraTitulo
          titulo="Para que no te cobren a ti"
          bajada="Si quien vive ahí no paga los servicios, la empresa te puede cobrar"
          onVolver={volver}
        />
      }
      pie={
        <DescargarPdf
          variante="principal"
          titulo="Descargar la hoja"
          ruta={rutaHojaEmpresaPdf(c.id)}
          archivo="datos-para-la-empresa.pdf"
        />
      }
    >
      <Grupo>
        <Seccion>Cómo se evita</Seccion>
        <Pasos
          pasos={[
            { dibujo: 'contrato', cuando: '1. Aquí', que: 'Descargas esta hoja con los datos' },
            {
              dibujo: 'banco',
              cuando: '2. En la empresa',
              que: 'Pides su formato y lo entregas con la garantía que te pidan',
            },
            { dibujo: 'carpeta', cuando: '3. Al final', que: 'Guardas la respuesta que te den' },
          ]}
        />
        <Boton
          testID="guardar-respuesta"
          variante="secundario"
          icono="camara"
          titulo="Guardar la respuesta"
          onPress={() =>
            router.push(
              rutaArriendo({ rol: 'arrendador', contratoId: c.id }, 'guardar-carta', {
                tipo: 'RESPUESTA_EMPRESA',
              }),
            )
          }
        />
      </Grupo>
      <Grupo>
        <Seccion>Lo que lleva</Seccion>
        <Dato nombre="Lugar" valor={c.unidad.nombre} />
        <Dato nombre="Quién vive ahí" valor={c.inquilino.nombre} />
        <Dato
          nombre="Contrato"
          valor={`Del ${formatearFechaLarga(c.fecha_inicio)} al ${formatearFechaLarga(c.fecha_fin)}`}
        />
        <Apoyo>
          También van la dirección, tus datos, la cédula de quien vive ahí, el valor del arriendo y los números de cuenta
          de los servicios. Revisa a quién se la envías.
        </Apoyo>
      </Grupo>
      <AvisoV6
        testID="hoja-no-alcanza"
        tono="ambar"
        dibujo="alerta"
        titulo="Esta hoja sola no alcanza"
        texto="El trámite se hace con el formato de cada empresa y la garantía que pida (Decreto 1077 de 2015)."
      />
    </Pantalla>
  );
}

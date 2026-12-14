// El recibo de un mes en papel (regla 35: constancia de todo pago aprobado). El número y la descarga salen
// de la lista de recibos del contrato; «Descargar PDF» vuelve a pedir el recibo justo antes (la URL
// firmada no se guarda). Sin recibo en la lista, el papel va sin número y sin descarga.
import { StyleSheet, Text, View } from 'react-native';

import { obtenerReciboInquilino, type PagoConReciboVista } from '../../../api/recibos';
import { mesDePeriodo } from '../../../contratos/acciones';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { nombreArchivoRecibo, useDescarga } from '../../recibos/Recibos';
import { Boton } from '../Boton';
import { Ceja } from '../Ceja';
import { Cifra } from '../Cifra';
import { Papel } from '../Papel';
import { Sello } from '../Sello';
import { estilosInquilino } from './estilos';

interface Props {
  contratoId: string;
  periodo: string;
  montoCentavos: number;
  recibo?: PagoConReciboVista;
  sello: 'pagado' | 'abono' | null;
}

export function ReciboDeMisPagos({ contratoId, periodo, montoCentavos, recibo, sello }: Props) {
  const descarga = useDescarga();
  return (
    <View style={estilos.grupo}>
      <Papel>
        <View style={estilos.contenido}>
          <Ceja>
            {recibo?.recibo ? `Recibo N.º ${recibo.recibo.etiqueta}` : 'Recibo de arriendo'}
          </Ceja>
          <Cifra tamano={24} fuerte>
            {centavosAPesosTexto(montoCentavos)}
          </Cifra>
          <Text style={estilosInquilino.fuerte}>
            {`Arriendo de ${mesDePeriodo(periodo).toLowerCase()}`}
          </Text>
          {sello ? <Sello tipo={sello} style={estilos.sello} /> : null}
        </View>
      </Papel>
      {recibo ? (
        <>
          <Boton
            titulo="Descargar PDF"
            tituloCargando="Descargando…"
            variante="linea"
            icono="descarga"
            cargando={descarga.ocupado}
            onPress={() =>
              void descarga.descargar(
                () => obtenerReciboInquilino(contratoId, recibo.pago_id),
                (fresco) => nombreArchivoRecibo(fresco.etiqueta),
                'Compartir recibo',
              )
            }
          />
          {descarga.mensaje ? (
            <Text accessibilityRole="alert" style={estilosInquilino.alerta}>
              {descarga.mensaje}
            </Text>
          ) : null}
        </>
      ) : null}
      <Text style={estilos.pie}>Constancia de RentCheck; no es factura.</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  grupo: { gap: 8 },
  contenido: { gap: 6 },
  sello: { alignSelf: 'flex-end', marginTop: 4 },
  pie: { ...estilosInquilino.nota, fontSize: 13, lineHeight: 18 },
});

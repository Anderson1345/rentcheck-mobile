// Pagado: el recibo en papel con su sello (sin animar al entrar) y «Descargar recibo», con la lógica de
// recibos del inquilino (se vuelve a pedir justo antes de descargar; la URL no se guarda).
import { StyleSheet, Text, View } from 'react-native';

import type { PeriodoCuenta } from '../../../api/contratos';
import type { PagoRespuesta } from '../../../api/pagos';
import { obtenerReciboInquilino, type PagoConReciboVista } from '../../../api/recibos';
import { mesDePeriodo } from '../../../contratos/acciones';
import { useRecibosInquilino } from '../../../consultas/recibos';
import { diaMesCorto } from '../../../pagos/presentacion';
import { diaDePeriodo } from '../../../pagos/reglas';
import { v5 } from '../../../tema';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { formatearFechaCorta } from '../../../utilidades/fechas';
import { EsqueletoCarga } from '../../EsqueletoCarga';
import { ErrorConReintento } from '../../inquilino/PortalInquilino';
import { nombreArchivoRecibo, useDescarga } from '../../recibos/Recibos';
import { Boton } from '../Boton';
import { Ceja } from '../Ceja';
import { Cifra } from '../Cifra';
import { Papel } from '../Papel';
import { Sello } from '../Sello';
import { estilosInquilino } from './estilos';

interface Props {
  contratoId: string;
  periodo: PeriodoCuenta;
  pagos: readonly PagoRespuesta[];
}

export function ReciboDelMes({ contratoId, periodo, pagos }: Props) {
  const recibos = useRecibosInquilino(contratoId);
  if (recibos.data === undefined) {
    return recibos.isPending ? (
      <EsqueletoCarga filas={2} />
    ) : (
      <ErrorConReintento error={recibos.error} onReintentar={() => void recibos.refetch()} />
    );
  }
  const dia = diaDePeriodo(periodo.periodo);
  const delMes = recibos.data.filter((r) => diaDePeriodo(r.periodo) === dia);
  if (delMes.length === 0) {
    return <Hoja periodo={periodo} valorCentavos={periodo.canonVigenteCentavos} sello />;
  }
  return (
    <>
      {delMes.map((r, i) => (
        <Hoja
          key={r.pago_id}
          contratoId={contratoId}
          periodo={periodo}
          valorCentavos={r.monto_centavos}
          recibo={r}
          pagadoEl={pagos.find((p) => p.id === r.pago_id)?.fecha_reportada}
          sello={i === 0}
        />
      ))}
    </>
  );
}

function Hoja({
  contratoId,
  periodo,
  valorCentavos,
  recibo,
  pagadoEl,
  sello,
}: {
  contratoId?: string;
  periodo: PeriodoCuenta;
  valorCentavos: number;
  recibo?: PagoConReciboVista;
  pagadoEl?: string;
  sello: boolean;
}) {
  const descarga = useDescarga();
  return (
    <View style={estilos.grupo}>
      <Papel>
        <View style={estilos.contenido}>
          <Ceja>Recibo de arriendo</Ceja>
          {recibo?.recibo ? (
            <Cifra tamano={15} fuerte>
              {recibo.recibo.etiqueta}
            </Cifra>
          ) : null}
          <Linea etiqueta="Período" valor={mesDePeriodo(periodo.periodo)} />
          <Linea etiqueta={recibo ? 'Valor' : 'Canon'} valor={centavosAPesosTexto(valorCentavos)} />
          {pagadoEl ? <Linea etiqueta="Pagado el" valor={formatearFechaCorta(pagadoEl)} /> : null}
          {sello ? (
            <Sello
              tipo="pagado"
              fecha={pagadoEl ? diaMesCorto(pagadoEl) : undefined}
              style={estilos.sello}
            />
          ) : null}
        </View>
      </Papel>
      {contratoId && recibo ? (
        <>
          <Boton
            titulo="Descargar recibo"
            tituloCargando="Descargando…"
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
    </View>
  );
}

function Linea({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <View style={estilos.linea}>
      <Text style={estilosInquilino.nota}>{etiqueta}</Text>
      <Cifra tamano={15} fuerte color={v5.colores.tinta}>
        {valor}
      </Cifra>
    </View>
  );
}

const estilos = StyleSheet.create({
  grupo: { gap: 12 },
  contenido: { gap: 10 },
  linea: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: v5.colores.divisor,
    paddingTop: 8,
  },
  sello: { alignSelf: 'flex-end', marginTop: 4 },
});

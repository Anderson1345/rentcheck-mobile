// Cómo va el recibo (v6, pantalla 164). Tres cosas distintas: llegó, te dieron su parte y se le pagó a la empresa.
import { type Href, useRouter } from 'expo-router';
import { useState } from 'react';

import type { Parte, Reparto } from '../../../api/reparto';
import { mesYAnio, nombreDelMes, plural } from '../../../panel/presentacion';
import { enumerar } from '../../../pagos/presentacion';
import { aspectoParte, cuentaDeParte, textoMetodo } from '../../../servicios/reparto';
import { textoServicio } from '../../../servicios/textos';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { Enlace, Pildora } from '../Acciones';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { Boton } from '../Boton';
import { CabeceraCifra } from '../Cabeceras';
import { Fila, Pasos } from '../Listas';
import { Grupo, Pantalla } from '../Pantalla';
import { TarjetaRecibo } from '../servicios/TarjetaRecibo';
import { Apoyo, Seccion } from '../Textos';
import { acompanan, type ReciboCompartido } from './ConRecibo';
import { nombreDeParte } from './ParaRepartir';
import { rutaCompartido, rutaRegla } from './rutas';

/** Cuánto te han dado y cuánto falta. Un servidor anterior no lo manda. */
const loQueVa = ({
  total_recibido_centavos: recibido,
  total_por_recibir_centavos: falta,
}: Reparto): string | null =>
  recibido === undefined || falta === undefined
    ? null
    : `Van ${centavosAPesosTexto(recibido)} y faltan ${centavosAPesosTexto(falta)}`;

export function ComoVa({ recibo, onVolver }: { recibo: ReciboCompartido; onVolver: () => void }) {
  const { params, factura, reparto, contratos, refrescar } = recibo;
  const router = useRouter();
  const [refrescando, setRefrescando] = useState(false);
  const { de } = textoServicio(factura.servicio);
  const ir = (pantalla: Parameters<typeof rutaCompartido>[1], mas: Record<string, string> = {}) =>
    router.push(rutaCompartido(params.id, pantalla, { ...acompanan(params), ...mas }) as Href);
  const partes = (reparto?.partes ?? []).filter(
    (p): p is Parte & { contrato_id: string } => p.contrato_id !== null,
  );
  const mia = reparto?.partes.find((p) => p.contrato_id === null);
  const dieron = partes.filter((p) => p.estado === 'RECIBIDA');
  const faltan = partes.filter((p) => p.estado !== 'RECIBIDA');
  const viva = factura.anulada_en === null;
  const pagada = factura.estado === 'PAGADO';

  async function arrastrar() {
    setRefrescando(true);
    try {
      await refrescar();
    } finally {
      setRefrescando(false);
    }
  }

  return (
    <Pantalla
      testID="como-va"
      refrescando={refrescando}
      onRefrescar={() => void arrastrar()}
      cabecera={
        <CabeceraCifra
          onVolver={onVolver}
          derecha={
            params.inmuebleId ? (
              <Pildora
                testID="ir-regla"
                titulo="Regla"
                icono="ajustes"
                accessibilityLabel="Cómo se reparte siempre"
                onPress={() => router.push(rutaRegla(params.inmuebleId!, factura.servicio))}
              />
            ) : undefined
          }
          frase={`El recibo ${de}, ${nombreDelMes(factura.mes)}`}
          cifra={
            !viva
              ? 'Anulado'
              : reparto === null
                ? 'Falta repartirlo'
                : `Te dieron ${dieron.length} de ${partes.length}`
          }
          explicacion={
            !viva || reparto === null
              ? centavosAPesosTexto(factura.valor_centavos)
              : faltan.length === 0
                ? 'Todos te dieron su parte'
                : loQueVa(reparto) ??
                  `${faltan.length === 1 ? 'Falta' : 'Faltan'} ${enumerar(faltan.map((p) => nombreDeParte(p, contratos)))}`
          }
        />
      }
      pie={
        !viva ? undefined : reparto === null ? (
          <Boton
            testID="repartir"
            titulo="Repartirlo"
            onPress={() => ir('repartir')}
          />
        ) : pagada ? undefined : (
          <Boton
            testID="pagar-empresa"
            titulo="Ya le pagué a la empresa"
            detalle="Sube el comprobante y lo ven quienes reparten"
            onPress={() => ir('pago')}
          />
        )
      }
    >
      <AvisoSinConexion hayDatos />
      {reparto ? (
        <>
          <Grupo>
            <Seccion>Tres cosas distintas</Seccion>
            <Pasos
              pasos={[
                {
                  dibujo: 'factura',
                  cuando: 'La empresa mandó el recibo',
                  que: `${mesYAnio(factura.mes)}, ${centavosAPesosTexto(factura.valor_centavos)}`,
                },
                {
                  dibujo: 'monedas',
                  cuando: 'Te dieron su parte',
                  que: `${dieron.length} de ${partes.length}`,
                  apagado: dieron.length === 0,
                },
                {
                  dibujo: 'banco',
                  cuando: pagada ? 'Ya se le pagó a la empresa' : 'Falta pagarle a la empresa',
                  que:
                    pagada && factura.pagada_en
                      ? formatearFechaLarga(factura.pagada_en)
                      : factura.vence
                        ? `Se paga hasta el ${formatearFechaLarga(factura.vence)}`
                        : pagada
                          ? 'Listo'
                          : 'Sin fecha anotada',
                  apagado: !pagada,
                },
              ]}
            />
          </Grupo>
          <Grupo>
            <Seccion>Quién ya te dio</Seccion>
            {faltan.length > 0 && loQueVa(reparto) ? (
              <Apoyo>
                {`${faltan.length === 1 ? 'Falta' : 'Faltan'} ${enumerar(faltan.map((p) => nombreDeParte(p, contratos)))}.`}
              </Apoyo>
            ) : null}
            {partes.map((p) => {
              const aspecto = aspectoParte(p, 'suyo');
              const nombre = nombreDeParte(p, contratos);
              return (
                <Fila
                  key={p.contrato_id}
                  testID={`parte-${p.contrato_id}`}
                  dibujo="puerta"
                  titulo={`${nombre}, ${centavosAPesosTexto(p.valor_centavos)}`}
                  detalle={[aspecto.texto, cuentaDeParte(p), nombre === p.unidad ? null : p.unidad]
                    .filter(Boolean)
                    .join('. ')}
                  tono={aspecto.tono}
                  onPress={() => ir('parte', { contratoId: p.contrato_id })}
                />
              );
            })}
            {mia ? <Apoyo>{`Tu parte es ${centavosAPesosTexto(mia.valor_centavos)}.`}</Apoyo> : null}
            <Apoyo>
              {`Se repartió ${textoMetodo(reparto.metodo)} el ${formatearFechaLarga(reparto.enviado_en)}${
                reparto.version > 1 ? `. Ya se cambió ${reparto.version - 1} ${plural(reparto.version - 1, 'vez', 'veces')}` : ''
              }.`}
            </Apoyo>
            {viva ? (
              <Enlace alInicio titulo="Cambiar este reparto" onPress={() => ir('repartir')} />
            ) : null}
          </Grupo>
        </>
      ) : null}
      <TarjetaRecibo factura={factura} rol="arrendador" otra="Quien vive ahí" renovar={async () => (await refrescar()).factura}>
        {viva ? (
          <Enlace alInicio titulo="Anular este recibo" onPress={() => ir('anular')} />
        ) : null}
      </TarjetaRecibo>
    </Pantalla>
  );
}

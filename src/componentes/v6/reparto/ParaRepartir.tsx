// Las piezas de repartir: cuánto pesa cada quien y la cuenta que hizo el servidor.
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import type { ContratoResumen } from '../../../api/contratos';
import type { VistaPreviaReparto } from '../../../api/reparto';
import type { TipoServicio } from '../../../api/servicios';
import { primerNombre } from '../../../pagos/presentacion';
import { mesYAnio } from '../../../panel/presentacion';
import {
  type BorradorReparto,
  cuentaDeParte,
  type FilaPeso,
  METODOS,
  textoDeLoLibre,
  textoPeso,
  textosNoParticipan,
} from '../../../servicios/reparto';
import { servicioConMayuscula } from '../../../servicios/textos';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { CampoTexto } from '../../CampoTexto';
import { Contador } from '../Contador';
import { FacturaCortada } from '../FacturaCortada';
import { GrupoCampos } from '../Formulario';
import { Casilla, OpcionConCirculo } from '../Opciones';
import { Grupo } from '../Pantalla';
import { Apoyo } from '../Textos';

/** «Laura» si se sabe quién vive ahí; si no, la unidad. */
export const nombreDeParte = (
  parte: { contrato_id: string | null; unidad: string | null },
  contratos: readonly ContratoResumen[] | undefined,
): string => {
  if (parte.contrato_id === null) return 'Tú';
  const suyo = contratos?.find((c) => c.id === parte.contrato_id);
  return suyo ? primerNombre(suyo.inquilino.nombre) : (parte.unidad ?? 'Otra unidad');
};

/** Espera a que la persona deje de tocar para pedir otra cuenta. */
export function useReposado<T>(valor: T, ms = 400): T {
  const [reposado, setReposado] = useState(valor);
  useEffect(() => {
    const espera = setTimeout(() => setReposado(valor), ms);
    return () => clearTimeout(espera);
  }, [valor, ms]);
  return reposado;
}

export function EditorReparto({
  borrador,
  onCambio,
  deshabilitado = false,
}: {
  borrador: BorradorReparto;
  onCambio: (borrador: BorradorReparto) => void;
  deshabilitado?: boolean;
}) {
  const { metodo, filas } = borrador;
  const cambiar = (unidadId: string | null, cambio: Partial<FilaPeso>) =>
    onCambio({
      ...borrador,
      filas: filas.map((f) => (f.unidadId === unidadId ? { ...f, ...cambio } : f)),
    });
  const yo = filas.find((f) => f.unidadId === null);
  const entran = filas.filter((f) => f.entra);
  return (
    <>
      <View accessibilityRole="radiogroup">
        {METODOS.map((m) => (
          <OpcionConCirculo
            key={m.metodo}
            testID={`metodo-${m.metodo}`}
            titulo={m.titulo}
            detalle={m.detalle}
            elegida={m.metodo === metodo}
            deshabilitada={deshabilitado}
            onElegir={() => onCambio({ ...borrador, metodo: m.metodo })}
          />
        ))}
      </View>
      {metodo === 'PERSONAS' ? (
        <GrupoCampos titulo="¿Cuántas personas viven?">
          {entran.map((f) => (
            <Contador
              key={f.unidadId ?? 'yo'}
              testID={`personas-${f.unidadId ?? 'yo'}`}
              nombre={f.nombre}
              detalle={f.detalle}
              valor={f.personas}
              minimo={1}
              unidad="personas"
              onCambiar={(personas) => cambiar(f.unidadId, { personas })}
            />
          ))}
        </GrupoCampos>
      ) : null}
      {metodo === 'PORCENTAJE' ? (
        <GrupoCampos titulo="¿Qué porcentaje paga cada quien?" explicacion="Entre todos suman 100.">
          {entran.map((f) => (
            <CampoTexto
              key={f.unidadId ?? 'yo'}
              etiqueta={f.detalle ? `${f.nombre}, ${f.detalle}` : f.nombre}
              valor={f.porcentaje}
              onCambio={(porcentaje) => cambiar(f.unidadId, { porcentaje })}
              keyboardType="decimal-pad"
              maxLength={6}
            />
          ))}
        </GrupoCampos>
      ) : null}
      {metodo !== null && yo ? (
        <Casilla
          testID="yo-tambien"
          titulo="Tú también pagas una parte"
          detalle="Si vives ahí o usas el servicio"
          valor={yo.entra}
          deshabilitado={deshabilitado}
          onCambiar={(entra) => cambiar(null, { entra })}
        />
      ) : null}
      {metodo !== null ? <Apoyo>{textoDeLoLibre(metodo)}</Apoyo> : null}
    </>
  );
}

/** El recibo cortado en partes, como lo calculó el servidor. */
export function CuentaDelServidor({
  previa,
  servicio,
  mes,
  contratos,
}: {
  previa: VistaPreviaReparto;
  servicio: TipoServicio;
  mes: string;
  contratos: readonly ContratoResumen[] | undefined;
}) {
  return (
    <Grupo testID="vista-previa">
      <FacturaCortada
        titulo={servicioConMayuscula(servicio)}
        detalle={mesYAnio(mes)}
        total={centavosAPesosTexto(previa.valor_centavos)}
        tiras={previa.partes.map((p) => ({
          clave: p.contrato_id ?? 'yo',
          nombre: nombreDeParte(p, contratos),
          peso: [textoPeso(previa.metodo, p.peso), p.contrato_id ? cuentaDeParte({ ...p, estado: 'POR_DAR' }) : null]
            .filter(Boolean)
            .join('. '),
          valor: centavosAPesosTexto(p.valor_centavos),
          antes:
            p.valor_anterior_centavos !== null && p.valor_anterior_centavos !== p.valor_centavos
              ? centavosAPesosTexto(p.valor_anterior_centavos)
              : undefined,
          propia: p.contrato_id === null,
        }))}
      />
      {textosNoParticipan(previa).map((t) => (
        <Apoyo key={t}>{t}</Apoyo>
      ))}
    </Grupo>
  );
}

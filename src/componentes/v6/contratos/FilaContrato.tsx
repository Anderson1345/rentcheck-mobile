import { View } from 'react-native';

import type { ContratoResumen } from '../../../api/contratos';
import type { Inmueble } from '../../../api/inmuebles';
import { detalleDeContrato } from '../../../contratos/presentacion';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { Fila } from '../Listas';
import { Lugar } from '../Lugar';
import { PorTandas } from '../PorTandas';
import { caraDeContrato } from './caraDeContrato';

interface Props {
  contratos: readonly ContratoResumen[];
  /** Los inmuebles que ya se tienen, para la foto de cada unidad. */
  casas: readonly Inmueble[];
  /** Vuelve a pedir la foto de una unidad (su dirección se vence). */
  renovar: (unidadId: string) => Promise<string | null>;
  onElegir: (contratoId: string) => void;
}

/** Los contratos en filas: quién, dónde y cómo terminó. No pide el estado de cuenta. */
export function FilasDeContratos({ contratos, casas, renovar, onElegir }: Props) {
  return (
    <View testID="filas-contratos" style={{ gap: 8 }}>
      <PorTandas filas={contratos}>
        {(aLaVista) =>
          aLaVista.map((c) => {
            const { texto, tono } = detalleDeContrato(c);
            const { uri, dibujo, claveCache } = caraDeContrato(c, casas);
            return (
              <Fila
                key={c.id}
                testID="fila-contrato"
                titulo={c.inquilino.nombre}
                detalle={texto}
                tono={tono}
                accessibilityLabel={`${c.inquilino.nombre}, ${texto}, ${centavosAPesosTexto(c.canon_centavos)} al mes`}
                onPress={() => onElegir(c.id)}
                imagen={
                  <Lugar
                    uri={uri}
                    dibujo={dibujo}
                    claveCache={claveCache}
                    renovar={() => renovar(c.unidad_id)}
                  />
                }
              />
            );
          })
        }
      </PorTandas>
    </View>
  );
}

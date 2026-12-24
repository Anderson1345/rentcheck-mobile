import { View } from 'react-native';

import {
  type ClaveRegla,
  escribirReglas,
  leerReglas,
  REGLAS,
} from '../../../contratos/acuerdos';
import type { TipoPlantilla } from '../../../contratos/plantilla';
import { CampoTexto } from '../../CampoTexto';
import { Dibujo } from '../Dibujo';
import type { NombreDibujo } from '../dibujos';
import { AvisoV6 } from '../Listas';
import { Interruptor } from '../Opciones';
import { useTextoRepartido } from './useTextoRepartido';

interface Props {
  /** `condiciones` del borrador: lo que irá en `condicionesParticularesTexto`. */
  texto: string;
  plantilla: TipoPlantilla | null;
  onCambio: (texto: string) => void;
}

const COMO_SE_VE: Record<ClaveRegla, { titulo: string; detalle?: string; dibujo: NombreDibujo }> = {
  mascotas: { titulo: 'Se aceptan mascotas', dibujo: 'huella' },
  serviciosArrendador: {
    titulo: 'Tú pagas los servicios',
    detalle: 'Si no lo prendes, los paga quien arrienda',
    dibujo: 'bombillo',
  },
  serviciosArrendatario: {
    titulo: 'Paga los servicios',
    detalle: 'Luz, agua, gas e internet',
    dibujo: 'bombillo',
  },
  administracion: {
    titulo: 'Administración incluida',
    detalle: 'Va dentro del arriendo',
    dibujo: 'edificio',
  },
};

/** Paso 7, opcional: lo que se acuerda aparte de la plantilla. Lo que ya venía escrito se conserva tal cual. */
export function PasoReglas({ texto, plantilla, onCambio }: Props) {
  const [acuerdos, poner] = useTextoRepartido(texto, leerReglas, escribirReglas, onCambio);

  // Una regla prendida se ve siempre, aunque después se haya escogido una unidad de otro tipo.
  const ofrecidas = REGLAS.filter(
    (r) => (plantilla && r.para.includes(plantilla)) || acuerdos.claves.includes(r.clave),
  );
  const local = plantilla === 'LOCAL_COMERCIAL';
  return (
    <>
      <View>
        {ofrecidas.map(({ clave }) => {
          const { titulo, detalle, dibujo } = COMO_SE_VE[clave];
          const puesta = acuerdos.claves.includes(clave);
          return (
            <Interruptor
              key={clave}
              imagen={<Dibujo nombre={dibujo} tamano={52} />}
              titulo={titulo}
              detalle={detalle}
              valor={puesta}
              onCambiar={(valor) =>
                poner({
                  ...acuerdos,
                  claves: valor
                    ? [...acuerdos.claves, clave]
                    : acuerdos.claves.filter((otra) => otra !== clave),
                })
              }
            />
          );
        })}
      </View>
      <AvisoV6
        dibujo="puerta"
        titulo="No puede subarrendar sin tu permiso"
        texto="Ya va escrito en el contrato."
      />
      <CampoTexto
        etiqueta={local ? 'A qué se dedica el local y otras reglas' : 'Otra regla'}
        valor={acuerdos.otra}
        onCambio={(otra) => poner({ ...acuerdos, otra })}
        placeholder={
          local ? 'Por ejemplo: el local es para una panadería.' : 'Por ejemplo: no se fuma adentro.'
        }
        autoCapitalize="sentences"
        multiline
        ayuda={
          local
            ? 'El contrato dice que el local solo se usa para la actividad que escribas aquí.'
            : 'Si no pones ninguna, el contrato lleva las reglas normales de la plantilla.'
        }
      />
    </>
  );
}

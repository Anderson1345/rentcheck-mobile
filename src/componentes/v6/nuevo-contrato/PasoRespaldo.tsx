import {
  escribirRespaldo,
  leerRespaldo,
  type Respaldo,
  type TipoRespaldo,
} from '../../../contratos/acuerdos';
import { CampoTexto } from '../../CampoTexto';
import { Enlace } from '../Acciones';
import { DosCampos, GrupoCampos } from '../Formulario';
import { Opciones } from '../Opciones';
import { Grupo } from '../Pantalla';
import { useTextoRepartido } from './useTextoRepartido';

interface Props {
  /** `datosFiador` del borrador: lo que irá en `datos_fiador_o_poliza`. */
  texto: string;
  error?: string;
  onCambio: (texto: string) => void;
}

const TIPOS: { clave: Exclude<TipoRespaldo, 'libre'>; etiqueta: string; detalle: string }[] = [
  { clave: 'codeudor', etiqueta: 'Codeudor', detalle: 'Una persona' },
  { clave: 'fiador', etiqueta: 'Fiador', detalle: 'Una persona' },
  { clave: 'poliza', etiqueta: 'Póliza', detalle: 'Una aseguradora' },
  { clave: 'nadie', etiqueta: 'Nadie', detalle: 'Sin respaldo' },
];

/**
 * Paso 6, opcional: quién responde si no paga. Lo que ya venía escrito y no se puede repartir en estos campos sale
 * completo, tal cual; solo se borra si la persona lo pide.
 */
export function PasoRespaldo({ texto, error, onCambio }: Props) {
  const [r, setR] = useTextoRepartido(texto, leerRespaldo, escribirRespaldo, onCambio);
  const poner = (cambio: Partial<Respaldo>) => setR({ ...r, ...cambio });

  if (r.tipo === 'libre') {
    return (
      <Grupo>
        <CampoTexto
          etiqueta="Quién responde"
          valor={r.libre}
          onCambio={(libre) => poner({ libre })}
          error={error}
          autoCapitalize="sentences"
          multiline
          ayuda="Así, con estas palabras, queda en el contrato."
        />
        <Enlace
          alInicio
          titulo={r.libre.trim() ? 'Borrar esto y escoger de la lista' : 'Escoger de la lista'}
          onPress={() => poner({ tipo: 'nadie', libre: '' })}
        />
      </Grupo>
    );
  }

  const persona = r.tipo === 'codeudor' || r.tipo === 'fiador';
  return (
    <>
      <Opciones
        testID="respaldo"
        accessibilityLabel="Quién responde si no paga"
        opciones={TIPOS}
        elegida={r.tipo}
        onElegir={(tipo) => poner({ tipo })}
      />
      {persona ? (
        <GrupoCampos>
          <CampoTexto
            etiqueta="Nombre completo"
            valor={r.nombre}
            onCambio={(nombre) => poner({ nombre })}
            error={error}
            autoCapitalize="words"
            returnKeyType="next"
          />
          <DosCampos>
            <CampoTexto
              etiqueta="Cédula"
              valor={r.cedula}
              onCambio={(cedula) => poner({ cedula })}
              autoCapitalize="characters"
              returnKeyType="next"
            />
            <CampoTexto
              etiqueta="Celular"
              valor={r.celular}
              onCambio={(celular) => poner({ celular })}
              keyboardType="phone-pad"
              returnKeyType="done"
            />
          </DosCampos>
        </GrupoCampos>
      ) : null}
      {r.tipo === 'poliza' ? (
        <GrupoCampos>
          <CampoTexto
            etiqueta="Aseguradora"
            valor={r.nombre}
            onCambio={(nombre) => poner({ nombre })}
            error={error}
            autoCapitalize="words"
            returnKeyType="next"
          />
          <CampoTexto
            etiqueta="Número de la póliza"
            valor={r.numero}
            onCambio={(numero) => poner({ numero })}
            autoCapitalize="characters"
            returnKeyType="done"
            ayuda="Si ya lo tienes."
          />
        </GrupoCampos>
      ) : null}
      {/* Sin nada escogido o con lo que ya se llenó: el texto pasa completo al campo libre. */}
      <Enlace
        alInicio
        titulo="Escribirlo con mis palabras"
        onPress={() => poner({ tipo: 'libre', libre: escribirRespaldo(r) })}
      />
    </>
  );
}

import { ETIQUETA_PLANTILLA, type TipoPlantilla } from '../../../contratos/plantilla';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { Pasos } from '../Listas';
import { Grupo } from '../Pantalla';
import { Apoyo, Cuerpo, Seccion } from '../Textos';
import { AVISO_PLANTILLAS } from './textos';

interface Props {
  plantilla: TipoPlantilla | null;
  inquilino: string;
  fechaInicio: string;
  /** Empieza después de hoy. */
  programado: boolean;
  primerCobro: string;
  /** El primer nombre de quien lo va a aceptar en la conversación del portal: no hace falta un código. */
  enSuConversacion?: string;
}

/** Paso 8, debajo del contrato: lo que pasa al tocar «Crear contrato». El primer cobro va aparte, sin dibujo. */
export function AlCrearlo({ plantilla, inquilino, fechaInicio, programado, primerCobro, enSuConversacion }: Props) {
  return (
    <Grupo>
      <Seccion>Al crearlo</Seccion>
      <Pasos
        pasos={[
          {
            dibujo: 'contrato',
            cuando: 'Se hace',
            que: `El PDF${plantilla ? `, con las cláusulas de ${ETIQUETA_PLANTILLA[plantilla]}` : ''}`,
          },
          enSuConversacion
            ? {
                dibujo: 'mensajes',
                cuando: 'Le llega',
                que: `A ${enSuConversacion}, en la conversación, para leerlo y aceptarlo`,
              }
            : {
                dibujo: 'llave',
                cuando: 'Te damos',
                que: `El código para que entre ${inquilino}. Sirve 7 días`,
              },
          programado
            ? {
                dibujo: 'casa',
                cuando: `El ${formatearFechaLarga(fechaInicio)}`,
                que: 'Empieza el contrato. Hasta ese día queda por empezar',
              }
            : { dibujo: 'casa', cuando: 'Desde ya', que: 'El contrato queda activo' },
        ]}
      />
      <Cuerpo>{primerCobro}</Cuerpo>
      <Apoyo>{AVISO_PLANTILLAS}</Apoyo>
    </Grupo>
  );
}

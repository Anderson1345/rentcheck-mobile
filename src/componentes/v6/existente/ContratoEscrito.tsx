// El contrato que ya tenían firmado, en un arriendo que RentCheck no hizo: se sube en fotos o en PDF, de a un archivo.
import { useState } from 'react';

import { subirContratoAportado } from '../../../api/existente';
import { useEnvio } from '../../../consultas/useEnvio';
import type { Comprobante } from '../../../utilidades/comprobante';
import { Aviso } from '../../Aviso';
import { SelectorComprobante } from '../../pagos/SelectorComprobante';
import { Boton } from '../Boton';
import { Grupo } from '../Pantalla';
import { Apoyo, Seccion } from '../Textos';

export function SubirContratoEscrito({ contratoId, hay }: { contratoId: string; hay: boolean }) {
  const envio = useEnvio('arrendador');
  const [archivo, setArchivo] = useState<Comprobante | null>(null);
  const [subido, setSubido] = useState(false);
  return (
    <Grupo testID="subir-contrato-escrito">
      <Seccion>{hay ? '¿Falta otra hoja?' : 'Sube el contrato que ya tienen'}</Seccion>
      <Apoyo>Una foto de cada hoja, o el PDF. Los dos lo pueden ver.</Apoyo>
      <SelectorComprobante
        valor={archivo}
        deshabilitado={envio.enviando}
        onCambio={(nuevo) => {
          setArchivo(nuevo);
          setSubido(false);
          envio.setError(null);
        }}
      />
      {envio.error ? <Aviso mensaje={envio.error} /> : null}
      {archivo ? (
        <Boton
          testID="guardar-contrato-escrito"
          titulo="Guardar"
          icono="visto"
          cargando={envio.enviando}
          tituloCargando="Subiendo…"
          onPress={() =>
            // El mismo archivo dos veces no queda repetido: el servidor lo reconoce.
            void envio.enviar(
              () => subirContratoAportado(contratoId, { uri: archivo.uri, type: archivo.type, name: archivo.name }),
              {
                alExito: () => {
                  setArchivo(null);
                  setSubido(true);
                },
              },
            )
          }
        />
      ) : null}
      {subido ? <Aviso tono="exito" mensaje="Quedó guardado. Si falta otra hoja, agrégala." /> : null}
    </Grupo>
  );
}

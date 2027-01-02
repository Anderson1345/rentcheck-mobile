import { useRouter } from 'expo-router';
import { useState } from 'react';

import { cerrarConversacion, type Conversacion, type RolDeConversacion } from '../../../api/conversaciones';
import { useAnotarCharla } from '../../../consultas/charla';
import { useEnvio } from '../../../consultas/useEnvio';
import { visitaEnPie } from '../../../conversacion/charla';
import { conQuien, esDeArrienda } from '../../../conversacion/textos';
import { rutaAnuncio, rutaMiAnuncio } from '../../../portal/rutas';
import { Aviso } from '../../Aviso';
import { Enlace } from '../Acciones';
import { Boton } from '../Boton';
import { PieDecision } from '../contratos/PieDecision';
import { HojaInferior } from '../HojaInferior';
import { Grupo } from '../Pantalla';
import { CuidadoEnLaCharla } from '../portal/CuidadoEnLaCharla';
import { Cuerpo, Seccion } from '../Textos';

interface Props<R extends RolDeConversacion> {
  rol: R;
  charla: Conversacion[R];
  onCerrar: () => void;
}

/** «···»: ver el anuncio, cuidarse de alguien y cerrar la conversación. */
export function MenuDeCharla<R extends RolDeConversacion>({ rol, charla, onCerrar }: Props<R>) {
  const router = useRouter();
  const [cerrando, setCerrando] = useState(false);
  const { nombre, lugar } = conQuien(charla);
  const anuncio = esDeArrienda(charla)
    ? rutaMiAnuncio(charla.anuncio.id)
    : (charla.anuncio as { estado?: string }).estado === 'VISIBLE'
      ? rutaAnuncio(charla.anuncio.codigo)
      : null;
  return (
    <HojaInferior visible onCerrar={onCerrar} accessibilityLabel={cerrando ? 'Cerrar la conversación' : 'Más opciones'} testID="hoja-menu">
      {cerrando ? (
        <Cerrar rol={rol} charla={charla} onCerrar={onCerrar} />
      ) : (
        <Grupo>
          <Seccion>{nombre}</Seccion>
          <Cuerpo>{lugar}</Cuerpo>
          {anuncio ? (
            <Enlace
              alInicio
              titulo="Ver el anuncio"
              onPress={() => {
                onCerrar();
                router.push(anuncio);
              }}
            />
          ) : null}
          <CuidadoEnLaCharla
            rol={rol}
            conversacionId={charla.id}
            codigo={charla.anuncio.codigo}
            nombre={nombre}
            bloqueada={charla.la_bloqueaste}
            cerrar={onCerrar}
          />
          {charla.estado === 'ABIERTA' ? (
            <Enlace alInicio testID="cerrar-charla" titulo="Cerrar la conversación" onPress={() => setCerrando(true)} />
          ) : null}
          <Boton variante="secundario" titulo="Volver al chat" onPress={onCerrar} />
        </Grupo>
      )}
    </HojaInferior>
  );
}

/** No se vuelve a abrir. */
function Cerrar<R extends RolDeConversacion>({ rol, charla, onCerrar }: Props<R>) {
  const envio = useEnvio(rol);
  const anotar = useAnotarCharla(rol, charla.id);
  const [marcada, setMarcada] = useState(false);
  return (
    <Grupo testID="confirmar-cierre">
      <Seccion>¿Cerrar la conversación?</Seccion>
      <Cuerpo>
        {`Ya no se podrá escribir, aunque los dos la pueden leer. No se vuelve a abrir.${visitaEnPie(charla) ? ' La visita se cancela.' : ''}`}
      </Cuerpo>
      {envio.error ? <Aviso mensaje={envio.error} /> : null}
      <PieDecision
        marcada={marcada}
        onMarcar={setMarcada}
        variante="rojo"
        titulo="Cerrar la conversación"
        enviando={envio.enviando}
        onConfirmar={() => void envio.enviar(async () => anotar(await cerrarConversacion(rol, charla.id)), { alExito: onCerrar })}
      />
      <Boton variante="secundario" titulo="Dejarla abierta" deshabilitado={envio.enviando} onPress={onCerrar} />
    </Grupo>
  );
}

// El celular, solo si cada quien lo comparte y solo en esta conversación (R35).
import { useQuery } from '@tanstack/react-query';
import { type Href, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { type Conversacion, compartirWhatsapp, type RolDeConversacion } from '../../../api/conversaciones';
import { esCodigo } from '../../../api/errores';
import { obtenerPerfilInquilino } from '../../../api/inquilino';
import { obtenerPerfil } from '../../../api/perfil';
import { useAnotarCharla } from '../../../consultas/charla';
import { clavePerfilInquilino } from '../../../consultas/inquilino';
import { clavePerfil, STALE_TIME_PERFIL_MS } from '../../../consultas/perfil';
import { useEnvio } from '../../../consultas/useEnvio';
import { Aviso } from '../../Aviso';
import { Enlace } from '../Acciones';
import { Boton } from '../Boton';
import { Contacto } from '../Contacto';
import { PieDecision } from '../contratos/PieDecision';
import { HojaInferior } from '../HojaInferior';
import { Icono } from '../Icono';
import { Dato } from '../Listas';
import { Grupo } from '../Pantalla';
import { Apoyo, Cuerpo, Seccion } from '../Textos';

interface Props<R extends RolDeConversacion> {
  rol: R;
  charla: Conversacion[R];
  /** Cómo se le dice a la otra persona dentro de una frase. */
  otra: string;
}

export function Whatsapp<R extends RolDeConversacion>({ rol, charla, otra }: Props<R>) {
  const [abierta, setAbierta] = useState(false);
  return (
    <View style={estilos.grupo}>
      {charla.whatsapp ? <Contacto nombre={otra} telefono={charla.whatsapp} /> : null}
      {charla.compartiste_whatsapp ? (
        <Apoyo testID="ya-compartido" style={estilos.alCentro}>{`Ya compartiste tu WhatsApp con ${otra}.`}</Apoyo>
      ) : (
        <View style={estilos.enlace}>
          <Icono nombre="whatsapp" tamano={26} />
          <Enlace
            testID="compartir-whatsapp"
            titulo="Compartirle mi WhatsApp"
            accessibilityLabel={`Compartirle mi WhatsApp a ${otra}`}
            onPress={() => setAbierta(true)}
            style={estilos.sinEncoger}
          />
        </View>
      )}
      {abierta ? <HojaCompartir rol={rol} id={charla.id} otra={otra} onCerrar={() => setAbierta(false)} /> : null}
    </View>
  );
}

/** El de mi cuenta. El layout de cada rol ya lo pidió. */
function useMiCelular(rol: RolDeConversacion) {
  const arrienda = rol === 'arrendador';
  const deQuienArrienda = useQuery({ queryKey: clavePerfil, queryFn: obtenerPerfil, staleTime: STALE_TIME_PERFIL_MS, enabled: arrienda });
  const deQuienBusca = useQuery({
    queryKey: clavePerfilInquilino,
    queryFn: obtenerPerfilInquilino,
    staleTime: STALE_TIME_PERFIL_MS,
    enabled: !arrienda,
  });
  const perfil = arrienda ? deQuienArrienda.data : deQuienBusca.data;
  return perfil === undefined ? undefined : (perfil.telefono?.trim() || null);
}

/** No se deshace: antes se ve qué celular es. */
function HojaCompartir({ rol, id, otra, onCerrar }: { rol: RolDeConversacion; id: string; otra: string; onCerrar: () => void }) {
  const router = useRouter();
  const celular = useMiCelular(rol);
  const anotar = useAnotarCharla(rol, id);
  const envio = useEnvio(rol);
  const [marcada, setMarcada] = useState(false);
  const sinCelular = celular === null || esCodigo(envio.falla, 'SIN_CELULAR');
  return (
    <HojaInferior visible onCerrar={onCerrar} accessibilityLabel="Compartir mi WhatsApp" testID="hoja-whatsapp">
      <Grupo>
        <Seccion>{sinCelular ? 'Tu cuenta no tiene celular' : `¿Compartirle tu WhatsApp a ${otra}?`}</Seccion>
        {sinCelular ? (
          <>
            <Cuerpo>Agrégalo en tu perfil y vuelve aquí para compartirlo.</Cuerpo>
            <Boton
              titulo="Agregar mi celular"
              onPress={() => {
                onCerrar();
                router.push((rol === 'arrendador' ? '/perfil' : '/mi-perfil') as Href);
              }}
            />
          </>
        ) : (
          <>
            {celular ? <Dato nombre="Va a ver este celular" valor={celular} /> : null}
            <Cuerpo>Solo en esta conversación. Después no se puede quitar.</Cuerpo>
            {envio.error ? <Aviso mensaje={envio.error} /> : null}
            <PieDecision
              marcada={marcada}
              onMarcar={setMarcada}
              titulo="Compartir mi WhatsApp"
              enviando={envio.enviando}
              onConfirmar={() => void envio.enviar(async () => anotar(await compartirWhatsapp(rol, id)), { alExito: onCerrar })}
            />
          </>
        )}
        <Boton variante="secundario" titulo="Ahora no" deshabilitado={envio.enviando} onPress={onCerrar} />
      </Grupo>
    </HojaInferior>
  );
}

const estilos = StyleSheet.create({
  grupo: { gap: 8 },
  enlace: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  sinEncoger: { flexShrink: 1 },
  alCentro: { textAlign: 'center' },
});

import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Conversacion, ConversacionBusca, RolDeConversacion } from '../../../api/conversaciones';
import { mensajeDeError } from '../../../api/errores';
import { useALaVista, useAtras, useEnviarMensajes, useMarcarLeida } from '../../../consultas/charla';
import { type CharlaGuardada, pasoDe } from '../../../conversacion/charla';
import { diaDe } from '../../../conversacion/horas';
import { escribirEnCharla, ponerSoloLeer, quitarPorEnviar } from '../../../conversacion/memoria';
import { conQuien, esDeArrienda, porQueNoSeEscribe, presentacionCompleta } from '../../../conversacion/textos';
import { plural } from '../../../panel/presentacion';
import { rutaCharla } from '../../../portal/rutas';
import { fuentes, v6 } from '../../../tema';
import { hoyBogota } from '../../../utilidades/fechas';
import { Aviso } from '../../Aviso';
import { Enlace, Pildora } from '../Acciones';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { Burbuja } from '../Burbuja';
import { Lugar } from '../Lugar';
import { dibujoDeUnidad } from '../lugares';
import { ContextoMarco, useMarcoConexion } from '../MarcoConexion';
import { BarraConexion } from '../MensajeConexion';
import { Apoyo, Cuerpo } from '../Textos';
import { useSolapamientoTeclado } from '../useSolapamientoTeclado';
import { CabeceraDeCharla } from './CabeceraDeCharla';
import { CajaDeCharla } from './CajaDeCharla';
import { ConCharla } from './ConCharla';
import { Inicial } from './Inicial';
import { LoQueToca, rutaDelContrato } from './LoQueToca';
import { MensajePorSalir, SeparadorDeDia, UnMensaje } from './MensajesDeCharla';
import { MenuDeCharla } from './MenuDeCharla';
import { NoPagues } from './NoPagues';
import { usePosicion } from './usePosicion';

/** Una conversación, igual para los dos roles: cambia solo lo que cada quien puede hacer. */
export function Charla({ rol }: { rol: RolDeConversacion }) {
  const aLaVista = useALaVista();
  return (
    <ConCharla rol={rol} titulo="Conversación" esElChat preguntando={aLaVista}>
      {(charla, volver) => <Abierta key={charla.cabeza.id} rol={rol} charla={charla} aLaVista={aLaVista} volver={volver} />}
    </ConCharla>
  );
}

interface PropsAbierta<R extends RolDeConversacion> {
  rol: R;
  charla: CharlaGuardada<R>;
  aLaVista: boolean;
  volver: () => void;
}

function Abierta<R extends RolDeConversacion>({ rol, charla, aLaVista, volver }: PropsAbierta<R>) {
  const { cabeza, atras, avisoNoPagues } = charla;
  const { id } = cabeza;
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();
  const { ref, solapamiento, alMedir } = useSolapamientoTeclado();
  const { marco, ve, reintentar: reintentarConexion } = useMarcoConexion();
  const { escrito, porEnviar, soloLeer, mandar, reintentar } = useEnviarMensajes(rol, id);
  const deAtras = useAtras(rol, id);
  const [menu, setMenu] = useState(false);
  const mensajes = [...charla.mensajes, ...charla.sueltos];
  const { lista, alFinal, sinVer, irAlFinal, ...posicion } = usePosicion(mensajes, () => {
    if (atras && !deAtras.cargando && !deAtras.error) deAtras.traer();
  });
  useMarcarLeida(rol, id, { charla, viendoElFinal: aLaVista && alFinal });
  // Si ya se pudiera escribir, no se sabría: al abrirla se vuelve a ofrecer.
  useEffect(() => ponerSoloLeer(rol, id, false), [rol, id]);

  const hoy = hoyBogota();
  const { nombre, lugar } = conQuien(cabeza);
  const cerrada = porQueNoSeEscribe(cabeza, rol, soloLeer);
  const presentacion = esDeArrienda(cabeza) ? presentacionCompleta(cabeza.quien_busca) : null;
  const contrato = rutaDelContrato(cabeza);
  const enviar = () => {
    if (escrito.trim() === '') return;
    irAlFinal();
    mandar(escrito);
  };
  const otraVez = () => {
    irAlFinal();
    reintentar();
  };
  return (
    <View ref={ref} collapsable={false} onLayout={alMedir} testID="charla" style={[estilos.marco, { paddingBottom: solapamiento }]}>
      <CabeceraDeCharla
        nombre={nombre}
        lugar={lugar}
        imagen={<Imagen charla={cabeza} />}
        paso={pasoDe(cabeza)}
        abre={{
          ...(cabeza.visita ? { visita: () => router.push(rutaCharla(rol, id, 'visita')) } : {}),
          ...(contrato ? { contrato: () => router.push(contrato) } : {}),
        }}
        onVolver={volver}
        onMenu={() => setMenu(true)}
      />
      <View style={estilos.lista}>
        <ScrollView
          ref={lista}
          testID="mensajes"
          style={estilos.lista}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={64}
          onLayout={posicion.alMedir}
          onContentSizeChange={posicion.alCrecer}
          onScroll={posicion.alMover}
          // Al llegar los de atrás, lo que se está leyendo no se mueve.
          maintainVisibleContentPosition={{ minIndexForVisible: 1 }}
          contentContainerStyle={estilos.contenido}
        >
          <View>
            {atras ? (
              <Enlace
                testID="ver-anteriores"
                titulo={deAtras.cargando ? 'Cargando…' : 'Ver los anteriores'}
                deshabilitado={deAtras.cargando}
                onPress={deAtras.traer}
              />
            ) : presentacion ? (
              <View testID="presentacion" accessible style={estilos.presentacion}>
                <Cuerpo style={estilos.fuerte}>Se presentó así</Cuerpo>
                <Cuerpo>{presentacion}</Cuerpo>
              </View>
            ) : null}
            {deAtras.error ? <Aviso mensaje={mensajeDeError(deAtras.error)} /> : null}
          </View>
          {mensajes.map((m, i) => {
            const dia = diaDe(m.creado_en);
            const cambia = i === 0 ? dia !== hoy && !atras : dia !== diaDe(mensajes[i - 1].creado_en);
            return (
              <View key={m.id} style={estilos.mensaje}>
                {cambia ? <SeparadorDeDia dia={dia} hoy={hoy} /> : null}
                <UnMensaje mensaje={m} otra={nombre} hoy={hoy} />
              </View>
            );
          })}
          {porEnviar.map((m) => (
            <MensajePorSalir
              key={m.clave}
              mensaje={m}
              onReintentar={cerrada ? undefined : otraVez}
              onQuitar={() => quitarPorEnviar(rol, id, m.clave)}
            />
          ))}
          {avisoNoPagues ? <NoPagues /> : null}
          <LoQueToca rol={rol} charla={cabeza} sePuede={cerrada === null} enviando={porEnviar.length > 0} />
        </ScrollView>
        {sinVer > 0 ? (
          <View style={estilos.hayNuevos} accessibilityLiveRegion="polite">
            <Pildora
              testID="hay-nuevos"
              sobreColor
              titulo={`${sinVer} ${plural(sinVer, 'mensaje nuevo', 'mensajes nuevos')}`}
              onPress={irAlFinal}
              style={estilos.encima}
            />
          </View>
        ) : null}
      </View>
      <View style={[estilos.pie, { paddingBottom: solapamiento > 0 ? 12 : Math.max(bottom, 14) + 4 }]}>
        <ContextoMarco.Provider value={marco}>
          <AvisoSinConexion hayDatos />
        </ContextoMarco.Provider>
        <BarraConexion ve={ve} onReintentar={reintentarConexion} />
        {cerrada ? (
          <View testID="solo-leer" accessible accessibilityRole="alert">
            <Burbuja>
              <Cuerpo style={estilos.fuerte}>{cerrada.titulo}</Cuerpo>
              <Apoyo>{cerrada.texto}</Apoyo>
            </Burbuja>
          </View>
        ) : (
          <CajaDeCharla texto={escrito} onCambiar={(t) => escribirEnCharla(rol, id, t)} onEnviar={enviar} />
        )}
      </View>
      {menu ? <MenuDeCharla rol={rol} charla={cabeza} onCerrar={() => setMenu(false)} /> : null}
    </View>
  );
}

function Imagen({ charla }: { charla: Conversacion[RolDeConversacion] }) {
  if (esDeArrienda(charla)) return <Inicial nombre={charla.quien_busca.nombre} id={charla.id} tamano={48} />;
  const { foto_url, tipo, codigo } = (charla as ConversacionBusca).anuncio;
  return <Lugar uri={foto_url} dibujo={dibujoDeUnidad(tipo)} claveCache={`anuncio-${codigo}`} style={estilos.foto} />;
}

const c = v6.colores;
const estilos = StyleSheet.create({
  marco: { flex: 1, backgroundColor: c.fondo },
  lista: { flex: 1 },
  contenido: { paddingHorizontal: v6.medidas.margen, paddingTop: 18, paddingBottom: 18, gap: 14 },
  mensaje: { gap: 10 },
  presentacion: { gap: 2, paddingHorizontal: 18, paddingVertical: 14, borderRadius: 24, backgroundColor: c.ambarSuave },
  fuerte: { fontFamily: fuentes.negrita },
  hayNuevos: { position: 'absolute', left: 0, right: 0, bottom: 8, alignItems: 'center' },
  // La sombra de la opción escogida (Opciones.tsx): se despega de las burbujas.
  encima: { boxShadow: '0 1px 5px rgba(15,26,23,0.22)' },
  pie: { gap: 8, paddingTop: 10, paddingHorizontal: v6.medidas.margen, backgroundColor: c.fondo },
  foto: { width: 48, height: 48, borderRadius: 14 },
});

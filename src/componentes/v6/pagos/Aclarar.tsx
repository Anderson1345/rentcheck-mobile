// «No coinciden» (v6, pantallas 143 y 147): los dos papeles, y cómo aclararlo. Es la misma pieza para quien arrienda y
// para quien vive ahí, en un pago o en el saldo de antes. Las fotos vienen con dirección firmada: solo viven en memoria.
import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { ArchivoSubida } from '../../../api/cliente';
import type { ArchivoFoto } from '../../../api/inmuebles';
import type { Desacuerdo, RolDePago, VersionDesacuerdo } from '../../../api/pagos';
import { comoSeCerro, cuandoFue, estaAbierto, versionesDe } from '../../../pagos/desacuerdo';
import { useEnvio } from '../../../consultas/useEnvio';
import { tipografiaV6, v6 } from '../../../tema';
import { prepararFoto } from '../../../utilidades/comprobante';
import { Aviso } from '../../Aviso';
import { CampoTexto } from '../../CampoTexto';
import { OpcionesFoto } from '../../inmuebles/OpcionesFoto';
import { ImagenAmpliable } from '../../VisorImagen';
import { Enlace } from '../Acciones';
import { Boton } from '../Boton';
import type { NombreDibujo } from '../dibujos';
import { DosVersiones, type PapelVersion } from '../DosVersiones';
import { HojaInferior } from '../HojaInferior';
import { AvisoV6, Fila } from '../Listas';
import { Grupo } from '../Pantalla';
import { Apoyo, Cuerpo, Seccion } from '../Textos';

export const MAXIMO_VERSION = 500;

/** Lo que esta persona puede hacer para cerrarlo. */
export interface AccionDeAclarar {
  clave: string;
  dibujo: NombreDibujo;
  titulo: string;
  detalle: string;
  onPress: () => void;
}

interface Props {
  desacuerdo: Desacuerdo;
  rol: RolDePago;
  /** Primer nombre de la otra persona. */
  otra: string;
  /** Lo que se ve debajo de cada dicho si no lo dice la versión (cuándo se entregó). */
  cuando?: Partial<Record<VersionDesacuerdo['autor'], string>>;
  /** Cómo queda mientras tanto: «Enero sigue sin pagar mientras lo aclaran.» */
  mientrasTanto: string;
  acciones: readonly AccionDeAclarar[];
  onAgregar: (texto: string, foto: ArchivoSubida | null) => Promise<unknown>;
}

function Agregados({ versiones }: { versiones: readonly VersionDesacuerdo[] }) {
  return versiones.map((v) => (
    <View key={v.id} style={estilos.agregado}>
      {v.texto ? <Cuerpo>{v.texto}</Cuerpo> : null}
      {v.foto_url ? (
        <ImagenAmpliable uri={v.foto_url} descripcion="la foto que agregó" cachePolicy="memory">
          <Image
            source={{ uri: v.foto_url }}
            contentFit="cover"
            cachePolicy="memory"
            accessible
            accessibilityLabel="Foto que agregó"
            style={estilos.foto}
          />
        </ImagenAmpliable>
      ) : null}
      <Apoyo>{cuandoFue(v.creado_en)}</Apoyo>
    </View>
  ));
}

export function Aclarar({ desacuerdo, rol, otra, cuando, mientrasTanto, acciones, onAgregar }: Props) {
  const [agregando, setAgregando] = useState(false);
  const abierto = estaAbierto(desacuerdo);
  const yo = rol === 'arrendador' ? 'ARRENDADOR' : 'INQUILINO';
  const desdeEnlace = (autor: VersionDesacuerdo['autor']) => {
    const suyas = desacuerdo.versiones.filter((v) => v.autor === autor);
    return suyas.length > 0 && suyas.every((v) => v.medio === 'ENLACE');
  };
  const [a, b] = versionesDe(desacuerdo).map(
    (v): PapelVersion => ({
      // Lo que se respondió desde un enlace no lleva nombre: no se sabe quién lo abrió.
      quien: desdeEnlace(v.autor)
        ? 'Se respondió desde el enlace'
        : v.autor === yo
          ? 'Tú dices'
          : `${otra} dice`,
      texto: `«${v.dice}»`,
      cuando: cuando?.[v.autor],
      children: v.agregados.length > 0 ? <Agregados versiones={v.agregados} /> : undefined,
    }),
  );
  return (
    <>
      {abierto ? null : (
        <AvisoV6
          testID="desacuerdo-cerrado"
          dibujo="medalla"
          titulo="Ya lo aclararon"
          texto={comoSeCerro(desacuerdo, rol, otra)}
        />
      )}
      <DosVersiones papeles={[a, b]} />
      {abierto ? (
        <>
          <Cuerpo>{mientrasTanto}</Cuerpo>
          <Grupo testID="para-aclararlo">
            <Seccion>Para aclararlo</Seccion>
            <Fila
              dibujo="camara"
              titulo="Agregar una prueba"
              detalle="Una foto, un mensaje, quién estaba"
              onPress={() => setAgregando(true)}
            />
            {acciones.map((x) => (
              <Fila
                key={x.clave}
                testID={`aclarar-${x.clave}`}
                dibujo={x.dibujo}
                titulo={x.titulo}
                detalle={x.detalle}
                onPress={x.onPress}
              />
            ))}
          </Grupo>
          <HojaAgregar
            visible={agregando}
            rol={rol}
            otra={otra}
            onAgregar={onAgregar}
            onCerrar={() => setAgregando(false)}
          />
        </>
      ) : null}
    </>
  );
}

function HojaAgregar({
  visible,
  rol,
  otra,
  onAgregar,
  onCerrar,
}: {
  visible: boolean;
  rol: RolDePago;
  otra: string;
  onAgregar: Props['onAgregar'];
  onCerrar: () => void;
}) {
  const [texto, setTexto] = useState('');
  const [foto, setFoto] = useState<ArchivoSubida | null>(null);
  const [preparando, setPreparando] = useState(false);
  const envio = useEnvio(rol);

  async function elegida(archivo: ArchivoFoto) {
    setPreparando(true);
    envio.setError(null);
    try {
      const { uri, type } = await prepararFoto(archivo);
      setFoto({ uri, type, name: 'prueba.jpg' });
    } catch {
      envio.setError('No pudimos preparar la foto. Elígela de nuevo.');
    } finally {
      setPreparando(false);
    }
  }

  function enviar() {
    if (!texto.trim() && !foto) {
      envio.setError('Escribe algo o pon una foto.');
      return;
    }
    // No lleva clave: repetirlo sin respuesta podría dejarla dos veces.
    void envio.enviar(() => onAgregar(texto, foto), {
      repetible: false,
      alExito: () => {
        setTexto('');
        setFoto(null);
        onCerrar();
      },
    });
  }

  return (
    <HojaInferior
      visible={visible}
      onCerrar={() => {
        if (!envio.enviando) onCerrar();
      }}
      accessibilityLabel="Agregar una prueba"
      testID="hoja-agregar"
    >
      <View style={estilos.hoja}>
        <Seccion style={tipografiaV6.titulo}>Agrega una prueba</Seccion>
        <Cuerpo>{`${otra} la va a ver. Lo que agregues no se puede borrar.`}</Cuerpo>
        <CampoTexto
          etiqueta="Cuenta qué pasó"
          valor={texto}
          onCambio={(t) => {
            setTexto(t);
            envio.setError(null);
          }}
          ayuda={`${texto.length} de ${MAXIMO_VERSION} letras`}
          keyboardType="default"
          autoCapitalize="sentences"
          maxLength={MAXIMO_VERSION}
          multiline
        />
        {foto ? (
          <View style={estilos.agregado}>
            <Image
              source={{ uri: foto.uri }}
              contentFit="cover"
              cachePolicy="memory"
              accessible
              accessibilityLabel="Foto elegida"
              style={estilos.foto}
            />
            <Enlace titulo="Quitar la foto" deshabilitado={envio.enviando} onPress={() => setFoto(null)} />
          </View>
        ) : (
          <OpcionesFoto
            deshabilitado={preparando || envio.enviando}
            onElegida={(archivo) => void elegida(archivo)}
          />
        )}
        {envio.error ? <Aviso mensaje={envio.error} /> : null}
        <Boton
          titulo="Agregar"
          icono="visto"
          cargando={envio.enviando}
          tituloCargando="Enviando…"
          deshabilitado={preparando}
          testID="enviar-prueba"
          onPress={enviar}
        />
        <Boton
          variante="secundario"
          titulo="Cancelar"
          icono="cerrar"
          deshabilitado={envio.enviando}
          onPress={onCerrar}
        />
      </View>
    </HojaInferior>
  );
}

const estilos = StyleSheet.create({
  agregado: { gap: 8, marginTop: 8 },
  foto: { width: 120, height: 120, borderRadius: 14, backgroundColor: v6.colores.relleno },
  hoja: { gap: 14 },
});

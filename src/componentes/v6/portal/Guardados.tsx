import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { AnuncioGuardado } from '../../../api/portal';
import { useRefrescarAlEnfocar } from '../../../consultas/enfoque';
import { useGuardados, useGuardar } from '../../../consultas/guardados';
import { useRenovar } from '../../../consultas/portal';
import { dondeQueda } from '../../../portal/anuncio';
import { RUTA_PESTANA_BUSCAR, rutaAnuncio, rutaComparar } from '../../../portal/rutas';
import { textoGuardado } from '../../../portal/textos';
import { tipografiaV6, v6 } from '../../../tema';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { Aviso } from '../../Aviso';
import { useVolver } from '../../navegacion/useVolver';
import { Enlace } from '../Acciones';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { Boton } from '../Boton';
import { CabeceraTitulo } from '../Cabeceras';
import { ErrorConReintento } from '../ErrorConReintento';
import { Esqueleto } from '../Esqueleto';
import { EstadoVacio } from '../EstadoVacio';
import { Icono } from '../Icono';
import { Lugar } from '../Lugar';
import { dibujoDeUnidad } from '../lugares';
import { Pantalla } from '../Pantalla';
import { Apoyo } from '../Textos';

/** Lo que se guardó, lo último primero, para volver a verlo o comparar dos. `conVolver`: no es una pestaña, se abrió desde Buscar. */
export function Guardados({ conVolver = false }: { conVolver?: boolean }) {
  const router = useRouter();
  const volver = useVolver(RUTA_PESTANA_BUSCAR);
  const consulta = useGuardados();
  const guardar = useGuardar('/guardados');
  const renovar = useRenovar(() => consulta.refetch({ cancelRefetch: false }));
  useRefrescarAlEnfocar(consulta);
  const [marcados, setMarcados] = useState<readonly string[]>([]);
  const [refrescando, setRefrescando] = useState(false);

  // El que se está quitando ya no sale; si falla, vuelve.
  const lista = (consulta.data ?? []).filter((g) => guardar.enCamino[g.codigo] !== false);
  const sePueden = lista.filter((g) => g.anuncio !== null).map((g) => g.codigo);
  const puestos = marcados.filter((codigo) => sePueden.includes(codigo));
  const van2 = puestos.length === 2;
  const marcar = (codigo: string) =>
    setMarcados(puestos.includes(codigo) ? puestos.filter((c) => c !== codigo) : [...puestos, codigo]);
  const comparable = sePueden.length > 1;
  const arrastrar = async () => {
    setRefrescando(true);
    try {
      await consulta.refetch();
    } finally {
      setRefrescando(false);
    }
  };

  return (
    <Pantalla
      testID="guardados"
      enPestana
      refrescando={refrescando}
      onRefrescar={() => void arrastrar()}
      cabecera={
        <CabeceraTitulo
          titulo="Guardados"
          bajada={!comparable ? undefined : van2 ? 'Ya marcaste dos. Para cambiar uno, desmárcalo' : 'Marca dos para compararlos'}
          onVolver={conVolver ? volver : undefined}
        />
      }
      pie={
        comparable ? (
          <Boton titulo="Comparar los 2" deshabilitado={!van2} onPress={() => router.push(rutaComparar(puestos[0], puestos[1]))} />
        ) : undefined
      }
    >
      <AvisoSinConexion hayDatos={consulta.data !== undefined} />
      {guardar.error ? <Aviso mensaje={guardar.error} /> : null}
      {consulta.data === undefined ? (
        consulta.isPending ? (
          <Esqueleto filas={4} />
        ) : (
          <ErrorConReintento que="tus guardados" error={consulta.error} onReintentar={() => void consulta.refetch()} />
        )
      ) : lista.length === 0 ? (
        <EstadoVacio
          dibujo="corazon"
          titulo="Todavía no guardas ningún lugar"
          detalle="Toca el corazón de uno que te guste."
          accion={{ titulo: 'Buscar arriendo', onPress: () => router.navigate(RUTA_PESTANA_BUSCAR) }}
        />
      ) : (
        <View style={estilos.lista}>
          {lista.map((g) => (
            <FilaGuardado
              key={g.codigo}
              guardado={g}
              renovar={renovar}
              marca={
                comparable && g.anuncio
                  ? {
                      puesta: puestos.includes(g.codigo),
                      apagada: van2 && !puestos.includes(g.codigo),
                      onPress: () => marcar(g.codigo),
                    }
                  : undefined
              }
              onAbrir={() => router.push(rutaAnuncio(g.codigo))}
              onQuitar={() => guardar.tocar({ codigo: g.codigo, arrienda: '' }, true)}
            />
          ))}
        </View>
      )}
    </Pantalla>
  );
}

function FilaGuardado({
  guardado,
  marca,
  renovar,
  onAbrir,
  onQuitar,
}: {
  guardado: AnuncioGuardado;
  /** Para comparar. Sin ella no sale la casilla. */
  marca?: { puesta: boolean; apagada: boolean; onPress: () => void };
  renovar: () => void;
  onAbrir: () => void;
  onQuitar: () => void;
}) {
  const { anuncio, titulo, tipo } = guardado;
  const donde = dondeQueda(guardado);
  const foto = anuncio?.fotos[0]?.miniatura_url;
  const dibujo = <Lugar key={foto} uri={foto} dibujo={dibujoDeUnidad(tipo)} renovar={renovar} />;
  if (!anuncio) {
    const aviso = textoGuardado(guardado.estado) ?? 'Ahora no está disponible';
    return (
      <View testID={`guardado-${guardado.codigo}`} style={[estilos.fila, estilos.abre]}>
        {dibujo}
        <View style={estilos.textos}>
          <Titulo>{titulo}</Titulo>
          <Apoyo>{donde}</Apoyo>
          <Text style={estilos.aviso}>{aviso}</Text>
          <Enlace alInicio titulo="Quitar" accessibilityLabel={`Quitar ${titulo} de guardados`} onPress={onQuitar} />
        </View>
      </View>
    );
  }
  const precio = `${centavosAPesosTexto(anuncio.al_mes.total_centavos)} al mes`;
  return (
    <View style={estilos.fila}>
      <Pressable
        testID={`guardado-${guardado.codigo}`}
        accessibilityRole="button"
        accessibilityLabel={`${titulo}. ${precio}. ${donde}`}
        onPress={onAbrir}
        style={({ pressed }) => [estilos.abre, pressed && estilos.presionada]}
      >
        {dibujo}
        <View style={estilos.textos}>
          <Titulo>{titulo}</Titulo>
          <Apoyo>{precio}</Apoyo>
          <Apoyo>{donde}</Apoyo>
        </View>
      </Pressable>
      {marca ? (
        <Pressable
          testID={`comparar-${guardado.codigo}`}
          accessibilityRole="checkbox"
          accessibilityLabel={`Comparar ${titulo}`}
          accessibilityState={{ checked: marca.puesta, disabled: marca.apagada }}
          disabled={marca.apagada}
          onPress={marca.onPress}
          hitSlop={8}
          style={[estilos.zonaCasilla, marca.apagada && estilos.apagada]}
        >
          <View style={[estilos.casilla, marca.puesta && estilos.marcada]}>
            {marca.puesta ? <Icono nombre="visto" color={v6.colores.sobreTinta} /> : null}
          </View>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Entre la foto y la casilla, «Apartaestudio» con la letra más grande se partiría. */
const Titulo = ({ children }: { children: string }) => (
  <Text maxFontSizeMultiplier={1.3} style={estilos.titulo}>
    {children}
  </Text>
);

const c = v6.colores;
const estilos = StyleSheet.create({
  lista: { gap: 12 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: v6.medidas.fila },
  abre: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 16 },
  presionada: { opacity: 0.6 },
  textos: { flex: 1, minWidth: 0, gap: 1 },
  titulo: { ...tipografiaV6.fila, color: c.tinta },
  aviso: { ...tipografiaV6.apoyo, fontFamily: tipografiaV6.fila.fontFamily, color: c.tinta },
  zonaCasilla: {
    width: v6.medidas.areaTactil,
    height: v6.medidas.areaTactil,
    alignItems: 'center',
    justifyContent: 'center',
  },
  apagada: { opacity: 0.35 },
  // La misma casilla de Opciones.tsx, al otro lado.
  casilla: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: c.bordeControl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  marcada: { backgroundColor: c.tinta, borderColor: c.tinta },
});

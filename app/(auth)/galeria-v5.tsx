// Galería de las piezas del rediseño v5 (RD5-0): cada una en todos sus estados, para revisarlas en el
// teléfono. Solo en desarrollo, con datos inventados; no usa la API.
import { useRouter } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PantallaConectando } from '@/componentes/PantallaConectando';
import { SoloDesarrollo } from '@/componentes/SoloDesarrollo';
import { BarraInferiorTexto } from '@/componentes/v2/BarraInferiorTexto';
import {
  type EstadoVentana,
  NOMBRE_ESTADO_VENTANA,
  Ventana,
} from '@/componentes/v2/Ventana';
import { AvisoEmergencia } from '@/componentes/v5/AvisoEmergencia';
import { BarraSinConexion } from '@/componentes/v5/BarraSinConexion';
import { Boton } from '@/componentes/v5/Boton';
import { BotonTexto } from '@/componentes/v5/BotonTexto';
import { Ceja } from '@/componentes/v5/Ceja';
import { Cifra } from '@/componentes/v5/Cifra';
import { EstadoVacio } from '@/componentes/v5/EstadoVacio';
import { FilaCola } from '@/componentes/v5/FilaCola';
import { FilaLibro } from '@/componentes/v5/FilaLibro';
import { FranjaFoto } from '@/componentes/v5/FranjaFoto';
import { MesaCaptura } from '@/componentes/v5/MesaCaptura';
import { Papel } from '@/componentes/v5/Papel';
import { PESTANAS_V5_ARRENDADOR, PESTANAS_V5_INQUILINO } from '@/componentes/v5/pestanas';
import { Segmento } from '@/componentes/v5/Segmento';
import { Sello, type TipoSello } from '@/componentes/v5/Sello';
import { TarjetaLlave } from '@/componentes/v5/TarjetaLlave';
import { Titular } from '@/componentes/v5/Titular';
import { vibrarAdvertencia, vibrarExito, vibrarSeleccion } from '@/componentes/v5/vibrar';
import { fuentes, v5 } from '@/tema';

/** Imágenes que ya vienen en la app (sin red): hacen de foto y de comprobante. */
const FOTO = Image.resolveAssetSource(require('../../assets/images/splash-icon.png'))?.uri ?? null;
const CAPTURA = Image.resolveAssetSource(require('../../assets/images/icon.png'))?.uri ?? null;

const ESTADOS: readonly EstadoVentana[] = [
  'revision',
  'pagado',
  'parcial',
  'mora',
  'sinReportar',
  'fuera',
  'rechazado',
  'libre',
];

const SELLOS: readonly { clave: TipoSello; etiqueta: string }[] = [
  { clave: 'pagado', etiqueta: 'Pagado' },
  { clave: 'abono', etiqueta: 'Abono' },
  { clave: 'rechazado', etiqueta: 'Rechazo' },
  { clave: 'registrado', etiqueta: 'Registro' },
];

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <View style={estilos.seccion}>
      <Titular nivel="seccion">{titulo}</Titular>
      {children}
    </View>
  );
}

const Nota = ({ children }: { children: string }) => <Text style={estilos.nota}>{children}</Text>;

// Solo en desarrollo: fuera de él la ruta lleva a la entrada.
export default function GaleriaV5() {
  return (
    <SoloDesarrollo>
      <Piezas />
    </SoloDesarrollo>
  );
}

function Piezas() {
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  const [paso, setPaso] = useState(0);
  const [sello, setSello] = useState<TipoSello>('pagado');
  const [veces, setVeces] = useState(1);
  const [pestana, setPestana] = useState<'revisar' | 'inquilino' | 'rechazados'>('revisar');
  const [periodo, setPeriodo] = useState<'tres' | 'seis' | 'anio'>('seis');
  const [cargando, setCargando] = useState(false);
  const [arrendador, setArrendador] = useState('panel');
  const [inquilino, setInquilino] = useState('mi-panel');
  const [toques, setToques] = useState(0);

  const estado = ESTADOS[paso % ESTADOS.length];
  const tocar = () => setToques((n) => n + 1);

  function simularCarga() {
    setCargando(true);
    setTimeout(() => setCargando(false), 2000);
  }

  return (
    <ScrollView
      style={estilos.pantalla}
      contentContainerStyle={[
        estilos.contenido,
        { paddingTop: top + 8, paddingBottom: bottom + 32 },
      ]}
    >
      <View>
        <BotonTexto titulo="Volver" icono="atras" onPress={() => router.back()} />
        <Ceja>Solo en desarrollo</Ceja>
        <Titular tamano={40}>Galería v5</Titular>
        <Nota>{`Toques en filas y acciones de ejemplo: ${toques}`}</Nota>
      </View>

      <Seccion titulo="Textos">
        <Ceja>Ceja · diciembre 2026</Ceja>
        <Titular tamano={46}>$ 4.200.000</Titular>
        <Titular tamano={31}>Marzo está en revisión</Titular>
        <Titular nivel="seccion">Título de sección</Titular>
        <Cifra tamano={20} fuerte>
          $ 1.850.000 · 4 mar
        </Cifra>
        <Cifra tamano={13}>01 02 03 · 12:45</Cifra>
      </Seccion>

      <Seccion titulo="Ventanas">
        <View style={estilos.envolver}>
          {ESTADOS.map((e) => (
            <View key={e} style={estilos.muestra}>
              <Ventana estado={e} tamano="libro" marca periodo="Marzo" />
              <Text style={estilos.pie}>{NOMBRE_ESTADO_VENTANA[e]}</Text>
            </View>
          ))}
        </View>
        <Nota>Tamaños: lista, barra, encabezado, selección, resumen, estado y libro.</Nota>
        <View style={estilos.fila}>
          {(
            ['lista', 'barra', 'encabezado', 'seleccion', 'resumen', 'estado', 'libro'] as const
          ).map((t) => (
            <Ventana key={t} estado="pagado" tamano={t} />
          ))}
        </View>
        <View style={estilos.fila}>
          <Ventana estado={estado} tamano="libro" marca animarCambio periodo="Prueba" />
          <Text style={estilos.cuerpo}>{`Ahora: ${NOMBRE_ESTADO_VENTANA[estado]}`}</Text>
        </View>
        <Boton titulo="Cambiar el estado" variante="linea" onPress={() => setPaso((p) => p + 1)} />
      </Seccion>

      <Seccion titulo="Fila de cola">
        <View>
          <FilaCola
            numero={1}
            icono="comprobante"
            titulo="Revisar 2 comprobantes"
            subtitulo="Camilo, marzo · Paula, abril"
            onPress={tocar}
          />
          <FilaCola
            numero={2}
            objeto={
              <View style={estilos.mosaico}>
                <Ventana estado="mora" tamano="resumen" marca />
              </View>
            }
            titulo="Cobrar a 1 persona"
            subtitulo={
              <>
                <Text style={estilos.vencido}>$ 950.000</Text> vencidos
              </>
            }
            accessibilityLabel="Cobrar a 1 persona, 950.000 pesos vencidos"
            onPress={tocar}
          />
          <FilaCola
            numero={3}
            icono="mantenimiento"
            titulo="La llave gotea"
            distintivo="Urgente"
            subtitulo="Apto 302 · hace 1 día"
            onPress={tocar}
          />
        </View>
      </Seccion>

      <Seccion titulo="Fila de cuaderno">
        <View>
          <FilaLibro ventana="revision" mes="Diciembre" estado="En revisión" nota="4 dic">
            <Text style={estilos.cuerpo}>Falta que lo apruebes.</Text>
            <Boton titulo="Revisar comprobante" onPress={tocar} />
          </FilaLibro>
          <FilaLibro ventana="pagado" mes="Noviembre" estado="Pagado" monto="$ 1.850.000">
            <Papel>
              <Cifra tamano={22} fuerte>
                $ 1.850.000
              </Cifra>
              <Text style={estilos.cuerpo}>Detalle de noviembre</Text>
              <Sello tipo="pagado" tamano="pequeno" style={estilos.selloEnRecibo} />
              <BotonTexto titulo="PDF" icono="descarga" onPress={tocar} />
            </Papel>
          </FilaLibro>
          <FilaLibro ventana="parcial" mes="Octubre" estado="Parcial" monto="$ 900.000" />
          <FilaLibro ventana="mora" mes="Septiembre" estado="Vencido" onPress={tocar} />
          <FilaLibro ventana="sinReportar" mes="Enero" estado="Por pagar" />
          <FilaLibro ventana="fuera" mes="Febrero" estado="Fuera del contrato" />
          <FilaLibro
            ventana="rechazado"
            tamanoVentana="resumen"
            mes="Comprobante de agosto"
            estado="Rechazado"
            onPress={tocar}
          />
        </View>
      </Seccion>

      <Seccion titulo="Segmento">
        <Segmento
          testID="segmento-pestanas"
          accessibilityLabel="Ver pagos"
          opciones={[
            { clave: 'revisar', etiqueta: 'Por revisar · 2', etiquetaAccesible: 'Por revisar, 2' },
            { clave: 'inquilino', etiqueta: 'Por inquilino' },
            { clave: 'rechazados', etiqueta: 'Rechazados' },
          ]}
          activa={pestana}
          onCambiar={setPestana}
        />
        <Segmento
          testID="segmento-opciones"
          rol="radio"
          accessibilityLabel="Periodo"
          opciones={[
            { clave: 'tres', etiqueta: '3 meses' },
            { clave: 'seis', etiqueta: '6 meses' },
            { clave: 'anio', etiqueta: 'Año' },
          ]}
          activa={periodo}
          onCambiar={setPeriodo}
        />
      </Seccion>

      <Seccion titulo="Papel y sellos">
        <Papel>
          <Ceja>Recibo de ejemplo</Ceja>
          <View style={estilos.sellos}>
            {SELLOS.map(({ clave }) => (
              <Sello key={clave} tipo={clave} fecha="8 dic 2026" tamano="pequeno" />
            ))}
          </View>
        </Papel>
        <Segmento
          testID="segmento-sellos"
          rol="radio"
          accessibilityLabel="Tipo de sello"
          opciones={SELLOS}
          activa={sello}
          onCambiar={setSello}
        />
        <Papel estiloContenido={estilos.papelSello}>
          <Sello
            key={`${sello}-${veces}`}
            testID="sello-animado"
            tipo={sello}
            fecha="8 dic 2026"
            animar={veces > 1}
          />
        </Papel>
        <Nota>{`Puesto ${veces} ${veces === 1 ? 'vez' : 'veces'}`}</Nota>
        <Boton titulo="Volver a poner el sello" onPress={() => setVeces((n) => n + 1)} />
      </Seccion>

      <Seccion titulo="Mesa de captura">
        <MesaCaptura
          uri={CAPTURA}
          alto={260}
          descripcion="Comprobante de ejemplo"
          pie="Foto de ejemplo · 4 dic"
        />
        <MesaCaptura tipo="PDF" descripcion="Comprobante de ejemplo en PDF" onAbrirPdf={tocar} />
        <MesaCaptura uri={null} descripcion="Sin comprobante" />
      </Seccion>

      <Seccion titulo="Llave Bre-B">
        <TarjetaLlave llave="300 000 0000" titular="Marta Ríos" />
        <TarjetaLlave
          testID="llave-sin-copiar"
          llave="@marta.ejemplo"
          titular="Así se ve sin el botón de copiar."
          conCopiar={false}
        />
      </Seccion>

      <Seccion titulo="Franja de foto">
        <FranjaFoto
          uri={FOTO}
          alto={200}
          descripcion="Foto de ejemplo"
          areaSegura={false}
          onAtras={tocar}
        />
        <FranjaFoto testID="franja-sin-foto" uri={null} alto={160} hacia="tinta" areaSegura={false} />
        <Text style={estilos.anotacion}>
          La foto de la unidad para el inquilino necesita backend (G-2).
        </Text>
      </Seccion>

      <Seccion titulo="Botones">
        <Boton titulo="Aprobar pago" onPress={tocar} />
        <Boton titulo="Reportar pago" variante="ambar" onPress={tocar} />
        <Boton titulo="Rechazar" variante="linea" onPress={tocar} />
        <Boton titulo="Terminar el contrato" variante="ladrillo" onPress={tocar} />
        <Boton titulo="Deshabilitado" deshabilitado onPress={tocar} />
        <Boton
          titulo="Tocar para ver la carga"
          tituloCargando="Aprobando…"
          cargando={cargando}
          onPress={simularCarga}
        />
        <BotonTexto titulo="Volver a pagos" onPress={tocar} />
        <BotonTexto titulo="Ver pagos aprobados" icono="flecha" iconoAlFinal onPress={tocar} />
      </Seccion>

      <Seccion titulo="Aviso de emergencia">
        <AvisoEmergencia />
      </Seccion>

      <Seccion titulo="Estado vacío">
        <EstadoVacio
          titulo="No hay comprobantes por revisar"
          detalle="Cuando un inquilino envíe uno, aparece aquí."
          accion={{ titulo: 'Ver pagos aprobados', onPress: tocar }}
        />
        <EstadoVacio titulo="Sin arreglos pendientes" />
      </Seccion>

      <Seccion titulo="Sin conexión">
        <BarraSinConexion />
      </Seccion>

      <Seccion titulo="Conectando">
        <PantallaConectando />
      </Seccion>

      <Seccion titulo="Barra inferior">
        <View style={estilos.barra}>
          <BarraInferiorTexto
            pestanas={PESTANAS_V5_ARRENDADOR}
            activa={arrendador}
            onSeleccionar={setArrendador}
            insignias={{ 'pagos-arrendador': 2 }}
          />
        </View>
        <View style={estilos.barra}>
          <BarraInferiorTexto
            pestanas={PESTANAS_V5_INQUILINO}
            activa={inquilino}
            onSeleccionar={setInquilino}
          />
        </View>
      </Seccion>

      <Seccion titulo="Vibración">
        <Boton titulo="Vibrar éxito" variante="linea" onPress={vibrarExito} />
        <Boton titulo="Vibrar advertencia" variante="linea" onPress={vibrarAdvertencia} />
        <Boton titulo="Vibrar selección" variante="linea" onPress={vibrarSeleccion} />
      </Seccion>
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: v5.colores.crema },
  contenido: { gap: 32, paddingHorizontal: 20 },
  seccion: { gap: 12 },
  nota: { fontFamily: fuentes.media, fontSize: 14, color: v5.colores.texto },
  cuerpo: { fontFamily: fuentes.media, fontSize: 15, lineHeight: 21, color: v5.colores.tinta },
  anotacion: { fontFamily: fuentes.seminegrita, fontSize: 14, color: v5.colores.anotacion },
  envolver: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  muestra: { width: 76, alignItems: 'center', gap: 6 },
  pie: { fontFamily: fuentes.media, fontSize: 13, textAlign: 'center', color: v5.colores.texto },
  fila: { flexDirection: 'row', alignItems: 'flex-end', gap: 14 },
  mosaico: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: v5.colores.tinta,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vencido: { fontFamily: fuentes.extranegrita, color: v5.colores.ladrilloTexto },
  selloEnRecibo: { position: 'absolute', right: 12, top: 16 },
  sellos: { flexDirection: 'row', flexWrap: 'wrap', gap: 20, paddingTop: 16 },
  papelSello: { minHeight: 130, alignItems: 'center', justifyContent: 'center' },
  barra: { marginHorizontal: -20 },
});

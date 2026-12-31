// Una línea de la semana: cuándo, de qué es por su color, y qué. La misma para lo que ya estaba
// y para lo que se añade, que se distingue por lo que lleva al final.
import { useWindowDimensions, View } from 'react-native';

import { Icono } from '@shared/components/Icono';
import { Insignia } from '@shared/components/Insignia';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { esLetraGrande } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA, type NombreTinte } from '@shared/theme/tokens';

export interface PropsFilaDeSemana {
  /** A la izquierda: el día, o la hora. Y debajo, la hora, si hace falta. */
  readonly cuando: string;
  readonly cuandoDebajo?: string | null;
  readonly tinte: NombreTinte;
  readonly titulo: string;
  readonly detalle?: string | null;
  /** Debajo, algo que conviene saber: que coincide con otra. */
  readonly avisos?: readonly string[];
  /** Ya estaba, y aquí solo se tiene a la vista. */
  readonly deAntes?: boolean;
  /** Al final, en una etiqueta: que es nuevo, o que cambia de día. */
  readonly marca?: string | undefined;
  readonly alPulsar?: () => void;
  readonly quitar?: { readonly nombre: string; readonly alPulsar: () => void };
}

const ANCHO_DE_CUANDO = 60;
/** La columna crece con las cifras: si no, «20:00» se partiría. */
const LETRA_MAXIMA = 1.4;

export function FilaDeSemana({
  cuando,
  cuandoDebajo = null,
  tinte,
  titulo,
  detalle = null,
  avisos = [],
  deAntes = false,
  marca,
  alPulsar,
  quitar,
}: PropsFilaDeSemana) {
  const { colores, espaciado, radios } = useTema();
  const { fontScale } = useWindowDimensions();
  const letra = Math.min(LETRA_MAXIMA, Math.max(1, fontScale));
  // Con la letra grande, al lado no dejaría sitio al título, que se partiría por medio.
  const marcaDebajo = esLetraGrande(fontScale);
  const disposicion = {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espaciado.sm + espaciado.xs,
    minHeight: AREA_TACTIL_MINIMA + espaciado.xs,
    paddingVertical: espaciado.sm,
  } as const;
  const suMarca =
    marca === undefined ? null : (
      <View style={{ alignSelf: 'flex-start', ...(marcaDebajo ? { paddingTop: 2 } : {}) }}>
        <Insignia texto={marca} tinte="oliva" />
      </View>
    );
  const dentro = (
    <>
      <View style={{ width: ANCHO_DE_CUANDO * letra }}>
        <Texto nivel="nota" tono="secundario" maxFontSizeMultiplier={LETRA_MAXIMA}>
          {cuando}
        </Texto>
        {cuandoDebajo === null ? null : (
          <Texto nivel="pie" tono="tenue" maxFontSizeMultiplier={LETRA_MAXIMA}>
            {cuandoDebajo}
          </Texto>
        )}
      </View>
      <View
        style={{
          width: 4,
          alignSelf: 'stretch',
          borderRadius: radios.completo,
          backgroundColor: colores.tintes[tinte].vivo,
          opacity: deAntes ? 0.45 : 1,
        }}
      />
      <View style={{ flex: 1 }}>
        <Texto nivel={deAntes ? 'texto' : 'boton'} tono={deAntes ? 'secundario' : 'principal'}>
          {titulo}
        </Texto>
        {detalle === null ? null : (
          <Texto nivel="nota" tono="secundario">
            {detalle}
          </Texto>
        )}
        {avisos.map((aviso) => (
          <View key={aviso} style={{ flexDirection: 'row', gap: espaciado.xs + 2, paddingTop: 2 }}>
            <View style={{ paddingTop: 2 }}>
              <Icono nombre="aviso" color={colores.tintes.dorado.color} tamano={16} />
            </View>
            <Texto nivel="nota" style={{ flex: 1, color: colores.tintes.dorado.color }}>
              {aviso}
            </Texto>
          </View>
        ))}
        {marcaDebajo ? suMarca : null}
      </View>
      {marcaDebajo || suMarca === null ? null : <View>{suMarca}</View>}
    </>
  );
  const sePista = [marca, detalle, ...avisos]
    .filter((uno) => uno !== null && uno !== undefined)
    .join('. ');
  const enUnaFrase = [cuando, cuandoDebajo, titulo].filter((uno) => uno !== null).join(', ');
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      {alPulsar === undefined ? (
        <View accessible style={[disposicion, { flex: 1 }]}>
          {dentro}
        </View>
      ) : (
        <Pulsable
          onPress={alPulsar}
          accessibilityLabel={enUnaFrase}
          {...(sePista === '' ? {} : { accessibilityHint: sePista })}
          estilo={{ flex: 1 }}
          estiloInterior={disposicion}
        >
          {dentro}
        </Pulsable>
      )}
      {quitar === undefined ? null : (
        <Pulsable
          onPress={quitar.alPulsar}
          accessibilityLabel={quitar.nombre}
          estiloInterior={{
            width: AREA_TACTIL_MINIMA,
            minHeight: AREA_TACTIL_MINIMA,
            alignItems: 'flex-end',
            justifyContent: 'center',
          }}
        >
          <Icono nombre="cerrar" color={colores.textoTenue} tamano={18} />
        </Pulsable>
      )}
    </View>
  );
}

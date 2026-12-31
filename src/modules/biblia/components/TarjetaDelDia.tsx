// El versículo del día. Al tocar lo escrito se abre su capítulo; debajo se reflexiona sobre él,
// se guarda entre los favoritos o se comparte. No lleva rótulo: una cita se reconoce sola, y sin
// él deja sitio a lo que viene después.
//
// Lo que se haya escrito sobre él no se enseña aquí, solo que está: Inicio se tiene abierto con
// alguien al lado.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { CALLADO } from '@shared/components/dibujos/adornos';
import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { letraQueCabe } from '@shared/theme/anchoDeLetra';
import { esLetraGrande, medidaDe } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA, tipografia } from '@shared/theme/tokens';

import type { VersiculoDelDia } from '../hooks/useVersiculoDelDia';

/** Ni un pasaje largo ni una letra grande se quedan con toda la pantalla: tocándolo se abre. */
const RENGLONES = 4;
/** Uno largo va en una letra algo menor: así cabe entero y deja ver lo que tiene debajo. */
const LARGO = 100;
const LETRA = {
  corto: { fontSize: 18.5, lineHeight: 26 },
  largo: { fontSize: 16.5, lineHeight: 23 },
} as const;

/** Lo que se salen los botones, para que su dibujo quede a la altura del borde de lo escrito. */
const SOBRESALEN = 12;
const ICONO = 17;
/** Con menos, la acción se parte en dos renglones. */
const LETRA_MINIMA = 12;

/** Lo de dentro llega casi al borde: es una tarjeta baja, y la fila de abajo ya trae su aire. */
function Tarjeta({ children }: { readonly children: ReactNode }) {
  const { colores, espaciado } = useTema();
  return (
    <Superficie
      separacion="xs"
      estilo={{
        paddingTop: espaciado.md,
        paddingBottom: espaciado.xs,
        boxShadow: colores.sombraFlotante,
      }}
    >
      {children}
    </Superficie>
  );
}

/** Mientras se busca: el sitio de uno de tres renglones, que es lo corriente. */
export function SitioDelVersiculo() {
  const { colores, espaciado, radios } = useTema();
  return (
    <Tarjeta>
      <View {...CALLADO}>
        {(['92%', '86%', '58%'] as const).map((ancho) => (
          <View key={ancho} style={{ height: LETRA.corto.lineHeight, justifyContent: 'center' }}>
            <View
              style={{
                width: ancho,
                height: espaciado.sm + espaciado.xs,
                borderRadius: radios.sm,
                backgroundColor: colores.pista,
              }}
            />
          </View>
        ))}
        {/* La cita, y debajo lo que se puede hacer con él. */}
        <View
          style={{
            height: tipografia.escala.nota.alturaLinea + espaciado.xs * 2 + AREA_TACTIL_MINIMA,
          }}
        />
      </View>
    </Tarjeta>
  );
}

export interface PropsTarjetaDelDia {
  readonly versiculo: Pick<VersiculoDelDia, 'texto' | 'cita' | 'atribucion'>;
  /** Si ya está entre los favoritos. `null` si todavía no se sabe. */
  readonly guardado: boolean | null;
  /** Hoy ya se ha escrito sobre él: se ofrece verlo, y no volver a empezar. */
  readonly reflexionado?: boolean;
  readonly alPulsar: () => void;
  readonly alReflexionar: () => void;
  readonly alGuardar: () => void;
  readonly alCompartir: () => void;
}

export function TarjetaDelDia({
  versiculo: { texto, cita, atribucion },
  guardado,
  reflexionado = false,
  alPulsar,
  alReflexionar,
  alGuardar,
  alCompartir,
}: PropsTarjetaDelDia) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  const { width, height, fontScale } = useWindowDimensions();
  const accion = t(`biblia.delDia.${reflexionado ? 'reflexionado' : 'reflexionar'}`);
  // En un teléfono estrecho encoge un poco antes que partirse: dos renglones harían crecer la
  // tarjeta. Con la letra grande no, que sería quitársela a quien la pidió.
  const paraLaAccion =
    medidaDe(width, height).anchoDeContenido -
    espaciado.ml * 2 -
    AREA_TACTIL_MINIMA * 2 +
    SOBRESALEN -
    (reflexionado ? ICONO + espaciado.xs + 2 : 0);
  const letra = Math.min(
    tipografia.escala.etiqueta.tamano,
    letraQueCabe(accion, paraLaAccion) / Math.max(1, fontScale),
  );
  const enUna = !esLetraGrande(fontScale) && letra >= LETRA_MINIMA;
  const boton = (
    icono: NombreIcono,
    nombre: string,
    alPulsarlo: () => void,
    estado: { readonly selected?: boolean; readonly disabled?: boolean } = {},
  ) => (
    <Pulsable
      onPress={alPulsarlo}
      disabled={estado.disabled === true}
      accessibilityLabel={nombre}
      accessibilityState={estado}
      estiloInterior={{
        width: AREA_TACTIL_MINIMA,
        height: AREA_TACTIL_MINIMA,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icono nombre={icono} color={colores.acento} tamano={20} />
    </Pulsable>
  );
  return (
    <Tarjeta>
      <Pulsable
        onPress={alPulsar}
        accessibilityLabel={t('biblia.delDia.leido', { texto, cita })}
        estiloInterior={{ gap: espaciado.xs }}
      >
        <Texto
          nivel="lectura"
          serif
          numberOfLines={RENGLONES}
          style={LETRA[texto.length > LARGO ? 'largo' : 'corto']}
        >
          {texto}
        </Texto>
        <Texto nivel="nota" tono="secundario" numberOfLines={esLetraGrande(fontScale) ? 4 : 2}>
          {t('biblia.delDia.cita', { cita, traduccion: atribucion })}
        </Texto>
      </Pulsable>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          marginRight: -SOBRESALEN,
        }}
      >
        <View style={{ flex: 1, alignItems: 'flex-start' }}>
          <Pulsable
            onPress={alReflexionar}
            accessibilityLabel={accion}
            estiloInterior={{
              minHeight: AREA_TACTIL_MINIMA,
              flexDirection: 'row',
              alignItems: 'center',
              gap: espaciado.xs + 2,
            }}
          >
            {reflexionado ? <Icono nombre="hecho" color={colores.acento} tamano={ICONO} /> : null}
            <Texto
              nivel="etiqueta"
              style={{
                color: colores.acento,
                flexShrink: 1,
                ...(enUna ? { fontSize: letra } : {}),
              }}
            >
              {accion}
            </Texto>
          </Pulsable>
        </View>
        {boton(
          guardado === true ? 'guardadoLleno' : 'guardado',
          t(guardado === true ? 'biblia.guardar.quitar' : 'biblia.guardar.poner'),
          alGuardar,
          { selected: guardado === true, disabled: guardado === null },
        )}
        {boton('compartir', t('biblia.compartir.compartir'), alCompartir)}
      </View>
    </Tarjeta>
  );
}

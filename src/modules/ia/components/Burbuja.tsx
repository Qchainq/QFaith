// Lo que se ha dicho en una conversación: lo propio a la derecha y sobre azul.
//
// Quién habla lo dice el lado, y para quien no ve los lados, el propio texto al leerse.
import { useMemo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import { EscribirAAlguien } from '@modules/ayuda/components/EscribirAAlguien';
import { pasajesCitados } from '@modules/biblia/use-cases/pasajesCitados';
import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import {
  claveDeReferencia,
  referenciaLegible,
  type Referencia,
} from '@shared/services/contenido/referencia';
import { textoCorriente } from '@shared/services/ia/textoCorriente';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

export interface PropsBurbuja {
  readonly propia: boolean;
  readonly texto: string;
  /** Es una respuesta a alguien que puede estar en peligro. */
  readonly esCrisis: boolean;
  /** Algo que decir de ella, ya traducido. */
  readonly nota?: string;
  /** Abre en la Biblia un pasaje de los que nombra. */
  readonly alLeer?: ((pasaje: Referencia) => void) | undefined;
  /** Avisar de una respuesta que no está bien. */
  readonly alAvisar?: (() => void) | undefined;
}

export function Burbuja({ propia, texto, esCrisis, nota, alLeer, alAvisar }: PropsBurbuja) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  // Debajo de «llama a emergencias» solo se ofrece cómo hacerlo: nada que leer ni que seguir
  // hablando. Tampoco avisar: eso no lo ha escrito la IA.
  const delModelo = !propia && !esCrisis;
  const conPasajes = delModelo && alLeer !== undefined;
  // Las de antes se guardaron como llegaron. Lo que escribe la persona no se toca.
  const dicho = useMemo(() => (propia ? texto : textoCorriente(texto)), [propia, texto]);
  const pasajes = useMemo(
    () => (conPasajes ? pasajesCitados(t, dicho) : []),
    [conPasajes, t, dicho],
  );

  return (
    <Globo propia={propia}>
      <Texto
        accessibilityLabel={`${t(propia ? 'ia.tu' : 'ia.asistente')}. ${dicho}`}
        {...(propia ? { style: { color: colores.sobreRelleno } } : {})}
      >
        {dicho}
      </Texto>
      {esCrisis ? (
        <>
          <Texto nivel="nota" tono="secundario">
            {t('ia.avisoCrisis')}
          </Texto>
          <EscribirAAlguien estrecho />
        </>
      ) : null}
      {nota === undefined ? null : (
        <Texto nivel="nota" tono="secundario" accessibilityLiveRegion="polite">
          {nota}
        </Texto>
      )}
      {pasajes.map((pasaje) => {
        const etiqueta = t('ia.leerPasaje', { pasaje: referenciaLegible(t, pasaje) });
        const { fondo, color } = colores.tintes.azul;
        return (
          <Pulsable
            key={claveDeReferencia(pasaje)}
            onPress={() => alLeer?.(pasaje)}
            accessibilityLabel={etiqueta}
            estiloInterior={{
              minHeight: AREA_TACTIL_MINIMA,
              flexDirection: 'row',
              alignItems: 'center',
              gap: espaciado.sm + 2,
              paddingHorizontal: espaciado.md,
              borderRadius: AREA_TACTIL_MINIMA / 2,
              backgroundColor: fondo,
            }}
          >
            <Icono nombre="lectura" color={color} tamano={18} />
            <Texto nivel="etiqueta" style={{ color, flexShrink: 1 }}>
              {etiqueta}
            </Texto>
          </Pulsable>
        );
      })}
      {delModelo && alAvisar !== undefined ? (
        <Pulsable
          onPress={alAvisar}
          accessibilityLabel={t('ia.avisar.titulo')}
          // Está siempre y casi nunca hace falta: se ve, y no compite con lo que se lee.
          estilo={{ alignSelf: 'flex-start', marginVertical: -espaciado.sm }}
          estiloInterior={{ minHeight: AREA_TACTIL_MINIMA, justifyContent: 'center' }}
        >
          <Texto nivel="pie" tono="secundario">
            {t('ia.avisar.titulo')}
          </Texto>
        </Pulsable>
      ) : null}
    </Globo>
  );
}

/** Debajo de algo que se contesta y que puede tocar de cerca a quien pregunta. */
export function AyudaAlLado() {
  const { t } = useTranslation();
  return (
    <Globo propia={false}>
      <Texto>{t('ia.ayudaAlLado')}</Texto>
      <EscribirAAlguien estrecho />
    </Globo>
  );
}

/** Mientras llega la respuesta, en el sitio en que va a salir. */
export function Pensando() {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  return (
    <Globo propia={false}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.sm }}>
        <ActivityIndicator size="small" color={colores.acento} />
        <Texto nivel="nota" tono="secundario" accessibilityLiveRegion="polite">
          {t('ia.pensando')}
        </Texto>
      </View>
    </Globo>
  );
}

function Globo({ propia, children }: { readonly propia: boolean; readonly children: ReactNode }) {
  const { colores, espaciado, radios } = useTema();
  return (
    <View
      style={{
        alignSelf: propia ? 'flex-end' : 'flex-start',
        maxWidth: propia ? '88%' : '92%',
        gap: espaciado.sm + espaciado.xs,
        paddingHorizontal: espaciado.md + 2,
        paddingVertical: espaciado.md - 2,
        borderRadius: radios.lg,
        ...(propia
          ? { borderBottomRightRadius: 6, backgroundColor: colores.relleno }
          : {
              borderBottomLeftRadius: 6,
              backgroundColor: colores.fondoElevado,
              boxShadow: colores.sombraTarjeta,
            }),
      }}
    >
      {children}
    </View>
  );
}

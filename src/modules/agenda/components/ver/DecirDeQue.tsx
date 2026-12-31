// «¿De qué es?», una detrás de otra: se toca, y sale la siguiente.
//
// Lo que se toca se guarda en el momento: dejarlo a la mitad deja dicho lo que se dijo. Las
// cuatro respuestas están siempre en el mismo sitio, que se puede ir sin mirar.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Icono } from '@shared/components/Icono';
import { Pareja } from '@shared/components/Pareja';
import { Pulsable } from '@shared/components/Pulsable';
import { Texto } from '@shared/components/Texto';
import { AMBITOS, repeticionLegible, type Ambito } from '@shared/services/contenido/agenda';
import { esLetraGrande } from '@shared/theme/dimensiones';
import { useTema } from '@shared/theme/ProveedorTema';

import type { PorDecir } from '../../use-cases/ver/deQueEs';
import { useParaCuando } from '../aspecto';
import { ICONO_DE_AMBITO, TINTE_DE_AMBITO } from '../organizar/aspecto';

export interface PropsDecirDeQue {
  readonly porDecir: readonly PorDecir[];
  readonly hoy: string;
  /** Clave de i18n de la última que no se pudo guardar. */
  readonly fallo?: string | null;
  readonly alDecir: (ids: readonly string[], ambito: Ambito) => void;
  readonly alAcabar: () => void;
}

/** Va dentro de una hoja. */
export function DecirDeQue({ porDecir, hoy, fallo = null, alDecir, alAcabar }: PropsDecirDeQue) {
  const { t, i18n } = useTranslation();
  const tema = useTema();
  const paraCuando = useParaCuando(hoy);
  // Las que había al abrirla: al decirlas dejan de faltar, y la lista se correría bajo el dedo.
  const [cola] = useState(porDecir);
  const [cual, setCual] = useState(0);
  const [dichas, setDichas] = useState<ReadonlyMap<number, Ambito>>(new Map());
  const deUnaEnUna = esLetraGrande(useWindowDimensions().fontScale);

  const esta = cola[cual];
  if (esta === undefined) return null;
  const { apunte } = esta;
  const seguir = (): void => {
    if (cual + 1 < cola.length) setCual(cual + 1);
    else alAcabar();
  };
  const cuando =
    apunte.repeticion !== null && apunte.fecha !== null
      ? repeticionLegible(t, i18n.language, apunte.repeticion, apunte.fecha)
      : paraCuando({ dia: apunte.fecha ?? '', hora: apunte.hora });

  return (
    <View style={{ gap: tema.espaciado.md }}>
      <View style={{ gap: 2, alignItems: 'center', paddingHorizontal: tema.espaciado.sm }}>
        {cola.length === 1 ? null : (
          <Texto nivel="nota" tono="secundario">
            {t('agenda.ver.deQue.van', { cual: cual + 1, de: cola.length })}
          </Texto>
        )}
        <Texto
          nivel="subtitulo"
          numberOfLines={2}
          accessibilityLiveRegion="polite"
          style={{ textAlign: 'center' }}
        >
          {apunte.titulo}
        </Texto>
        <Texto nivel="nota" tono="secundario" style={{ textAlign: 'center' }}>
          {[t(`agenda.clases.${apunte.clase}`), cuando].filter((uno) => uno !== null).join(' · ')}
        </Texto>
      </View>
      {fallo === null ? null : <Aviso clase="error" texto={t(fallo)} />}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tema.espaciado.sm + 2 }}>
        {AMBITOS.map((ambito) => {
          const { fondo, color } = tema.colores.tintes[TINTE_DE_AMBITO[ambito]];
          const elegido = dichas.get(cual) === ambito;
          return (
            <Pulsable
              key={ambito}
              onPress={() => {
                setDichas(new Map(dichas).set(cual, ambito));
                alDecir(esta.ids, ambito);
                seguir();
              }}
              accessibilityLabel={t(`agenda.ambitos.${ambito}`)}
              accessibilityState={{ selected: elegido }}
              estilo={{ flexGrow: 1, flexBasis: deUnaEnUna ? '100%' : '45%' }}
              estiloInterior={{
                minHeight: 60,
                flexDirection: 'row',
                alignItems: 'center',
                gap: tema.espaciado.sm,
                paddingHorizontal: tema.espaciado.sm + tema.espaciado.xs,
                paddingVertical: tema.espaciado.sm,
                borderRadius: tema.radios.lg,
                backgroundColor: fondo,
                // Siempre ocupa lo mismo: al elegir no se mueve nada.
                borderWidth: 2,
                borderColor: elegido ? color : fondo,
              }}
            >
              <Icono nombre={ICONO_DE_AMBITO[ambito]} color={color} tamano={22} />
              <Texto nivel="boton" style={{ color, flexShrink: 1 }}>
                {t(`agenda.ambitos.${ambito}`)}
              </Texto>
            </Pulsable>
          );
        })}
      </View>
      <Pareja>
        <Boton
          variante="texto"
          etiqueta={t('agenda.ver.deQue.anterior')}
          deshabilitado={cual === 0}
          onPress={() => setCual(cual - 1)}
        />
        <Boton variante="texto" etiqueta={t('agenda.ver.deQue.saltar')} onPress={seguir} />
      </Pareja>
    </View>
  );
}

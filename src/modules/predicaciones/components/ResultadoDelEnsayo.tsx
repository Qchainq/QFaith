// Lo que duró cada parte junto a lo previsto. Dos números, y nada más: si es mucho o poco lo
// sabe quien va a hablar.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import type { Bloque, Ensayo } from '@shared/services/contenido/predicacion';
import { useTema } from '@shared/theme/ProveedorTema';

import { relojLegible } from '../models/cronometro';
import { compararEnsayo, enMinutos } from '../use-cases/duracion';
import { nombresDeLosBloques } from './aspectoDelBloque';
import { useMinutosDe } from './minutosDe';

export interface PropsResultadoDelEnsayo {
  readonly ensayo: Ensayo;
  /** Las de ahora: del ensayo de una que ya se quitó no se sabe ni el nombre. */
  readonly partes: readonly Bloque[];
  /** Lo que se quiere que dure, en segundos. */
  readonly previstos: number | null;
  /** Ya dicho: «Hoy, 18:30». */
  readonly cuando: string;
}

export function ResultadoDelEnsayo({ ensayo, partes, previstos, cuando }: PropsResultadoDelEnsayo) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const nombres = nombresDeLosBloques(t, partes);
  const filas = compararEnsayo(partes, ensayo);
  const minutosDe = useMinutosDe();
  const total = relojLegible(ensayo.segundos * 1000);
  return (
    <View style={{ gap: espaciado.md }}>
      <Superficie tinte="acento" separacion="xs">
        <View accessible style={{ alignItems: 'center' }}>
          <Texto nivel="nota" tono="secundario" style={{ textAlign: 'center' }}>
            {cuando}
          </Texto>
          <Texto nivel="portada" serif maxFontSizeMultiplier={1.2} style={{ textAlign: 'center' }}>
            {total}
          </Texto>
          {previstos === null ? null : (
            <Texto nivel="nota" tono="secundario" style={{ textAlign: 'center' }}>
              {t('predicaciones.ensayo.previsto', {
                tiempo: t('contenido.minutos', { count: enMinutos(previstos) }),
              })}
            </Texto>
          )}
        </View>
      </Superficie>
      {partes.length < 2 ? null : (
        <GrupoFilas>
          {filas.map(({ bloque, segundos }, cual) => (
            <View
              key={bloque.id}
              accessible
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: espaciado.md,
                paddingVertical: espaciado.sm + espaciado.xs,
              }}
            >
              <Texto style={{ flex: 1 }}>{nombres[cual]?.entero ?? ''}</Texto>
              <View style={{ alignItems: 'flex-end', maxWidth: '45%' }}>
                {segundos === null ? (
                  <Texto nivel="nota" tono="secundario" style={{ textAlign: 'right' }}>
                    {t('predicaciones.ensayo.sinPasar')}
                  </Texto>
                ) : (
                  <Texto
                    nivel="boton"
                    style={{ fontVariant: ['tabular-nums'], textAlign: 'right' }}
                  >
                    {relojLegible(segundos * 1000)}
                  </Texto>
                )}
                {minutosDe(bloque) === '' ? null : (
                  <Texto nivel="nota" tono="secundario" style={{ textAlign: 'right' }}>
                    {t('predicaciones.ensayo.previsto', { tiempo: minutosDe(bloque) })}
                  </Texto>
                )}
              </View>
            </View>
          ))}
        </GrupoFilas>
      )}
    </View>
  );
}

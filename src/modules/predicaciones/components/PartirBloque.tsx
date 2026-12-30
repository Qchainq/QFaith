// Cómo partir un bloque: por sus párrafos, por el cursor, o llevando lo que sigue a otra.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Fila } from '@shared/components/Fila';
import type { Bloque } from '@shared/services/contenido/predicacion';

import { porElCursor, porParrafos, type Trozo } from '../use-cases/partirBloque';
import { NotaDeLaHoja } from './HojasDelBosquejo';

export interface PropsPartirBloque {
  readonly bloque: Bloque;
  /** Por dónde se iba escribiendo, o `null` si no se ha tocado el texto. */
  readonly cursor: number | null;
  /** En cuántos puede quedar como mucho. */
  readonly caben: number;
  readonly alPartir: (trozos: readonly Trozo[]) => void;
  /** Este y los de debajo, a otra predicación. Del primero no: se irían todos. */
  readonly alLlevarAOtra?: (() => void) | undefined;
}

/** Con esto basta para saber por dónde se corta. */
const PARA_RECONOCERLO = 60;

export function PartirBloque({
  bloque,
  cursor,
  caben,
  alPartir,
  alLlevarAOtra,
}: PropsPartirBloque) {
  const { t } = useTranslation();
  const cabeOtro = caben > 1;
  const parrafos = cabeOtro ? porParrafos(bloque.texto) : [];
  const mitades = cabeOtro && cursor !== null ? porElCursor(bloque.texto, cursor) : null;
  const sinCortes = parrafos.length < 2 && mitades === null;
  return (
    <View>
      {sinCortes ? (
        <NotaDeLaHoja>
          {t(
            cabeOtro
              ? 'predicaciones.porBloques.partir.nada'
              : 'predicaciones.errores.muchosBloques',
          )}
        </NotaDeLaHoja>
      ) : null}
      {parrafos.length < 2 ? null : (
        <Fila
          icono="notas"
          tinte="azul"
          titulo={t('predicaciones.porBloques.partir.porParrafos')}
          detalle={t('predicaciones.porBloques.partir.quedan', {
            count: Math.min(parrafos.length, caben),
          })}
          alPulsar={() => alPartir(parrafos)}
        />
      )}
      {mitades === null ? null : (
        <Fila
          icono="partir"
          tinte="azul"
          titulo={t('predicaciones.porBloques.partir.porElCursor')}
          detalle={t('predicaciones.porBloques.partir.empieza', {
            texto: mitades[1].texto.slice(0, PARA_RECONOCERLO).replace(/\s+/g, ' ').trim(),
          })}
          alPulsar={() => alPartir(mitades)}
        />
      )}
      {alLlevarAOtra === undefined ? null : (
        <Fila
          icono="pasoA"
          tinte="azul"
          titulo={t('predicaciones.porBloques.partir.aOtra')}
          detalle={t('predicaciones.porBloques.partir.aOtraAyuda')}
          alPulsar={alLlevarAOtra}
        />
      )}
    </View>
  );
}

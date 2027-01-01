// Con quién va a ser la lectura que se propone, y si se comparte lo que uno va leyendo. Donde no hay
// iglesia, también cómo se quiere que la vean a una.
import { useTranslation } from 'react-i18next';

import { CampoTexto } from '@shared/components/CampoTexto';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Interruptor } from '@shared/components/Interruptor';
import { LARGO_DEL_NOMBRE } from '@shared/services/supabase/repositorioLecturaEnGrupo';

import { pideNombre, type SitioDeLectura } from '../models/loDelGrupo';

export interface PropsConQuienSeLee {
  readonly sitio: SitioDeLectura;
  readonly comparto: boolean;
  readonly alCompartir: (comparto: boolean) => void;
  /** El que se quiere enseñar. Solo se pregunta si no es de una iglesia. */
  readonly miNombre: string;
  readonly alNombrarme: (nombre: string) => void;
  /** Elegir a otras personas. Solo si hay con quién más. */
  readonly alCambiar?: (() => void) | undefined;
}

/** Cómo quiere que la vean quien propone una, o quien se une. */
export function CampoDeMiNombre({
  nombre,
  alEscribir,
}: {
  readonly nombre: string;
  readonly alEscribir: (nombre: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <CampoTexto
      etiqueta={t('planes.grupo.proponer.miNombre')}
      ayuda={t('planes.grupo.proponer.miNombreAyuda')}
      value={nombre}
      onChangeText={alEscribir}
      autoCapitalize="words"
      maxLength={LARGO_DEL_NOMBRE}
    />
  );
}

export function ConQuienSeLee({
  sitio,
  comparto,
  alCompartir,
  miNombre,
  alNombrarme,
  alCambiar,
}: PropsConQuienSeLee) {
  const { t } = useTranslation();
  const { alcance, nombre } = sitio;
  const entreNosotros = pideNombre(sitio);
  return (
    <>
      <GrupoFilas>
        <Fila
          icono={entreNosotros ? 'inicio' : 'iglesia'}
          tinte={entreNosotros ? 'azul' : 'oliva'}
          titulo={
            alcance === 'group'
              ? nombre
              : t(`planes.grupo.proponer.${entreNosotros ? 'juntos' : alcance}`)
          }
          detalle={t('planes.grupo.proponer.paraQuien')}
          {...(alCambiar === undefined ? {} : { alPulsar: alCambiar })}
        />
        <Interruptor
          icono="ver"
          tinte="dorado"
          etiqueta={t('planes.grupo.compartir.etiqueta')}
          explicacion={t('planes.grupo.compartir.explicacion')}
          valor={comparto}
          alCambiar={alCompartir}
        />
      </GrupoFilas>
      {entreNosotros ? <CampoDeMiNombre nombre={miNombre} alEscribir={alNombrarme} /> : null}
    </>
  );
}

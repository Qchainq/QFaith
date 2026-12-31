// Una lectura en grupo en una lista: qué se lee, con quién y por dónde va. En Planes y en el
// grupo de Iglesia.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Emblema } from '@shared/components/Emblema';
import { Icono } from '@shared/components/Icono';
import { TarjetaPulsable } from '@shared/components/TarjetaPulsable';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { useFrasesDelGrupo } from '../hooks/useFrasesDelGrupo';
import { dondeVaElGrupo } from '../models/grupo';
import type { LecturaDelGrupo } from '../models/loDelGrupo';

export interface PropsTarjetaDeLecturaEnGrupo {
  readonly lectura: LecturaDelGrupo;
  readonly hoy: string;
  /** Sin nombre del grupo cuando ya se está en él. */
  readonly sinGrupo?: boolean;
  readonly alAbrir: () => void;
}

export function TarjetaDeLecturaEnGrupo({
  lectura,
  hoy,
  sinGrupo = false,
  alAbrir,
}: PropsTarjetaDeLecturaEnGrupo) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  const frases = useFrasesDelGrupo(hoy);
  const { titulo, lecturas, participo, personas, cerrada, empieza } = lectura;
  const queLee = cerrada ? null : frases.enCorto(lecturas, dondeVaElGrupo(lectura, hoy));
  return (
    <TarjetaPulsable etiqueta={titulo} separacion="sm" relleno="md" alPulsar={alAbrir}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.md - 2 }}>
        <Emblema icono="iglesia" tinte="oliva" />
        <View style={{ flex: 1, gap: 1 }}>
          <Texto nivel="subtitulo" serif>
            {titulo}
          </Texto>
          <Texto nivel="nota" tono="secundario">
            {[
              ...(sinGrupo ? [] : [frases.conQuien(lectura)]),
              t('planes.grupo.personas', { count: personas }),
            ].join(' · ')}
          </Texto>
        </View>
        <Icono nombre="seguir" color={colores.textoTenue} tamano={20} />
      </View>
      <Texto style={{ color: colores.tintes.oliva.color }} nivel="boton">
        {participo ? (queLee ?? t('planes.grupo.final.titulo')) : frases.cuandoEmpieza(empieza)}
      </Texto>
      {participo ? null : (
        <Texto nivel="etiqueta" tono="acento">
          {t('planes.grupo.enIglesia.ver')}
        </Texto>
      )}
    </TarjetaPulsable>
  );
}

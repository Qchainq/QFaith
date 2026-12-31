// Qué lee hoy el grupo, y por dónde va quien mira. Es lo primero que se ve al entrar.
//
// De quien va por otra se dice por cuál, y nada más: ni cuántas le faltan ni «vas atrasado».
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Pareja } from '@shared/components/Pareja';
import { Superficie } from '@shared/components/Superficie';
import { TarjetaConPaisaje } from '@shared/components/TarjetaConPaisaje';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { useFrasesDelGrupo } from '../hooks/useFrasesDelGrupo';
import { voyConElGrupo, type DondeVaElGrupo } from '../models/grupo';
import type { LoQueSeLee } from '../use-cases/guiaDelGrupo';

/** Por dónde va quien mira. */
export interface MiSitio {
  /** La que le toca. `null` si ya ha terminado. */
  readonly actual: number | null;
  readonly leidas: ReadonlySet<number>;
}

export interface PropsHoyDelGrupo {
  readonly leen: LoQueSeLee;
  readonly donde: DondeVaElGrupo;
  readonly hoy: string;
  /** Las que ha leído quien mira. */
  readonly leidas: ReadonlySet<number>;
  readonly alAbrir: (numero: number) => void;
}

/** La lectura del grupo, en grande. Cuando ya ha terminado no hay ninguna. */
export function HoyDelGrupo({ leen, donde, hoy, leidas, alAbrir }: PropsHoyDelGrupo) {
  const { t } = useTranslation();
  const frases = useFrasesDelGrupo(hoy);
  const grande = frases.enGrande(leen, donde);
  if (grande === null) return null;
  return (
    <>
      {grande.descanso === null ? null : (
        <Aviso tinte="oliva" icono="ocaso" texto={grande.descanso} />
      )}
      <TarjetaConPaisaje
        accion={grande.cuando}
        titulo={grande.lectura}
        detalle={leidas.has(grande.numero) ? t('planes.grupo.hoy.leida') : grande.dura}
        alPulsar={() => alAbrir(grande.numero)}
      />
    </>
  );
}

export interface PropsMiSitioEnElGrupo {
  readonly leen: LoQueSeLee;
  readonly donde: DondeVaElGrupo;
  readonly mio: MiSitio;
  readonly hoy: string;
  /** Ya se ha dicho que se sigue a otro ritmo: no se pregunta otra vez. */
  readonly aMiRitmo?: boolean;
  readonly trabajando: boolean;
  readonly alIrConElGrupo: (numero: number) => void;
  readonly alSeguirAMiRitmo: () => void;
  /** La que le toca a quien mira. Sin ella no se ofrece: ya se está en ella. */
  readonly alLeer?: ((numero: number) => void) | undefined;
}

/**
 * Solo si se va por otra: por cuál, y elegir.
 *
 * Se pregunta una vez. A quien sigue a su ritmo le queda su lectura a mano y cómo volver con el
 * grupo; el mismo recuadro cada día sería recordarle que va por otro sitio.
 */
export function MiSitioEnElGrupo({
  leen,
  donde,
  mio,
  hoy,
  aMiRitmo = false,
  trabajando,
  alIrConElGrupo,
  alSeguirAMiRitmo,
  alLeer,
}: PropsMiSitioEnElGrupo) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const frases = useFrasesDelGrupo(hoy);
  const { actual } = mio;
  // Antes de empezar no hay dónde ir, y quien ya ha acabado no va por ninguna.
  if (donde.clase === 'terminado' || donde.clase === 'porEmpezar' || actual === null) return null;
  if (voyConElGrupo(donde, mio)) return null;
  const vas = t('planes.grupo.miSitio.vas', { lectura: frases.enFrase(leen, actual) });
  if (aMiRitmo) {
    return (
      <View style={{ gap: espaciado.xs }}>
        <GrupoFilas>
          <Fila
            icono="lectura"
            tinte="oliva"
            titulo={vas}
            detalle={t('planes.grupo.miSitio.aTuRitmo')}
            {...(alLeer === undefined ? {} : { alPulsar: () => alLeer(actual) })}
          />
        </GrupoFilas>
        <Boton
          variante="texto"
          compacto
          etiqueta={t('planes.grupo.miSitio.conElGrupo')}
          deshabilitado={trabajando}
          onPress={() => alIrConElGrupo(donde.numero)}
        />
      </View>
    );
  }
  return (
    <Superficie separacion="md">
      <View style={{ gap: espaciado.xs }}>
        <Texto nivel="boton">{vas}</Texto>
        <Texto nivel="nota" tono="secundario">
          {t('planes.grupo.miSitio.nota')}
        </Texto>
      </View>
      <Pareja>
        <Boton
          compacto
          etiqueta={t('planes.grupo.miSitio.conElGrupo')}
          cargando={trabajando}
          onPress={() => alIrConElGrupo(donde.numero)}
        />
        <Boton
          compacto
          variante="secundario"
          etiqueta={t('planes.grupo.miSitio.aMiRitmo')}
          deshabilitado={trabajando}
          onPress={alSeguirAMiRitmo}
        />
      </Pareja>
    </Superficie>
  );
}

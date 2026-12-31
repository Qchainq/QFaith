// Qué lee hoy el grupo, y por dónde va quien mira. Es lo primero que se ve al entrar.
//
// De quien va por otra se dice por cuál, y nada más: ni cuántas le faltan ni «vas atrasado».
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Pareja } from '@shared/components/Pareja';
import { Superficie } from '@shared/components/Superficie';
import { TarjetaConPaisaje } from '@shared/components/TarjetaConPaisaje';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { useFrasesDelGrupo } from '../hooks/useFrasesDelGrupo';
import { voyConElGrupo, type DondeVaElGrupo } from '../models/grupo';
import { textoDeLectura } from '../models/lectura';

/** Por dónde va quien mira. */
export interface MiSitio {
  /** La que le toca. `null` si ya ha terminado. */
  readonly actual: number | null;
  readonly leidas: ReadonlySet<number>;
}

export interface PropsHoyDelGrupo {
  readonly lecturas: readonly string[];
  readonly donde: DondeVaElGrupo;
  readonly hoy: string;
  /** Las que ha leído quien mira. */
  readonly leidas: ReadonlySet<number>;
  readonly alAbrir: (numero: number) => void;
}

/** La lectura del grupo, en grande. Cuando ya ha terminado no hay ninguna. */
export function HoyDelGrupo({ lecturas, donde, hoy, leidas, alAbrir }: PropsHoyDelGrupo) {
  const { t } = useTranslation();
  const frases = useFrasesDelGrupo(hoy);
  const grande = frases.enGrande(lecturas, donde);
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
  readonly lecturas: readonly string[];
  readonly donde: DondeVaElGrupo;
  readonly mio: MiSitio;
  readonly trabajando: boolean;
  readonly alIrConElGrupo: (numero: number) => void;
  /** Sigue por la suya. Sin decirlo no se ofrece: ya se está en ella. */
  readonly alSeguir?: ((numero: number) => void) | undefined;
}

/** Solo si se va por otra: por cuál, y elegir. */
export function MiSitioEnElGrupo({
  lecturas,
  donde,
  mio,
  trabajando,
  alIrConElGrupo,
  alSeguir,
}: PropsMiSitioEnElGrupo) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { actual } = mio;
  // Antes de empezar no hay dónde ir, y quien ya ha acabado no va por ninguna.
  if (donde.clase === 'terminado' || donde.clase === 'porEmpezar' || actual === null) return null;
  if (voyConElGrupo(donde, mio)) return null;
  const ir = (
    <Boton
      compacto={alSeguir !== undefined}
      variante={alSeguir === undefined ? 'secundario' : 'primario'}
      etiqueta={t('planes.grupo.miSitio.conElGrupo')}
      cargando={trabajando}
      onPress={() => alIrConElGrupo(donde.numero)}
    />
  );
  return (
    <Superficie separacion="md">
      <View style={{ gap: espaciado.xs }}>
        <Texto nivel="boton">
          {t('planes.grupo.miSitio.vas', {
            lectura: textoDeLectura(t, lecturas[actual - 1] ?? ''),
          })}
        </Texto>
        <Texto nivel="nota" tono="secundario">
          {t('planes.grupo.miSitio.nota')}
        </Texto>
      </View>
      {alSeguir === undefined ? (
        ir
      ) : (
        <Pareja>
          {ir}
          <Boton
            compacto
            variante="secundario"
            etiqueta={t('planes.grupo.miSitio.aMiRitmo')}
            deshabilitado={trabajando}
            onPress={() => alSeguir(actual)}
          />
        </Pareja>
      )}
    </Superficie>
  );
}

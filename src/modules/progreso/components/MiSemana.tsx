// «Mi semana»: los últimos siete días contados como una historia y no como una cuenta.
//
// Lo que se cultiva, lo que se ha vivido, lo que se ha aprendido, lo que va a más y un paso para
// seguir. Lo que no hay no sale: ni un cero, ni lo que ha ido a menos (invariante 12).
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { MetaEnLinea } from '@modules/metas/components/MetaEnLinea';
import type { MetaContada } from '@modules/metas/use-cases/avance';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Seccion } from '@shared/components/Seccion';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import type { CuentaConNombre } from '../hooks/useLoHecho';
import type { LoDeMiSemana } from '../hooks/useMiSemana';
import { diasDelPeriodo, type CosaHecha } from '../models/progreso';
import { fraseDeLoVivido } from '../use-cases/historiaDeLaSemana';
import type { CosaQueCrece, LoQueCrece } from '../use-cases/loQueCrece';
import { ArcoDeDias } from './ArcoDeDias';
import { ASPECTO } from './aspecto';
import { ElSiguientePaso, type AccionesDelPaso } from './ElSiguientePaso';
import { LoAprendido, type PropsLoAprendido } from './LoAprendido';
import { LoHecho } from './LoHecho';

export interface AccionesDeMiSemana
  extends AccionesDelPaso, Pick<PropsLoAprendido, 'alReflexionar' | 'alAbrirEntrada'> {
  /** Todas. */
  readonly alVerMetas: () => void;
  /** Al módulo donde vive cada cosa hecha. */
  readonly alAbrir: (que: CosaHecha) => void;
}

export interface PropsMiSemana extends AccionesDeMiSemana, LoDeMiSemana {
  readonly cuentas: readonly CuentaConNombre[];
  readonly dias: ReadonlySet<string>;
  readonly hoy: string;
}

export function MiSemana({
  cuentas,
  dias,
  hoy,
  cultivas,
  vivido,
  deLaSemana,
  dePasajes,
  crece,
  paso,
  alVerMetas,
  alAbrir,
  alReflexionar,
  alAbrirEntrada,
  ...delPaso
}: PropsMiSemana) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const frase = fraseDeLoVivido(t, i18n.language, vivido);
  return (
    // Cada parte es una cosa distinta: más aire entre ellas que dentro.
    <View style={{ gap: espaciado.lg }}>
      {cuentas.length === 0 ? (
        <EstadoVacio
          loTuyo
          icono="progreso"
          tinte="oliva"
          mensaje={t('progreso.vacioEnEstosDias')}
        />
      ) : (
        <View style={{ gap: espaciado.md }}>
          <ArcoDeDias dias={diasDelPeriodo('semana', hoy)} conAlgo={dias} />
          {frase === null ? null : (
            <Texto nivel="lectura" serif style={{ textAlign: 'center', fontSize: 18 }}>
              {frase}
            </Texto>
          )}
        </View>
      )}
      <LoQueCultivas
        metas={cultivas}
        alAbrir={delPaso.alAbrirMeta}
        alVerTodas={alVerMetas}
        alPonerUna={delPaso.alPonerMeta}
      />
      {cuentas.length === 0 ? null : (
        <Seccion titulo={t('semana.vivido.titulo')}>
          <LoHecho cuentas={cuentas} hoy={hoy} alAbrir={alAbrir} />
        </Seccion>
      )}
      <LoAprendido
        deLaSemana={deLaSemana}
        dePasajes={dePasajes}
        hoy={hoy}
        alReflexionar={alReflexionar}
        alAbrirEntrada={alAbrirEntrada}
      />
      <LoQueVaCreciendo crece={crece} />
      <ElSiguientePaso paso={paso} {...delPaso} />
    </View>
  );
}

function LoQueCultivas({
  metas,
  alAbrir,
  alVerTodas,
  alPonerUna,
}: {
  /** `null` si no se han podido leer. */
  readonly metas: readonly MetaContada[] | null;
  readonly alAbrir: (id: string) => void;
  readonly alVerTodas: () => void;
  readonly alPonerUna: () => void;
}) {
  const { t } = useTranslation();
  if (metas === null) return null;
  return (
    <Seccion
      titulo={t('semana.cultivas.titulo')}
      accion={{
        etiqueta: t('metas.verTodas'),
        nombre: t('metas.titulo'),
        alPulsar: alVerTodas,
      }}
    >
      <GrupoFilas>
        {metas.length === 0 ? (
          <Fila
            icono="metas"
            tinte="oliva"
            titulo={t('metas.invita.titulo')}
            detalle={t('metas.ponerUna.detalle')}
            alPulsar={alPonerUna}
          />
        ) : (
          metas.map((contada) => (
            <MetaEnLinea
              key={contada.meta.id}
              contada={contada}
              alAbrir={() => alAbrir(contada.meta.id)}
            />
          ))
        )}
      </GrupoFilas>
    </Seccion>
  );
}

const COMO: Readonly<Record<CosaQueCrece, CosaHecha>> = {
  lectura: 'capitulos',
  habitos: 'habitos',
  personas: 'encuentros',
  diario: 'diario',
};

/** Sin nada que vaya a más, no se dice: que falte la sección no es una mala nota. */
function LoQueVaCreciendo({ crece }: { readonly crece: readonly LoQueCrece[] }) {
  const { t } = useTranslation();
  if (crece.length === 0) return null;
  return (
    <Seccion titulo={t('semana.crece.titulo')}>
      <GrupoFilas>
        {crece.map(({ que, como, dias, antes }) => (
          <Fila
            key={que}
            {...ASPECTO[COMO[que]]}
            titulo={t(`semana.crece.${como}.${que}`)}
            detalle={
              como === 'vuelve'
                ? t('semana.crece.detalle.vuelve')
                : t(`semana.crece.detalle.${como}`, { count: dias, antes })
            }
          />
        ))}
      </GrupoFilas>
    </Seccion>
  );
}

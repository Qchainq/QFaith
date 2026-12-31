// Tus metas: las que están en marcha, las que se han dejado por ahora y las cumplidas.
//
// Sin ninguna se ve qué es y por dónde empezar, y no una pantalla vacía.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { AvisoPorTraer } from '@shared/components/AvisoPorTraer';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { ErrorDePantalla } from '@shared/components/ErrorDePantalla';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import type { Sitio } from '@shared/components/sitio';
import { Texto } from '@shared/components/Texto';
import type { CargaFallida } from '@shared/errores/fallos';
import { useTema } from '@shared/theme/ProveedorTema';

import { ASPECTO_DE_META } from '../components/aspecto';
import { SugerenciasDeMeta } from '../components/SugerenciasDeMeta';
import { TarjetaDeMeta } from '../components/TarjetaDeMeta';
import type { MisMetas } from '../hooks/useMetas';
import type { ClaseDeMeta } from '../models/meta';
import type { MetaContada } from '../use-cases/avance';
import { frasesDeMeta } from '../use-cases/frases';

export interface PropsPantallaMetas {
  /** `null` mientras no se sabe. */
  readonly metas: MisMetas | null;
  readonly hoy: string;
  readonly sinCargar?: CargaFallida | null;
  /** Clave de i18n de lo último que se tocó, si no salió. */
  readonly fallo?: string | null;
  /** Se ha llegado a una que ya no está. */
  readonly yaNoEsta?: boolean;
  /** Dónde se estaba en la lista, para volver a ese punto. */
  readonly sitio?: Sitio;
  /** Con qué se empieza, o `null` para elegirlo dentro. */
  readonly alPoner: (clase: ClaseDeMeta | null) => void;
  readonly alAbrir: (id: string) => void;
  /** Pone lo de hoy, o lo quita. */
  readonly alMarcarHoy: (contada: MetaContada) => void;
  /** En las que cuentan cada vez, una más. */
  readonly alSumar: (contada: MetaContada) => void;
  /** Solo si la lista se ve en vez de otra cosa. Sin él, se vuelve a la pantalla de antes. */
  readonly alVolver?: () => void;
}

/** Las demás se piden: con los años, pueden ser muchas. */
const CUMPLIDAS_A_LA_VISTA = 5;

export function PantallaMetas({
  metas,
  hoy,
  sinCargar = null,
  fallo = null,
  yaNoEsta = false,
  sitio,
  alPoner,
  alAbrir,
  alMarcarHoy,
  alSumar,
  alVolver,
}: PropsPantallaMetas) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const [todas, setTodas] = useState(false);
  const comun = {
    titulo: t('metas.titulo'),
    descripcion: t('metas.lista.descripcion'),
    conCandado: true,
    ...(alVolver === undefined ? {} : { alVolver }),
  };

  if (sinCargar !== null && metas === null) {
    return (
      <PantallaBase {...comun}>
        <ErrorDePantalla mensaje={t(sinCargar.error)} alReintentar={sinCargar.alReintentar} />
      </PantallaBase>
    );
  }
  if (metas === null)
    return <PantallaBase {...comun} mensajeCargando={t('metas.lista.cargando')} />;

  const { enMarcha, enPausa, cumplidas, ilegibles, cabeOtra, vacia } = metas;
  const aLaVista = todas ? cumplidas : cumplidas.slice(0, CUMPLIDAS_A_LA_VISTA);
  return (
    <PantallaBase {...comun} fallo={fallo}>
      <Desplazable separacion="ml" sitio={sitio}>
        {yaNoEsta ? <Aviso texto={t('metas.lista.yaNoEsta')} /> : null}
        {ilegibles === 0 ? null : (
          <Aviso texto={t('metas.lista.ilegibles', { count: ilegibles })} />
        )}
        {vacia ? <AvisoPorTraer /> : null}
        {enMarcha.map((contada, puesto) => (
          <TarjetaDeMeta
            key={contada.meta.id}
            contada={contada}
            hoy={hoy}
            puesto={puesto}
            alAbrir={() => alAbrir(contada.meta.id)}
            alMarcarHoy={() => alMarcarHoy(contada)}
            alSumar={() => alSumar(contada)}
          />
        ))}
        {enMarcha.length === 0 ? (
          <View style={{ gap: espaciado.md }}>
            <View style={{ gap: espaciado.sm }}>
              <Texto nivel="tituloSecundario" serif accessibilityRole="header">
                {t('metas.invita.titulo')}
              </Texto>
              <Texto tono="secundario">
                {t(vacia ? 'metas.lista.queEs' : 'metas.lista.ningunaEnMarcha')}
              </Texto>
            </View>
            <SugerenciasDeMeta alElegir={alPoner} />
          </View>
        ) : cabeOtra ? (
          <Boton
            variante="secundario"
            icono="anadir"
            etiqueta={t('metas.otra')}
            onPress={() => alPoner(null)}
          />
        ) : (
          <NotaPrivada icono="metas" texto={t('metas.lista.yaHayCinco')} />
        )}
        <GrupoDeMetas titulo={t('metas.lista.enPausa')} metas={enPausa} alAbrir={alAbrir} />
        <GrupoDeMetas titulo={t('metas.lista.cumplidas')} metas={aLaVista} alAbrir={alAbrir} />
        {aLaVista.length === cumplidas.length ? null : (
          <Boton
            variante="texto"
            etiqueta={t('metas.lista.verCumplidas')}
            onPress={() => setTodas(true)}
          />
        )}
      </Desplazable>
    </PantallaBase>
  );
}

/** Las que no piden nada ahora: una línea cada una. */
function GrupoDeMetas({
  titulo,
  metas,
  alAbrir,
}: {
  readonly titulo: string;
  readonly metas: readonly MetaContada[];
  readonly alAbrir: (id: string) => void;
}) {
  const { t, i18n } = useTranslation();
  if (metas.length === 0) return null;
  return (
    <Seccion titulo={titulo}>
      <GrupoFilas>
        {metas.map((contada) => {
          const { icono, tono } = ASPECTO_DE_META[contada.meta.clase];
          const { entera, cuando } = frasesDeMeta(t, i18n.language, contada);
          return (
            <Fila
              key={contada.meta.id}
              icono={icono}
              tinte={contada.estado === 'cumplida' ? 'dorado' : tono}
              titulo={entera}
              {...(cuando === null ? {} : { detalle: cuando })}
              alPulsar={() => alAbrir(contada.meta.id)}
            />
          );
        })}
      </GrupoFilas>
    </Seccion>
  );
}

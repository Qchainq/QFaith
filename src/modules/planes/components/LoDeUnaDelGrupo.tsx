// Lo que se vive alrededor de una lectura del grupo: quién la ha leído, el ánimo y lo que se
// lleva cada cual. Igual para la de hoy que para cualquiera de las de antes.
import { useTranslation } from 'react-i18next';

import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Cargando } from '@shared/components/Cargando';
import { Seccion } from '@shared/components/Seccion';
import type { Animo } from '@shared/services/supabase/repositorioLecturaEnGrupo';

import type { LoDelServidor } from '@modules/sincronizacion/hooks/useLoDelServidor';
import type { LoDeUnaLectura, Pensamiento } from '../models/loDelGrupo';
import { LoQueSeLlevan } from './LoQueSeLlevan';
import { ElegirAnimo, QuienLaHaLeido } from './QuienLaHaLeido';

export interface PropsLoDeUnaDelGrupo {
  readonly lo: LoDelServidor<LoDeUnaLectura>;
  readonly esLaDeHoy: boolean;
  /** Cuál es, ya escrita, si no se ve por ningún otro lado. */
  readonly cual?: string | undefined;
  readonly hoy: string;
  /** Solo si la he leído y lo comparto: es parte de lo que ve el grupo. */
  readonly animo: {
    readonly elegido: Animo | null;
    readonly alElegir: (a: Animo | null) => void;
  } | null;
  readonly trabajando: boolean;
  readonly sePuedeEscribir: boolean;
  /** Todavía no: el grupo tardará en llegar a esta. */
  readonly aunNo?: boolean;
  /** En una terminada, un hueco vacío ya no espera a nadie: no se enseña. */
  readonly sinHuecos?: boolean;
  /** Lo que se acaba de hacer con lo que alguien escribió, ya traducido. */
  readonly hecho: string | null;
  readonly alEscribir: () => void;
  readonly alAbrirOpciones: (pensamiento: Pensamiento) => void;
}

export function LoDeUnaDelGrupo({
  lo,
  esLaDeHoy,
  cual,
  hoy,
  animo,
  trabajando,
  sePuedeEscribir,
  aunNo = false,
  sinHuecos = false,
  hecho,
  alEscribir,
  alAbrirOpciones,
}: PropsLoDeUnaDelGrupo) {
  const { t } = useTranslation();
  const { datos } = lo;
  if (lo.cargando) return <Cargando mensaje={t('comun.cargando')} />;
  const callan = sinHuecos && datos !== undefined;
  const sobraQuien = callan && datos.hanLeido.length === 0;
  const sobraLoQueSeLlevan = callan && datos.pensamientos.length === 0 && hecho === null;
  return (
    <>
      {sobraQuien ? null : (
        <Seccion
          titulo={
            cual === undefined
              ? t('planes.grupo.quienes.titulo')
              : t('planes.grupo.quienes.deOtra', { lectura: cual })
          }
        >
          {datos === undefined ? (
            <AvisoDeCarga carga={lo.sinCargar} />
          ) : (
            <QuienLaHaLeido personas={datos.hanLeido} esLaDeHoy={esLaDeHoy} hoy={hoy} />
          )}
          {animo === null ? null : <ElegirAnimo {...animo} trabajando={trabajando} />}
        </Seccion>
      )}
      {sobraLoQueSeLlevan ? null : (
        <LoQueSeLlevan
          pensamientos={datos?.pensamientos ?? []}
          ilegibles={datos?.ilegibles ?? 0}
          sePuedeEscribir={sePuedeEscribir}
          aunNo={aunNo}
          hecho={hecho}
          alEscribir={alEscribir}
          alAbrirOpciones={alAbrirOpciones}
        />
      )}
    </>
  );
}

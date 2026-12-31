// De dónde sale lo que se enseña después de responder: el versículo y si está entre los
// favoritos de la Biblia, por qué parte se iba y cómo se está al terminar.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useLosAcompanamientos } from '@modules/acompanamiento/hooks/useRegistros';
import { useGuardarElDelDia } from '@modules/biblia/hooks/useGuardarElDelDia';
import { usePasaje, type Pasaje } from '@modules/biblia/hooks/usePasaje';
import { falloDeLoUltimo, useIntento } from '@shared/errores/fallos';
import { useVolver } from '@shared/navigation/volver';
import { compartirTexto } from '@shared/services/compartir/texto';
import type { Referencia } from '@shared/services/contenido/referencia';
import { hayCrisis } from '@shared/services/ia/deteccionCrisis';

import { usePorDondeSeVa } from '../hooks/usePorDondeSeVa';
import { useAnotarDespues } from '../hooks/usePulso';
import { acompanamientoDe, type Despues, type Pulso } from '../models/pulso';
import type { DondeSeVa } from '../models/recorrido';
import { PantallaRecorrido, type HaciaFuera } from './PantallaRecorrido';

export interface PropsRecorridoContenedor extends HaciaFuera {
  readonly pulso: Pulso;
  /** El día, si no es hoy. */
  readonly otroDia: string | null;
  readonly alCambiar: () => void;
  readonly alContar: () => void;
  /** Ya no se está solo mirando lo que se respondió: se está en ello. */
  readonly alAndar: () => void;
  /** Se ha acabado. Sin decirlo, a la pantalla de antes. */
  readonly alTerminar?: (() => void) | undefined;
}

/** Se monta con lo que se respondió de clave: con otra respuesta se empieza de nuevo. */
export function RecorridoContenedor({
  pulso,
  otroDia,
  alCambiar,
  alContar,
  alAndar,
  alTerminar,
  alAbrirMiProceso,
  ...haciaFuera
}: PropsRecorridoContenedor) {
  const { t } = useTranslation();
  const { memorizar } = acompanamientoDe(pulso.estado);
  const [donde, setDonde] = usePorDondeSeVa(pulso);
  const versiculo = usePasaje(memorizar);
  const favorito = useGuardarElDelDia(conSusVersiculos(versiculo, memorizar));
  const volver = useVolver();

  // Se mira aquí cada vez, y no queda en ningún sitio: ni se guarda ni sale del teléfono.
  const necesitaAyuda = useMemo(() => hayCrisis(pulso.nota), [pulso.nota]);

  // Ofrecérselo a quien nadie acompaña le llevaría, cuando más pesa, a donde no hay nadie.
  const { mios } = useLosAcompanamientos();
  const leAcompanan = mios.some(({ fin }) => fin === null);

  // Lo que se acaba de decir, sin esperar a que se guarde: lo que se ofrece depende de ello, y
  // que no se haya podido guardar no es razón para quitárselo de delante.
  const [dicho, setDicho] = useState<Despues | null>(null);
  const anotar = useAnotarDespues(pulso.fecha);
  const compartir = useIntento();

  const alIr = (otro: DondeSeVa): void => {
    alAndar();
    favorito.olvidarFallo();
    if (anotar.isError) anotar.reset();
    setDonde(otro);
  };

  return (
    <PantallaRecorrido
      {...haciaFuera}
      alAbrirMiProceso={leAcompanan ? alAbrirMiProceso : undefined}
      estado={pulso.estado}
      otroDia={otroDia}
      donde={donde}
      alIr={alIr}
      versiculo={versiculo}
      guardado={favorito.guardado}
      alGuardarVersiculo={favorito.alternar}
      alCompartirVersiculo={() => {
        if (!versiculo) return;
        const { texto, cita, atribucion } = versiculo;
        void compartir.intentar(
          () =>
            compartirTexto(
              t('biblia.compartir.versiculo', { texto, cita, traduccion: atribucion }),
            ),
          'biblia.compartir.fallo',
        );
      }}
      despues={dicho ?? pulso.despues}
      alDecirDespues={(despues) => {
        setDicho(despues);
        anotar.mutate(despues);
      }}
      necesitaAyuda={necesitaAyuda}
      fallo={falloDeLoUltimo([anotar, 'errores.guardar']) ?? compartir.error ?? favorito.fallo}
      alCambiar={alCambiar}
      alContar={pulso.ilegible ? undefined : alContar}
      alCerrar={volver}
      alTerminar={alTerminar ?? volver}
    />
  );
}

/** Los favoritos de la Biblia se guardan versículo a versículo. */
function conSusVersiculos(
  pasaje: Pasaje | null | undefined,
  { versiculoInicio, versiculoFin }: Referencia,
) {
  if (pasaje === null || pasaje === undefined || versiculoInicio === null) return null;
  return { ...pasaje, versiculo: versiculoInicio, hasta: versiculoFin ?? versiculoInicio };
}

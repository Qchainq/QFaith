// Dar por terminado un camino, o corregir lo que se dijo al terminarlo.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';

import { EscribirCierre } from '../../components/EscribirCierre';
import { useHacerConRegistros, useRepositorioRegistros } from '../../hooks/useRegistros';
import { useRepasarLoQueLeLlega } from '../../hooks/useRepasarLoQueLeLlega';
import { claveDeAcompanar } from '../../models/claves';
import { esquemaFormularioCierre } from '../../models/formularios';
import { TIPO_ACOMPANAMIENTO } from '../../repositories/repositorioRegistros';
import { comoQueda, veElFinal } from '../../use-cases/enElCamino';
import { cerrarProceso } from '../../use-cases/procesos';
import type { LoDeUnaPersona } from '../../use-cases/reunir';
import type { PropsVista } from '../vista';
import { ConLoSuyo, SinProceso, YaNoEsta } from './ConSuProceso';

interface PropsVistaCierre extends PropsVista {
  /** El que ya terminó. Sin él, el que está en marcha. */
  readonly id?: string | undefined;
}

export function VistaCierre({ id, ...props }: PropsVistaCierre) {
  const { t } = useTranslation();
  const titulo = t('acompanamiento.proceso.cierre.titulo');
  return (
    <ConLoSuyo {...props} titulo={titulo}>
      {(lo) => <SuCierre {...props} titulo={titulo} id={id ?? lo.proceso?.id ?? null} lo={lo} />}
    </ConLoSuyo>
  );
}

function SuCierre({
  id,
  lo,
  titulo,
  ...props
}: PropsVista & {
  readonly id: string | null;
  readonly lo: LoDeUnaPersona;
  readonly titulo: string;
}) {
  const { persona, hoy, alTocar, alVolver } = props;
  const repositorio = useRepositorioRegistros();
  const { hacer } = useHacerConRegistros();
  const repasar = useRepasarLoQueLeLlega();
  // El de cuando se abrió: al guardar ya no hay ninguno en marcha.
  const [cual] = useState(id);
  if (cual === null) return <SinProceso {...props} titulo={titulo} />;

  const buscar = async () => {
    const guardado = await repositorio.obtener(cual);
    return guardado?.clase === 'proceso' ? guardado : null;
  };
  const noEsta = <YaNoEsta titulo={titulo} alVolver={alVolver} />;

  return (
    <FormularioAbierto
      tipo={TIPO_ACOMPANAMIENTO}
      clave={claveDeAcompanar({ que: 'cierre', de: persona.id, id: cual })}
      esquema={esquemaFormularioCierre}
      buscar={buscar}
      idDe={() => cual}
      titulo={titulo}
      alVolver={alVolver}
      alTocar={alTocar}
    >
      {({ registro, aMedias, marca }) =>
        registro === undefined ? (
          noEsta
        ) : (
          <EscribirCierre
            nombre={persona.nombre}
            hoy={hoy}
            proceso={registro}
            loVera={veElFinal(cual, lo)}
            aMedias={aMedias}
            alGuardar={async ({ motivo, dia, balance, palabras, ...queda }) => {
              const paraElla = palabras.trim();
              if (paraElla !== '' && paraElla !== registro.cierre?.palabras) {
                await repasar(paraElla);
              }
              await hacer((donde) =>
                cerrarProceso(
                  donde,
                  cual,
                  { motivo, dia, balance, palabras, marca },
                  comoQueda(queda),
                ),
              );
              alVolver();
            }}
            alVolver={alVolver}
          />
        )
      }
    </FormularioAbierto>
  );
}

// Empezar a acompañar a alguien, o corregir desde cuándo y cómo empezó.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';

import { EscribirInicio } from '../../components/EscribirInicio';
import { useHacerConRegistros, useRepositorioRegistros } from '../../hooks/useRegistros';
import { claveDeAcompanar } from '../../models/claves';
import { esquemaFormularioInicio } from '../../models/formularios';
import { TIPO_ACOMPANAMIENTO } from '../../repositories/repositorioRegistros';
import { corregirInicio, empezarProceso } from '../../use-cases/procesos';
import type { PropsVista } from '../vista';
import { ConLoSuyo } from './ConSuProceso';

export function VistaEmpezar(props: PropsVista) {
  const { t } = useTranslation();
  return (
    <ConLoSuyo {...props} titulo={t('acompanamiento.proceso.empezar.titulo')}>
      {({ proceso }) => <SuInicio {...props} enMarcha={proceso?.id ?? null} />}
    </ConLoSuyo>
  );
}

function SuInicio({
  persona,
  hoy,
  enMarcha,
  alTocar,
  alVolver,
}: PropsVista & { readonly enMarcha: string | null }) {
  const { t } = useTranslation();
  const repositorio = useRepositorioRegistros();
  const { hacer } = useHacerConRegistros();
  // El de cuando se abrió: al guardar ya hay uno, y no se pasa a corregirlo.
  const [id] = useState(enMarcha);

  const buscar = async () => {
    const guardado = id === null ? null : await repositorio.obtener(id);
    return guardado?.clase === 'proceso' ? guardado : null;
  };

  return (
    <FormularioAbierto
      tipo={TIPO_ACOMPANAMIENTO}
      clave={claveDeAcompanar({ que: 'empezar', de: persona.id, id })}
      esquema={esquemaFormularioInicio}
      {...(id === null ? {} : { buscar, idDe: () => id })}
      titulo={t(`acompanamiento.proceso.empezar.${id === null ? 'titulo' : 'corregir'}`)}
      alVolver={alVolver}
      alTocar={alTocar}
    >
      {({ registro, aMedias, marca }) => (
        <EscribirInicio
          nombre={persona.nombre}
          hoy={hoy}
          proceso={registro}
          aMedias={aMedias}
          alGuardar={async ({ inicio, puntoDePartida, etapa }) => {
            await hacer<unknown>((donde) =>
              // Si se quitó en otro teléfono mientras se corregía, lo escrito empieza uno.
              id === null || registro === undefined
                ? empezarProceso(donde, { personaId: persona.id, inicio, puntoDePartida, etapa })
                : corregirInicio(donde, id, { inicio, puntoDePartida, marca }),
            );
            alVolver();
          }}
          alVolver={alVolver}
        />
      )}
    </FormularioAbierto>
  );
}

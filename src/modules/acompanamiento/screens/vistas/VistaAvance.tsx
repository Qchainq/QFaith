// Apuntar algo de su camino, o corregirlo.
import { useTranslation } from 'react-i18next';

import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';
import { EstadoVacio } from '@shared/components/EstadoVacio';

import { EscribirAvance } from '../../components/EscribirAvance';
import { useHacerConRegistros, useRepositorioRegistros } from '../../hooks/useRegistros';
import { claveDeAcompanar } from '../../models/claves';
import { esquemaFormularioAvance } from '../../models/formularios';
import { TIPO_ACOMPANAMIENTO } from '../../repositories/repositorioRegistros';
import { guardarAvance } from '../../use-cases/apuntar';
import { conCualesTieneQueVer } from '../../use-cases/enElCamino';
import type { PropsVista } from '../vista';
import { ConLoSuyo } from './ConSuProceso';

export function VistaAvance({
  id,
  objetivoId,
  ...props
}: PropsVista & {
  readonly id: string | null;
  /** Uno nuevo, de cómo va este objetivo. */
  readonly objetivoId?: string | undefined;
}) {
  const { t } = useTranslation();
  const { persona, hoy, alTocar, alVolver } = props;
  const repositorio = useRepositorioRegistros();
  const { hacer } = useHacerConRegistros();
  const titulo = t(`acompanamiento.proceso.avance.${id === null ? 'nuevo' : 'corregir'}`);

  const buscar = async () => {
    const guardado = id === null ? null : await repositorio.obtener(id);
    return guardado?.clase === 'avance' ? guardado : null;
  };

  return (
    <ConLoSuyo {...props} titulo={titulo}>
      {({ proceso, terminados }) => (
        <FormularioAbierto
          tipo={TIPO_ACOMPANAMIENTO}
          clave={claveDeAcompanar({ que: 'avance', de: persona.id, id })}
          esquema={esquemaFormularioAvance}
          {...(id === null
            ? {}
            : {
                buscar,
                idDe: () => id,
                siNoEsta: (
                  <EstadoVacio
                    icono="hoja"
                    tinte="arcilla"
                    mensaje={t('notificaciones.apertura.noExiste')}
                  />
                ),
              })}
          titulo={titulo}
          alVolver={alVolver}
          alTocar={alTocar}
        >
          {({ registro, aMedias, marca }) => (
            <EscribirAvance
              nombre={persona.nombre}
              hoy={hoy}
              avance={registro}
              objetivoId={objetivoId}
              objetivos={conCualesTieneQueVer(
                [...(proceso === null ? [] : [proceso]), ...terminados],
                registro?.objetivoId ?? objetivoId ?? '',
              )}
              aMedias={aMedias}
              alGuardar={async (escrito) => {
                await hacer((donde) =>
                  guardarAvance(donde, {
                    id: registro?.id,
                    marca,
                    personaId: persona.id,
                    ...escrito,
                  }),
                );
                alVolver();
              }}
              alEliminar={
                registro === undefined
                  ? undefined
                  : async () => {
                      await hacer((donde) => donde.eliminar(registro.id));
                      alVolver();
                    }
              }
              alVolver={alVolver}
            />
          )}
        </FormularioAbierto>
      )}
    </ConLoSuyo>
  );
}

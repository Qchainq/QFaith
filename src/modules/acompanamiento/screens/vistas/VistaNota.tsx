// Escribir una nota protegida, o corregir una. Siempre detrás de su puerta.
//
// La puerta va por fuera del formulario: lo que se dejó a medias dice lo mismo que la nota, y
// tampoco se abre hasta identificarse.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { FormularioAbierto, type Abierto } from '@modules/borradores/components/FormularioAbierto';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { PantallaBase } from '@shared/components/PantallaBase';

import { EscribirNota } from '../../components/EscribirNota';
import { PuertaDeNotas } from '../../components/PuertaDeNotas';
import {
  useAbrirNota,
  useGuardarNota,
  useHacerConRegistros,
  useRepositorioRegistros,
} from '../../hooks/useRegistros';
import { claveDeAcompanar } from '../../models/claves';
import { esquemaFormularioNota, type FormularioNota } from '../../models/formularioNota';
import type { Nota } from '../../models/registros';
import { TIPO_ACOMPANAMIENTO } from '../../repositories/repositorioRegistros';
import type { PropsVista } from '../vista';

export function VistaNota({ id, ...props }: PropsVista & { readonly id: string | null }) {
  const { t } = useTranslation();
  const { persona, alTocar, alVolver } = props;
  const repositorio = useRepositorioRegistros();
  const titulo = t('acompanamiento.notas.una.titulo');

  const buscar = async (): Promise<Nota | null> => {
    const guardada = id === null ? null : await repositorio.obtener(id);
    return guardada?.clase === 'nota' && guardada.personaId === persona.id ? guardada : null;
  };

  return (
    <PuertaDeNotas personaId={persona.id} alVolver={alVolver}>
      <FormularioAbierto<FormularioNota, Nota>
        tipo={TIPO_ACOMPANAMIENTO}
        clave={claveDeAcompanar({ que: 'nota', de: persona.id, id })}
        esquema={esquemaFormularioNota}
        {...(id === null
          ? {}
          : {
              buscar,
              idDe: () => id,
              siNoEsta: (
                <EstadoVacio
                  icono="privacidad"
                  tinte="arcilla"
                  mensaje={t('notificaciones.apertura.noExiste')}
                />
              ),
            })}
        titulo={titulo}
        alVolver={alVolver}
        alTocar={alTocar}
      >
        {(abierto) => <Abierta {...props} {...abierto} />}
      </FormularioAbierto>
    </PuertaDeNotas>
  );
}

function Abierta({
  registro,
  aMedias,
  marca,
  persona,
  hoy,
  alVolver,
}: Abierto<FormularioNota, Nota> & Pick<PropsVista, 'persona' | 'hoy' | 'alVolver'>) {
  const { t } = useTranslation();
  const abrir = useAbrirNota();
  const guardar = useGuardarNota();
  const { hacer } = useHacerConRegistros();
  // Una vez, y solo aquí: lo de dentro no pasa por la caché de consultas.
  const [dentro] = useState(() => (registro === undefined ? undefined : abrir(registro)));

  if (dentro === null) {
    return (
      <PantallaBase titulo={t('acompanamiento.notas.una.titulo')} alVolver={alVolver}>
        <EstadoVacio
          icono="privacidad"
          tinte="arcilla"
          mensaje={t('acompanamiento.notas.una.noSeAbre')}
        />
      </PantallaBase>
    );
  }
  return (
    <EscribirNota
      nombre={persona.nombre}
      hoy={hoy}
      nota={registro === undefined || dentro === undefined ? undefined : { ...registro, ...dentro }}
      aMedias={aMedias}
      alGuardar={async ({ consentimiento, ...escrito }) => {
        await guardar.mutateAsync({
          id: registro?.id,
          marca,
          personaId: persona.id,
          ...escrito,
          consentimiento: consentimiento ?? 'todaviaNo',
        });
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
  );
}

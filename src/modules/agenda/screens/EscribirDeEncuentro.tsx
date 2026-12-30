// Los tres formularios de una reunión: lo que se habló, un acuerdo y una charla suelta.
//
// Cada uno con su borrador. Lo que se dejó a medias se puede guardar aunque la cita ya no
// esté: borrarla no borra lo que se habló.
import { useTranslation } from 'react-i18next';

import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';
import { CLAVE_NUEVO } from '@modules/borradores/models/borrador';
import { nombresDe } from '@shared/components/CampoDeNombres';
import { EstadoVacio } from '@shared/components/EstadoVacio';

import {
  useAcordar,
  useBuscarLoDe,
  useEscribirNotas,
  useGuardarCharla,
} from '../hooks/useEncuentros';
import { leerClaveDeFormulario, leerQueSeEscribe } from '../models/clave';
import type { DeQue, LoDeUna } from '../use-cases/encuentros';
import {
  charlaNueva,
  esquemaAcuerdo,
  esquemaCharla,
  esquemaNotas,
  formularioDeAcuerdo,
  formularioDeCharla,
  formularioDeNotas,
} from '../use-cases/formulariosDeEncuentro';
import { PantallaAcuerdo } from './PantallaAcuerdo';
import { PantallaCharla } from './PantallaCharla';
import { PantallaNotas } from './PantallaNotas';

export interface PropsEscribirDeEncuentro {
  /** Ver `leerQueSeEscribe`. */
  readonly clave: string;
  /** Una charla nueva, con quién fue. */
  readonly con?: string | undefined;
  readonly hoy: string;
  readonly conocidos: readonly string[];
  readonly alCancelar: () => void;
  /** Con cuál es, si es una charla. */
  readonly alGuardar: (charla: string | null) => void;
}

/** De una vez que ya no está, lo que se sabe por el propio borrador. */
function deLoEscrito(
  cual: string,
  { titulo, deLaCita }: { readonly titulo: string; readonly deLaCita: readonly string[] },
): DeQue | null {
  const vez = leerClaveDeFormulario(cual);
  return vez === null ? null : { apunteId: vez.id, dia: vez.dia, titulo, personas: deLaCita };
}

const SIN_CITA = { titulo: '', personas: [] } as const;

export function EscribirDeEncuentro({
  clave,
  con,
  hoy,
  conocidos,
  alCancelar,
  alGuardar,
}: PropsEscribirDeEncuentro) {
  const { t } = useTranslation();
  const buscar = useBuscarLoDe();
  const escribirNotas = useEscribirNotas();
  const acordar = useAcordar();
  const guardarCharla = useGuardarCharla();
  const { que, cual } = leerQueSeEscribe(clave);
  const comun = {
    tipo: 'encounters',
    clave,
    buscar: (): Promise<LoDeUna | null> =>
      cual === CLAVE_NUEVO ? Promise.resolve(null) : buscar(cual),
    alVolver: alCancelar,
    ...(cual === CLAVE_NUEVO
      ? {}
      : {
          siNoEsta: <EstadoVacio icono="reunion" mensaje={t('agenda.detalle.noExiste')} />,
        }),
  } as const;

  if (que === 'notas') {
    return (
      <FormularioAbierto {...comun} esquema={esquemaNotas} titulo={t('agenda.encuentro.notas')}>
        {({ registro, aMedias }) => {
          const partida = formularioDeNotas(registro?.de ?? SIN_CITA, registro?.lo ?? null);
          return (
            <PantallaNotas
              partida={partida}
              esNuevo={registro === undefined}
              dia={registro?.de.dia ?? leerClaveDeFormulario(cual)?.dia ?? hoy}
              aMedias={aMedias}
              guardando={escribirNotas.isPending}
              alGuardar={async (valores) => {
                const de = registro?.de ?? deLoEscrito(cual, valores);
                if (de !== null) {
                  await escribirNotas.mutateAsync({
                    de,
                    antes: partida.notas,
                    ahora: valores.notas,
                  });
                }
                alGuardar(null);
              }}
              alCancelar={alCancelar}
            />
          );
        }}
      </FormularioAbierto>
    );
  }
  if (que === 'acuerdo') {
    return (
      <FormularioAbierto
        {...comun}
        esquema={esquemaAcuerdo}
        titulo={t('agenda.encuentro.anadirAcuerdo')}
      >
        {({ registro, aMedias }) => (
          <PantallaAcuerdo
            partida={formularioDeAcuerdo(registro?.de ?? SIN_CITA)}
            conocidos={conocidos}
            aMedias={aMedias}
            guardando={acordar.isPending}
            alGuardar={async (valores) => {
              await acordar.mutateAsync({
                de: registro?.de ?? deLoEscrito(cual, valores),
                que: valores.que,
                quien: valores.quien,
                paraCuando: valores.paraCuando === '' ? null : valores.paraCuando,
              });
              alGuardar(null);
            }}
            alCancelar={alCancelar}
          />
        )}
      </FormularioAbierto>
    );
  }
  return (
    <FormularioAbierto
      {...comun}
      esquema={esquemaCharla}
      titulo={t(
        cual === CLAVE_NUEVO ? 'agenda.encuentro.charlaNueva' : 'agenda.encuentro.editarCharla',
      )}
    >
      {({ registro, aMedias }) => {
        const lo = registro?.lo ?? null;
        const partida = lo === null ? charlaNueva(hoy, con) : formularioDeCharla(lo);
        return (
          <PantallaCharla
            partida={partida}
            esNueva={lo === null}
            conocidos={conocidos}
            aMedias={aMedias}
            guardando={guardarCharla.isPending}
            alGuardar={async ({ dia, personas, notas }) => {
              const id = await guardarCharla.mutateAsync({
                ...(lo === null ? {} : { id: lo.ids[0] }),
                dia,
                personas: nombresDe(personas),
                notas: { antes: partida.notas, ahora: notas },
              });
              alGuardar(id);
            }}
            alCancelar={alCancelar}
          />
        );
      }}
    </FormularioAbierto>
  );
}

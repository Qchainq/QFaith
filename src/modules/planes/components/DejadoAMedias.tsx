// Lo que se dejó a medias donde ya no se puede seguir: se salió de la lectura, la retiraron, o ya
// no se está en ninguna iglesia.
//
// Enviarlo no se puede, pero lo escribió alguien: se enseña para que lo copie si quiere, y se
// suelta cuando lo diga. Sin esto, Inicio seguiría invitando a terminar algo que no tiene sitio.
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';

import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias, TipoConBorrador } from '@modules/borradores/models/borrador';
import { Desplazable } from '@shared/components/Desplazable';
import { PantallaBase } from '@shared/components/PantallaBase';

import { claveDelGrupo } from '../models/clave';
import { escribirDestino, type DestinoDelGrupo } from '../models/loDelGrupo';
import {
  esquemaFormularioPensamiento,
  esquemaFormularioReunion,
  type FormularioPensamiento,
  type FormularioReunion,
} from '../models/formulariosDelGrupo';
import {
  eleccionDe,
  esquemaFormularioPlan,
  formularioPlanEnBlanco,
  type FormularioPlan,
} from '../use-cases/crearPlan';
import { nombreDeLoElegido } from '../use-cases/proponerPlan';

export interface PropsDejadoAMedias {
  readonly destino: Extract<DestinoDelGrupo, { que: 'escribir' | 'reunion' | 'proponer' }>;
  /** Ya no queda nada: o no había, o se ha soltado. */
  readonly alAcabar: () => void;
  readonly alVolver: () => void;
}

export function DejadoAMedias({ destino, alAcabar, alVolver }: PropsDejadoAMedias) {
  const { t, i18n } = useTranslation();
  const comun = { clave: claveDelGrupo(escribirDestino(destino)), alAcabar, alVolver };
  switch (destino.que) {
    case 'escribir':
      return (
        <DeUnFormulario<FormularioPensamiento>
          {...comun}
          tipo="reading_progress"
          esquema={esquemaFormularioPensamiento}
          enBlanco={{ texto: '' }}
          titulo={t('planes.grupo.llevo.titulo')}
          porQue={t('planes.grupo.aMedias.lectura')}
          escrito={({ texto }) => texto}
        />
      );
    case 'reunion':
      return (
        <DeUnFormulario<FormularioReunion>
          {...comun}
          tipo="user_reading_plans"
          esquema={esquemaFormularioReunion}
          enBlanco={{ titulo: '', dia: '', hora: '', puntos: null }}
          titulo={t('planes.grupo.reunion.titulo')}
          porQue={t('planes.grupo.aMedias.lectura')}
          escrito={({ titulo, puntos }) =>
            [titulo, ...(puntos ?? []).map(({ texto }) => texto)].join('\n')
          }
        />
      );
    case 'proponer':
      return (
        <DeUnFormulario<FormularioPlan>
          {...comun}
          tipo="user_reading_plans"
          esquema={esquemaFormularioPlan}
          enBlanco={formularioPlanEnBlanco('')}
          titulo={t('planes.grupo.proponer.titulo')}
          porQue={t('planes.grupo.aMedias.propuesta')}
          escrito={(valores) => {
            const eleccion = eleccionDe(valores);
            return eleccion === null ? '' : nombreDeLoElegido(t, i18n.language, eleccion);
          }}
        />
      );
  }
}

interface PropsDeUnFormulario<V> {
  readonly tipo: TipoConBorrador;
  readonly clave: string;
  readonly esquema: z.ZodType<V>;
  readonly enBlanco: V;
  readonly titulo: string;
  /** Por qué no se puede seguir. */
  readonly porQue: string;
  readonly escrito: (valores: V) => string;
  readonly alAcabar: () => void;
  readonly alVolver: () => void;
}

function DeUnFormulario<V extends Readonly<Record<string, unknown>>>(
  props: PropsDeUnFormulario<V>,
) {
  const { tipo, clave, esquema, titulo, alVolver } = props;
  return (
    <FormularioAbierto<V, never>
      tipo={tipo}
      clave={clave}
      esquema={esquema}
      titulo={titulo}
      forma="clara"
      alVolver={alVolver}
    >
      {({ aMedias }) => <LoQueHay {...props} aMedias={aMedias} />}
    </FormularioAbierto>
  );
}

function LoQueHay<V extends Readonly<Record<string, unknown>>>({
  enBlanco,
  titulo,
  porQue,
  escrito,
  aMedias,
  alAcabar,
  alVolver,
}: PropsDeUnFormulario<V> & { readonly aMedias: AMedias<V> }) {
  const formulario = useFormulario<V>({ partida: enBlanco, esNuevo: true, aMedias });
  const nada = formulario.aviso === null;
  useEffect(() => {
    if (nada) alAcabar();
  }, [nada, alAcabar]);
  return (
    <PantallaBase
      forma="clara"
      titulo={titulo}
      {...(nada ? {} : { descripcion: porQue })}
      sinPestanas
      seCierra
      alVolver={alVolver}
    >
      <Desplazable>
        <AvisoDeBorrador formulario={formulario} sinCampo={escrito(formulario.valores)} />
      </Desplazable>
    </PantallaBase>
  );
}

// Proponer una lectura: con quién, y lo mismo que para un plan de una sola persona.
//
// Al terminar, quien la propone ya la está leyendo: tiene su plan, y la ficha está en el grupo
// para quien quiera unirse.
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';
import { useAvisosDelFormulario } from '@modules/notificaciones/hooks/useAvisosDelFormulario';
import { recordatorioDeLectura } from '@modules/notificaciones/use-cases/recordatoriosDeLectura';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Interruptor } from '@shared/components/Interruptor';
import { generarUuid } from '@shared/services/crypto/aleatoriedad';

import { useProponerLectura } from '../hooks/useLecturaEnGrupo';
import { claveDelGrupo } from '../models/clave';
import { escribirDestino, type SitioDeLectura } from '../models/loDelGrupo';
import type { Inscripcion } from '../models/plan';
import { esquemaFormularioPlan, type FormularioPlan } from '../use-cases/crearPlan';
import { idDePropuesta } from '../use-cases/lecturaEnGrupo';
import { PantallaConQuienLeer } from './PantallaConQuienLeer';
import { PantallaCrearPlan } from './PantallaCrearPlan';

export interface PropsProponerEnGrupoContenedor {
  readonly sitios: readonly SitioDeLectura[];
  /** Ya se sabe con quién: se viene de ese grupo. */
  readonly grupoId: string | null;
  readonly hoy: string;
  readonly alTocar: (sinGuardar: boolean) => void;
  readonly alPropuesta: (lecturaId: string, sitio: SitioDeLectura) => void;
  readonly alVolver: () => void;
}

export function ProponerEnGrupoContenedor({
  sitios,
  grupoId,
  hoy,
  alTocar,
  alPropuesta,
  alVolver,
}: PropsProponerEnGrupoContenedor) {
  const { t } = useTranslation();
  const delGrupo = sitios.find(({ alcance, id }) => alcance === 'group' && id === grupoId) ?? null;
  const [sitio, setSitio] = useState(delGrupo);
  const [comparto, setComparto] = useState(false);
  // El mismo mientras no se cierre: si la respuesta se pierde, repetirlo no propone otra.
  const [formulario] = useState(generarUuid);
  /** Las que se han enviado sin saber si llegaron. */
  const intentadas = useRef(new Set<string>());
  const proponer = useProponerLectura();
  const { avisos, trasGuardar } = useAvisosDelFormulario();

  if (sitio === null) {
    return <PantallaConQuienLeer sitios={sitios} alElegir={setSitio} alVolver={alVolver} />;
  }
  const { alcance, nombre } = sitio;
  const atras = delGrupo === null ? () => setSitio(null) : alVolver;
  return (
    <FormularioAbierto<FormularioPlan, Inscripcion>
      tipo="user_reading_plans"
      // La de por donde se entró: si ya no se está en ese grupo, se sigue con otro y se quita.
      clave={claveDelGrupo(
        escribirDestino({
          que: 'proponer',
          grupoId: grupoId ?? (alcance === 'group' ? sitio.id : null),
        }),
      )}
      esquema={esquemaFormularioPlan}
      titulo={t('planes.propio.crear.que', { context: 'grupo' })}
      forma="clara"
      alVolver={atras}
      alTocar={alTocar}
    >
      {({ aMedias }) => (
        <PantallaCrearPlan
          hoy={hoy}
          aMedias={aMedias}
          avisos={avisos}
          paraElGrupo={{
            titulo: t('planes.grupo.proponer.asiQueda'),
            etiqueta: t('planes.grupo.proponer.enviar'),
            conQuien: (
              <GrupoFilas>
                <Fila
                  icono="iglesia"
                  tinte="oliva"
                  titulo={alcance === 'group' ? nombre : t(`planes.grupo.proponer.${alcance}`)}
                  detalle={t('planes.grupo.proponer.paraQuien')}
                />
                <Interruptor
                  icono="ver"
                  tinte="dorado"
                  etiqueta={t('planes.grupo.compartir.etiqueta')}
                  explicacion={t('planes.grupo.compartir.explicacion')}
                  valor={comparto}
                  alCambiar={setComparto}
                />
              </GrupoFilas>
            ),
          }}
          alEmpezar={async (plan) => {
            const id = idDePropuesta(formulario, { sitio, plan, comparto });
            const enVezDe = [...intentadas.current].filter((otra) => otra !== id);
            intentadas.current.add(id);
            const { inscripcionId } = await proponer.mutateAsync({
              id,
              sitio,
              plan,
              comparto,
              enVezDe,
            });
            await trasGuardar(
              plan.aviso === null
                ? undefined
                : recordatorioDeLectura({
                    inscripcionId,
                    hora: plan.aviso,
                    dias: plan.dias,
                    desde: plan.empieza > hoy ? plan.empieza : null,
                    descansos: [],
                  }),
            );
            alPropuesta(id, sitio);
          }}
          alVolver={atras}
        />
      )}
    </FormularioAbierto>
  );
}

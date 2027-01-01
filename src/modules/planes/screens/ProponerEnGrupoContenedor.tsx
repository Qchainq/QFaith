// Proponer una lectura: con quién, y lo mismo que para un plan de una sola persona. O un plan
// guiado, elegido aquí o traído de su ficha: entonces ya se sabe cuál, y solo queda decir cuándo.
//
// Al terminar, quien la propone ya la está leyendo: tiene su plan, y la ficha está en el grupo
// para quien quiera unirse.
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { FormularioAbierto } from '@modules/borradores/components/FormularioAbierto';

import { ConQuienSeLee } from '../components/ConQuienSeLee';
import type { YaConocido } from '../components/descubrir/FilasDePlanes';
import { numeroDePlan, planDeLaCasa, planesDeLaCasa } from '../contenido/planesDeLaCasa';
import { useEnviarPropuesta } from '../hooks/useEnviarPropuesta';
import { useMiNombre } from '../hooks/useMiNombre';
import { claveDelGrupo } from '../models/clave';
import { escribirDestino, pideNombre, type SitioDeLectura } from '../models/loDelGrupo';
import type { Inscripcion } from '../models/plan';
import { esquemaFormularioPlan, type FormularioPlan } from '../use-cases/crearPlan';
import { SIN_FILTRO } from '../use-cases/elegirPlan';
import { propioDeLaCasa } from '../use-cases/planGuiado';
import { PantallaConQuienLeer } from './PantallaConQuienLeer';
import { PantallaCrearPlan } from './PantallaCrearPlan';
import { PantallaExplorarPlanes } from './PantallaExplorarPlanes';
import { PantallaProponerGuiado } from './PantallaProponerGuiado';

const SIN_CONOCIDOS: ReadonlyMap<string, YaConocido> = new Map();

export interface PropsProponerEnGrupoContenedor {
  readonly sitios: readonly SitioDeLectura[];
  /** Ya se sabe con quién: se viene de ese grupo. */
  readonly grupoId: string | null;
  /** Ya se sabe que es para la pareja, la familia o unos amigos. */
  readonly sinIglesia?: boolean | undefined;
  /** El plan guiado que se quiere hacer. */
  readonly guia?: number | undefined;
  readonly hoy: string;
  readonly alTocar: (sinGuardar: boolean) => void;
  readonly alPropuesta: (lecturaId: string, sitio: SitioDeLectura) => void;
  readonly alVolver: () => void;
}

export function ProponerEnGrupoContenedor({
  sitios,
  grupoId,
  sinIglesia = false,
  guia,
  hoy,
  alTocar,
  alPropuesta,
  alVolver,
}: PropsProponerEnGrupoContenedor) {
  const { t, i18n } = useTranslation();
  const pedido =
    sitios.find((uno) =>
      sinIglesia ? pideNombre(uno) : uno.alcance === 'group' && uno.id === grupoId,
    ) ?? null;
  // Con uno solo no hay nada que preguntar.
  const unico = sitios.length === 1 ? (sitios[0] ?? null) : null;
  const sabido = pedido ?? unico;
  const [sitio, setSitio] = useState(sabido);
  const [comparto, setComparto] = useState(false);
  const [miNombre, setMiNombre] = useMiNombre();
  /** Buscando un plan guiado, y el que se ha tocado. Lo elegido en los filtros se conserva. */
  const [eligiendo, setEligiendo] = useState(false);
  const [filtro, setFiltro] = useState(SIN_FILTRO);
  const [elegido, setElegido] = useState<number | null>(null);
  const sitioDeLosPlanes = useRef(0);
  const { avisos, enviar } = useEnviarPropuesta(hoy);

  if (sitio === null) {
    return <PantallaConQuienLeer sitios={sitios} alElegir={setSitio} alVolver={alVolver} />;
  }
  const cualGuiado = guia ?? elegido;
  const alAntes = sabido === null ? () => setSitio(null) : alVolver;
  // El que se ha elegido aquí vuelve a la lista de donde salió, y no a con quién se lee.
  const atras = elegido === null ? alAntes : () => setElegido(null);
  const deMi = pideNombre(sitio) ? { nombre: miNombre } : {};
  const conQuien = (alCambiar?: () => void) => (
    <ConQuienSeLee
      sitio={sitio}
      comparto={comparto}
      alCompartir={setComparto}
      miNombre={miNombre}
      alNombrarme={setMiNombre}
      alCambiar={alCambiar}
    />
  );
  const guiado = cualGuiado === null ? null : planDeLaCasa(cualGuiado, i18n.language);
  if (cualGuiado !== null && guiado !== null) {
    const elPlan = propioDeLaCasa({ guia: cualGuiado, idioma: i18n.language, hoy });
    return (
      <PantallaProponerGuiado
        plan={guiado.plan}
        lecturas={elPlan.lecturas}
        hoy={hoy}
        avisos={avisos}
        recienElegido={guia === undefined}
        // Viniendo de su ficha se ha dado por hecho con quién: se puede cambiar aquí.
        conQuien={conQuien(pedido !== null && unico === null ? () => setSitio(null) : undefined)}
        alProponer={async (cuando) => {
          const id = await enviar({ sitio, plan: { ...elPlan, ...cuando }, comparto, ...deMi });
          alPropuesta(id, sitio);
        }}
        alVolver={atras}
      />
    );
  }
  if (eligiendo) {
    return (
      <PantallaExplorarPlanes
        planes={planesDeLaCasa(i18n.language)}
        coleccion={null}
        filtro={filtro}
        // Lo que cada quien lleva por su cuenta no dice nada de lo que conviene al grupo.
        conocidos={SIN_CONOCIDOS}
        sitio={sitioDeLosPlanes}
        alFiltrar={setFiltro}
        alAbrir={(planId) => setElegido(numeroDePlan(planId))}
        alVolver={() => setEligiendo(false)}
      />
    );
  }
  return (
    <FormularioAbierto<FormularioPlan, Inscripcion>
      tipo="user_reading_plans"
      // La de por donde se entró: si ya no se está en ese grupo, se sigue con otro y se quita.
      clave={claveDelGrupo(
        escribirDestino({
          que: 'proponer',
          grupoId: grupoId ?? (sitio.alcance === 'group' ? sitio.id : null),
          ...(sinIglesia || (grupoId === null && pideNombre(sitio)) ? { sinIglesia: true } : {}),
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
            conQuien: conQuien(),
            alPlanGuiado: () => {
              // Lo que hubiera a medias se queda guardado: se puede volver a por ello.
              alTocar(false);
              setEligiendo(true);
            },
          }}
          alEmpezar={async (plan) => {
            const id = await enviar({ sitio, plan, comparto, ...deMi });
            alPropuesta(id, sitio);
          }}
          alVolver={atras}
        />
      )}
    </FormularioAbierto>
  );
}

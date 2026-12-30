// Los grupos que lleva quien mira. Pantalla pura.
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { PantallaBase } from '@shared/components/PantallaBase';
import type { GrupoDeIglesia } from '@shared/services/supabase/repositorioOrganizarIglesia';

import { ASPECTO_DE_GRUPO, useCuandoSeReune } from '../components/deUnGrupo';

export interface PropsPantallaGrupos {
  readonly iglesia: string;
  readonly grupos: readonly GrupoDeIglesia[];
  readonly alAbrir: (grupoId: string) => void;
  /** Falta si no le toca abrir grupos nuevos. */
  readonly alCrear?: (() => void) | undefined;
  readonly alVolver: () => void;
}

export function PantallaGrupos({
  iglesia,
  grupos,
  alAbrir,
  alCrear,
  alVolver,
}: PropsPantallaGrupos) {
  const { t } = useTranslation();
  const cuandoSeReune = useCuandoSeReune();
  return (
    <PantallaBase
      titulo={t('iglesia.organizar.partes.grupos.titulo')}
      descripcion={iglesia}
      alVolver={alVolver}
      botones={
        alCrear === undefined || grupos.length === 0
          ? []
          : [{ icono: 'anadir', etiqueta: t('iglesia.grupo.nuevo'), alPulsar: alCrear }]
      }
    >
      <Desplazable>
        {grupos.length === 0 ? (
          <EstadoVacio
            icono="reunion"
            tinte="azul"
            titulo={t('iglesia.grupo.vacio.titulo')}
            mensaje={t('iglesia.grupo.vacio.texto')}
          >
            {alCrear === undefined ? null : (
              <Boton etiqueta={t('iglesia.grupo.nuevo')} icono="anadir" onPress={alCrear} />
            )}
          </EstadoVacio>
        ) : (
          <GrupoFilas>
            {grupos.map(({ id, nombre, clase, horario }) => (
              <Fila
                key={id}
                {...ASPECTO_DE_GRUPO[clase]}
                titulo={nombre}
                detalle={cuandoSeReune(horario) ?? t(`iglesia.grupos.tipos.${clase}`)}
                alPulsar={() => alAbrir(id)}
              />
            ))}
          </GrupoFilas>
        )}
      </Desplazable>
    </PantallaBase>
  );
}

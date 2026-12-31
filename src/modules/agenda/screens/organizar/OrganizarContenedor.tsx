// «Organizar mi tiempo»: reúne lo que necesitan todas sus herramientas y abre la que se pide.
//
// Cada una está en su archivo y recibe lo mismo (`PropsHerramienta`): ninguna sabe de las demás
// ni de cómo se guarda la agenda.
import { useTranslation } from 'react-i18next';

import { PantallaBase } from '@shared/components/PantallaBase';
import { PantallaConError } from '@shared/components/PantallaConError';

import type { Herramienta } from '../../models/clave';
import { Compromisos } from './Compromisos';
import { CuandoPuedo } from './CuandoPuedo';
import type { PropsHerramienta } from './herramienta';
import { Indice } from './Indice';
import { MiHorario } from './MiHorario';
import { PrepararManana } from './PrepararManana';
import { PrepararSemana } from './PrepararSemana';
import { Reparto } from './Reparto';
import { Repasar } from './Repasar';

const PANTALLAS: Readonly<
  Record<Herramienta, (props: PropsHerramienta) => React.JSX.Element | null>
> = {
  indice: Indice,
  semana: PrepararSemana,
  manana: PrepararManana,
  repasar: Repasar,
  compromisos: Compromisos,
  cuandoPuedo: CuandoPuedo,
  reparto: Reparto,
  horario: MiHorario,
};

export interface PropsOrganizarContenedor extends PropsHerramienta {
  readonly que: Herramienta;
}

export function OrganizarContenedor({ que, ...props }: PropsOrganizarContenedor) {
  const { t } = useTranslation();
  const { agenda, organizado, alVolver } = props;
  const titulo = t(`agenda.organizar.${que}.titulo`);
  const sinCargar = agenda.sinCargar ?? organizado.sinCargar;
  if (sinCargar !== null) {
    return <PantallaConError titulo={titulo} carga={sinCargar} alVolver={alVolver} />;
  }
  // Con media agenda se propondrían horas que ya están cogidas.
  if (agenda.cargando || organizado.cargando) {
    return (
      <PantallaBase titulo={titulo} alVolver={alVolver} mensajeCargando={t('agenda.cargando')} />
    );
  }
  const Pantalla = PANTALLAS[que];
  return <Pantalla key={que} {...props} />;
}

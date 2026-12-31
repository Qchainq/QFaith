// Las lecciones que van con el ahorro.
import { useTranslation } from 'react-i18next';

import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import type { NombreIcono } from '@shared/components/Icono';
import { Seccion } from '@shared/components/Seccion';

import { useEnFinanzas } from '../../services/contextoFinanzas';

const LECCIONES = ['ahorro', 'fondoDeEmergencia', 'ahorroProgramado', 'interesCompuesto'] as const;
export type LeccionDeAhorro = (typeof LECCIONES)[number];
const ICONO: Readonly<Record<LeccionDeAhorro, NombreIcono>> = {
  ahorro: 'lectura',
  fondoDeEmergencia: 'seguridad',
  ahorroProgramado: 'calendario',
  interesCompuesto: 'tendencia',
};

/** `solo`: la que hace al caso, dentro de un ahorro. Sin ella, todas. */
export function ParaAprender({ solo }: { readonly solo?: LeccionDeAhorro }) {
  const { t } = useTranslation();
  const { ir } = useEnFinanzas();
  return (
    <Seccion titulo={t('finanzas.ahorros.aprender.titulo')}>
      <GrupoFilas>
        {(solo === undefined ? LECCIONES : [solo]).map((tema) => (
          <Fila
            key={tema}
            icono={ICONO[tema]}
            tinte="marino"
            titulo={t(`finanzas.ahorros.aprender.${tema}.titulo`)}
            detalle={t(`finanzas.ahorros.aprender.${tema}.detalle`)}
            alPulsar={() => ir({ nombre: 'tema', tema })}
          />
        ))}
      </GrupoFilas>
    </Seccion>
  );
}

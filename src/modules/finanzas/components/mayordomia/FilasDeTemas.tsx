// Los temas, o las lecciones, en una lista. Los leídos llevan su señal y nada más: ni cuántos van
// ni cuántos faltan.
import { useTranslation } from 'react-i18next';

import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Icono, type NombreIcono } from '@shared/components/Icono';
import { useTema } from '@shared/theme/ProveedorTema';
import type { NombreTinte } from '@shared/theme/tokens';

import { useEnFinanzas } from '../../services/contextoFinanzas';

export interface PropsFilasDeTemas {
  readonly de: 'temas' | 'lecciones';
  readonly unos: readonly {
    readonly id: string;
    readonly icono: NombreIcono;
    readonly tinte: NombreTinte;
  }[];
}

export function FilasDeTemas({ de, unos }: PropsFilasDeTemas) {
  const { t } = useTranslation();
  const { colores } = useTema();
  const { finanzas, ir } = useEnFinanzas();
  return (
    <GrupoFilas>
      {unos.map(({ id, icono, tinte }) => {
        const leido = finanzas.ajustes.leidos.includes(id);
        return (
          <Fila
            key={id}
            icono={icono}
            tinte={tinte}
            titulo={t(`finanzas.mayordomia.${de}.${id}.titulo`)}
            detalle={t(`finanzas.mayordomia.${de}.${id}.resumen`)}
            alPulsar={() => ir({ nombre: 'tema', tema: id })}
            {...(leido
              ? {
                  valor: t('finanzas.mayordomia.leido'),
                  fin: <Icono nombre="hecho" color={colores.exito} tamano={18} />,
                }
              : {})}
          />
        );
      })}
    </GrupoFilas>
  );
}

// Las etiquetas que se han usado, para ver lo que hay de cada una.
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Desplazable } from '@shared/components/Desplazable';
import { ErrorDePantalla } from '@shared/components/ErrorDePantalla';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { PantallaBase } from '@shared/components/PantallaBase';
import type { NombreTinte } from '@shared/theme/tokens';

import { useEtiquetas } from '../hooks/useDiario';
import type { Etiqueta } from '../models/etiquetas';

/** Se turnan: no significan nada, y así se distinguen al bajar. */
const TINTES = ['azul', 'arcilla', 'oliva', 'dorado'] as const satisfies readonly NombreTinte[];

export interface PropsPantallaEtiquetas {
  readonly alElegir: (etiqueta: Etiqueta) => void;
  readonly alBuscar?: (() => void) | undefined;
  readonly alVolver: () => void;
}

export function PantallaEtiquetas({ alElegir, alBuscar, alVolver }: PropsPantallaEtiquetas) {
  const { t } = useTranslation();
  const consulta = useEtiquetas();
  const comun = { titulo: t('diario.etiquetas.titulo'), alVolver };

  if (consulta.isPending) {
    return <PantallaBase {...comun} mensajeCargando={t('diario.cargando')} />;
  }
  if (consulta.isLoadingError) {
    return (
      <PantallaBase {...comun}>
        <ErrorDePantalla alReintentar={() => void consulta.refetch()} />
      </PantallaBase>
    );
  }

  const { etiquetas, ilegibles } = consulta.data;
  return (
    <PantallaBase
      {...comun}
      descripcion={t('diario.etiquetas.ayuda')}
      botones={
        alBuscar === undefined
          ? []
          : [{ icono: 'buscar', etiqueta: t('diario.buscar'), alPulsar: alBuscar }]
      }
    >
      <Desplazable>
        {ilegibles === 0 ? null : <Aviso texto={t('diario.ilegibles', { count: ilegibles })} />}
        {etiquetas.length === 0 ? (
          <EstadoVacio
            loTuyo
            icono="etiqueta"
            tinte="azul"
            mensaje={t('diario.etiquetas.ninguna')}
          />
        ) : (
          <GrupoFilas>
            {etiquetas.map((etiqueta, i) => (
              <Fila
                key={etiqueta.clave}
                icono="etiqueta"
                tinte={TINTES[i % TINTES.length] ?? 'azul'}
                titulo={etiqueta.nombre}
                valor={t('diario.entradas', { count: etiqueta.entradas.size })}
                alPulsar={() => alElegir(etiqueta)}
              />
            ))}
          </GrupoFilas>
        )}
        <NotaPrivada texto={t('diario.etiquetas.lasDelArca')} />
      </Desplazable>
    </PantallaBase>
  );
}

// Lo que se ha ido haciendo, en el Perfil. Pantalla pura.
import { useTranslation } from 'react-i18next';

import { Desplazable } from '@shared/components/Desplazable';
import { ErrorDePantalla } from '@shared/components/ErrorDePantalla';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Opciones } from '@shared/components/Opciones';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Renglon } from '@shared/components/Renglon';

import { ASPECTO } from '../components/aspecto';
import { PERIODOS, type Cuenta, type Periodo } from '../models/progreso';

export interface PropsPantallaProgreso {
  readonly periodo: Periodo;
  /** `undefined` mientras no se sepa. */
  readonly cuentas: readonly Cuenta[] | undefined;
  /** Si no se ha podido leer. */
  readonly alReintentar?: (() => void) | undefined;
  readonly alElegir: (periodo: Periodo) => void;
  readonly alVolver: () => void;
}

export function PantallaProgreso({
  periodo,
  cuentas,
  alReintentar,
  alElegir,
  alVolver,
}: PropsPantallaProgreso) {
  const { t } = useTranslation();

  return (
    <PantallaBase
      titulo={t('progreso.titulo')}
      descripcion={t('progreso.descripcion')}
      alVolver={alVolver}
    >
      {alReintentar === undefined ? (
        <Desplazable separacion="lg">
          <Opciones
            titulo={t('progreso.periodo')}
            opciones={PERIODOS.map((valor) => ({
              valor,
              etiqueta: t(`progreso.periodos.${valor}`),
            }))}
            valor={periodo}
            alElegir={alElegir}
          />
          {cuentas === undefined ? null : cuentas.length === 0 ? (
            <EstadoVacio
              icono="progreso"
              tinte="oliva"
              mensaje={t(periodo === 'todo' ? 'progreso.vacio' : 'progreso.vacioEnEstosDias')}
            />
          ) : (
            <GrupoFilas>
              {cuentas.map(({ que, veces }) => (
                <Renglon
                  key={que}
                  {...ASPECTO[que]}
                  titulo={t(`progreso.hecho.${que}`, { count: veces })}
                />
              ))}
            </GrupoFilas>
          )}
        </Desplazable>
      ) : (
        <ErrorDePantalla alReintentar={alReintentar} />
      )}
    </PantallaBase>
  );
}

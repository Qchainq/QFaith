// Abre lo que se cambia de las finanzas, o uno nuevo, con lo que se dejara a medias.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';

import { FormularioAbierto, type Abierto } from '@modules/borradores/components/FormularioAbierto';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import type { Guardado } from '@shared/services/contenido/repositorioCifrado';

import { useBuscarEnFinanzas } from '../../hooks/useFinanzas';
import type { CualFormulario } from '../../models/clave';
import type { ContenidoAhorro, ContenidoDeuda, ContenidoFijo } from '../../models/finanzas';
import { TIPO_FINANZAS } from '../../repositories/repositorioFinanzas';
import { useEnFinanzas } from '../../services/contextoFinanzas';

type ConCuando = ContenidoFijo | ContenidoDeuda | ContenidoAhorro;

export interface PropsAbrirFormulario<V, C extends ConCuando> {
  readonly clave: string;
  readonly cual: CualFormulario;
  readonly clase: C['clase'];
  readonly esquema: z.ZodType<V>;
  /** Ya traducido. */
  readonly titulo: string;
  readonly children: (abierto: Abierto<V, Guardado<C>>) => ReactNode;
}

export function AbrirFormulario<V, C extends ConCuando>({
  clave,
  cual: { id },
  clase,
  esquema,
  titulo,
  children,
}: PropsAbrirFormulario<V, C>) {
  const { t } = useTranslation();
  const { volver, alTocar } = useEnFinanzas();
  const buscar = useBuscarEnFinanzas<C>(clase);
  return (
    <FormularioAbierto<V, Guardado<C>>
      tipo={TIPO_FINANZAS}
      clave={clave}
      esquema={esquema}
      // La clave dice también qué clase de formulario es. Lo guardado se conoce por el suyo.
      {...(id === null ? {} : { buscar: () => buscar(id), idDe: () => id })}
      titulo={titulo}
      alVolver={volver}
      alTocar={alTocar}
      siNoEsta={
        id === null ? undefined : (
          <EstadoVacio icono="finanzas" mensaje={t('notificaciones.apertura.noExiste')} />
        )
      }
    >
      {children}
    </FormularioAbierto>
  );
}

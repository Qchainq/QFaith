// Lo que comparten las cuatro pantallas de ajustes: esperar a tenerlos, decir que faltan, y
// decir que lo cambiado todavía no ha salido de este teléfono.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Desplazable } from '@shared/components/Desplazable';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { PantallaBase } from '@shared/components/PantallaBase';

import type { Ajustes } from '../models/perfil';
import type { CambioAjustes } from '../use-cases/gestionPerfil';

/** Lo que recibe cada una de ellas. */
export interface PropsDeAjustes {
  /** `null` si este teléfono todavía no ha podido recibirlos. */
  readonly ajustes: Ajustes | null;
  readonly cargando?: boolean;
  /** Hay ajustes cambiados que solo están en este teléfono. */
  readonly sinEnviar?: boolean;
  /** Clave de i18n de lo último que se cambió y no se pudo guardar. */
  readonly error?: string | null;
  readonly alCambiar: (cambio: CambioAjustes) => void;
  readonly alVolver: () => void;
}

export interface PropsPantallaDeAjustes extends Omit<PropsDeAjustes, 'alCambiar'> {
  /** Ya traducido por quien llama. */
  readonly titulo: string;
  readonly children: (ajustes: Ajustes) => ReactNode;
}

export function PantallaDeAjustes({
  titulo,
  ajustes,
  cargando = false,
  sinEnviar = false,
  error = null,
  alVolver,
  children,
}: PropsPantallaDeAjustes) {
  const { t } = useTranslation();

  if (cargando) {
    return (
      <PantallaBase titulo={titulo} mensajeCargando={t('perfil.cargando')} alVolver={alVolver} />
    );
  }

  return (
    <PantallaBase titulo={titulo} alVolver={alVolver} fallo={error}>
      {ajustes === null ? (
        // Enseñar los de partida como si fueran los suyos diría, por ejemplo, que no
        // hay bloqueo cuando sí lo hay.
        <EstadoVacio icono="sinConexion" tinte="neutro" mensaje={t('perfil.sinDatos')} />
      ) : (
        <Desplazable separacion="lg">
          {sinEnviar ? <Aviso icono="sinConexion" texto={t('perfil.sinEnviar')} /> : null}
          {children(ajustes)}
        </Desplazable>
      )}
    </PantallaBase>
  );
}

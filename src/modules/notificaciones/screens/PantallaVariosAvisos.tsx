// Lo que había en un aviso de varias cosas a la misma hora. Pantalla pura.
//
// El aviso solo dijo que eran varias: aquí, ya desbloqueada la aplicación, se ve cuáles.
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Desplazable } from '@shared/components/Desplazable';
import { ErrorDePantalla } from '@shared/components/ErrorDePantalla';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import type { NombreIcono } from '@shared/components/Icono';
import { PantallaBase } from '@shared/components/PantallaBase';
import { claveDeMotivo } from '@shared/services/notificaciones/aperturaDeNotificacion';
import type { Ruta } from '@shared/services/notificaciones/cargaRemota';
import type { LoSenalado } from '@shared/services/notificaciones/puertoNotificaciones';
import type { NombreTinte } from '@shared/theme/tokens';

/** De qué es cada una, con el icono y el color de su módulo. */
const DE_QUE = {
  Agenda: { icono: 'calendario', tinte: 'azul' },
  Habitos: { icono: 'habitos', tinte: 'oliva' },
  Iglesia: { icono: 'iglesia', tinte: 'arcilla' },
  Oracion: { icono: 'oracion', tinte: 'arcilla' },
  Personas: { icono: 'persona', tinte: 'arcilla' },
  Planes: { icono: 'planes', tinte: 'oliva' },
  Predicaciones: { icono: 'predicacion', tinte: 'azul' },
  Sermones: { icono: 'sermones', tinte: 'azul' },
} as const satisfies Partial<
  Record<Ruta, { readonly icono: NombreIcono; readonly tinte: NombreTinte }>
>;

const esConocida = (ruta: Ruta): ruta is keyof typeof DE_QUE => ruta in DE_QUE;

export interface UnoDeVarios {
  readonly de: LoSenalado;
  /** `null` si ya no está. Sin él, de eso solo se sabe de qué tipo es. */
  readonly titulo?: string | null | undefined;
}

export interface PropsPantallaVariosAvisos {
  readonly varios: readonly UnoDeVarios[];
  readonly cargando?: boolean;
  /** Si no se ha podido leer cómo se llaman. */
  readonly alReintentar?: (() => void) | undefined;
  readonly alAbrir: (uno: LoSenalado) => void;
}

export function PantallaVariosAvisos({
  varios,
  cargando = false,
  alReintentar,
  alAbrir,
}: PropsPantallaVariosAvisos) {
  const { t } = useTranslation();
  const titulo = t('variosAvisos.titulo');
  if (alReintentar !== undefined) {
    return (
      <PantallaBase titulo={titulo}>
        <ErrorDePantalla alReintentar={alReintentar} />
      </PantallaBase>
    );
  }
  if (cargando)
    return <PantallaBase titulo={titulo} mensajeCargando={t('variosAvisos.cargando')} />;

  const quedan = varios.filter((uno) => uno.titulo !== null);
  const yaNoEsta = t(claveDeMotivo('noExiste'));
  if (quedan.length === 0) {
    return (
      <PantallaBase titulo={titulo}>
        <EstadoVacio icono="notificaciones" mensaje={yaNoEsta} />
      </PantallaBase>
    );
  }
  return (
    <PantallaBase titulo={titulo} descripcion={t('variosAvisos.descripcion')}>
      <Desplazable separacion="md">
        <GrupoFilas>
          {quedan.map(({ de, titulo: suyo }) => {
            const conocida = esConocida(de.ruta) ? de.ruta : undefined;
            const deQue = t(
              conocida === undefined ? 'variosAvisos.de.otro' : `variosAvisos.de.${conocida}`,
            );
            return (
              <Fila
                key={`${de.ruta}/${de.entidadId}`}
                {...(conocida === undefined
                  ? { icono: 'notificaciones' as const }
                  : DE_QUE[conocida])}
                titulo={suyo ?? deQue}
                {...(suyo === undefined ? {} : { detalle: deQue })}
                alPulsar={() => alAbrir(de)}
              />
            );
          })}
        </GrupoFilas>
        {quedan.length === varios.length ? null : <Aviso texto={t('variosAvisos.faltaAlguno')} />}
      </Desplazable>
    </PantallaBase>
  );
}

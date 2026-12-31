// «Mi proceso» sin nadie todavía, o con más de una persona. Pantalla pura.
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Texto } from '@shared/components/Texto';
import type { CargaFallida } from '@shared/errores/fallos';

import type { MiAcompanamiento } from '../../use-cases/participar';
import { DeAntes } from './DeAntes';

export interface PropsPantallaRaiz {
  readonly mios: readonly MiAcompanamiento[];
  readonly cargando: boolean;
  /** No se ha podido preguntar al servidor, y tampoco hay nada visto antes. */
  readonly sinCargar: CargaFallida | null;
  readonly noDisponible: boolean;
  readonly alAbrir: (id: string) => void;
  readonly alEscribirCodigo: () => void;
  readonly alVerDerechos: () => void;
}

export function PantallaRaiz({
  mios,
  cargando,
  sinCargar,
  noDisponible,
  alAbrir,
  alEscribirCodigo,
  alVerDerechos,
}: PropsPantallaRaiz) {
  const { t } = useTranslation();
  const titulo = t('miProceso.titulo');
  if (cargando) return <PantallaBase titulo={titulo} mensajeCargando={t('comun.cargando')} />;
  const vivos = mios.filter(({ como }) => como !== 'terminado');
  const antes = <DeAntes mios={mios} alAbrir={alAbrir} />;
  return (
    <PantallaBase titulo={titulo}>
      <Desplazable separacion="lg">
        {noDisponible ? <Aviso texto={t('acompanamiento.errores.noDisponible')} /> : null}
        <AvisoDeCarga carga={sinCargar} />
        {/* Sin nadie ahora, lo de antes va delante: debajo del dibujo no se vería que está. */}
        {vivos.length === 0 ? antes : null}
        {vivos.length === 0 ? (
          <EstadoVacio
            icono="persona"
            tinte="arcilla"
            titulo={t('miProceso.vacio.titulo')}
            mensaje={t('miProceso.vacio.texto')}
          >
            {noDisponible ? null : (
              <>
                <Texto nivel="nota" tono="secundario" style={{ textAlign: 'center' }}>
                  {t('miProceso.vacio.pidelo')}
                </Texto>
                <Boton etiqueta={t('miProceso.tengoCodigo')} onPress={alEscribirCodigo} />
              </>
            )}
          </EstadoVacio>
        ) : (
          <Seccion titulo={t('miProceso.enMarcha')}>
            <GrupoFilas>
              {vivos.map(({ id, quien, como }) => (
                <Fila
                  key={id}
                  icono="persona"
                  tinte="arcilla"
                  titulo={quien === '' ? t('miProceso.aceptar.alguien') : quien}
                  {...(como === 'porEmpezar' ? { detalle: t('miProceso.porEmpezar') } : {})}
                  alPulsar={() => alAbrir(id)}
                />
              ))}
            </GrupoFilas>
            {noDisponible ? null : (
              <Boton
                variante="texto"
                compacto
                etiqueta={t('miProceso.otroCodigo')}
                onPress={alEscribirCodigo}
              />
            )}
          </Seccion>
        )}
        {vivos.length === 0 ? null : antes}
        <GrupoFilas>
          <Fila
            icono="seguridad"
            tinte="arcilla"
            titulo={t('miProceso.derechos.titulo')}
            alPulsar={alVerDerechos}
          />
        </GrupoFilas>
        <Texto nivel="nota" tono="secundario" style={{ textAlign: 'center' }}>
          {t('miProceso.vacio.alReves')}
        </Texto>
      </Desplazable>
    </PantallaBase>
  );
}

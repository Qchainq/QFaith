// «Leer juntos»: en cuáles se está, a cuáles se puede unir y cómo empezar otra. Pantalla
// pura.
import { useTranslation } from 'react-i18next';

import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import type { Sitio } from '@shared/components/sitio';

import { TarjetaDeLecturaEnGrupo } from '../components/TarjetaDeLecturaEnGrupo';
import { useFrasesDelGrupo } from '../hooks/useFrasesDelGrupo';
import type { LecturaDelGrupo, LecturasDelGrupo } from '../models/loDelGrupo';

export interface PropsPantallaLeerEnGrupo {
  /** `null` si el servidor todavía no sabe de esto. */
  readonly lo: LecturasDelGrupo | null;
  readonly hoy: string;
  /** Lo que se ve es de otro rato. */
  readonly deAntes: boolean;
  /** Lo que se acaba de hacer, ya traducido. */
  readonly hecho?: string | null;
  readonly sitio?: Sitio;
  readonly alReintentar: () => void;
  readonly alAbrir: (lectura: LecturaDelGrupo) => void;
  readonly alProponer: () => void;
  readonly alEscribirCodigo: () => void;
  /** Sin ella no se ofrece: no hay cómo llegar a Iglesia desde aquí. */
  readonly alIrALaIglesia?: (() => void) | undefined;
  readonly alVolver: () => void;
}

export function PantallaLeerEnGrupo({
  lo,
  hoy,
  deAntes,
  hecho = null,
  sitio,
  alReintentar,
  alAbrir,
  alProponer,
  alEscribirCodigo,
  alIrALaIglesia,
  alVolver,
}: PropsPantallaLeerEnGrupo) {
  const { t } = useTranslation();
  const frases = useFrasesDelGrupo(hoy);
  const base = {
    titulo: t('planes.grupo.titulo'),
    descripcion: t('planes.grupo.descripcion'),
    alVolver,
  };

  if (lo === null) {
    return (
      <PantallaBase {...base}>
        <Desplazable>
          <EstadoVacio
            icono="iglesia"
            tinte="oliva"
            titulo={t('planes.grupo.noDisponible.titulo')}
            mensaje={t('planes.grupo.noDisponible.mensaje')}
          />
        </Desplazable>
      </PantallaBase>
    );
  }

  if (lo.sitios.length === 0) {
    const cual = lo.esperando === null ? 'sinIglesia' : 'esperando';
    return (
      <PantallaBase {...base}>
        <Desplazable>
          <EstadoVacio
            icono="iglesia"
            tinte="arcilla"
            titulo={t(`planes.grupo.${cual}.titulo`)}
            mensaje={t(`planes.grupo.${cual}.mensaje`, { iglesia: lo.esperando })}
          >
            {alIrALaIglesia === undefined ? null : (
              <Boton etiqueta={t('planes.grupo.sinIglesia.ir')} onPress={alIrALaIglesia} />
            )}
          </EstadoVacio>
        </Desplazable>
      </PantallaBase>
    );
  }

  const enMarcha = lo.lecturas.filter(({ participo, cerrada }) => participo && !cerrada);
  const porUnirse = lo.lecturas.filter(({ participo }) => !participo);
  const terminadas = lo.lecturas.filter(({ participo, cerrada }) => participo && cerrada);
  const vacia = lo.lecturas.length === 0;
  // Se puede leer sin estar en ninguna, y con ella hay más: que se sepa, sin ponerlo delante.
  const conMiIglesia =
    alIrALaIglesia === undefined || lo.sitios.some(({ id }) => id !== null) ? null : (
      <GrupoFilas>
        <Fila
          icono="iglesia"
          tinte="arcilla"
          titulo={t('planes.grupo.conMiIglesia.titulo')}
          detalle={
            lo.esperando === null
              ? t('planes.grupo.conMiIglesia.detalle')
              : t('planes.grupo.conMiIglesia.esperando', { iglesia: lo.esperando })
          }
          alPulsar={alIrALaIglesia}
        />
      </GrupoFilas>
    );
  const aviso = (
    <>
      {hecho === null ? null : <Aviso clase="hecho" texto={hecho} />}
      {deAntes ? (
        <AvisoDeCarga
          carga={{ error: 'errores.cargar', alReintentar }}
          texto={t('planes.grupo.deAntes')}
        />
      ) : null}
    </>
  );

  if (vacia) {
    return (
      <PantallaBase {...base}>
        <Desplazable>
          {aviso}
          <EstadoVacio
            icono="iglesia"
            tinte="oliva"
            titulo={t('planes.grupo.vacia.titulo')}
            mensaje={t('planes.grupo.vacia.mensaje')}
          >
            <Boton
              icono="anadir"
              etiqueta={t('planes.grupo.proponer.titulo')}
              onPress={alProponer}
            />
            <Boton
              variante="texto"
              etiqueta={t('planes.grupo.codigo.titulo')}
              onPress={alEscribirCodigo}
            />
          </EstadoVacio>
          {conMiIglesia}
        </Desplazable>
      </PantallaBase>
    );
  }

  const tarjetas = (lecturas: readonly LecturaDelGrupo[]) =>
    lecturas.map((lectura) => (
      <TarjetaDeLecturaEnGrupo
        key={lectura.id}
        lectura={lectura}
        hoy={hoy}
        alAbrir={() => alAbrir(lectura)}
      />
    ));
  return (
    <PantallaBase {...base}>
      <Desplazable separacion="xl" sitio={sitio}>
        {aviso}
        {enMarcha.length === 0 ? null : (
          <Seccion titulo={t('planes.grupo.mias')}>{tarjetas(enMarcha)}</Seccion>
        )}
        {porUnirse.length === 0 ? null : (
          <Seccion titulo={t('planes.grupo.porUnirse')}>{tarjetas(porUnirse)}</Seccion>
        )}
        <Seccion titulo={t('planes.grupo.empezarOtra')}>
          <GrupoFilas>
            <Fila
              icono="anadir"
              tinte="oliva"
              titulo={t('planes.grupo.proponer.titulo')}
              detalle={t('planes.grupo.proponer.detalle')}
              alPulsar={alProponer}
            />
            <Fila
              icono="clave"
              tinte="dorado"
              titulo={t('planes.grupo.codigo.titulo')}
              detalle={t('planes.grupo.codigo.detalle')}
              alPulsar={alEscribirCodigo}
            />
          </GrupoFilas>
        </Seccion>
        {conMiIglesia}
        {terminadas.length === 0 ? null : (
          <Seccion titulo={t('planes.grupo.terminadas')}>
            <GrupoFilas>
              {terminadas.map((lectura) => (
                <Fila
                  key={lectura.id}
                  icono="hecho"
                  tinte="oliva"
                  titulo={lectura.titulo}
                  detalle={frases.conQuien(lectura)}
                  alPulsar={() => alAbrir(lectura)}
                />
              ))}
            </GrupoFilas>
          </Seccion>
        )}
      </Desplazable>
    </PantallaBase>
  );
}

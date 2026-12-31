// Lo que se prepara: arriba, con lo que se está; debajo, lo que viene, las ideas, las series
// y lo que ya se dio. Pantalla pura.
//
// Se dice cuándo es y por dónde se va, y nada más: ni lo que queda ni colores de alarma
// (invariante 12).
import { useTranslation } from 'react-i18next';

import { useDuracionLegible } from '@modules/agenda/components/organizar/aspecto';
import { diasEntre } from '@modules/agenda/models/repeticion';
import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import type { Sitio } from '@shared/components/sitio';
import { TarjetaConPaisaje } from '@shared/components/TarjetaConPaisaje';
import { diaDe } from '@shared/i18n/fechas';

import { ASPECTO_DEL_BLOQUE } from '../components/aspectoDelBloque';
import { useCuando } from '../components/cuando';
import { FilaDePredicacion } from '../components/FilaDePredicacion';
import type { Predicacion } from '../models/predicacion';
import { cuandoSeDio, repartir } from '../use-cases/gestionPredicaciones';
import { conLaQueSeEsta, paradaEnLaQueVa } from '../use-cases/paradas';
import { seriesDe } from '../use-cases/series';

/** De los que pueden tener muchas se enseñan unas cuantas, y más si se piden. */
export type GrupoLargo = 'sinFecha' | 'yaDadas';
export type CuantasSeVen = Readonly<Record<GrupoLargo, number>>;
export const AL_EMPEZAR: CuantasSeVen = { sinFecha: 5, yaDadas: 5 };
export const DE_UNA_VEZ = 20;
/** Más lejos, contar los días no ayuda: ya se ve la fecha. */
const SE_CUENTAN = 30;

export interface PropsPantallaListaPredicaciones {
  readonly predicaciones: readonly Predicacion[];
  /** Las que hay y no se pueden abrir aquí. */
  readonly ilegibles: number;
  readonly ahora: Date;
  /** Los minutos que hay apartados para preparar cada una. */
  readonly apartado?: ReadonlyMap<string, number>;
  readonly seVen: CuantasSeVen;
  readonly alVerMas: (grupo: GrupoLargo) => void;
  /** Por dónde se iba en la lista. */
  readonly sitio?: Sitio;
  readonly alCrear: () => void;
  readonly alAbrir: (id: string) => void;
  readonly alAbrirSerie: (nombre: string) => void;
  readonly alVerIlustraciones: () => void;
  /** Lleva a la búsqueda. */
  readonly alBuscar?: (() => void) | undefined;
}

export function PantallaListaPredicaciones({
  predicaciones,
  ilegibles,
  ahora,
  apartado,
  seVen,
  alVerMas,
  sitio,
  alCrear,
  alAbrir,
  alAbrirSerie,
  alVerIlustraciones,
  alBuscar,
}: PropsPantallaListaPredicaciones) {
  const { t } = useTranslation();
  const duracion = useDuracionLegible();
  const hoy = diaDe(ahora.toISOString());
  const cuando = useCuando(hoy);
  const grupos = repartir(predicaciones, ahora);
  const series = seriesDe(predicaciones);
  const vacia = predicaciones.length === 0;
  const laDeAhora = conLaQueSeEsta(grupos);

  const suTiempo = ({ id }: Predicacion): string => {
    const minutos = apartado?.get(id) ?? 0;
    return minutos === 0 ? '' : t('predicaciones.preparar.apartado', { tiempo: duracion(minutos) });
  };
  const enCuantos = ({ fecha }: Predicacion): string => {
    const faltan = fecha === null ? 0 : diasEntre(hoy, fecha);
    return faltan > 1 && faltan <= SE_CUENTAN ? t('predicaciones.dentroDe', { count: faltan }) : '';
  };

  const seccion = (cual: 'vienen' | GrupoLargo) => {
    // La de arriba ya se ve: dos veces la misma parecen dos.
    const suyas = grupos[cual].filter((una) => una !== laDeAhora);
    if (suyas.length === 0) return null;
    const cuantas = cual === 'vienen' ? suyas.length : seVen[cual];
    const titulo = t(`predicaciones.grupos.${cual}`);
    return (
      <Seccion titulo={titulo}>
        <GrupoFilas>
          {suyas.slice(0, cuantas).map((una) => (
            <FilaDePredicacion
              key={una.id}
              predicacion={una}
              cuando={cuando(cuandoSeDio(una, ahora) ?? una)}
              alAbrir={() => alAbrir(una.id)}
            />
          ))}
        </GrupoFilas>
        {cual === 'vienen' || suyas.length <= cuantas ? null : (
          <Boton
            variante="texto"
            compacto
            etiqueta={t('predicaciones.verMas')}
            accessibilityLabel={t('predicaciones.verMasDe', { grupo: titulo })}
            onPress={() => alVerMas(cual)}
          />
        )}
      </Seccion>
    );
  };

  return (
    <PantallaBase
      titulo={t('predicaciones.titulo')}
      descripcion={t('explorar.paraQue.predicaciones')}
      // Preparar otra está en el «+» de la barra. Sin ninguna no hay nada que buscar.
      botones={
        vacia || alBuscar === undefined
          ? []
          : [{ icono: 'buscar', etiqueta: t('predicaciones.buscar'), alPulsar: alBuscar }]
      }
    >
      <Desplazable separacion="lg" sitio={sitio}>
        {ilegibles === 0 ? null : (
          <Aviso texto={t('predicaciones.ilegibles', { count: ilegibles })} />
        )}
        {vacia ? (
          <EstadoVacio
            loTuyo
            icono="predicacion"
            tinte="azul"
            titulo={t('predicaciones.vacio.titulo')}
            mensaje={t('predicaciones.vacio.texto')}
          >
            <Boton icono="anadir" etiqueta={t('predicaciones.nueva')} onPress={alCrear} />
          </EstadoVacio>
        ) : null}
        {laDeAhora === null ? null : (
          <TarjetaConPaisaje
            accion={t('predicaciones.lista.seguir')}
            titulo={laDeAhora.titulo}
            detalle={[
              cuando(laDeAhora) ?? t('predicaciones.lista.sinFecha'),
              enCuantos(laDeAhora),
              t('predicaciones.lista.vasPor', {
                parada: t(`predicaciones.paradas.${paradaEnLaQueVa(laDeAhora)}.nombre`),
              }),
              suTiempo(laDeAhora),
            ]
              .filter((parte) => parte !== '')
              .join('\n')}
            alPulsar={() => alAbrir(laDeAhora.id)}
          />
        )}
        {seccion('vienen')}
        {seccion('sinFecha')}
        {series.length === 0 ? null : (
          <Seccion titulo={t('predicaciones.serie.todas')}>
            <GrupoFilas>
              {series.map(({ nombre, suyas }) => (
                <Fila
                  key={nombre}
                  icono="organizar"
                  tinte="azul"
                  titulo={nombre}
                  detalle={t('predicaciones.serie.cuantas', { count: suyas.length })}
                  alPulsar={() => alAbrirSerie(nombre)}
                />
              ))}
            </GrupoFilas>
          </Seccion>
        )}
        {seccion('yaDadas')}
        <GrupoFilas>
          <Fila
            {...ASPECTO_DEL_BLOQUE.ilustracion}
            titulo={t('predicaciones.ilustraciones.titulo')}
            detalle={t('predicaciones.ilustraciones.descripcion')}
            alPulsar={alVerIlustraciones}
          />
        </GrupoFilas>
      </Desplazable>
    </PantallaBase>
  );
}

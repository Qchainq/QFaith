// Sermones y notas. Pantalla pura.
//
// El aviso de que las notas son privadas va arriba y siempre visible: es lo
// que permite escribir con libertad durante una predicación, y quien no lo
// sepa no lo hará.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Boton } from '@shared/components/Boton';
import { Casilla } from '@shared/components/Casilla';
import { Desplazable } from '@shared/components/Desplazable';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import type { Sitio } from '@shared/components/sitio';
import type { CargaFallida } from '@shared/errores/fallos';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import type { Referencia } from '@shared/services/contenido/referencia';
import { useTema } from '@shared/theme/ProveedorTema';

import { PasajesDelSermon } from '../components/PasajesDelSermon';
import type { AccionSermon, NotaSermon } from '../models/sermon';
import type { SermonConNotas } from '../use-cases/gestionSermones';

export interface PropsPantallaSermones {
  readonly sermones: readonly SermonConNotas[];
  readonly notasSueltas: readonly NotaSermon[];
  readonly acciones: readonly AccionSermon[];
  /** Lo que ya se hizo. Se enseña si se pide. */
  readonly hechas: readonly AccionSermon[];
  readonly ilegibles: number;
  /** Clave de i18n de lo último que se pulsó y no salió. */
  readonly fallo?: string | null;
  /** Lo que publica la iglesia necesita Internet; las notas propias, no. */
  readonly sinSermones?: CargaFallida | null;
  readonly sinAcciones?: CargaFallida | null;
  readonly cargando?: boolean;
  /** Por dónde se iba en la lista. */
  readonly sitio?: Sitio;
  readonly alEscribirNota: (sermonId: string | null) => void;
  readonly alAbrirNota: (nota: NotaSermon) => void;
  readonly alNuevaAccion: () => void;
  readonly alAbrirAccion: (accion: AccionSermon) => void;
  readonly alAlternarHecha: (id: string) => void;
  /** Abre un pasaje en la Biblia. */
  readonly alLeer?: ((pasaje: Referencia) => void) | undefined;
}

export function PantallaSermones({
  sermones,
  notasSueltas,
  acciones,
  hechas,
  ilegibles,
  fallo = null,
  sinSermones = null,
  sinAcciones = null,
  cargando = false,
  sitio,
  alEscribirNota,
  alAbrirNota,
  alNuevaAccion,
  alAbrirAccion,
  alAlternarHecha,
  alLeer,
}: PropsPantallaSermones) {
  const { t } = useTranslation();
  const tema = useTema();
  const legible = useFechaLegible();
  const [conHechas, setConHechas] = useState(false);

  if (cargando) {
    return <PantallaBase titulo={t('sermones.titulo')} mensajeCargando={t('sermones.cargando')} />;
  }

  const filaDeNota = (nota: NotaSermon) => (
    <Fila
      key={nota.id}
      icono="diario"
      titulo={nota.texto.slice(0, 60)}
      alPulsar={() => alAbrirNota(nota)}
    />
  );

  const casillaDe = (accion: AccionSermon) => (
    <Casilla
      key={accion.id}
      etiqueta={accion.texto}
      detalle={
        accion.fechaLimite === null ? t('sermones.acciones.sinFecha') : legible(accion.fechaLimite)
      }
      marcada={accion.completadaEn !== null}
      alCambiar={() => alAlternarHecha(accion.id)}
      alAbrir={() => alAbrirAccion(accion)}
    />
  );

  return (
    <PantallaBase
      titulo={t('sermones.titulo')}
      descripcion={t('sermones.descripcion')}
      fallo={fallo}
    >
      <Desplazable separacion="lg" sitio={sitio}>
        {ilegibles > 0 ? <Aviso texto={t('sermones.ilegibles', { count: ilegibles })} /> : null}

        {sinSermones !== null ? (
          <Seccion titulo={t('sermones.deTuIglesia')}>
            <AvisoDeCarga carga={sinSermones} />
          </Seccion>
        ) : sermones.length === 0 ? (
          <EstadoVacio icono="sermones" mensaje={t('sermones.sinSermones')} />
        ) : (
          sermones.map(({ sermon, notas }) => (
            <Superficie key={sermon.id} separacion="md">
              <View>
                <Texto nivel="nota" tono="tenue">
                  {[sermon.predicador, sermon.fecha === null ? null : legible(sermon.fecha)]
                    .filter(Boolean)
                    .join(' · ')}
                </Texto>
                <Texto nivel="subtitulo">{sermon.titulo ?? t('sermones.titulo')}</Texto>
                {sermon.resumen === null ? null : (
                  <Texto
                    nivel="texto"
                    tono="secundario"
                    numberOfLines={3}
                    style={{ marginTop: tema.espaciado.xs }}
                  >
                    {sermon.resumen}
                  </Texto>
                )}
              </View>

              <PasajesDelSermon referencias={sermon.referencias} alLeer={alLeer} />

              {notas.length === 0 ? null : <View>{notas.map(filaDeNota)}</View>}

              <Boton
                variante="secundario"
                icono="anadir"
                etiqueta={t('sermones.nuevaNota')}
                onPress={() => alEscribirNota(sermon.id)}
              />
            </Superficie>
          ))
        )}

        <Seccion titulo={t('sermones.notasPropias')}>
          {notasSueltas.length === 0 ? (
            <Texto nivel="nota" tono="secundario">
              {t('sermones.sinNotas')}
            </Texto>
          ) : (
            <GrupoFilas>{notasSueltas.map(filaDeNota)}</GrupoFilas>
          )}
          <Boton
            variante="secundario"
            icono="anadir"
            etiqueta={t('sermones.nuevaNota')}
            onPress={() => alEscribirNota(null)}
          />
        </Seccion>

        <Seccion titulo={t('sermones.acciones.titulo')}>
          {sinAcciones !== null ? (
            <AvisoDeCarga carga={sinAcciones} />
          ) : acciones.length === 0 ? (
            <Texto nivel="nota" tono="secundario">
              {t('sermones.acciones.sinAcciones')}
            </Texto>
          ) : (
            <GrupoFilas>{acciones.map(casillaDe)}</GrupoFilas>
          )}
          <Boton
            variante="secundario"
            icono="anadir"
            etiqueta={t('sermones.acciones.nueva')}
            onPress={alNuevaAccion}
          />
          {hechas.length === 0 ? null : (
            <>
              <Boton
                variante="texto"
                etiqueta={
                  conHechas
                    ? t('sermones.acciones.ocultarHechas')
                    : t('sermones.acciones.verHechas', { count: hechas.length })
                }
                onPress={() => setConHechas(!conHechas)}
              />
              {conHechas ? <GrupoFilas>{hechas.map(casillaDe)}</GrupoFilas> : null}
            </>
          )}
        </Seccion>
      </Desplazable>
    </PantallaBase>
  );
}

// A qué se quedó en las reuniones: lo propio y lo que tienen otros.
//
// Lo acordado se pierde porque nadie lo vuelve a sacar. Por eso cada persona acaba con la próxima
// vez que se la ve: de un toque, lo que tiene pasa a los puntos por tratar de esa reunión. Se dice
// quién tiene cada cosa y no cuánto tarda (invariante 12).
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Casilla } from '@shared/components/Casilla';
import { Desplazable } from '@shared/components/Desplazable';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { PantallaBase } from '@shared/components/PantallaBase';
import { PantallaConError } from '@shared/components/PantallaConError';
import { Seccion } from '@shared/components/Seccion';
import { diaEnFrase } from '@shared/i18n/fechas';
import { useTema } from '@shared/theme/ProveedorTema';

import { useDiaEnMedio, useParaCuando, useTituloDeEncuentro } from '../../components/aspecto';
import { HojaDeCompromiso } from '../../components/ver/HojaDeCompromiso';
import { suDia, useCompromisos } from '../../hooks/useCompromisos';
import { estaHecha } from '../../models/apunte';
import { sePuedeLlevar, type Compromiso } from '../../use-cases/organizar/compromisos';
import type { PropsHerramienta } from './herramienta';

export function Compromisos({
  agenda: { hay },
  cuando,
  conocidos,
  alVolver,
  alAbrirApunte,
  alAbrirEncuentro,
  alEscribir,
}: PropsHerramienta) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const { hoy } = cuando;
  const paraCuando = useParaCuando(hoy);
  const enFrase = useDiaEnMedio(hoy);
  const tituloDe = useTituloDeEncuentro();
  const lo = useCompromisos(hay.apuntes, conocidos, cuando);
  const [abierto, setAbierto] = useState<string | null>(null);
  const [verCumplidos, setVerCumplidos] = useState(false);
  const titulo = t('agenda.organizar.compromisos.titulo');

  if (lo.sinCargar !== null) {
    return <PantallaConError titulo={titulo} carga={lo.sinCargar} alVolver={alVolver} />;
  }
  const { mios, deOtros, cumplidos } = lo.compromisos;
  const elAbierto = [...mios, ...deOtros.flatMap(({ cosas }) => cosas)].find(
    ({ apunte: { id } }) => id === abierto,
  );
  const cerrar = (): void => setAbierto(null);

  /** «Para mañana», «Era para el sábado». */
  const paraElDia = (dia: string): string => {
    const visto = diaEnFrase(dia, i18n.language, hoy);
    return visto.cual === 'otro'
      ? t(`agenda.organizar.compromisos.para.${dia < hoy ? 'pasado' : 'otro'}`, {
          dia: visto.escrito,
        })
      : t(`agenda.organizar.compromisos.para.${visto.cual}`);
  };
  const deDonde = ({ de }: Compromiso): string | null =>
    de === null ? null : t('agenda.organizar.compromisos.de', { reunion: tituloDe(de) });
  const suFila = (uno: Compromiso): React.JSX.Element => {
    const { apunte } = uno;
    const dia = suDia(apunte, hoy);
    const seHablaEn = lo.dondeSeHabla(uno);
    const detalle = [
      dia === '' ? null : paraElDia(dia),
      // Dónde se va a hablar dice más que de dónde salió, que está al abrirlo.
      seHablaEn === null
        ? deDonde(uno)
        : t('agenda.organizar.compromisos.yaVa', {
            reunion: tituloDe(seHablaEn),
            dia: enFrase(seHablaEn.dia),
          }),
    ]
      .filter((parte) => parte !== null)
      .join(' · ');
    return (
      <View key={apunte.id} style={{ paddingVertical: espaciado.xs }}>
        <Casilla
          etiqueta={apunte.titulo}
          {...(detalle === '' ? {} : { detalle })}
          marcada={estaHecha({ apunte, dia })}
          alCambiar={() => lo.marcar(uno)}
          alAbrir={() => {
            lo.olvidarFallo();
            setAbierto(apunte.id);
          }}
        />
      </View>
    );
  };
  /** Con qué se acaba lo de una persona: la próxima vez que se la ve. */
  const suProxima = (quien: string, cosas: readonly Compromiso[]): React.JSX.Element | null => {
    const porHablar = cosas.filter((uno) => sePuedeLlevar(uno) && lo.dondeSeHabla(uno) === null);
    const [primera] = porHablar;
    // Todo tiene ya su reunión, y cada cosa dice cuál.
    if (primera === undefined) return null;
    const [proxima] = lo.proximasDe(primera);
    if (proxima === undefined) {
      return (
        <Fila
          key="proxima"
          icono="anadir"
          titulo={t('agenda.organizar.compromisos.proxima.quedar', { quien })}
          detalle={t('agenda.organizar.compromisos.proxima.sinReunion')}
          alPulsar={() => alEscribir({ clase: 'cita', personas: quien })}
        />
      );
    }
    const { de, hora } = proxima;
    return (
      <Fila
        key="proxima"
        icono="pasoA"
        tinte="arcilla"
        titulo={t('agenda.organizar.compromisos.proxima.llevar', {
          count: porHablar.length,
          reunion: tituloDe(de),
        })}
        detalle={paraCuando({ dia: de.dia, hora }) ?? ''}
        deshabilitada={lo.trabajando}
        alPulsar={() => lo.llevar(porHablar, de)}
      />
    );
  };

  const sinNada = mios.length === 0 && deOtros.length === 0;
  return (
    <PantallaBase
      titulo={titulo}
      {...(sinNada ? {} : { descripcion: t('agenda.organizar.compromisos.descripcion') })}
      cabeceraSeVa
      alVolver={alVolver}
      fallo={lo.fallo}
      {...(lo.cargando ? { mensajeCargando: t('agenda.cargando') } : {})}
      encima={
        elAbierto === undefined
          ? null
          : {
              titulo: elAbierto.apunte.titulo,
              comoHoja: true,
              alCerrar: cerrar,
              contenido: (
                <HojaDeCompromiso
                  compromiso={elAbierto}
                  hoy={hoy}
                  proximas={lo.proximasDe(elAbierto)}
                  seHablaEn={lo.dondeSeHabla(elAbierto)}
                  alPonerDia={(dia) => {
                    lo.ponerDia(elAbierto, dia);
                    cerrar();
                  }}
                  alLlevar={(a) => {
                    lo.llevar([elAbierto], a);
                    cerrar();
                  }}
                  alNoLlevar={(a) => {
                    lo.noLlevar(elAbierto, a);
                    cerrar();
                  }}
                  alAbrir={() =>
                    alAbrirApunte({ id: elAbierto.apunte.id, dia: suDia(elAbierto.apunte, hoy) })
                  }
                  alVerReunion={alAbrirEncuentro}
                />
              ),
            }
      }
    >
      {lo.cargando ? undefined : (
        <Desplazable separacion="lg">
          {sinNada ? (
            <EstadoVacio
              loTuyo
              icono="reunion"
              titulo={t('agenda.organizar.compromisos.vacio.titulo')}
              mensaje={t('agenda.organizar.compromisos.vacio.texto')}
            />
          ) : null}
          {mios.length === 0 ? null : (
            <Seccion titulo={t('agenda.organizar.compromisos.mios')}>
              <GrupoFilas>{mios.map(suFila)}</GrupoFilas>
            </Seccion>
          )}
          {deOtros.map(({ quien, cosas }) => (
            <Seccion key={quien} titulo={t('agenda.organizar.compromisos.deQuien', { quien })}>
              <GrupoFilas>
                {cosas.map(suFila)}
                {suProxima(quien, cosas)}
              </GrupoFilas>
            </Seccion>
          ))}
          {cumplidos.length === 0 ? null : verCumplidos ? (
            <Seccion titulo={t('agenda.organizar.compromisos.losCumplidos')}>
              <GrupoFilas>
                {cumplidos.map((uno) => {
                  const detalle = [uno.apunte.encargadaA, deDonde(uno) ?? '']
                    .filter((parte) => parte !== '')
                    .join(' · ');
                  return (
                    <View key={uno.apunte.id} style={{ paddingVertical: espaciado.xs }}>
                      <Casilla
                        etiqueta={uno.apunte.titulo}
                        {...(detalle === '' ? {} : { detalle })}
                        marcada
                        alCambiar={() => lo.marcar(uno)}
                        alAbrir={() =>
                          alAbrirApunte({ id: uno.apunte.id, dia: uno.apunte.fecha ?? '' })
                        }
                      />
                    </View>
                  );
                })}
              </GrupoFilas>
            </Seccion>
          ) : (
            <Boton
              variante="texto"
              etiqueta={t('agenda.organizar.compromisos.cumplidos', { count: cumplidos.length })}
              onPress={() => setVerCumplidos(true)}
            />
          )}
        </Desplazable>
      )}
    </PantallaBase>
  );
}

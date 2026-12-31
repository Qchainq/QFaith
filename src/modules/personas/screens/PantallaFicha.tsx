// La ficha de alguien: lo que se puede hacer con ella y lo que hay suyo en cada sitio.
// Pantalla pura. De lo que no hay nada no se dice nada.
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import type { Ocasion } from '@modules/agenda/models/apunte';
import { claveDeEncuentro } from '@modules/agenda/models/clave';
import type { Encuentro } from '@modules/agenda/models/encuentro';
import { reunirTareas } from '@modules/agenda/use-cases/reunirDias';
import type { Peticion } from '@modules/oracion/models/peticion';
import { Aviso } from '@shared/components/Aviso';
import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { BotonConPregunta } from '@shared/components/BotonConPregunta';
import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Monograma } from '@shared/components/Monograma';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useIntento, type CargaFallida } from '@shared/errores/fallos';
import { enumerar } from '@shared/i18n/enumerar';
import { diaDe, fechaBreve } from '@shared/i18n/fechas';
import { cumpleLegible } from '@shared/services/contenido/enPalabras';
import { fragmento } from '@shared/services/contenido/palabras';

import { useCuando } from '../components/aspecto';
import { Primeras } from '../components/Primeras';
import type { Persona } from '../models/persona';
import { charlasDe, citasDe, type Momento } from '../use-cases/loQueViene';
import type { LoSuyo } from '../use-cases/repartir';

/** De lo que se habló, lo que cabe en un par de renglones. */
const PRINCIPIO = 110;

/** Las que siguen vivas, delante. */
const TURNO: Readonly<Record<Peticion['estado'], number>> = { active: 0, answered: 1, archived: 2 };

export interface PropsPantallaFicha {
  readonly persona: Persona;
  readonly suyo: LoSuyo;
  readonly momento: Momento;
  readonly faltaAlgo?: CargaFallida | null;
  readonly alProponerCita: () => void;
  readonly alAnotarCharla: () => void;
  readonly alPedirOracion: () => void;
  readonly alAbrirDeLaAgenda: (clave: string) => void;
  readonly alAbrirOracion: (id: string) => void;
  readonly alEditar: () => void;
  readonly alEliminar: () => Promise<void>;
  readonly alVolver: () => void;
}

export function PantallaFicha({
  persona: { nombre, notas, cumple, avisoDeCumple, cadaCuanto },
  suyo,
  momento: { hoy, hora },
  faltaAlgo = null,
  alProponerCita,
  alAnotarCharla,
  alPedirOracion,
  alAbrirDeLaAgenda,
  alAbrirOracion,
  alEditar,
  alEliminar,
  alVolver,
}: PropsPantallaFicha) {
  const { t, i18n } = useTranslation();
  const idioma = i18n.language;
  const cuando = useCuando(hoy);
  const { error, intentar } = useIntento();

  const { proximas, pasadas } = useMemo(() => citasDe(suyo, { hoy, hora }), [suyo, hoy, hora]);
  const charlas = useMemo(() => charlasDe(suyo, hoy), [suyo, hoy]);
  const encargos = useMemo(
    () => reunirTareas({ apuntes: suyo.encargos }, hoy).encargadas,
    [suyo.encargos, hoy],
  );
  const peticiones = useMemo(
    () => [...suyo.peticiones].sort((una, otra) => TURNO[una.estado] - TURNO[otra.estado]),
    [suyo.peticiones],
  );

  const cita = ({ apunte, dia }: Ocasion) => (
    <Fila
      key={apunte.id}
      icono="calendario"
      tinte="azul"
      titulo={apunte.titulo}
      detalle={cuando(dia, apunte.hora)}
      alPulsar={() => alAbrirDeLaAgenda(apunte.id)}
    />
  );
  /** El principio de lo que se habló. Si no se escribió nada, los puntos que se trataron. */
  const loHablado = ({ notas: escrito, puntos, titulo }: Encuentro): string => {
    const tratados = puntos.filter(({ hecho }) => hecho).map(({ texto }) => texto);
    const todo = [escrito.trim(), tratados.join(' · '), titulo].find((uno) => uno !== '') ?? '';
    return fragmento(todo, [], PRINCIPIO)
      .map(({ texto }) => texto)
      .join('');
  };
  const comoVa = ({ estado, respondidaEn }: Peticion): string | null => {
    if (estado === 'active') return null;
    return estado === 'answered' && respondidaEn !== null
      ? t('oracion.respondidaEl', { fecha: fechaBreve(diaDe(respondidaEn), idioma, hoy) })
      : t(`oracion.estados.${estado}`);
  };

  return (
    <PantallaBase
      titulo={nombre}
      junto={<Monograma nombre={nombre} tamano="grande" enBlanco />}
      alVolver={alVolver}
      fallo={error}
      botones={[{ icono: 'editar', etiqueta: t('personas.editar'), alPulsar: alEditar }]}
    >
      <Desplazable separacion="lg">
        <GrupoFilas>
          <Fila
            icono="calendario"
            tinte="azul"
            titulo={t('personas.ficha.proponerCita')}
            alPulsar={alProponerCita}
          />
          <Fila
            icono="reunion"
            tinte="azul"
            titulo={t('personas.ficha.anotarCharla')}
            alPulsar={alAnotarCharla}
          />
          <Fila
            icono="oracion"
            tinte="arcilla"
            titulo={t('personas.ficha.pedir', { nombre })}
            alPulsar={alPedirOracion}
          />
        </GrupoFilas>

        <AvisoDeCarga carga={faltaAlgo} texto={t('personas.faltaAlgo')} />
        {(['dudosos', 'compartidos'] as const).map((cuales) =>
          suyo[cuales].length === 0 ? null : (
            <Aviso
              key={cuales}
              texto={t(`personas.ficha.${cuales}`, {
                nombres: enumerar(
                  suyo[cuales].map((escrito) => t('personas.ficha.escrito', { nombre: escrito })),
                  idioma,
                ),
              })}
            />
          ),
        )}

        <Primeras titulo={t('personas.ficha.proximas')} todas={proximas} pintar={cita} />
        <Primeras titulo={t('personas.ficha.pasadas')} todas={pasadas} pintar={cita} />
        <Primeras
          titulo={t('personas.ficha.encargos')}
          todas={encargos}
          pintar={({ id, titulo, dia, hora: aLas }) => (
            <Fila
              key={id}
              icono="tarea"
              tinte="dorado"
              titulo={titulo}
              {...(dia === '' ? {} : { detalle: cuando(dia, aLas) })}
              alPulsar={() => alAbrirDeLaAgenda(id)}
            />
          )}
        />
        <Primeras
          titulo={t('personas.ficha.oraciones', { count: peticiones.length, nombre })}
          todas={peticiones}
          pintar={(peticion) => {
            const detalle = comoVa(peticion);
            return (
              <Fila
                key={peticion.id}
                icono="oracion"
                tinte="arcilla"
                titulo={peticion.titulo}
                {...(detalle === null ? {} : { detalle })}
                alPulsar={() => alAbrirOracion(peticion.id)}
              />
            );
          }}
        />
        <Primeras
          titulo={t('personas.ficha.charlas')}
          todas={charlas}
          pintar={(charla) => {
            const detalle = loHablado(charla);
            return (
              <Fila
                key={charla.id}
                icono="reunion"
                tinte="azul"
                titulo={cuando(charla.dia)}
                {...(detalle === '' ? {} : { detalle })}
                alPulsar={() => alAbrirDeLaAgenda(claveDeEncuentro(charla.id))}
              />
            );
          }}
        />

        {notas === '' ? null : (
          <Seccion titulo={t('personas.ficha.notas')}>
            <Superficie>
              <Texto selectable>{notas}</Texto>
            </Superficie>
          </Seccion>
        )}
        {cumple === null && cadaCuanto === null ? null : (
          <GrupoFilas>
            {cadaCuanto === null ? null : (
              <Fila
                icono="repetir"
                tinte="arcilla"
                titulo={t(`personas.ficha.verle.${cadaCuanto}`)}
              />
            )}
            {cumple === null ? null : (
              <Fila
                icono="servicio"
                tinte="oliva"
                titulo={t('personas.ficha.cumple', { dia: cumpleLegible(cumple, idioma) })}
                {...(avisoDeCumple ? { detalle: t('personas.ficha.conAviso') } : {})}
              />
            )}
          </GrupoFilas>
        )}

        <BotonConPregunta
          etiqueta={t('personas.ficha.quitar')}
          pregunta={t('personas.ficha.quitarPregunta')}
          confirmar={t('personas.ficha.quitarConfirmar')}
          alConfirmar={() => void intentar(alEliminar, 'errores.eliminar')}
        />
      </Desplazable>
    </PantallaBase>
  );
}

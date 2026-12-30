// Un evento de la iglesia: qué es, cuándo y dónde. Pantalla pura.
//
// Con el título, el día y la hora basta. Lo demás está debajo, para cuando haga falta.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard } from 'react-native';

import { PreguntaDeAlcance } from '@modules/agenda/components/PreguntaDeAlcance';
import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { CampoFecha } from '@shared/components/CampoFecha';
import { CampoHora } from '@shared/components/CampoHora';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Contador } from '@shared/components/Contador';
import { Desplazable } from '@shared/components/Desplazable';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Interruptor } from '@shared/components/Interruptor';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { Opciones } from '@shared/components/Opciones';
import { PantallaBase } from '@shared/components/PantallaBase';
import { useIntento } from '@shared/errores/fallos';
import { moverDia } from '@shared/i18n/calendario';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import {
  LARGOS,
  MAXIMO_DE_PLAZAS,
  MAXIMO_DE_SEMANAS,
} from '@shared/services/supabase/repositorioOrganizarIglesia';

import type { FormularioEvento } from '../models/organizar';
import { juntarConLoDeAhora } from '../use-cases/juntarConLoDeAhora';

/** Con cuántas se empieza al decir que las hay: un salón pequeño, o un par de meses. */
const PLAZAS_DE_PARTIDA = 20;
const SEMANAS_DE_PARTIDA = 8;

export interface PropsPantallaEscribirEvento {
  readonly partida: FormularioEvento;
  readonly esNuevo: boolean;
  readonly aMedias?: AMedias<FormularioEvento>;
  /** Quedan otros de la misma serie después: hay que saber a cuántos afecta. */
  readonly hayMas?: boolean;
  /** Para quién puede ser. En uno que ya existe no se cambia. */
  readonly grupos: readonly { readonly id: string; readonly nombre: string }[];
  /** También para toda la iglesia, y no solo para un grupo. */
  readonly paraTodos: boolean;
  /** Cómo está ahora, si ya existe: alguien más ha podido cambiarlo. */
  readonly leerLoDeAhora?: (() => Promise<FormularioEvento | null>) | undefined;
  readonly alGuardar: (escrito: FormularioEvento, yLosSiguientes: boolean) => Promise<void>;
  readonly alCancelar: () => void;
}

export function PantallaEscribirEvento({
  partida,
  esNuevo,
  aMedias,
  hayMas = false,
  grupos,
  paraTodos,
  leerLoDeAhora,
  alGuardar,
  alCancelar,
}: PropsPantallaEscribirEvento) {
  const { t } = useTranslation();
  const legible = useFechaLegible();
  const formulario = useFormulario<FormularioEvento>({
    partida,
    esNuevo,
    aMedias,
    loQueCuenta: ({ id: _, ...escrito }) => escrito,
  });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  const { error, enMarcha, intentar, olvidar } = useIntento();
  const [preguntando, setPreguntando] = useState(false);

  const guardar = (yLosSiguientes: boolean) =>
    intentar(async () => {
      await alGuardar(await juntarConLoDeAhora(formulario, leerLoDeAhora), yLosSiguientes);
      await descartar();
    }, 'errores.guardar').then((bien) => {
      // La pregunta taparía el aviso.
      if (!bien) setPreguntando(false);
    });

  const { fecha, semanas, plazas } = valores;
  /** Lo que más se olvida: al ponerlo, el aviso de que falta se va. */
  const ponerCuando = (cambio: Partial<FormularioEvento>): void => {
    olvidar();
    cambiar(cambio);
  };
  return (
    <PantallaBase
      forma="formulario"
      titulo={t(`iglesia.organizar.evento.${esNuevo ? 'nuevo' : 'editar'}`)}
      alVolver={alCancelar}
      volverInactivo={enMarcha}
      sinGuardar={sinGuardar}
      alDescartar={() => void descartar()}
      fallo={error}
      guardar={{
        etiqueta: t(enMarcha ? 'comun.guardando' : 'comun.guardar'),
        cargando: enMarcha,
        deshabilitado: valores.titulo.trim() === '',
        alPulsar: () => {
          Keyboard.dismiss();
          if (hayMas) setPreguntando(true);
          else void guardar(false);
        },
      }}
      pie={
        preguntando ? (
          <PreguntaDeAlcance
            titulo={t('agenda.alcance.titulo')}
            yaPaso={false}
            trabajando={enMarcha}
            alElegir={(alcance) => void guardar(alcance === 'siguientes')}
            alCerrar={() => setPreguntando(false)}
          />
        ) : undefined
      }
    >
      <Desplazable separacion="ml">
        <AvisoDeBorrador formulario={formulario} />
        <CampoTexto
          etiqueta={t('iglesia.organizar.evento.titulo')}
          placeholder={t('iglesia.organizar.evento.tituloEjemplo')}
          value={valores.titulo}
          onChangeText={(titulo) => cambiar({ titulo })}
          maxLength={LARGOS.tituloDeEvento}
        />
        <CampoFecha
          etiqueta={t('iglesia.organizar.evento.dia')}
          valor={fecha}
          cuando="porVenir"
          obligatoria
          alCambiar={(dia) =>
            ponerCuando({
              fecha: dia,
              // Acabar antes de empezar no puede ser.
              ...(valores.fechaFin !== '' && valores.fechaFin <= dia ? { fechaFin: '' } : {}),
            })
          }
        />
        <CampoHora
          etiqueta={t('agenda.escribir.empieza')}
          conAyuda
          valor={valores.hora}
          alCambiar={(hora) => ponerCuando({ hora })}
        />
        <CampoHora
          etiqueta={t('agenda.escribir.acaba')}
          opcional
          valor={valores.horaFin}
          alCambiar={(horaFin) => ponerCuando({ horaFin })}
        />
        {fecha === '' ? null : (
          // Un retiro o un campamento duran varios días.
          <CampoFecha
            etiqueta={t('agenda.escribir.acabaEl')}
            valor={valores.fechaFin}
            desde={fecha}
            cuando="porVenir"
            opcional
            alCambiar={(dia) => cambiar({ fechaFin: dia === fecha ? '' : dia })}
          />
        )}
        <CampoTexto
          etiqueta={t('iglesia.organizar.evento.lugar')}
          opcional
          value={valores.lugar}
          onChangeText={(lugar) => cambiar({ lugar })}
          maxLength={LARGOS.lugarDeEvento}
        />
        <CampoTexto
          etiqueta={t('iglesia.organizar.evento.descripcion')}
          opcional
          value={valores.descripcion}
          onChangeText={(descripcion) => cambiar({ descripcion })}
          multiline
          lineas={3}
          maxLength={LARGOS.descripcionDeEvento}
        />
        {esNuevo && grupos.length > 0 ? (
          <Opciones<string | null>
            titulo={t('iglesia.organizar.evento.paraQuien')}
            opciones={[
              ...(paraTodos
                ? [{ valor: null, etiqueta: t('iglesia.organizar.evento.deTodos') }]
                : []),
              ...grupos.map(({ id, nombre }) => ({ valor: id, etiqueta: nombre })),
            ]}
            valor={valores.grupoId}
            alElegir={(grupoId) => cambiar({ grupoId })}
          />
        ) : null}
        {esNuevo ? (
          <>
            <GrupoFilas>
              <Interruptor
                icono="repetir"
                etiqueta={t('iglesia.organizar.evento.cadaSemana')}
                valor={semanas > 1}
                alCambiar={(si) => cambiar({ semanas: si ? SEMANAS_DE_PARTIDA : 1 })}
              />
            </GrupoFilas>
            {semanas > 1 ? (
              <Contador
                titulo={t('iglesia.organizar.evento.cuantasSemanas')}
                unidad={
                  fecha === ''
                    ? t('iglesia.organizar.evento.semanas', { count: semanas })
                    : t('iglesia.organizar.evento.hastaEl', {
                        fecha: legible(moverDia(fecha, (semanas - 1) * 7)),
                      })
                }
                valor={semanas}
                minimo={2}
                maximo={MAXIMO_DE_SEMANAS}
                alCambiar={(cuantas) => cambiar({ semanas: cuantas })}
              />
            ) : null}
          </>
        ) : null}
        <GrupoFilas>
          <Interruptor
            icono="tarea"
            etiqueta={t('iglesia.organizar.evento.hayQueApuntarse')}
            detalle={t('iglesia.organizar.evento.hayQueApuntarseNota')}
            valor={valores.hayQueApuntarse}
            alCambiar={(hayQueApuntarse) =>
              cambiar({ hayQueApuntarse, ...(hayQueApuntarse ? {} : { plazas: null }) })
            }
          />
          {valores.hayQueApuntarse ? (
            <Interruptor
              icono="persona"
              etiqueta={t('iglesia.organizar.evento.conPlazas')}
              valor={plazas !== null}
              alCambiar={(si) => cambiar({ plazas: si ? PLAZAS_DE_PARTIDA : null })}
            />
          ) : null}
        </GrupoFilas>
        {plazas === null ? null : (
          <Contador
            titulo={t('iglesia.organizar.evento.cuantasPlazas')}
            unidad={t('iglesia.organizar.evento.personas', { count: plazas })}
            valor={plazas}
            maximo={MAXIMO_DE_PLAZAS}
            alCambiar={(cuantas) => cambiar({ plazas: cuantas })}
          />
        )}
        <NotaPrivada icono="ver" texto={t('iglesia.organizar.loVenTodos')} />
      </Desplazable>
    </PantallaBase>
  );
}

// Un evento por dentro, para quien lo organiza: cómo es, quién viene y quién vino. Pantalla pura.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PreguntaDeAlcance } from '@modules/agenda/components/PreguntaDeAlcance';
import { Aviso } from '@shared/components/Aviso';
import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { CajaPunteada } from '@shared/components/CajaPunteada';
import { Casilla } from '@shared/components/Casilla';
import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Insignia } from '@shared/components/Insignia';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Texto } from '@shared/components/Texto';
import type { CargaFallida } from '@shared/errores/fallos';
import type {
  EventoDeIglesia,
  QuienViene,
} from '@shared/services/supabase/repositorioOrganizarIglesia';

import { useCuandoEs } from '../components/cuandoEs';
import { HojaConPregunta } from '../components/HojaConPregunta';
import { PersonaEnFila } from '../components/PersonaDeIglesia';
import { comoEstaLaLista, yaPaso } from '../use-cases/eventos';

export interface PropsPantallaEventoQueSeOrganiza {
  readonly evento: EventoDeIglesia;
  /** El nombre del grupo que lo pone. `null` si es de toda la iglesia. */
  readonly grupo: string | null;
  /** Quedan otros de la misma serie después. */
  readonly hayMas: boolean;
  /** `undefined` mientras no se hayan podido traer. */
  readonly vienen: readonly QuienViene[] | undefined;
  readonly sinCargar: CargaFallida | null;
  readonly ahora: Date;
  readonly trabajando: boolean;
  /** Clave de i18n de lo último que se pulsó y no salió. */
  readonly fallo: string | null;
  readonly alEditar: () => void;
  readonly alCancelar: (yLosSiguientes: boolean, alSalirBien: () => void) => void;
  readonly alMarcar: (usuarioId: string, vino: boolean) => void;
  readonly alVolver: () => void;
}

export function PantallaEventoQueSeOrganiza({
  evento,
  grupo,
  hayMas,
  vienen,
  sinCargar,
  ahora,
  trabajando,
  fallo,
  alEditar,
  alCancelar,
  alMarcar,
  alVolver,
}: PropsPantallaEventoQueSeOrganiza) {
  const { t } = useTranslation();
  const cuandoEs = useCuandoEs();
  const [cancelando, setCancelando] = useState(false);
  const cerrar = (): void => setCancelando(false);

  const { titulo, descripcion, lugar, aforo, requiereInscripcion, cancelado } = evento;
  // Lo que ya pasó se queda como estuvo.
  const seCambia = !cancelado && !yaPaso(evento, ahora);
  const lista = comoEstaLaLista(evento, ahora);
  const deQueVa = descripcion === null || descripcion === '' ? null : <Texto>{descripcion}</Texto>;
  const vinieron = vienen?.filter(({ vino }) => vino).length ?? 0;
  const inscripcion =
    aforo !== null
      ? t('iglesia.organizar.evento.plazas', { count: aforo })
      : t(`iglesia.organizar.evento.${requiereInscripcion ? 'hayQueApuntarse' : 'sinApuntarse'}`);

  return (
    <PantallaBase
      titulo={titulo}
      descripcion={grupo ?? t('iglesia.organizar.evento.deTodos')}
      fallo={fallo}
      alVolver={alVolver}
      sinPestanas={cancelando}
      botones={
        seCambia
          ? [
              {
                icono: 'editar',
                etiqueta: t('iglesia.organizar.evento.editar'),
                alPulsar: alEditar,
              },
            ]
          : []
      }
      menu={
        seCambia
          ? [
              {
                icono: 'cerrar',
                etiqueta: t('iglesia.organizar.evento.cancelar'),
                destructivo: true,
                alPulsar: () => setCancelando(true),
              },
            ]
          : []
      }
      pie={
        !cancelando ? undefined : hayMas ? (
          <PreguntaDeAlcance
            titulo={t('iglesia.organizar.evento.cancelar')}
            nota={t('iglesia.organizar.evento.cancelarQuePasa')}
            yaPaso={false}
            destructiva
            trabajando={trabajando}
            alElegir={(alcance) => alCancelar(alcance === 'siguientes', cerrar)}
            alCerrar={cerrar}
          />
        ) : (
          <HojaConPregunta
            titulo={t('iglesia.organizar.evento.cancelar')}
            quePasa={t('iglesia.organizar.evento.cancelarQuePasa')}
            confirmar={t('iglesia.organizar.evento.cancelarSi')}
            trabajando={trabajando}
            alConfirmar={() => alCancelar(false, cerrar)}
            alCerrar={cerrar}
          />
        )
      }
    >
      <Desplazable>
        {cancelado ? (
          <Aviso
            tinte="neutro"
            titulo={t('iglesia.eventos.cancelado')}
            texto={t('iglesia.organizar.evento.canceladoTexto')}
          />
        ) : null}
        <GrupoFilas>
          <Fila
            icono="calendario"
            tinte="dorado"
            titulo={t('iglesia.organizar.evento.cuando')}
            detalle={cuandoEs(evento)}
          />
          {lugar === null || lugar === '' ? null : (
            <Fila
              icono="lugar"
              tinte="arcilla"
              titulo={t('iglesia.organizar.evento.lugar')}
              detalle={lugar}
            />
          )}
          <Fila
            icono="persona"
            tinte="azul"
            titulo={t('iglesia.organizar.evento.inscripcion')}
            detalle={inscripcion}
          />
        </GrupoFilas>
        {lista === 'antes' ? deQueVa : null}

        <AvisoDeCarga carga={sinCargar} />
        {vienen === undefined ? null : (
          <Seccion
            titulo={t(`iglesia.organizar.evento.lista.${lista === 'antes' ? 'viene' : 'vino'}`)}
            {...(vienen.length === 0
              ? {}
              : {
                  descripcion:
                    lista !== 'antes' && vinieron > 0
                      ? t('iglesia.organizar.evento.lista.vinieron', {
                          count: vinieron,
                          apuntadas: vienen.length,
                        })
                      : t('iglesia.organizar.evento.apuntadas', { count: vienen.length }),
                })}
          >
            {vienen.length === 0 ? (
              <CajaPunteada
                texto={t(
                  `iglesia.organizar.evento.lista.${cancelado || lista !== 'antes' ? 'nadieSeApunto' : 'nadie'}`,
                )}
              />
            ) : lista === 'abierta' ? (
              <GrupoFilas>
                {vienen.map(({ usuarioId, nombre, vino }) => (
                  <Casilla
                    key={usuarioId}
                    etiqueta={nombre ?? t('iglesia.sinNombre')}
                    marcada={vino}
                    alCambiar={() => alMarcar(usuarioId, !vino)}
                  />
                ))}
              </GrupoFilas>
            ) : (
              <GrupoFilas>
                {vienen.map(({ usuarioId, nombre, vino }) => (
                  <PersonaEnFila
                    key={usuarioId}
                    nombre={nombre}
                    fin={
                      vino ? (
                        <Insignia tinte="oliva" texto={t('iglesia.organizar.evento.lista.si')} />
                      ) : null
                    }
                  />
                ))}
              </GrupoFilas>
            )}
            {vienen.length === 0 || cancelado ? null : (
              <NotaPrivada
                icono="aviso"
                alineada="inicio"
                texto={t(`iglesia.organizar.evento.lista.${lista}`)}
              />
            )}
          </Seccion>
        )}
        {/* El día que se pasa lista, la lista va delante. */}
        {lista === 'antes' ? null : deQueVa}
      </Desplazable>
    </PantallaBase>
  );
}

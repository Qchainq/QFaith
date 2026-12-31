// De qué van hablando: lo que tienen entre manos, lo que ya hablaron y lo que se podría añadir.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Boton } from '@shared/components/Boton';
import { BotonDeIcono } from '@shared/components/BotonDeIcono';
import { CajaPunteada } from '@shared/components/CajaPunteada';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Casilla } from '@shared/components/Casilla';
import { Desplazable } from '@shared/components/Desplazable';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { HojaInferior } from '@shared/components/HojaInferior';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';

import { IdeasDeTemas } from '../../components/IdeasDeLaEtapa';
import { useHacerConRegistros } from '../../hooks/useRegistros';
import { ideasDe } from '../../models/etapas';
import { etapaDe, LARGO_DE_UN_TEMA, type Proceso, type Tema } from '../../models/registros';
import type { RepositorioRegistros } from '../../repositories/repositorioRegistros';
import { elQueDice } from '../../use-cases/enElCamino';
import { anadirTemas, marcarTema, quitarTema } from '../../use-cases/procesos';
import type { PropsVista } from '../vista';
import { ConSuProceso } from './ConSuProceso';

export function VistaTemas(props: PropsVista) {
  const { t } = useTranslation();
  return (
    <ConSuProceso {...props} titulo={t('acompanamiento.proceso.temas.titulo')}>
      {(proceso) => <SusTemas {...props} proceso={proceso} />}
    </ConSuProceso>
  );
}

function SusTemas({ hoy, proceso, alVolver }: PropsVista & { readonly proceso: Proceso }) {
  const { t } = useTranslation();
  const legible = useFechaLegible();
  const { hacer } = useHacerConRegistros();
  const { error, enMarcha, intentar } = useIntento();
  const [escrito, setEscrito] = useState('');
  const [mirado, setMirado] = useState<Tema | null>(null);

  const etapa = etapaDe(proceso);
  const entreManos = proceso.temas.filter(({ hasta }) => hasta === null);
  const hablados = proceso.temas
    .filter(({ hasta }) => hasta !== null)
    .sort((uno, otro) => (otro.hasta ?? '').localeCompare(uno.hasta ?? ''));
  const quedanIdeas = ideasDe(etapa).temas.some(
    (clave) =>
      elQueDice(
        proceso.temas,
        t(`acompanamiento.etapas.${etapa ?? 'primerContacto'}.temas.${clave}`),
      ) === undefined,
  );

  const probar = (tarea: (donde: RepositorioRegistros) => Promise<unknown>, siFalla: string) =>
    intentar(() => hacer(tarea), siFalla);
  const anadir = (tema: string): Promise<boolean> =>
    probar((donde) => anadirTemas(donde, proceso.id, [tema], hoy), 'errores.guardar');
  const marcar = ({ id, hasta }: Tema): void =>
    void probar(
      (donde) => marcarTema(donde, proceso.id, id, hasta === null ? hoy : null),
      'errores.cambio',
    );
  const anadirLoEscrito = (): void => {
    if (escrito.trim() === '' || enMarcha) return;
    void anadir(escrito).then((bien) => {
      if (bien) setEscrito('');
    });
  };

  return (
    <PantallaBase
      titulo={t('acompanamiento.proceso.temas.titulo')}
      descripcion={t('acompanamiento.proceso.temas.descripcion')}
      cabeceraSeVa
      alVolver={alVolver}
      fallo={error}
      pie={
        mirado === null ? undefined : (
          <HojaInferior titulo={mirado.texto} alCerrar={() => setMirado(null)}>
            <Texto nivel="nota" tono="secundario">
              {t(
                mirado.hasta === null
                  ? 'acompanamiento.proceso.temas.quitarOHablado'
                  : 'acompanamiento.proceso.temas.quitarODejar',
              )}
            </Texto>
            <Boton
              variante="secundario"
              etiqueta={t(
                `acompanamiento.proceso.temas.${mirado.hasta === null ? 'darPorHablado' : 'retomar'}`,
              )}
              deshabilitado={enMarcha}
              onPress={() => {
                marcar(mirado);
                setMirado(null);
              }}
            />
            <Boton
              variante="texto"
              destructivo
              etiqueta={t('acompanamiento.proceso.temas.quitar')}
              deshabilitado={enMarcha}
              onPress={() => {
                void probar(
                  (donde) => quitarTema(donde, proceso.id, mirado.id),
                  'errores.eliminar',
                );
                setMirado(null);
              }}
            />
          </HojaInferior>
        )
      }
    >
      <Desplazable separacion="lg">
        <CampoTexto
          etiqueta={t('acompanamiento.proceso.temas.campo')}
          placeholder={t('acompanamiento.proceso.temas.campo')}
          enPildora="sinIcono"
          value={escrito}
          onChangeText={setEscrito}
          maxLength={LARGO_DE_UN_TEMA}
          autoCapitalize="sentences"
          returnKeyType="done"
          // Se pueden poner varios seguidos sin que se vaya el teclado.
          submitBehavior="submit"
          onSubmitEditing={anadirLoEscrito}
          accesorio={
            <BotonDeIcono
              icono="anadir"
              etiqueta={t('acompanamiento.proceso.temas.anadir')}
              destacado={escrito.trim() !== ''}
              inactivo={escrito.trim() === '' || enMarcha}
              alPulsar={anadirLoEscrito}
            />
          }
        />
        <Seccion titulo={t('acompanamiento.proceso.temas.entreManos')}>
          {entreManos.length === 0 ? (
            <CajaPunteada texto={t('acompanamiento.proceso.temas.ninguno')} />
          ) : (
            <GrupoFilas>
              {entreManos.map((tema) => (
                <Casilla
                  key={tema.id}
                  etiqueta={tema.texto}
                  marcada={false}
                  alCambiar={() => marcar(tema)}
                  alAbrir={() => setMirado(tema)}
                />
              ))}
            </GrupoFilas>
          )}
        </Seccion>
        {quedanIdeas ? (
          <Seccion
            titulo={t('acompanamiento.proceso.temas.ideas')}
            descripcion={t(
              `acompanamiento.proceso.temas.${etapa === null ? 'ideasSinEtapa' : 'ideasDeEtapa'}`,
              { etapa: t(`acompanamiento.etapas.${etapa ?? 'primerContacto'}.nombre`) },
            )}
          >
            <IdeasDeTemas
              etapa={etapa}
              temas={proceso.temas}
              deshabilitado={enMarcha}
              alAnadir={(tema) => void anadir(tema)}
            />
          </Seccion>
        ) : null}
        {hablados.length === 0 ? null : (
          <Seccion titulo={t('acompanamiento.proceso.temas.hablados')}>
            <GrupoFilas>
              {hablados.map((tema) => (
                <Casilla
                  key={tema.id}
                  etiqueta={tema.texto}
                  detalle={legible(tema.hasta ?? hoy)}
                  marcada
                  alCambiar={() => marcar(tema)}
                  alAbrir={() => setMirado(tema)}
                />
              ))}
            </GrupoFilas>
          </Seccion>
        )}
      </Desplazable>
    </PantallaBase>
  );
}

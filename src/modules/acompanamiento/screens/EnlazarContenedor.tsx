// Alguien participa y no se sabe quién es de la lista: lo pidió por la iglesia, o se quitó.
//
// **Equivocarse aquí es enseñar a una persona lo de otra.** Por eso se dice qué va a ver antes de
// confirmar, y no se propone a quien ya participa por su lado.
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useMentorias } from '@modules/iglesia/hooks/useIglesia';
import { HojaConPregunta } from '@modules/iglesia/components/HojaConPregunta';
import { usePerfil } from '@modules/perfil/hooks/usePerfil';
import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { diaDe } from '@shared/i18n/fechas';
import { palabrasDe } from '@shared/services/contenido/palabras';

import { usePararOAvisar } from '../components/PararOAvisar';
import { useAcompanamientos, useHacerEntreDos } from '../hooks/useEntreDos';
import { useLosAcompanamientos, useRegistros } from '../hooks/useRegistros';
import type { ALaQueAcompano } from '../models/hojas';
import { LARGO_DEL_NOMBRE } from '../models/registros';
import { enlazar, vinculoDe } from '../use-cases/entreDos';
import { elPrimerNombre, quienPuedeSer } from '../use-cases/participar';

interface DeLaLista {
  readonly id: string;
  readonly nombre: string;
}

export interface PropsEnlazarContenedor {
  readonly acompanamientoId: string;
  readonly personas: readonly DeLaLista[];
  /** La añade a la lista y dice cuál es. */
  readonly alCrear: (nombre: string) => Promise<string>;
  /** Ya se sabe quién es: a su ficha. */
  readonly alEnlazada: (personaId: string) => void;
  readonly alVolver: () => void;
}

/** Con más, hace falta buscar. */
const SIN_BUSCAR = 8;

export function EnlazarContenedor({
  acompanamientoId,
  personas,
  alCrear,
  alEnlazada,
  alVolver,
}: PropsEnlazarContenedor) {
  const { t } = useTranslation();
  const hoy = diaDe(new Date().toISOString());
  const servidor = useAcompanamientos();
  const mentorias = useMentorias();
  const registros = useRegistros();
  const { de } = useLosAcompanamientos();
  const miNombre = usePerfil().data?.nombre ?? '';
  const { hacer } = useHacerEntreDos();
  const { error, enMarcha, intentar } = useIntento();
  const [elegida, setElegida] = useState<DeLaLista | null>(null);
  const [esOtra, setEsOtra] = useState(false);
  const [buscado, setBuscado] = useState('');

  const el = servidor.datos?.find(
    (uno): uno is ALaQueAcompano => uno.soyMentor && uno.id === acompanamientoId,
  );
  const suyo = elPrimerNombre(
    el?.hoja?.nombre,
    mentorias.data?.find(({ id }) => id === acompanamientoId)?.nombre,
  );
  const quien = suyo === '' ? t('acompanamiento.enlazar.alguien') : suyo;
  const [escrito, setEscrito] = useState<string | null>(null);
  const nuevo = escrito ?? suyo;

  // También por la invitación de la que nació, que es como se sabe hasta la primera puesta al día.
  const suVinculo =
    el === undefined
      ? null
      : vinculoDe(
          personas.map(({ id }) => de(id).vinculo),
          el,
        );
  const ya = personas.find(({ id }) => id === suVinculo?.personaId) ?? null;
  const parar = usePararOAvisar({
    acompanamientoId,
    hoy,
    termina: {
      titulo: t('acompanamiento.participar.parar.terminar'),
      detalle: t('acompanamiento.enlazar.terminarDetalle'),
      quePasa: t('acompanamiento.participar.parar.terminarPregunta'),
      confirmar: t('acompanamiento.participar.parar.terminarSi'),
    },
    alTerminado: alVolver,
  });

  const pueden = useMemo(
    () =>
      quienPuedeSer(
        personas.filter(({ id }) => {
          const suyoYa = de(id).vinculo.acompanamientoId;
          return suyoYa === '' || suyoYa === acompanamientoId;
        }),
        suyo,
      ),
    [personas, de, suyo, acompanamientoId],
  );
  const filtro = palabrasDe(buscado);
  const seVen = pueden.filter(({ nombre }) => {
    const suyas = palabrasDe(nombre);
    return filtro.every((parte) => suyas.some((palabra) => palabra.startsWith(parte)));
  });

  // Si se añadió y enlazarla falló, al repetirlo es la misma: no se añade dos veces.
  const creada = useRef<DeLaLista | null>(null);
  const crear = async (nombre: string): Promise<string> => {
    if (creada.current?.nombre !== nombre) {
      creada.current = { id: await alCrear(nombre), nombre };
    }
    return creada.current.id;
  };
  const unir = (hallar: () => Promise<string>): void =>
    void intentar(async () => {
      const personaId = await hallar();
      await hacer((fuentes) =>
        enlazar(fuentes, personaId, { acompanamientoId, miNombre, desde: el?.desde ?? null }),
      );
      alEnlazada(personaId);
    }, 'errores.guardar');

  if (parar.pantalla !== null) return <>{parar.pantalla}</>;

  const titulo = t('acompanamiento.enlazar.titulo');
  if (registros.isPending || servidor.cargando) {
    return (
      <PantallaBase titulo={titulo} mensajeCargando={t('comun.cargando')} alVolver={alVolver} />
    );
  }
  if (servidor.alDia && el === undefined) {
    return (
      <PantallaBase titulo={titulo} alVolver={alVolver}>
        <EstadoVacio icono="persona" tinte="arcilla" mensaje={t('miProceso.yaNoEsta')} />
      </PantallaBase>
    );
  }

  return (
    <PantallaBase
      titulo={titulo}
      // Quien pidió que le acompañaran en la iglesia puede no haber dicho aún que participa.
      descripcion={
        (el?.hoja ?? null) === null ? quien : t('acompanamiento.enlazar.participa', { quien })
      }
      alVolver={alVolver}
      fallo={parar.fallo ?? error}
      pie={
        parar.hoja ??
        (elegida === null ? null : (
          <HojaConPregunta
            titulo={t('acompanamiento.enlazar.esElla', { nombre: elegida.nombre })}
            quePasa={t('acompanamiento.enlazar.quePasa', { nombre: elegida.nombre, quien })}
            confirmar={t('acompanamiento.enlazar.si')}
            trabajando={enMarcha}
            alConfirmar={() => unir(() => Promise.resolve(elegida.id))}
            alCerrar={() => setElegida(null)}
          />
        ))
      }
    >
      <Desplazable separacion="lg">
        {servidor.noDisponible ? <Aviso texto={t('acompanamiento.errores.noDisponible')} /> : null}
        {ya !== null && !esOtra ? (
          <Superficie separacion="md">
            <Texto>{t('acompanamiento.enlazar.ya', { nombre: ya.nombre })}</Texto>
            <Boton
              etiqueta={t('acompanamiento.enlazar.abrirFicha')}
              onPress={() => alEnlazada(ya.id)}
            />
            <Boton
              variante="texto"
              compacto
              etiqueta={t('acompanamiento.enlazar.otra')}
              onPress={() => setEsOtra(true)}
            />
          </Superficie>
        ) : (
          <>
            <Aviso texto={t('acompanamiento.enlazar.paraQue')} />
            {pueden.length === 0 ? null : (
              <Seccion titulo={t('acompanamiento.enlazar.quienEs')}>
                {pueden.length <= SIN_BUSCAR ? null : (
                  <CampoTexto
                    etiqueta={t('acompanamiento.enlazar.buscar')}
                    enPildora="buscar"
                    value={buscado}
                    onChangeText={setBuscado}
                    autoCorrect={false}
                    autoComplete="off"
                  />
                )}
                <GrupoFilas>
                  {seVen.map((persona) => (
                    <Fila
                      key={persona.id}
                      icono="persona"
                      tinte="arcilla"
                      titulo={persona.nombre}
                      deshabilitada={enMarcha}
                      alPulsar={() => setElegida(persona)}
                    />
                  ))}
                </GrupoFilas>
              </Seccion>
            )}
            <Seccion titulo={t('acompanamiento.enlazar.noEsta')}>
              <Superficie separacion="md">
                <CampoTexto
                  etiqueta={t('acompanamiento.enlazar.nombre')}
                  value={nuevo}
                  onChangeText={setEscrito}
                  maxLength={LARGO_DEL_NOMBRE}
                  autoCapitalize="words"
                  autoComplete="off"
                />
                <Boton
                  variante="secundario"
                  icono="anadir"
                  etiqueta={t('acompanamiento.enlazar.anadir')}
                  deshabilitado={nuevo.trim() === ''}
                  cargando={enMarcha && elegida === null}
                  onPress={() => unir(() => crear(nuevo.trim()))}
                />
              </Superficie>
            </Seccion>
          </>
        )}
        <Seccion titulo={t('acompanamiento.participar.parar.titulo')}>
          <GrupoFilas>{parar.filas}</GrupoFilas>
        </Seccion>
      </Desplazable>
    </PantallaBase>
  );
}

// Por dónde va alguien, y qué suele ayudar ahí. Se puede mirar cualquier etapa sin cambiarla, y
// cambiarla hacia donde sea.
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View, type ScrollView } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { HojaInferior } from '@shared/components/HojaInferior';
import { PantallaBase } from '@shared/components/PantallaBase';
import type { Sitio } from '@shared/components/sitio';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { useTema } from '@shared/theme/ProveedorTema';
import { useMovimientoReducido } from '@shared/theme/useMovimientoReducido';

import { IdeasDeLaEtapa } from '../../components/IdeasDeLaEtapa';
import { TramoDelCamino } from '../../components/TramoDelCamino';
import { useHacerConRegistros } from '../../hooks/useRegistros';
import { ETAPAS, type Etapa } from '../../models/etapas';
import { etapaDe, LARGO_DE_UN_AVANCE, type Proceso } from '../../models/registros';
import { guardarAvance } from '../../use-cases/apuntar';
import { anadirTemas, cambiarEtapa } from '../../use-cases/procesos';
import { participa, type LoDeUnaPersona } from '../../use-cases/reunir';
import type { PropsVista } from '../vista';
import { ConSuProceso } from './ConSuProceso';
import { VistaObjetivo } from './VistaObjetivo';

export function VistaEtapa(props: PropsVista) {
  const { t } = useTranslation();
  // Lo guarda esta, que se queda debajo: al volver de escribir un objetivo se sigue donde se estaba.
  const [idea, setIdea] = useState<string | null>(null);
  const [mirada, setMirada] = useState<Etapa | null | undefined>(undefined);
  const sitio = useRef(0);
  if (idea !== null) {
    return <VistaObjetivo {...props} id={null} idea={idea} alVolver={() => setIdea(null)} />;
  }
  return (
    <ConSuProceso {...props} titulo={t('acompanamiento.proceso.etapa.titulo')}>
      {(proceso, lo) => (
        <ElCamino
          {...props}
          proceso={proceso}
          lo={lo}
          mirada={mirada === undefined ? etapaDe(proceso) : mirada}
          alMirar={setMirada}
          alProponer={setIdea}
          sitio={sitio}
        />
      )}
    </ConSuProceso>
  );
}

function ElCamino({
  persona,
  hoy,
  proceso,
  lo,
  mirada,
  alMirar,
  alProponer,
  sitio,
  alAbrir,
  alLeer,
  alVolver,
}: PropsVista & {
  readonly proceso: Proceso;
  readonly lo: LoDeUnaPersona;
  /** La que está abierta, si hay alguna. */
  readonly mirada: Etapa | null;
  readonly alMirar: (etapa: Etapa | null) => void;
  readonly alProponer: (texto: string) => void;
  readonly sitio: Sitio;
}) {
  const { t } = useTranslation();
  const { hacer } = useHacerConRegistros();
  const { error, enMarcha, intentar } = useIntento();
  /** A cuál se va a cambiar: `null` es no decir ninguna. */
  const [hacia, setHacia] = useState<{ readonly etapa: Etapa | null } | null>(null);
  const actual = etapaDe(proceso);

  // Al abrir una se cierra la de antes, que es larga: sin llevarla arriba, se quedaría por encima
  // de lo que se ve.
  const quieto = useMovimientoReducido();
  const cuerpo = useRef<ScrollView>(null);
  const camino = useRef(0);

  return (
    <PantallaBase
      titulo={t('acompanamiento.proceso.etapa.titulo')}
      descripcion={t('acompanamiento.proceso.etapa.descripcion')}
      cabeceraSeVa
      alVolver={alVolver}
      fallo={error}
      pie={
        hacia === null ? undefined : (
          <Cambiar
            hacia={hacia.etapa}
            nombre={persona.nombre}
            laVe={participa(lo.vinculo) && lo.vinculo.comparto.etapa}
            guardando={enMarcha}
            alCerrar={() => setHacia(null)}
            alConfirmar={(nota) =>
              void intentar(async () => {
                await hacer(async (donde) => {
                  await cambiarEtapa(donde, proceso.id, { etapa: hacia.etapa, dia: hoy });
                  if (nota === '') return;
                  await guardarAvance(donde, {
                    personaId: persona.id,
                    dia: hoy,
                    texto: nota,
                    que: 'paso',
                    objetivoId: '',
                  });
                });
                alMirar(hacia.etapa);
                setHacia(null);
              }, 'errores.guardar')
            }
          />
        )
      }
    >
      <Desplazable separacion="ml" ref={cuerpo} sitio={sitio}>
        {actual === null ? (
          <Texto tono="secundario">{t('acompanamiento.proceso.etapa.sinDecir')}</Texto>
        ) : null}
        <View onLayout={({ nativeEvent }) => (camino.current = nativeEvent.layout.y)}>
          {ETAPAS.map((etapa, i) => (
            <TramoDelCamino
              key={etapa}
              nombre={t(`acompanamiento.etapas.${etapa}.nombre`)}
              ahora={etapa === actual ? t('acompanamiento.proceso.etapa.ahora') : undefined}
              sitio={i === 0 ? 'primero' : i === ETAPAS.length - 1 ? 'ultimo' : 'medio'}
              abierto={etapa === mirada}
              alAlternar={() => alMirar(etapa === mirada ? null : etapa)}
              alAbrirse={(y) =>
                cuerpo.current?.scrollTo({ y: camino.current + y, animated: !quieto })
              }
            >
              <Texto>{t(`acompanamiento.etapas.${etapa}.queEs`)}</Texto>
              {etapa === actual ? null : (
                <Boton
                  variante="secundario"
                  compacto
                  etiqueta={t('acompanamiento.proceso.etapa.irAqui')}
                  deshabilitado={enMarcha}
                  onPress={() => setHacia({ etapa })}
                />
              )}
              <IdeasDeLaEtapa
                etapa={etapa}
                proceso={proceso}
                deshabilitado={enMarcha}
                alAnadir={(tema) =>
                  void intentar(
                    () => hacer((donde) => anadirTemas(donde, proceso.id, [tema], hoy)),
                    'errores.guardar',
                  )
                }
                alVerTemas={() => alAbrir({ que: 'temas' })}
                alProponer={alProponer}
                alVerObjetivo={(id) => alAbrir({ que: 'objetivo', id })}
                alLeer={alLeer}
              />
            </TramoDelCamino>
          ))}
        </View>
        {actual === null || hacia !== null ? null : (
          <Boton
            variante="texto"
            etiqueta={t('acompanamiento.proceso.etapa.ninguna')}
            deshabilitado={enMarcha}
            onPress={() => setHacia({ etapa: null })}
          />
        )}
      </Desplazable>
    </PantallaBase>
  );
}

/** Con una nota, si se quiere: sin ella, dentro de un año no se sabría por qué. */
function Cambiar({
  hacia,
  nombre,
  laVe,
  guardando,
  alCerrar,
  alConfirmar,
}: {
  readonly hacia: Etapa | null;
  readonly nombre: string;
  readonly laVe: boolean;
  readonly guardando: boolean;
  readonly alCerrar: () => void;
  readonly alConfirmar: (nota: string) => void;
}) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const [nota, setNota] = useState('');
  return (
    <HojaInferior
      titulo={t('acompanamiento.proceso.etapa.titulo')}
      alCerrar={() => {
        if (!guardando) alCerrar();
      }}
    >
      <View style={{ gap: espaciado.xs }}>
        <Texto nivel="subtitulo" serif accessibilityRole="header">
          {t(hacia === null ? 'acompanamiento.sinEtapa' : `acompanamiento.etapas.${hacia}.nombre`)}
        </Texto>
        <Texto nivel="nota" tono="secundario">
          {t(`acompanamiento.proceso.etapa.cambiar.${hacia === null ? 'ninguna' : 'texto'}`)}
        </Texto>
        {laVe ? (
          <Texto nivel="nota" tono="secundario">
            {t('acompanamiento.proceso.etapa.cambiar.laVe', { nombre })}
          </Texto>
        ) : null}
      </View>
      <CampoTexto
        etiqueta={t('acompanamiento.proceso.etapa.cambiar.nota')}
        ayuda={t('acompanamiento.proceso.etapa.cambiar.notaAyuda')}
        opcional
        value={nota}
        onChangeText={setNota}
        maxLength={LARGO_DE_UN_AVANCE}
        multiline
        lineas={2}
        lineasComoMucho={5}
        autoCapitalize="sentences"
      />
      <Boton
        etiqueta={t(guardando ? 'comun.guardando' : 'comun.guardar')}
        cargando={guardando}
        onPress={() => alConfirmar(nota.trim())}
      />
    </HojaInferior>
  );
}

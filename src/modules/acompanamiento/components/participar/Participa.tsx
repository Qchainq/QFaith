// Alguien que participa en su proceso: lo que cuenta, qué ve de quien le acompaña, unas palabras
// y cómo parar. Pantalla pura.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { CajaPunteada } from '@shared/components/CajaPunteada';
import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Interruptor } from '@shared/components/Interruptor';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { diaEnFrase } from '@shared/i18n/fechas';
import { useTema } from '@shared/theme/ProveedorTema';

import { useCitaDicha, useDiaDicho } from '../../hooks/useDeDos';
import type { Etapa } from '../../models/etapas';
import type { ALaQueAcompano } from '../../models/hojas';
import type { Comparto, ContenidoVinculo } from '../../models/registros';
import type { LoDeLaAgenda } from '../../use-cases/hojas';
import type { LoQueCuenta } from '../../use-cases/participar';
import type { PararOAvisar } from '../PararOAvisar';
import { LoQueTeCuenta } from './LoQueTeCuenta';

export interface PropsParticipa {
  readonly nombre: string;
  readonly hoy: string;
  /** `null` si solo se sabe que participa. */
  readonly el: ALaQueAcompano | null;
  readonly nada: boolean;
  /** Lo que se le enseña ha cambiado, y todavía no le ha llegado. */
  readonly porLlegar: boolean;
  /** Lo que se ve es de otro rato. */
  readonly deAntes: boolean;
  /** Su proceso está cerrado, y la participación sigue. */
  readonly cerrado: boolean;
  /** Si no hay ningún proceso del que pueda ver algo. */
  readonly alEmpezar?: (() => void) | undefined;
  readonly contado: readonly LoQueCuenta[];
  readonly vinculo: Pick<ContenidoVinculo, 'comparto' | 'palabras' | 'hablarAtendido'>;
  readonly etapa: Etapa | null;
  /** `null` si no se ha podido abrir la agenda. */
  readonly agenda: LoDeLaAgenda | null;
  /** Las oraciones que le ha compartido, o `null` si no hay ninguna. */
  readonly oraciones: ReactNode;
  readonly parar: Pick<PararOAvisar, 'filas' | 'hoja'>;
  /** Lo que se esté escribiendo o preguntando, en el pie. */
  readonly hoja: ReactNode;
  readonly trabajando: boolean;
  /** Clave de i18n de lo último que no salió. */
  readonly fallo: string | null;
  readonly alAtender: (pedidoId: string) => void;
  readonly alAcoger?: ((propuesto: { id: string; texto: string }) => void) | undefined;
  readonly alCompartir: (comparto: Partial<Comparto>) => void;
  readonly alVerComoLoVe: () => void;
  readonly alEscribirPalabras: () => void;
  readonly alQuitarPalabras: () => void;
  readonly alAbrirGuia: () => void;
  readonly alVolver: () => void;
}

export function Participa(props: PropsParticipa) {
  const { t } = useTranslation();
  const { nombre, el, nada, cerrado, parar } = props;
  const de = (cual: string, datos: Record<string, unknown> = {}): string =>
    t(`acompanamiento.participar.${cual}`, datos);
  const suya = el?.hoja ?? null;
  return (
    <PantallaBase
      titulo={de('titulo')}
      descripcion={
        suya !== null && suya.nombre !== '' && suya.nombre !== nombre
          ? de('dentro.conNombre', { nombre: suya.nombre })
          : de('dentro.participa', { nombre })
      }
      alVolver={props.alVolver}
      fallo={props.fallo}
      pie={parar.hoja ?? props.hoja}
    >
      <Desplazable separacion="lg">
        {props.deAntes ? <Aviso icono="sinConexion" texto={de('dentro.deAntes')} /> : null}
        {cerrado ? <Aviso texto={de('dentro.cerrado')} /> : null}
        {props.alEmpezar === undefined ? null : (
          <Aviso texto={de('dentro.sinProceso')}>
            <Boton
              variante="secundario"
              compacto
              etiqueta={de('invitar.empezar')}
              onPress={props.alEmpezar}
            />
          </Aviso>
        )}
        {el !== null && el.publicaBase64 === null ? <Aviso texto={de('dentro.sinClave')} /> : null}
        {el?.ilegible === true ? <Aviso texto={de('dentro.ilegible')} /> : null}
        <QuiereHablar {...props} />
        {props.oraciones}
        {nada ? <CajaPunteada texto={de('dentro.nada')} /> : null}
        {suya === null ? null : (
          <LoQueTeCuenta
            nombre={nombre}
            contado={props.contado}
            hoy={props.hoy}
            trabajando={props.trabajando}
            alAcoger={props.alAcoger}
            alAbrirGuia={props.alAbrirGuia}
          />
        )}
        <QueVeDeTi {...props} />
        <UnasPalabras {...props} />
        <Seccion titulo={de('parar.titulo')}>
          <GrupoFilas>{parar.filas}</GrupoFilas>
        </Seccion>
      </Desplazable>
    </PantallaBase>
  );
}

function QuiereHablar({ el, vinculo, hoy, trabajando, alAtender }: PropsParticipa) {
  const { t, i18n } = useTranslation();
  const pide = el?.hoja?.hablar ?? null;
  if (pide === null || pide.id === vinculo.hablarAtendido) return null;
  const dia = diaEnFrase(pide.dia, i18n.language, hoy);
  return (
    <Superficie tinte="arcilla" separacion="md">
      <View accessible style={{ gap: 2 }}>
        <Texto nivel="boton">{t('acompanamiento.participar.hablar.titulo')}</Texto>
        <Texto>
          {dia.cual === 'otro'
            ? t('acompanamiento.participar.hablar.texto.otro', { dia: dia.escrito })
            : t(`acompanamiento.participar.hablar.texto.${dia.cual === 'ayer' ? 'ayer' : 'hoy'}`)}
        </Texto>
      </View>
      <Boton
        etiqueta={t('acompanamiento.participar.hablar.visto')}
        deshabilitado={trabajando}
        onPress={() => alAtender(pide.id)}
      />
      <Texto nivel="nota">{t('acompanamiento.participar.hablar.noSeLeDice')}</Texto>
    </Superficie>
  );
}

function QueVeDeTi({
  nombre,
  hoy,
  vinculo: { comparto },
  etapa,
  agenda,
  porLlegar,
  alCompartir,
  alVerComoLoVe,
}: PropsParticipa) {
  const { t } = useTranslation();
  const cita = useCitaDicha(hoy);
  const de = (cual: string, datos: Record<string, unknown> = {}): string =>
    t(`acompanamiento.participar.comparto.${cual}`, datos);
  // Sin haber abierto la agenda no se sabe qué hay, y no se dice que no haya nada.
  const deLaAgenda = (detalle: (de: LoDeLaAgenda) => string) =>
    agenda === null ? {} : { detalle: detalle(agenda) };
  return (
    <Seccion titulo={de('titulo')} descripcion={de('texto')}>
      <GrupoFilas>
        <Interruptor
          etiqueta={de('etapa')}
          detalle={
            etapa === null
              ? t('acompanamiento.sinEtapa')
              : t(`acompanamiento.etapas.${etapa}.nombre`)
          }
          valor={comparto.etapa}
          alCambiar={(valor) => alCompartir({ etapa: valor })}
        />
        <Interruptor
          etiqueta={de('proxima')}
          {...deLaAgenda(({ proxima }) => (proxima === null ? de('sinProxima') : cita(proxima)))}
          valor={comparto.proxima}
          alCambiar={(valor) => alCompartir({ proxima: valor })}
        />
        <Interruptor
          etiqueta={de('encargos')}
          {...deLaAgenda(({ encargos }) =>
            encargos.length === 0
              ? de('sinEncargos')
              : de('cuantosEncargos', { count: encargos.length }),
          )}
          valor={comparto.encargos}
          alCambiar={(valor) => alCompartir({ encargos: valor })}
        />
        <Fila
          icono="ver"
          tinte="arcilla"
          titulo={de('asiLoVe', { nombre })}
          detalle={de(porLlegar ? 'asiLoVePorLlegar' : 'asiLoVeDetalle')}
          alPulsar={alVerComoLoVe}
        />
      </GrupoFilas>
    </Seccion>
  );
}

function UnasPalabras({
  hoy,
  vinculo: { palabras },
  trabajando,
  alEscribirPalabras,
  alQuitarPalabras,
}: PropsParticipa) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const dicho = useDiaDicho(hoy);
  const de = (cual: string): string => t(`acompanamiento.participar.palabras.${cual}`);
  return (
    <Seccion titulo={de('titulo')}>
      {palabras === null ? (
        <>
          <CajaPunteada texto={de('vacio')} />
          <Boton
            variante="secundario"
            icono="editar"
            etiqueta={de('escribir')}
            onPress={alEscribirPalabras}
          />
        </>
      ) : (
        <Superficie separacion="md">
          <View accessible style={{ gap: 2 }}>
            <Texto serif>{palabras.texto}</Texto>
            <Texto nivel="nota" tono="secundario">
              {dicho(palabras.dia)}
            </Texto>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espaciado.sm }}>
            <Boton
              variante="secundario"
              compacto
              etiqueta={de('cambiar')}
              onPress={alEscribirPalabras}
            />
            <Boton
              variante="texto"
              compacto
              etiqueta={de('quitar')}
              deshabilitado={trabajando}
              onPress={alQuitarPalabras}
            />
          </View>
        </Superficie>
      )}
    </Seccion>
  );
}

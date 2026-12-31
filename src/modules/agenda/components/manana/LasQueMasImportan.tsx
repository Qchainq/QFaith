// Hasta tres cosas para un día, por su orden.
//
// Los tres huecos se ven desde el principio: se sabe cuántas son sin leerlo, y que con menos
// también vale. Lo que se toca abajo sube a su sitio y se queda donde estaba, con su número: si se
// fuera de la lista, lo demás se movería bajo el dedo.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { Tramo } from '@shared/components/Desplazable';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useHoraLegible } from '@shared/i18n/useHoraLegible';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

import { MAXIMO_DE_IMPORTANTES } from '../../models/organizacion';
import { claveDe, type Renglon } from '../../models/renglon';
import type { Hueco } from '../../use-cases/organizar/huecos';
import { tituloDe, type Elegida, type ParaElegir } from '../../use-cases/organizar/prepararDia';
import { minutosEntre } from '../../use-cases/organizar/prepararPredicacion';
import { TINTE_DE, useDeQueHoraAQueHora, useParaCuando } from '../aspecto';
import { useDuracionLegible } from '../organizar/aspecto';
import { CampoParaAnadir } from '../semana/CampoParaAnadir';

/** De lo pendiente se enseña lo primero: elegir entre cuarenta no es elegir. */
const PENDIENTES_A_LA_VISTA = 5;

export interface PropsLasQueMasImportan {
  readonly elegidas: readonly Elegida[];
  readonly entre: ParaElegir;
  readonly hoy: string;
  readonly esHoy: boolean;
  /** Los ratos libres para la primera. Ninguno si ya tiene hora. */
  readonly ratos: readonly Hueco[];
  readonly rato: Hueco | null;
  readonly alElegir: (renglon: Renglon) => void;
  readonly alQuitar: (clave: string) => void;
  readonly alEscribir: (frase: string) => void;
  readonly alApartar: (rato: Hueco | null) => void;
}

export function LasQueMasImportan({
  elegidas,
  entre,
  hoy,
  esHoy,
  ratos,
  rato,
  alElegir,
  alQuitar,
  alEscribir,
  alApartar,
}: PropsLasQueMasImportan) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const horas = useDeQueHoraAQueHora();
  const legible = useHoraLegible();
  const duracion = useDuracionLegible();
  const [escrito, setEscrito] = useState('');
  const [todas, setTodas] = useState(false);
  const cual = esHoy ? 'hoy' : 'manana';
  const llenas = elegidas.length >= MAXIMO_DE_IMPORTANTES;
  const { suyas, pendientes } = entre;
  const lugares = new Map(elegidas.map(({ clave }, i) => [clave, i + 1]));
  const tocar = (renglon: Renglon): void =>
    lugares.has(claveDe(renglon)) ? alQuitar(claveDe(renglon)) : alElegir(renglon);
  const aLaVista = todas ? pendientes : pendientes.slice(0, PENDIENTES_A_LA_VISTA);
  const [primera] = elegidas;
  const [primero] = ratos;
  const anadir = (): void => {
    alEscribir(escrito.trim());
    setEscrito('');
  };

  return (
    <View style={{ gap: espaciado.lg }}>
      <Superficie relleno="md">
        {Array.from({ length: MAXIMO_DE_IMPORTANTES }, (_, i) => (
          <Hueca
            key={i}
            numero={i + 1}
            elegida={elegidas[i]}
            esLaSiguiente={i === elegidas.length}
            alQuitar={alQuitar}
          />
        ))}
      </Superficie>

      {primera === undefined || primero === undefined ? null : (
        <Tramo style={{ gap: espaciado.sm }}>
          <Texto nivel="etiqueta">
            {t('agenda.organizar.manana.rato', {
              titulo: tituloDe(primera),
              cuanto: duracion(minutosEntre(primero.hora, primero.horaFin)),
            })}
          </Texto>
          <Fichas>
            {ratos.map((uno) => {
              const elegido = rato?.hora === uno.hora;
              return (
                <Ficha
                  key={uno.hora}
                  etiqueta={legible(uno.hora)}
                  nombre={horas(uno) ?? ''}
                  elegida={elegido}
                  alPulsar={() => alApartar(elegido ? null : uno)}
                />
              );
            })}
          </Fichas>
        </Tramo>
      )}

      {llenas ? (
        <Texto nivel="nota" tono="secundario" accessibilityLiveRegion="polite">
          {t('agenda.organizar.manana.llenas')}
        </Texto>
      ) : (
        <>
          <CampoParaAnadir
            etiqueta={t('agenda.organizar.manana.nueva.etiqueta')}
            ejemplo={t('agenda.organizar.manana.nueva.ejemplo')}
            anadir={t('agenda.organizar.manana.nueva.anadir')}
            escrito={escrito}
            alEscribir={setEscrito}
            alAnadir={anadir}
          />
          {suyas.length === 0 ? null : (
            <Seccion titulo={t(`agenda.organizar.manana.entre.${cual}`)}>
              <Entre
                renglones={suyas}
                lugares={lugares}
                detalle={(uno) => horas(uno)}
                alTocar={tocar}
              />
            </Seccion>
          )}
          {pendientes.length === 0 ? null : (
            <Seccion titulo={t('agenda.organizar.manana.entre.pendientes')}>
              <EntrePendientes renglones={aLaVista} lugares={lugares} hoy={hoy} alTocar={tocar} />
              {aLaVista.length === pendientes.length ? null : (
                <Boton
                  compacto
                  variante="texto"
                  etiqueta={t('agenda.tareas.verMas', {
                    count: pendientes.length - aLaVista.length,
                  })}
                  onPress={() => setTodas(true)}
                />
              )}
            </Seccion>
          )}
        </>
      )}
    </View>
  );
}

interface PropsEntre {
  readonly renglones: readonly Renglon[];
  /** Qué lugar tiene cada una de las ya elegidas, por su clave. */
  readonly lugares: ReadonlyMap<string, number>;
  readonly detalle: (renglon: Renglon) => string | null;
  readonly alTocar: (renglon: Renglon) => void;
}

function EntrePendientes({
  hoy,
  ...entre
}: Omit<PropsEntre, 'detalle'> & { readonly hoy: string }) {
  const { t } = useTranslation();
  const paraCuando = useParaCuando(hoy);
  return <Entre {...entre} detalle={(uno) => paraCuando(uno) ?? t('agenda.escribir.sinDia')} />;
}

function Entre({ renglones, lugares, detalle, alTocar }: PropsEntre) {
  const { t } = useTranslation();
  const { colores } = useTema();
  return (
    <GrupoFilas>
      {renglones.map((renglon) => {
        const { de, deQue, prioridad } = renglon;
        const lugar = lugares.get(claveDe(renglon));
        const suDetalle = [
          prioridad === 'urgente' || prioridad === 'importante'
            ? t(`agenda.prioridades.${prioridad}`)
            : null,
          de === 'tarea' ? null : t(`agenda.origen.${de}`),
          deQue ?? null,
          detalle(renglon),
        ]
          .filter((uno) => uno !== null)
          .join(' · ');
        return (
          <Fila
            key={claveDe(renglon)}
            icono={ICONO_DE[de] ?? 'tarea'}
            tinte={TINTE_DE[de]}
            titulo={renglon.titulo}
            {...(suDetalle === '' ? {} : { detalle: suDetalle })}
            fin={
              <View style={{ width: CIFRA, alignItems: 'center' }}>
                {lugar === undefined ? (
                  <Icono nombre="anadir" color={colores.acento} tamano={20} />
                ) : (
                  <Cifra numero={lugar} puesta />
                )}
              </View>
            }
            elegida={lugar !== undefined}
            alPulsar={() => alTocar(renglon)}
          />
        );
      })}
    </GrupoFilas>
  );
}

const ICONO_DE = {
  cita: 'calendario',
  tarea: 'tarea',
  sermon: 'sermones',
  iglesia: 'iglesia',
  predicacion: 'predicacion',
  ensenanza: 'predicacion',
  paso: 'predicacion',
  habito: 'habitos',
  lectura: 'lectura',
  oracion: 'oracion',
  cumple: 'servicio',
  pago: 'finanzas',
} as const;

const CIFRA = 34;

/** El uno, el dos o el tres. A rayas, su sitio sin llenar. */
function Cifra({ numero, puesta }: { readonly numero: number; readonly puesta: boolean }) {
  const { colores, radios } = useTema();
  const { fondo, color } = colores.tintes.dorado;
  return (
    <View
      style={{
        width: CIFRA,
        height: CIFRA,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radios.completo,
        ...(puesta
          ? { backgroundColor: fondo }
          : { borderWidth: 1, borderStyle: 'dashed', borderColor: colores.textoTenue }),
      }}
    >
      <Texto
        nivel="boton"
        serif
        maxFontSizeMultiplier={1.3}
        style={{ color: puesta ? color : colores.textoSecundario }}
      >
        {numero}
      </Texto>
    </View>
  );
}

function Hueca({
  numero,
  elegida,
  esLaSiguiente,
  alQuitar,
}: {
  readonly numero: number;
  readonly elegida: Elegida | undefined;
  readonly esLaSiguiente: boolean;
  readonly alQuitar: (clave: string) => void;
}) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  const puesta = elegida !== undefined;
  const lugar = t(`agenda.organizar.manana.lugar.${numero}`);
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: espaciado.sm + espaciado.xs,
        minHeight: AREA_TACTIL_MINIMA + espaciado.sm,
      }}
    >
      <View
        {...(puesta
          ? { accessible: true, accessibilityLabel: `${lugar}: ${tituloDe(elegida)}` }
          : { accessible: true, accessibilityLabel: lugar })}
        style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: espaciado.md }}
      >
        <Cifra numero={numero} puesta={puesta} />
        <Texto
          nivel={puesta ? 'boton' : 'texto'}
          tono={puesta ? 'principal' : 'secundario'}
          style={{ flex: 1 }}
        >
          {puesta
            ? tituloDe(elegida)
            : esLaSiguiente
              ? t(`agenda.organizar.manana.elige.${numero}`)
              : lugar}
        </Texto>
      </View>
      {puesta ? (
        <Pulsable
          onPress={() => alQuitar(elegida.clave)}
          accessibilityLabel={t('agenda.organizar.manana.quitarla', { titulo: tituloDe(elegida) })}
          estiloInterior={{
            width: AREA_TACTIL_MINIMA,
            height: AREA_TACTIL_MINIMA,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icono nombre="cerrar" color={colores.textoTenue} tamano={18} />
        </Pulsable>
      ) : null}
    </View>
  );
}

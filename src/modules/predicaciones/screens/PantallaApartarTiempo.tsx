// Apartar ratos para preparar una: cuánto tiempo, qué ratos serían, y guardarlos de un toque.
//
// Todo se ve antes de guardarlo. Si no cabe entero se dice, y vale igual con lo que quepa.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useDuracionLegible } from '@modules/agenda/components/organizar/aspecto';
import { CampoDeMinutos } from '@modules/agenda/components/organizar/CampoDeMinutos';
import { RatosPropuestos } from '@modules/agenda/components/preparacion/RatosPropuestos';
import type { Apunte } from '@modules/agenda/models/apunte';
import type { Preparacion } from '@modules/agenda/models/organizacion';
import {
  MOMENTOS,
  type Donde,
  type Hueco,
  type Momento,
} from '@modules/agenda/use-cases/organizar/huecos';
import { ratoParaPreparar } from '@modules/agenda/use-cases/organizar/gestionOrganizar';
import {
  minutosApartados,
  repartirPreparacion,
} from '@modules/agenda/use-cases/organizar/prepararPredicacion';
import type { AvisosDelFormulario } from '@modules/notificaciones/components/SeccionRecordatorio';
import { SituacionDelAviso } from '@modules/notificaciones/components/SituacionDelAviso';
import { avisoDeUnaCita } from '@modules/notificaciones/use-cases/recordatoriosDeAgenda';
import { CajaPunteada } from '@shared/components/CajaPunteada';
import { Desplazable, Tramo } from '@shared/components/Desplazable';
import { FilaDesplegable } from '@shared/components/FilaDesplegable';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Opciones } from '@shared/components/Opciones';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { generarUuid } from '@shared/services/crypto/aleatoriedad';
import type { RecordatorioPedido } from '@shared/services/notificaciones/servicioNotificaciones';
import { useTema } from '@shared/theme/ProveedorTema';

import { useCuando } from '../components/cuando';
import type { PorApartar } from '../hooks/useTiempoParaPreparar';
import type { Predicacion } from '../models/predicacion';

/** De un rato a dos jornadas. Con menos no se empieza, y más no lo pide nadie de una vez. */
const CUANTO = [60, 120, 180, 240, 360, 480];
const CADA_RATO = [30, 45, 60, 90, 120];

export interface PropsPantallaApartarTiempo {
  readonly predicacion: Predicacion & { readonly fecha: string };
  readonly donde: Donde;
  /** Lo suyo de siempre. De ahí se parte. */
  readonly preparacion: Preparacion;
  /** Lo que ya tiene apartado y sirve. */
  readonly yaHay: number;
  /** Los que ya no sirven donde están: se mueven, en vez de apartar otros. */
  readonly porMover: readonly Apunte[];
  readonly ahora: Date;
  readonly avisos: AvisosDelFormulario;
  readonly alApartar: (que: PorApartar, pedido: RecordatorioPedido | undefined) => Promise<unknown>;
  readonly alCancelar: () => void;
}

/** Por cuánto se empieza: lo que se mueve, o lo que falta para lo suyo de siempre. */
function dePartida(
  { minutos, rato }: Preparacion,
  yaHay: number,
  porMover: readonly Apunte[],
): { readonly minutos: number; readonly rato: number } {
  if (porMover.length === 0) return { minutos: Math.max(rato, minutos - yaHay), rato };
  const suman = minutosApartados(porMover);
  return { minutos: suman, rato: Math.max(15, Math.round(suman / porMover.length)) };
}

export function PantallaApartarTiempo({
  predicacion,
  donde,
  preparacion,
  yaHay,
  porMover: ahoraFuera,
  ahora,
  avisos,
  alApartar,
  alCancelar,
}: PropsPantallaApartarTiempo) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const duracion = useDuracionLegible();
  const { titulo, fecha } = predicacion;
  const cuando = useCuando(donde.cuando.hoy)(predicacion);
  const [vez] = useState(generarUuid);
  // Si se corta a la mitad, unos ya se habrán movido: repetirlo es repetir lo mismo.
  const [porMover] = useState(ahoraFuera);
  const [{ minutos, rato }, setCuanto] = useState(() => dePartida(preparacion, yaHay, porMover));
  const [momento, setMomento] = useState<Momento | null>(null);
  const [abierto, setAbierto] = useState(false);
  /** Los que ha cambiado o quitado a mano. Mientras no, los que se proponen. */
  const [suyos, setSuyos] = useState<readonly Hueco[] | null>(null);
  const propuesta = useMemo(
    () => repartirPreparacion(donde, { fecha, minutos, rato, momento }),
    [donde, fecha, minutos, rato, momento],
  );
  const huecos = suyos ?? propuesta.huecos;
  const { error, enMarcha, intentar } = useIntento(huecos);

  /** Pedir otra cosa es empezar otra vez: los de antes eran para lo de antes. */
  const pedir = (cambio: Partial<{ minutos: number; rato: number }>): void => {
    setSuyos(null);
    setCuanto((antes) => ({ ...antes, ...cambio }));
  };
  // El de uno que empieza dentro de cinco minutos ya no suena: se mira el primero que sí.
  const pedidos = huecos
    .map((hueco) =>
      avisoDeUnaCita(ratoParaPreparar(hueco, { predicacionId: '', titulo: '' }), ahora),
    )
    .filter((uno) => uno !== undefined);
  const pedido = pedidos.find((uno) => avisos.situacionDe(uno) !== 'pasado') ?? pedidos[0];

  return (
    <PantallaBase
      titulo={t('predicaciones.preparar.paraPrepararla')}
      forma="formulario"
      alVolver={alCancelar}
      fallo={error}
      guardar={{
        etiqueta: t('predicaciones.preparar.apartar'),
        deshabilitado: huecos.length === 0,
        cargando: enMarcha,
        alPulsar: () => {
          // Al guardarse ocupan sitio, y se propondrían otros.
          setSuyos(huecos);
          const que = { huecos, faltan: propuesta.faltan, solos: false, porMover, vez };
          void intentar(() => alApartar(que, pedido), 'errores.guardar');
        },
      }}
    >
      <Desplazable separacion="ml">
        <View style={{ gap: espaciado.xs }}>
          <Texto nivel="tituloSecundario" serif accessibilityRole="header">
            {titulo}
          </Texto>
          <Texto nivel="nota" tono="secundario">
            {porMover.length === 0
              ? cuando
              : `${cuando}\n${t('predicaciones.preparar.seMueven', { count: porMover.length })}`}
          </Texto>
        </View>
        <CampoDeMinutos
          titulo={t(
            yaHay === 0 ? 'predicaciones.preparar.cuanto' : 'predicaciones.preparar.cuantoMas',
          )}
          medidas={CUANTO}
          valor={minutos}
          alElegir={(cuantos) => {
            if (cuantos !== null) pedir({ minutos: cuantos });
          }}
        />
        <GrupoFilas>
          <FilaDesplegable
            icono="organizar"
            nombre={t('predicaciones.preparar.como')}
            valor={t('predicaciones.preparar.deCuanto', {
              rato: duracion(rato),
              momento: t(`predicaciones.preparar.momento.${momento ?? 'cualquiera'}`),
            })}
            abierta={abierto}
            alAlternar={() => setAbierto(!abierto)}
          >
            <CampoDeMinutos
              titulo={t('predicaciones.preparar.cadaRato')}
              medidas={CADA_RATO}
              valor={rato}
              alElegir={(cuantos) => {
                if (cuantos !== null) pedir({ rato: cuantos });
              }}
            />
            <Opciones<Momento | null>
              titulo={t('predicaciones.preparar.mejor')}
              opciones={[null, ...MOMENTOS].map((cual) => ({
                valor: cual,
                etiqueta: t(`predicaciones.preparar.momentos.${cual ?? 'cualquiera'}`),
              }))}
              valor={momento}
              alElegir={(cual) => {
                setSuyos(null);
                setMomento(cual);
              }}
            />
          </FilaDesplegable>
        </GrupoFilas>
        <Tramo>
          <Seccion
            titulo={t('predicaciones.preparar.serian')}
            {...(huecos.length === 0
              ? {}
              : { descripcion: t('predicaciones.preparar.serianAyuda') })}
          >
            {huecos.length === 0 ? (
              <CajaPunteada
                texto={t(
                  propuesta.huecos.length === 0
                    ? 'predicaciones.preparar.sinSitio'
                    : 'predicaciones.preparar.quitadosTodos',
                )}
              />
            ) : (
              <RatosPropuestos huecos={huecos} donde={donde} fecha={fecha} alCambiar={setSuyos} />
            )}
          </Seccion>
        </Tramo>
        {enMarcha || propuesta.faltan === 0 || propuesta.huecos.length === 0 ? null : (
          <Texto nivel="nota" tono="secundario" accessibilityLiveRegion="polite">
            {t('predicaciones.preparar.faltan', { tiempo: duracion(propuesta.faltan) })}
          </Texto>
        )}
        {huecos.length === 0 ? null : (
          <View style={{ gap: espaciado.sm }}>
            <Texto nivel="nota" tono="secundario">
              {t('predicaciones.preparar.quedan')}
            </Texto>
            <SituacionDelAviso situacion={avisos.situacionDe(pedido)} avisos={avisos} />
          </View>
        )}
      </Desplazable>
    </PantallaBase>
  );
}

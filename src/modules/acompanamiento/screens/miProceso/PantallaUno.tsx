// Lo de quien es acompañado con una persona: lo que le propone, lo que le cuenta y qué ve de
// aquí. Pantalla pura.
//
// Sin cuentas ni comparaciones: no se dice cuántos lleva, ni cuánto hace que no escribe
// (invariante 12). La última palabra de cada objetivo es de quien lo lee.
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { CajaPunteada } from '@shared/components/CajaPunteada';
import { Casilla } from '@shared/components/Casilla';
import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { FilaDesplegable } from '@shared/components/FilaDesplegable';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import type { AccionDeMenu } from '@shared/components/MenuDeCabecera';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Renglon } from '@shared/components/Renglon';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';

import { FilaDeAvance } from '../../components/miProceso/FilaDeAvance';
import { FilaDeObjetivoMio } from '../../components/miProceso/FilaDeObjetivoMio';
import { useCitaDicha, useDiaDicho } from '../../hooks/useDeDos';
import type { QuienMeAcompana } from '../../models/hojas';
import type { ContenidoMio } from '../../models/registros';
import { estaHecho, misAvances, misObjetivos, pausaPorHacer } from '../../use-cases/participar';

/** Los avances que se ven sin pedir más. */
const PRIMEROS = 3;

export interface PropsPantallaUno {
  /** «Elisa», o cómo nombrarla si no se sabe. */
  readonly quien: string;
  readonly mio: ContenidoMio;
  readonly el: QuienMeAcompana | null;
  readonly hoy: string;
  /** Lo que se le enseña ha cambiado, y todavía no le ha llegado. */
  readonly porLlegar: boolean;
  /** Lo que se ve es de otro rato. */
  readonly deAntes: boolean;
  readonly noDisponible: boolean;
  readonly trabajando: boolean;
  /** Clave de i18n de lo último que no salió. */
  readonly fallo: string | null;
  readonly menu: readonly AccionDeMenu[];
  /** Los que terminaron, si esta es la primera pantalla. */
  readonly debajo?: ReactNode;
  readonly alAbrirObjetivo: (objetivoId: string) => void;
  readonly alProponer: () => void;
  readonly alRetirarPropuesta: (id: string) => void;
  readonly alMarcarHecho: (encargoId: string, hecho: boolean) => void;
  readonly alContar: () => void;
  readonly alAbrirAvance: (id: string) => void;
  readonly alVerAvances: () => void;
  readonly alPedirHablar: (quiere: boolean) => void;
  readonly alVolverACompartir: () => void;
  readonly alVerQueVe: () => void;
  readonly alVerDerechos: () => void;
  readonly alDecidir: () => void;
  readonly alVolver?: (() => void) | undefined;
}

export function PantallaUno(props: PropsPantallaUno) {
  const { t } = useTranslation();
  const { quien, mio, el, hoy, trabajando, alVolver } = props;
  const dicho = useDiaDicho(hoy);
  const hoja = el?.hoja ?? null;
  const palabras = hoja?.palabras ?? null;
  const porHacer = pausaPorHacer(mio, el);
  return (
    <PantallaBase
      titulo={t('miProceso.titulo')}
      descripcion={t('miProceso.teAcompana', { quien })}
      menu={props.menu}
      fallo={props.fallo}
      {...(alVolver === undefined ? {} : { alVolver })}
    >
      <Desplazable separacion="lg">
        {props.noDisponible ? <Aviso texto={t('acompanamiento.errores.noDisponible')} /> : null}
        {props.deAntes && !props.noDisponible ? (
          <Aviso icono="sinConexion" texto={t('miProceso.dentro.deAntes')} />
        ) : null}
        {mio.enPausa ? (
          <Aviso
            icono="pausar"
            texto={t(porHacer ? 'miProceso.pausa.porHacer' : 'miProceso.pausa.puesta')}
          >
            <Boton
              variante="secundario"
              compacto
              etiqueta={t('miProceso.pausa.volver')}
              deshabilitado={trabajando}
              onPress={props.alVolverACompartir}
            />
          </Aviso>
        ) : null}
        {el?.ilegible === true ? <Aviso texto={t('miProceso.dentro.ilegible')} /> : null}
        {el !== null && hoja === null && !el.ilegible ? (
          <CajaPunteada texto={t('miProceso.dentro.sinHoja')} />
        ) : null}

        {palabras === null ? null : (
          <Superficie tinte="arcilla" separacion="xs">
            <View accessible style={{ gap: 4 }}>
              <Texto nivel="nota">{t('miProceso.dentro.palabras')}</Texto>
              <Texto serif>{palabras.texto}</Texto>
              <Texto nivel="nota">{dicho(palabras.dia)}</Texto>
            </View>
          </Superficie>
        )}
        <PorDondeVas {...props} />
        <Objetivos {...props} />
        <Encargos {...props} />
        <Avances {...props} />
        <Hablar {...props} />

        <GrupoFilas>
          <Fila
            icono="ver"
            tinte="arcilla"
            titulo={t('miProceso.queVe.titulo')}
            detalle={
              props.porLlegar
                ? t('miProceso.queVe.detallePorLlegar')
                : t('miProceso.queVe.detalle', { quien })
            }
            alPulsar={props.alVerQueVe}
          />
          <Fila
            icono="seguridad"
            tinte="arcilla"
            titulo={t('miProceso.derechos.titulo')}
            alPulsar={props.alVerDerechos}
          />
          <Fila
            icono="pausar"
            tinte="arcilla"
            titulo={t('miProceso.decides.titulo')}
            detalle={t('miProceso.decides.detalle')}
            alPulsar={props.alDecidir}
          />
        </GrupoFilas>
        {props.debajo}
      </Desplazable>
    </PantallaBase>
  );
}

function PorDondeVas({ el, hoy }: PropsPantallaUno) {
  const { t } = useTranslation();
  const cita = useCitaDicha(hoy);
  const etapa = el?.hoja?.etapa ?? null;
  const proxima = el?.hoja?.proxima ?? null;
  if (etapa === null && proxima === null) return null;
  return (
    <GrupoFilas>
      {proxima === null ? null : (
        <Renglon
          icono="calendario"
          tinte="arcilla"
          titulo={cita(proxima)}
          detalle={t('miProceso.dentro.proxima')}
        />
      )}
      {etapa === null ? null : (
        <Renglon
          icono="bandera"
          tinte="arcilla"
          titulo={t(`acompanamiento.etapas.${etapa}.nombre`)}
          detalle={t('miProceso.dentro.etapa')}
        />
      )}
    </GrupoFilas>
  );
}

function Objetivos({
  quien,
  mio,
  el,
  hoy,
  trabajando,
  alAbrirObjetivo,
  alProponer,
  alRetirarPropuesta,
}: PropsPantallaUno) {
  const { t } = useTranslation();
  const dicho = useDiaDicho(hoy);
  const [verAparte, setVerAparte] = useState(false);
  const { porContestar, enPie, aparte, propuestos } = misObjetivos(mio, el?.hoja?.objetivos ?? []);
  const fila = (objetivo: (typeof enPie)[number]) => (
    <FilaDeObjetivoMio
      key={objetivo.id}
      objetivo={objetivo}
      quien={quien}
      hoy={hoy}
      alPulsar={() => alAbrirObjetivo(objetivo.id)}
    />
  );
  return (
    <>
      {porContestar.length === 0 ? null : (
        <Seccion titulo={t('miProceso.objetivos.teProponen')}>
          <GrupoFilas>{porContestar.map(fila)}</GrupoFilas>
        </Seccion>
      )}
      <Seccion titulo={t('miProceso.objetivos.enPie')}>
        {enPie.length > 0 ? (
          <GrupoFilas>{enPie.map(fila)}</GrupoFilas>
        ) : porContestar.length === 0 && propuestos.length === 0 ? (
          <CajaPunteada texto={t('miProceso.objetivos.ninguno')} />
        ) : null}
        {propuestos.length === 0 ? null : (
          <GrupoFilas>
            {propuestos.map(({ id, texto, dia }) => (
              <Fila
                key={id}
                titulo={texto}
                detalle={`${t('miProceso.objetivos.loPropusiste')} · ${dicho(dia)}`}
                deshabilitada={trabajando}
                quitar={{
                  nombre: t('miProceso.proponer.retirar', { objetivo: texto }),
                  alPulsar: () => alRetirarPropuesta(id),
                }}
              />
            ))}
          </GrupoFilas>
        )}
        <Boton
          variante="secundario"
          icono="anadir"
          etiqueta={t('miProceso.proponer.abrir')}
          onPress={alProponer}
        />
        {aparte.length === 0 ? null : (
          <GrupoFilas>
            <FilaDesplegable
              icono="archivar"
              nombre={t('miProceso.objetivos.enPie')}
              valor={t('miProceso.objetivos.aparte')}
              abierta={verAparte}
              alAlternar={() => setVerAparte(!verAparte)}
            >
              <View>{aparte.map(fila)}</View>
            </FilaDesplegable>
          </GrupoFilas>
        )}
      </Seccion>
    </>
  );
}

function Encargos({ el, mio, hoy, alMarcarHecho }: PropsPantallaUno) {
  const { t } = useTranslation();
  const dicho = useDiaDicho(hoy);
  const encargos = el?.hoja?.encargos ?? [];
  if (encargos.length === 0) return null;
  return (
    <Seccion
      titulo={t('miProceso.encargos.titulo')}
      {...(mio.enPausa ? {} : { descripcion: t('miProceso.encargos.nota') })}
    >
      <GrupoFilas>
        {encargos.map((encargo) => {
          const hecho = estaHecho(encargo, mio);
          return (
            <Casilla
              key={encargo.id}
              etiqueta={encargo.texto}
              {...(encargo.dia === null ? {} : { detalle: dicho(encargo.dia) })}
              marcada={hecho}
              alCambiar={() => {
                // Si lo dio por hecho quien lo encargó, desde aquí no se deshace.
                if (!encargo.hecho) alMarcarHecho(encargo.id, !hecho);
              }}
            />
          );
        })}
      </GrupoFilas>
    </Seccion>
  );
}

function Avances({ quien, mio, hoy, alContar, alAbrirAvance, alVerAvances }: PropsPantallaUno) {
  const { t } = useTranslation();
  const avances = misAvances(mio.avances);
  return (
    <Seccion titulo={t('miProceso.avances.titulo')}>
      {avances.length === 0 ? (
        <CajaPunteada texto={t('miProceso.avances.vacio')} />
      ) : (
        <GrupoFilas>
          {avances.slice(0, PRIMEROS).map((avance) => (
            <FilaDeAvance
              key={avance.id}
              avance={avance}
              quien={quien}
              enPausa={mio.enPausa}
              hoy={hoy}
              alPulsar={() => alAbrirAvance(avance.id)}
            />
          ))}
        </GrupoFilas>
      )}
      <Boton
        variante="secundario"
        icono="editar"
        etiqueta={t('miProceso.avances.contar')}
        onPress={alContar}
      />
      {avances.length <= PRIMEROS ? null : (
        <Boton
          variante="texto"
          compacto
          etiqueta={t('miProceso.avances.verMas')}
          onPress={alVerAvances}
        />
      )}
    </Seccion>
  );
}

function Hablar({ quien, mio, trabajando, alPedirHablar }: PropsPantallaUno) {
  const { t } = useTranslation();
  if (mio.hablar === null) {
    return mio.enPausa ? (
      <CajaPunteada texto={t('miProceso.hablar.enPausa')} />
    ) : (
      <Boton
        icono="conversacion"
        etiqueta={t('miProceso.hablar.pedir', { quien })}
        deshabilitado={trabajando}
        onPress={() => alPedirHablar(true)}
      />
    );
  }
  return (
    <Superficie tinte="arcilla" separacion="md">
      <View accessible accessibilityLiveRegion="polite" style={{ gap: 2 }}>
        <Texto nivel="boton">{t('miProceso.hablar.pedido')}</Texto>
        <Texto>{t(mio.enPausa ? 'miProceso.hablar.enPausa' : 'miProceso.hablar.cuando')}</Texto>
      </View>
      <Boton
        variante="secundario"
        compacto
        etiqueta={t('miProceso.hablar.retirar')}
        deshabilitado={trabajando}
        onPress={() => alPedirHablar(false)}
      />
    </Superficie>
  );
}

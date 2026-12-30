// El púlpito: un bloque por pantalla, con la gente delante.
//
// Si ya se estaba hablando y la aplicación se cerró, se entra directo donde se iba, con el
// tiempo corriendo. Si no, antes de empezar se ve cómo va a ser y qué hace falta.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useAhora } from '@modules/agenda/hooks/useAhora';
import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Texto } from '@shared/components/Texto';
import { diaDe } from '@shared/i18n/fechas';

import { AntesDeEmpezar, PieDeAntes } from '../components/AntesDeEmpezar';
import { Atril } from '../components/Atril';
import { useCuando } from '../components/cuando';
import { useCronometro } from '../hooks/useCronometro';
import { useGustosDelAtril } from '../hooks/useGustosDelAtril';
import { useLoQueNoSeGuardo } from '../hooks/useLoQueNoSeGuardo';
import { useApuntarVez } from '../hooks/usePredicaciones';
import { comoEnsayo } from '../models/cronometro';
import type { Predicacion } from '../models/predicacion';
import { vezPorContar } from '../use-cases/despues';
import { enMinutos, tiempoDelBosquejo } from '../use-cases/duracion';
import { partesParaDar, segundosPrevistos } from '../use-cases/pulpito';

export interface PropsPantallaPulpito {
  readonly predicacion: Predicacion;
  /** La letra elegida al leer, que se cambia ahí mismo. */
  readonly letra: number;
  readonly alCambiarLetra: (letra: number) => void;
  /**
   * Se ha dado, y ya está apuntada: es la última de `veces`. Lo que duró, en segundos: lleva a
   * «¿Cómo fue?», en el sitio de esto.
   */
  readonly alTerminar: (segundos: number) => void;
  /** «Leer todo seguido», en el sitio de esto. */
  readonly alLeerSeguido: () => void;
  /** Se sale sin haberla dado. */
  readonly alVolver: () => void;
}

export function PantallaPulpito({
  predicacion,
  letra,
  alCambiarLetra,
  alTerminar,
  alLeerSeguido,
  alVolver,
}: PropsPantallaPulpito) {
  const { t } = useTranslation();
  const reloj = useCronometro();
  const apuntarVez = useApuntarVez();
  const { id, titulo, clase } = predicacion;
  const gustos = useGustosDelAtril();
  const { conVacias } = gustos;
  // Lo que se da es lo que había al entrar: no puede cambiar delante de la gente.
  const [alEntrar] = useState(predicacion);
  const partes = useMemo(() => partesParaDar(alEntrar, { conVacias }), [alEntrar, conVacias]);
  const [conLetra, setConLetra] = useState(false);
  const cuando = useCuando(diaDe(useAhora().toISOString()));

  // Lo que se da sale de lo guardado.
  const falta = useLoQueNoSeGuardo(id).some((parte) => parte !== 'pasos' && parte !== 'veces');

  const { cronometro } = reloj;
  const primera = partes[0];
  if (primera !== undefined && cronometro?.predicacionId === id && cronometro.para === 'pulpito') {
    return (
      <Atril
        predicacion={predicacion}
        partes={partes}
        gustos={gustos}
        cronometro={cronometro}
        reloj={reloj}
        letra={letra}
        alCambiarLetra={alCambiarLetra}
        alTerminar={async () => {
          const { fecha: empezo, segundos } = comoEnsayo(cronometro, Date.now());
          // Primero se guarda: si no se puede, el tiempo sigue aquí y se vuelve a intentar.
          await apuntarVez.mutateAsync({
            id,
            vez: {
              ...vezPorContar(predicacion, new Date(), segundos),
              // El día que se dio, aunque tuviera puesto otro o ya sea más de medianoche.
              fecha: diaDe(empezo),
              // Siempre la misma para este rato: reintentarlo no la apunta dos veces.
              id: `${id}:${cronometro.empezo}`,
            },
          });
          reloj.terminar();
          alTerminar(segundos);
        }}
        alSalir={() => {
          reloj.terminar();
          alVolver();
        }}
      />
    );
  }

  const nombre = t(`predicaciones.pulpito.darla.${clase}`);
  if (reloj.mirando) {
    return (
      <PantallaBase
        titulo={nombre}
        forma="centrada"
        sinPestanas
        alVolver={alVolver}
        mensajeCargando={t('predicaciones.cargando')}
      />
    );
  }
  if (primera === undefined) {
    return (
      <PantallaBase titulo={nombre} forma="centrada" alVolver={alVolver}>
        <EstadoVacio
          icono="organizar"
          titulo={t('predicaciones.pulpito.vacio.titulo')}
          mensaje={t('predicaciones.pulpito.vacio.texto')}
        >
          <Boton
            variante="secundario"
            etiqueta={t('predicaciones.pulpito.vacio.volver')}
            onPress={alVolver}
          />
        </EstadoVacio>
      </PantallaBase>
    );
  }

  const segundos = segundosPrevistos(predicacion, partes);
  // Lo que se quería, o lo que suman las partes, que puede salir de contar palabras.
  const aOjo = predicacion.minutos === null && tiempoDelBosquejo(partes, null).calculado;
  const comoEs = [
    cuando(predicacion),
    predicacion.lugar.trim() || null,
    t('predicaciones.pulpito.antes.partes', { count: partes.length }),
    segundos === null
      ? null
      : t(aOjo ? 'predicaciones.porBloques.minutosCalculados' : 'predicaciones.pulpito.minutos', {
          count: enMinutos(segundos),
        }),
  ].filter((uno) => uno !== null);
  return (
    <PantallaBase
      titulo={nombre}
      forma="centrada"
      sinPestanas
      alVolver={alVolver}
      pie={
        <PieDeAntes
          letra={letra}
          alCambiarLetra={alCambiarLetra}
          conLetra={conLetra}
          alCerrarLetra={() => setConLetra(false)}
          etiqueta={t('predicaciones.pulpito.antes.empezar')}
          pista={t('predicaciones.pulpito.antes.empezarPista')}
          alEmpezar={() =>
            reloj.empezar({ predicacionId: id, para: 'pulpito', bloqueId: primera.id })
          }
        />
      }
    >
      <Desplazable>
        <Texto
          nivel="tituloSecundario"
          serif
          accessibilityRole="header"
          style={{ textAlign: 'center' }}
        >
          {titulo}
        </Texto>
        <Texto nivel="nota" tono="secundario" style={{ textAlign: 'center' }}>
          {comoEs.join('\u00A0· ')}
        </Texto>
        {falta ? <Aviso texto={t('predicaciones.pulpito.antes.sinGuardar')} /> : null}
        <AntesDeEmpezar
          predicacion={alEntrar}
          partes={partes}
          gustos={gustos}
          letra={letra}
          alVerLetra={() => setConLetra(true)}
        />
        <Boton
          variante="texto"
          icono="lectura"
          etiqueta={t('predicaciones.pulpito.antes.seguido')}
          onPress={alLeerSeguido}
        />
      </Desplazable>
    </PantallaBase>
  );
}

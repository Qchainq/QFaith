// Un objetivo por dentro: en qué está, qué contestó la persona, cómo ha ido y qué se puede decir
// de él. Pantalla pura.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { BotonConPregunta } from '@shared/components/BotonConPregunta';
import { CajaPunteada } from '@shared/components/CajaPunteada';
import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { PantallaBase } from '@shared/components/PantallaBase';
import { PunteoDorado } from '@shared/components/PunteoDorado';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import { useTema } from '@shared/theme/ProveedorTema';

import {
  estaEnPie,
  type Avance,
  type Objetivo,
  type RespuestaAObjetivo,
} from '../models/registros';
import { quePuedeDecir, type PuedeDecir } from '../use-cases/enElCamino';
import { InsigniaDeEstado } from './InsigniaDeEstado';

export interface PropsUnObjetivo {
  readonly nombre: string;
  readonly hoy: string;
  readonly participa: boolean;
  readonly objetivo: Objetivo;
  /** Lo que contestó, si lo que enseña ha llegado. */
  readonly respuesta: RespuestaAObjetivo | null;
  readonly avances: readonly Avance[];
  readonly trabajando: boolean;
  /** Clave de i18n de lo último que se tocó, si no salió. */
  readonly fallo: string | null;
  readonly alDecir: (estado: PuedeDecir['estado']) => void;
  readonly alMirarMasAdelante: () => void;
  readonly alCorregir: () => void;
  readonly alApuntar: () => void;
  readonly alAbrirAvance: (id: string) => void;
  readonly alQuitar: () => void;
  readonly alVolver: () => void;
}

export function UnObjetivo({
  nombre,
  hoy,
  participa,
  objetivo,
  respuesta,
  avances,
  trabajando,
  fallo,
  alDecir,
  alMirarMasAdelante,
  alCorregir,
  alApuntar,
  alAbrirAvance,
  alQuitar,
  alVolver,
}: PropsUnObjetivo) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const legible = useFechaLegible();
  const { estado, revisar } = objetivo;
  const enPie = estaEnPie(objetivo);
  const puede = quePuedeDecir(objetivo, participa);
  const tocaMirarlo = enPie && revisar !== null && revisar <= hoy;

  const conNombreYDia = (dia: string) => ({ nombre, dia: legible(dia) });
  const fechas = [
    objetivo.deElla ? t('acompanamiento.proceso.fila.loPropuso', { nombre }) : null,
    objetivo.deElla || objetivo.acordadoEl === objetivo.desde
      ? null
      : t('acompanamiento.proceso.objetivo.fechas.pensado', conNombreYDia(objetivo.desde)),
    objetivo.acordadoEl === null
      ? null
      : t('acompanamiento.proceso.objetivo.fechas.acordado', conNombreYDia(objetivo.acordadoEl)),
    !enPie || revisar === null || tocaMirarlo
      ? null
      : t('acompanamiento.proceso.fila.mirar.otro', conNombreYDia(revisar)),
  ].filter((una) => una !== null);

  // Ya en marcha, lo primero es cómo va. Antes, decidir si se hace.
  const enMarcha = estado === 'acordado';
  const comoVa =
    enMarcha || avances.length > 0 ? (
      <Seccion
        titulo={t('acompanamiento.proceso.objetivo.comoHaIdo')}
        accion={{
          etiqueta: t('acompanamiento.proceso.objetivo.apuntar'),
          nombre: t('acompanamiento.proceso.objetivo.apuntarNombre'),
          icono: 'anadir',
          alPulsar: alApuntar,
        }}
      >
        {avances.length === 0 ? (
          <CajaPunteada texto={t('acompanamiento.proceso.objetivo.sinAvances')} />
        ) : (
          <GrupoFilas>
            {avances.map((avance) => (
              <Fila
                key={avance.id}
                titulo={avance.texto}
                detalle={`${legible(avance.dia)} · ${t(`acompanamiento.avances.${avance.que}`)}`}
                alPulsar={() => alAbrirAvance(avance.id)}
              />
            ))}
          </GrupoFilas>
        )}
      </Seccion>
    ) : null;

  return (
    <PantallaBase
      titulo={t('acompanamiento.proceso.objetivo.titulo')}
      alVolver={alVolver}
      fallo={fallo}
      botones={[
        {
          icono: 'editar',
          etiqueta: t('acompanamiento.proceso.objetivo.corregir'),
          alPulsar: alCorregir,
        },
      ]}
    >
      <Desplazable separacion="ml">
        <Superficie separacion="md">
          <Texto nivel="tituloSecundario" serif selectable accessibilityRole="header">
            {objetivo.texto}
          </Texto>
          <InsigniaDeEstado estado={estado} />
          <View style={{ gap: 2 }}>
            {fechas.map((una) => (
              <Texto key={una} nivel="nota" tono="secundario">
                {una}
              </Texto>
            ))}
          </View>
          {respuesta === null || respuesta.nota === '' ? null : (
            <PunteoDorado>
              <Texto serif selectable>
                {respuesta.nota}
              </Texto>
              <Texto nivel="nota" tono="secundario">
                {t('acompanamiento.proceso.objetivo.teDijo', {
                  nombre,
                  dia: legible(respuesta.dia),
                })}
              </Texto>
            </PunteoDorado>
          )}
        </Superficie>

        {estado === 'logrado' ? (
          <Aviso
            tinte="dorado"
            icono="amanecer"
            titulo={
              objetivo.logradoEl === null
                ? t('acompanamiento.estados.logrado')
                : t('acompanamiento.proceso.objetivo.logradoEl', {
                    dia: legible(objetivo.logradoEl),
                  })
            }
            texto={t('acompanamiento.proceso.objetivo.situacion.logrado')}
          />
        ) : estado === 'acordado' ? null : (
          <Texto tono="secundario">
            {t(
              estado === 'propuesto' && participa
                ? 'acompanamiento.proceso.objetivo.situacion.esperando'
                : `acompanamiento.proceso.objetivo.situacion.${estado}`,
              { nombre },
            )}
          </Texto>
        )}

        {tocaMirarlo ? (
          <Aviso
            tinte="arcilla"
            icono="calendario"
            titulo={t('acompanamiento.proceso.fila.mirar.ya')}
            texto={t('acompanamiento.proceso.objetivo.miradlo')}
          >
            <Boton
              variante="texto"
              compacto
              etiqueta={t('acompanamiento.proceso.objetivo.masAdelante')}
              deshabilitado={trabajando}
              onPress={alMirarMasAdelante}
            />
          </Aviso>
        ) : null}

        {enMarcha ? comoVa : null}

        {puede.length === 0 ? null : (
          <View style={{ gap: espaciado.sm }}>
            {puede.map(({ que, estado: queda }, i) => (
              <Boton
                key={que}
                {...(que === 'logrado'
                  ? { variante: 'secundario', color: 'dorado', icono: 'amanecer' }
                  : { variante: i > 0 ? 'texto' : enPie ? 'primario' : 'secundario' })}
                etiqueta={t(`acompanamiento.proceso.objetivo.decir.${que}`)}
                deshabilitado={trabajando}
                onPress={() => alDecir(queda)}
              />
            ))}
          </View>
        )}

        {enMarcha ? null : comoVa}

        <BotonConPregunta
          etiqueta={t('acompanamiento.proceso.objetivo.quitar')}
          pregunta={t(
            participa
              ? 'acompanamiento.proceso.objetivo.quitarPreguntaLoVe'
              : 'acompanamiento.proceso.objetivo.quitarPregunta',
            { nombre },
          )}
          confirmar={t('acompanamiento.proceso.objetivo.quitarConfirmar')}
          deshabilitado={trabajando}
          alConfirmar={alQuitar}
        />
      </Desplazable>
    </PantallaBase>
  );
}

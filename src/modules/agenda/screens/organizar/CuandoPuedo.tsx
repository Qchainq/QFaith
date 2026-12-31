// «¿Cuándo puedes?»: cuánto hace falta y qué días, y sale dónde hay sitio.
//
// Se contesta sola al abrirla, con lo que más se pide, y cambia al tocar. Tocar una hora apunta
// algo en ella; y si es para que elija otra persona, se le mandan los huecos.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Boton } from '@shared/components/Boton';
import { CajaPunteada } from '@shared/components/CajaPunteada';
import { Desplazable } from '@shared/components/Desplazable';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Opciones } from '@shared/components/Opciones';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Pareja } from '@shared/components/Pareja';
import { Seccion } from '@shared/components/Seccion';
import { Texto } from '@shared/components/Texto';
import { moverDia } from '@shared/i18n/calendario';
import { useTema } from '@shared/theme/ProveedorTema';

import { useDeQueHoraAQueHora, useTituloDelDia } from '../../components/aspecto';
import { useDuracionLegible } from '../../components/organizar/aspecto';
import { CampoDeMinutos } from '../../components/organizar/CampoDeMinutos';
import { MandarHuecos } from '../../components/ver/MandarHuecos';
import { useDonde } from '../../hooks/useOrganizar';
import { cuandoPuedo } from '../../use-cases/organizar/cuandoPuedo';
import { comoHueco, MOMENTOS, type Momento } from '../../use-cases/organizar/huecos';
import { enMinutos } from '../../use-cases/organizar/ratos';
import type { PropsHerramienta } from './herramienta';

const MEDIDAS = [30, 60, 90, 120];
const DA_IGUAL = 'da';

/** Cuántos días se miran, desde hoy, que cuenta. */
const DIAS = { semana: 7, dosSemanas: 14, mes: 30 } as const;
const ENTRE = ['semana', 'dosSemanas', 'mes'] as const;
type Entre = (typeof ENTRE)[number];

/** Un mes entero de huecos no lo lee nadie: los primeros, y más si se piden. */
const DIAS_A_LA_VISTA = 7;

export function CuandoPuedo({
  agenda: { hay },
  organizado: { horario },
  cuando,
  alVolver,
  alIr,
  alEscribir,
}: PropsHerramienta) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { hoy } = cuando;
  const titulo = useTituloDelDia(hoy);
  const horas = useDeQueHoraAQueHora();
  const duracion = useDuracionLegible();
  const [minutos, setMinutos] = useState(60);
  const [momento, setMomento] = useState<Momento | null>(null);
  const [entre, setEntre] = useState<Entre>('semana');
  const [hasta, setHasta] = useState(DIAS_A_LA_VISTA);
  const [mandando, setMandando] = useState(false);

  const ultimo = moverDia(hoy, DIAS[entre] - 1);
  const donde = useDonde(hay, horario, cuando, { desde: hoy, hasta: ultimo });
  const libres = useMemo(
    () => cuandoPuedo(donde, { desde: hoy, hasta: ultimo, minutos, momento }),
    [donde, hoy, ultimo, minutos, momento],
  );
  const quedan = libres.length - hasta;
  const miHorario = (
    <Boton
      variante="secundario"
      etiqueta={t('agenda.organizar.horario.titulo')}
      onPress={() => alIr('horario')}
    />
  );

  return (
    <PantallaBase
      titulo={t('agenda.organizar.cuandoPuedo.titulo')}
      alVolver={alVolver}
      {...(libres.length === 0
        ? {}
        : {
            pie: (
              <Boton
                icono="compartir"
                etiqueta={t('agenda.organizar.cuandoPuedo.compartir')}
                onPress={() => setMandando(true)}
              />
            ),
          })}
      encima={
        mandando && libres.length > 0
          ? {
              titulo: t('agenda.organizar.cuandoPuedo.hoja.titulo'),
              comoHoja: true,
              alCerrar: () => setMandando(false),
              contenido: <MandarHuecos dias={libres} alAcabar={() => setMandando(false)} />,
            }
          : null
      }
    >
      <Desplazable separacion="lg">
        <View style={{ gap: espaciado.md }}>
          <CampoDeMinutos
            titulo={t('agenda.organizar.cuandoPuedo.dura')}
            medidas={MEDIDAS}
            valor={minutos}
            alElegir={(cuanto) => setMinutos(cuanto ?? minutos)}
          />
          <Opciones<Momento | typeof DA_IGUAL>
            titulo={t('agenda.organizar.cuandoPuedo.momento')}
            valor={momento ?? DA_IGUAL}
            opciones={([DA_IGUAL, ...MOMENTOS] as const).map((valor) => ({
              valor,
              etiqueta: t(`agenda.organizar.cuandoPuedo.momentos.${valor}`),
            }))}
            alElegir={(cual) => setMomento(cual === DA_IGUAL ? null : cual)}
          />
          <Opciones<Entre>
            titulo={t('agenda.organizar.cuandoPuedo.dias')}
            valor={entre}
            opciones={ENTRE.map((valor) => ({
              valor,
              etiqueta: t(`agenda.organizar.cuandoPuedo.entre.${valor}`),
            }))}
            alElegir={(cual) => {
              setEntre(cual);
              setHasta(DIAS_A_LA_VISTA);
            }}
          />
        </View>
        {libres.length === 0 ? (
          <View style={{ gap: espaciado.md }}>
            <CajaPunteada
              texto={t('agenda.organizar.cuandoPuedo.nada', { cuanto: duracion(minutos) })}
            />
            {entre === 'mes' ? (
              miHorario
            ) : (
              <Pareja>
                <Boton
                  variante="secundario"
                  etiqueta={t('agenda.organizar.cuandoPuedo.masDias')}
                  onPress={() => setEntre('mes')}
                />
                {miHorario}
              </Pareja>
            )}
          </View>
        ) : (
          <Seccion
            titulo={t('agenda.organizar.cuandoPuedo.hay')}
            descripcion={t('agenda.organizar.cuandoPuedo.toca')}
          >
            <GrupoFilas>
              {libres.slice(0, hasta).map(({ dia, ratos }) => (
                <View
                  key={dia}
                  style={{ gap: espaciado.sm, paddingVertical: espaciado.sm + espaciado.xs }}
                >
                  <Texto nivel="boton" accessibilityRole="header">
                    {titulo(dia)}
                  </Texto>
                  <Fichas>
                    {ratos.map((rato) => {
                      const escrito = horas({ hora: rato.desde, horaFin: rato.hasta }) ?? '';
                      return (
                        <Ficha
                          key={rato.desde}
                          accion
                          etiqueta={escrito}
                          nombre={t('agenda.organizar.cuandoPuedo.apuntar', {
                            dia: titulo(dia),
                            horas: escrito,
                          })}
                          alPulsar={() => {
                            const { hora, horaFin } = comoHueco(
                              dia,
                              enMinutos(rato.desde),
                              minutos,
                            );
                            alEscribir({ clase: 'cita', fecha: dia, hora, horaFin });
                          }}
                        />
                      );
                    })}
                  </Fichas>
                </View>
              ))}
            </GrupoFilas>
            {quedan <= 0 ? null : (
              <Boton
                compacto
                variante="texto"
                etiqueta={t('agenda.tareas.verMas', {
                  count: Math.min(quedan, DIAS_A_LA_VISTA),
                })}
                onPress={() => setHasta(hasta + DIAS_A_LA_VISTA)}
              />
            )}
          </Seccion>
        )}
        {libres.length === 0 ? null : (
          <GrupoFilas>
            <Fila
              icono="historial"
              titulo={t('agenda.organizar.horario.titulo')}
              detalle={t('agenda.organizar.cuandoPuedo.horario')}
              alPulsar={() => alIr('horario')}
            />
          </GrupoFilas>
        )}
      </Desplazable>
    </PantallaBase>
  );
}

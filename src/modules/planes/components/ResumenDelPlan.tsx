// Así queda el plan antes de empezarlo: qué es, sus primeras lecturas, y lo que ya va puesto por
// si se quiere de otra manera. Quien no quiera pensar no tiene que abrir nada.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  SeccionRecordatorio,
  type AvisosDelFormulario,
} from '@modules/notificaciones/components/SeccionRecordatorio';
import { HORA_PROPUESTA } from '@modules/notificaciones/models/aviso';
import { recordatorioDeLectura } from '@modules/notificaciones/use-cases/recordatoriosDeLectura';
import { CampoFecha } from '@shared/components/CampoFecha';
import { CampoTexto } from '@shared/components/CampoTexto';
import { DiasDeLaSemana } from '@shared/components/DiasDeLaSemana';
import { Tramo } from '@shared/components/Desplazable';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { FilaDesplegable } from '@shared/components/FilaDesplegable';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Opciones } from '@shared/components/Opciones';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { diaEnFrase } from '@shared/i18n/fechas';
import { leerHora } from '@shared/services/notificaciones/programacion';
import { useTema } from '@shared/theme/ProveedorTema';

import { useFrasesDelGrupo } from '../hooks/useFrasesDelGrupo';
import { useFrasesDelPlan } from '../hooks/useFrasesDelPlan';
import { calendarioDelPlan } from '../models/calendarioDelPlan';
import { textoDeLectura } from '../models/lectura';
import { tituloDePlan } from '../models/nombreDeLectura';
import { LARGO_DEL_NOMBRE } from '../models/planPropio';
import { ordenesPara } from '../models/reparto';
import {
  comienzosDesde,
  eleccionDe,
  type FormularioPlan,
  type PlanEnProyecto,
} from '../use-cases/crearPlan';
import { AvisosDelPlazo } from './AvisosDelPlazo';

const LECTURAS_A_LA_VISTA = 3;

type Abierta = 'empieza' | 'dias' | 'orden' | 'nombre';

export interface PropsResumenDelPlan {
  readonly valores: FormularioPlan;
  readonly cambiar: (cambio: Partial<FormularioPlan>) => void;
  /** `null` si con lo puesto no sale ninguno: sin días en que leer, o acabando antes de empezar. */
  readonly proyecto: PlanEnProyecto | null;
  readonly hoy: string;
  readonly avisos: AvisosDelFormulario;
  /** Es de todo un grupo, y de todos se habla. El recordatorio sigue siendo de cada cual. */
  readonly enGrupo?: boolean;
}

export function ResumenDelPlan({
  valores,
  cambiar,
  proyecto,
  hoy,
  avisos,
  enGrupo = false,
}: PropsResumenDelPlan) {
  const { t, i18n } = useTranslation();
  const { colores, espaciado } = useTema();
  const frases = useFrasesDelPlan(hoy, enGrupo);
  const delGrupo = useFrasesDelGrupo(hoy);
  const context = enGrupo ? 'grupo' : '';
  const [abierta, setAbierta] = useState<Abierta | null>(null);
  const alternar = (cual: Abierta) => () => setAbierta(abierta === cual ? null : cual);

  const empieza = valores.empieza < hoy ? hoy : valores.empieza;
  const comienzos = comienzosDesde(hoy);
  const aLaMano = comienzos.some(({ dia }) => dia === empieza);
  const [otroDia, setOtroDia] = useState(!aLaMano);
  const visto = diaEnFrase(empieza, i18n.language, hoy);

  const eleccion = eleccionDe(valores);
  const ordenes = eleccion === null ? [] : ordenesPara(eleccion.libros);
  const orden = ordenes.includes(valores.orden) ? valores.orden : 'seguido';

  const primeras =
    proyecto === null
      ? []
      : calendarioDelPlan({
          pendientes: proyecto.plan.lecturas.slice(0, LECTURAS_A_LA_VISTA).map((_, i) => i + 1),
          hoy: empieza,
          leidoHoy: false,
          dias: valores.dias,
        });

  const { aviso } = valores;
  const hora = aviso === null ? null : leerHora(aviso);
  const pedido =
    hora === null
      ? undefined
      : recordatorioDeLectura({
          inscripcionId: '',
          hora,
          dias: valores.dias,
          desde: empieza > hoy ? empieza : null,
          descansos: [],
        });

  return (
    <>
      {proyecto === null ? null : (
        <Superficie separacion="md">
          <View style={{ gap: espaciado.xs }}>
            <Texto nivel="tituloSecundario" serif accessibilityRole="header">
              {tituloDePlan(proyecto.plan.nombre)}
            </Texto>
            <Texto nivel="nota" tono="secundario">
              {frases.cuanto(proyecto.propuesta, valores.dias)}
            </Texto>
            <Texto nivel="nota" tono="secundario">
              {frases.termina(proyecto.propuesta.termina)}
            </Texto>
          </View>
          <View style={{ gap: espaciado.sm }}>
            <Texto nivel="etiqueta" style={{ color: colores.tintes.oliva.color }}>
              {t('planes.propio.crear.primeras', { context })}
            </Texto>
            {primeras.map(({ numero, dia }) => (
              <View key={numero} accessible style={{ gap: 1 }}>
                <Texto nivel="boton">
                  {textoDeLectura(t, proyecto.plan.lecturas[numero - 1] ?? '')}
                </Texto>
                <Texto nivel="nota" tono="secundario">
                  {frases.enLista(dia)}
                </Texto>
              </View>
            ))}
          </View>
        </Superficie>
      )}

      {/* También aquí: quizá sobra por el orden o los días, que se cambian aquí mismo. */}
      {proyecto === null ? null : (
        <AvisosDelPlazo
          propuesta={proyecto.propuesta}
          conCalma={proyecto.conCalma}
          hoy={hoy}
          alElegirDias={(dias) => cambiar({ dias })}
          alElegirPlazo={(plazo) => cambiar({ plazo })}
        />
      )}

      <Texto nivel="subtitulo" accessibilityRole="header">
        {t('planes.propio.crear.siQuieres')}
      </Texto>
      <Tramo>
        <GrupoFilas>
          <FilaDesplegable
            icono="amanecer"
            nombre={t('planes.propio.crear.cuandoEmpiezas', { context })}
            valor={
              enGrupo
                ? delGrupo.cuandoEmpieza(empieza)
                : visto.cual === 'hoy' || visto.cual === 'manana'
                  ? t(`planes.propio.crear.empiezas.${visto.cual}`)
                  : t('planes.propio.crear.empiezas.otro', {
                      dia: visto.cual === 'otro' ? visto.escrito : empieza,
                    })
            }
            abierta={abierta === 'empieza'}
            alAlternar={alternar('empieza')}
          >
            <Tramo style={{ gap: espaciado.md }}>
              <Fichas>
                {comienzos.map(({ cual, dia }) => (
                  <Ficha
                    key={cual}
                    etiqueta={
                      cual === 'hoy' || cual === 'manana'
                        ? t(`calendario.desdeHoy.${cual}`)
                        : t(`planes.propio.crear.comienzo.${cual}`)
                    }
                    elegida={!otroDia && dia === empieza}
                    alPulsar={() => {
                      setOtroDia(false);
                      cambiar({ empieza: dia });
                    }}
                  />
                ))}
                <Ficha
                  etiqueta={t('planes.propio.crear.comienzo.otroDia')}
                  elegida={otroDia}
                  alPulsar={() => setOtroDia(true)}
                />
              </Fichas>
              {otroDia ? (
                <Tramo seTrae>
                  <CampoFecha
                    etiqueta={t('planes.propio.crear.queDiaEmpiezas', { context })}
                    valor={empieza}
                    alCambiar={(dia) => cambiar({ empieza: dia })}
                    cuando="porVenir"
                    obligatoria
                  />
                </Tramo>
              ) : null}
            </Tramo>
          </FilaDesplegable>

          <FilaDesplegable
            icono="calendario"
            nombre={t('planes.propio.crear.queDias', { context })}
            valor={
              valores.dias.length === 0
                ? t('planes.propio.crear.sinDias')
                : t('planes.propio.crear.lees', { dias: frases.queDias(valores.dias), context })
            }
            abierta={abierta === 'dias'}
            alAlternar={alternar('dias')}
          >
            <DiasDeLaSemana
              titulo={t('planes.propio.crear.queDias', { context })}
              elegidos={valores.dias}
              alElegir={(dias) => cambiar({ dias })}
            />
          </FilaDesplegable>

          {/* Un solo testamento no se puede leer por los dos sitios a la vez. */}
          {ordenes.length < 2 ? null : (
            <FilaDesplegable
              icono="indice"
              nombre={t('planes.propio.crear.orden')}
              valor={t(`planes.orden.${orden}`)}
              abierta={abierta === 'orden'}
              alAlternar={alternar('orden')}
            >
              <Opciones
                titulo={t('planes.propio.crear.orden')}
                opciones={ordenes.map((valor) => ({ valor, etiqueta: t(`planes.orden.${valor}`) }))}
                valor={orden}
                alElegir={(cual) => cambiar({ orden: cual })}
              />
            </FilaDesplegable>
          )}

          <FilaDesplegable
            icono="editar"
            nombre={t('planes.propio.crear.nombre', { context })}
            valor={proyecto?.plan.nombre ?? valores.nombre}
            abierta={abierta === 'nombre'}
            alAlternar={alternar('nombre')}
          >
            <CampoTexto
              etiqueta={t('planes.propio.crear.nombre', { context })}
              value={valores.nombre}
              // Vacío se queda el que se pone solo, que cambia con lo elegido.
              placeholder={proyecto?.nombrePropuesto ?? ''}
              onChangeText={(nombre) => cambiar({ nombre })}
              maxLength={LARGO_DEL_NOMBRE}
              autoCapitalize="sentences"
            />
          </FilaDesplegable>
        </GrupoFilas>
      </Tramo>

      <SeccionRecordatorio
        paraLeer
        activo={aviso !== null}
        hora={aviso ?? HORA_PROPUESTA}
        cuando={
          hora === null || pedido === undefined
            ? null
            : { hora, repeticion: pedido.recordatorio.repeticion }
        }
        situacion={aviso === null ? null : avisos.situacionDe(pedido)}
        avisos={avisos}
        alCambiarActivo={(activo) => cambiar({ aviso: activo ? HORA_PROPUESTA : null })}
        alCambiarHora={(escrita) => cambiar({ aviso: escrita })}
      />
    </>
  );
}

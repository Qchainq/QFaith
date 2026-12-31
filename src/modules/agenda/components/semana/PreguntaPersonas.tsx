// «¿Qué personas necesitan acompañamiento?»: por quién empezar, y por qué, dicho con cariño. Y
// cualquier otra, por su nombre.
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { PorAcompanar } from '@modules/personas/use-cases/acompanar';
import { Aviso } from '@shared/components/Aviso';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Opciones } from '@shared/components/Opciones';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { igualar } from '@shared/services/contenido/palabras';
import { useTema } from '@shared/theme/ProveedorTema';

import { conPersona } from '../../use-cases/organizar/contestarSemana';
import {
  COMO_SE_ACOMPANA,
  type ComoSeAcompana,
  type FormularioSemana,
} from '../../use-cases/organizar/formularioSemana';
import { CampoParaAnadir } from './CampoParaAnadir';
import { useElDia, type PropsPregunta } from './comun';
import { FilaParaElegir } from './FilaParaElegir';

export interface PropsPreguntaPersonas extends PropsPregunta {
  readonly propuestas: readonly PorAcompanar[];
  /** Cómo se llaman las demás, para no escribirlas enteras. */
  readonly conocidos: readonly string[];
  /** No se han podido abrir. Se puede escribir un nombre. */
  readonly sinPersonas: boolean;
}

/** Lo que mejor le va a cada porqué. Se cambia con un toque. */
const POR_LO_QUE_ES: Readonly<Record<PorAcompanar['porque'], ComoSeAcompana>> = {
  pidioHablar: 'llamada',
  atencion: 'visita',
  cumple: 'llamada',
  toca: 'cafe',
  objetivo: 'cafe',
  oracion: 'mensaje',
  encargo: 'llamada',
};
const SUGERENCIAS = 5;

export function PreguntaPersonas({
  valores,
  cambiar,
  dias,
  hoy,
  propuestas,
  conocidos,
  sinPersonas,
}: PropsPreguntaPersonas) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const elDia = useElDia(hoy, dias);
  const { personas, nombre } = valores;
  const buscado = igualar(nombre.trim());

  const poner = (cambio: FormularioSemana['personas']): void => cambiar({ personas: cambio });
  const quitar = (clave: string): void => poner(personas.filter((una) => una.clave !== clave));
  const como = (clave: string, elegido: ComoSeAcompana): void =>
    poner(personas.map((una) => (una.clave === clave ? { ...una, como: elegido } : una)));
  const anadir = (quien: string): void =>
    cambiar(
      conPersona(
        valores,
        quien,
        propuestas.map(({ persona }) => persona),
      ),
    );

  const porque = ({ persona, porque: cual, dia }: PorAcompanar): string => {
    if (cual === 'cumple') {
      return t('agenda.organizar.semana.personas.porque.cumple', { cuando: elDia(dia ?? hoy) });
    }
    return cual === 'toca' && persona.cadaCuanto !== null
      ? t(`agenda.organizar.semana.personas.porque.toca.${persona.cadaCuanto}`)
      : t(`agenda.organizar.semana.personas.porque.${cual === 'toca' ? 'oracion' : cual}`);
  };

  const propuestasPorId = new Set(propuestas.map(({ persona }) => persona.id));
  const sugeridos =
    buscado === ''
      ? []
      : conocidos
          .filter((otro) =>
            igualar(otro)
              .split(' ')
              .some((parte) => parte.startsWith(buscado)),
          )
          .slice(0, SUGERENCIAS);
  const filas = [
    ...propuestas.map((una) => ({
      clave: una.persona.id,
      nombre: una.persona.nombre,
      detalle: porque(una),
      deEntrada: POR_LO_QUE_ES[una.porque],
    })),
    ...personas
      .filter(({ clave }) => !propuestasPorId.has(clave))
      .map((una) => ({ ...una, detalle: undefined, deEntrada: una.como })),
  ];

  // Sin nadie que proponer, primero dónde escribirlo.
  const campo = (
    <View style={{ gap: espaciado.sm }}>
      <CampoParaAnadir
        deNombres
        etiqueta={t('agenda.organizar.semana.personas.campo')}
        ejemplo={t('agenda.organizar.semana.personas.ejemplo')}
        anadir={t('agenda.organizar.semana.personas.anadir')}
        escrito={nombre}
        alEscribir={(escrito) => cambiar({ nombre: escrito })}
        alAnadir={() => anadir(nombre)}
      />
      {sugeridos.length === 0 ? null : (
        <Fichas>
          {sugeridos.map((quien) => (
            <Ficha key={quien} accion etiqueta={quien} alPulsar={() => anadir(quien)} />
          ))}
        </Fichas>
      )}
    </View>
  );

  return (
    <>
      {sinPersonas ? <Aviso texto={t('agenda.organizar.semana.personas.sinCargar')} /> : null}
      {filas.length === 0 ? campo : null}
      {filas.length === 0 ? (
        sinPersonas ? null : (
          <Superficie>
            <Texto tono="secundario" style={{ textAlign: 'center' }}>
              {t('agenda.organizar.semana.personas.nadie')}
            </Texto>
          </Superficie>
        )
      ) : (
        <GrupoFilas>
          {filas.map((una) => {
            const elegida = personas.find(({ clave }) => clave === una.clave);
            return (
              <FilaParaElegir
                key={una.clave}
                titulo={una.nombre}
                detalle={una.detalle}
                elegida={elegida !== undefined}
                alCambiar={() =>
                  elegida === undefined
                    ? poner([
                        ...personas,
                        { clave: una.clave, nombre: una.nombre, como: una.deEntrada },
                      ])
                    : quitar(una.clave)
                }
              >
                {elegida === undefined ? null : (
                  <Opciones
                    titulo={t('agenda.organizar.semana.personas.como', { nombre: una.nombre })}
                    opciones={COMO_SE_ACOMPANA.map((valor) => ({
                      valor,
                      etiqueta: t(`agenda.organizar.semana.personas.${valor}`),
                    }))}
                    valor={elegida.como}
                    alElegir={(valor) => como(una.clave, valor)}
                  />
                )}
              </FilaParaElegir>
            );
          })}
        </GrupoFilas>
      )}
      {filas.length === 0 ? null : campo}
    </>
  );
}

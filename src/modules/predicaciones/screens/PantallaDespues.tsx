// «¿Cómo fue?», y las veces que se ha dado.
//
// Viniendo del púlpito, la vez ya está apuntada con lo que duró. Si solo ha pasado el día, no
// se apunta nada hasta que se escriba algo o se diga «Listo»: abrirla para mirar no es
// contarla.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useAhora } from '@modules/agenda/hooks/useAhora';
import { Boton } from '@shared/components/Boton';
import { BotonConPregunta } from '@shared/components/BotonConPregunta';
import { CampoFecha } from '@shared/components/CampoFecha';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { FilaDesplegable } from '@shared/components/FilaDesplegable';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Icono } from '@shared/components/Icono';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { Opciones } from '@shared/components/Opciones';
import { Seccion } from '@shared/components/Seccion';
import { useIntento } from '@shared/errores/fallos';
import { diaDe } from '@shared/i18n/fechas';
import type { Vez } from '@shared/services/contenido/predicacion';
import { useTema } from '@shared/theme/ProveedorTema';

import { useCuando } from '../components/cuando';
import { MarcoQueSeGuarda } from '../components/MarcoQueSeGuarda';
import { MINUTOS_DE_UNA_PREDICACION } from '../components/minutosQueSeOfrecen';
import { useParteDelTaller } from '../hooks/useParteDelTaller';
import { useSalirGuardando } from '../hooks/useSalirGuardando';
import { LARGO_DEL_LUGAR, type Predicacion } from '../models/predicacion';
import { ponerVez, seQuedoSinContar, vezPorContar } from '../use-cases/despues';

export interface PropsPantallaDespues {
  readonly predicacion: Predicacion;
  /** Lo que duró en el púlpito, o `null` si no se viene de él. */
  readonly segundos: number | null;
  /** La que se estaba mirando, si se vuelve de lo que se abrió desde ella. */
  readonly vezId?: string | undefined;
  readonly alTocar: (sinGuardar: boolean) => void;
  /** Una cita nueva en la Agenda, para hablar con alguien. */
  readonly alCitar?: (() => void) | undefined;
  /** Un recuerdo nuevo en el Memorial, con lo de esa vez: el día y lo que se ha contado. */
  readonly alRecordar?: ((vez: Vez) => void) | undefined;
  /** La copia y la abre, en el sitio de esta. Lanza si no se puede. */
  readonly alUsarOtraVez: () => Promise<void>;
  readonly alVolver: () => void;
}

/**
 * La de su día, con el mismo identificador en todos los teléfonos: contarla en dos no la
 * apunta dos veces.
 */
function laQueToca(predicacion: Predicacion): Vez {
  const vez = vezPorContar(predicacion, new Date());
  return seQuedoSinContar(predicacion, new Date())
    ? { ...vez, id: `${predicacion.id}:${vez.fecha}` }
    : vez;
}

type LoQueSeCambia = 'fecha' | 'lugar' | 'minutos';

export function PantallaDespues({
  predicacion,
  segundos,
  vezId,
  alTocar,
  alCitar,
  alRecordar,
  alUsarOtraVez,
  alVolver,
}: PropsPantallaDespues) {
  const { colores } = useTema();
  const { t } = useTranslation();
  const guardado = useParteDelTaller(predicacion, 'veces');
  const { valores, cambiar, asentar } = guardado;
  const trasGuardar = useSalirGuardando(asentar);
  const { error, enMarcha, intentar } = useIntento();
  const cuando = useCuando(diaDe(useAhora().toISOString()));
  const [cambiando, setCambiando] = useState<LoQueSeCambia | null>(null);

  /** La que todavía no está apuntada. */
  const [nueva, setNueva] = useState<Vez>(() => laQueToca(predicacion));
  const [cualId, setCualId] = useState<string>(() => {
    if (vezId !== undefined && predicacion.veces.some(({ id }) => id === vezId)) return vezId;
    const ultima = predicacion.veces.at(-1);
    const porContar = segundos === null && seQuedoSinContar(predicacion, new Date());
    return ultima === undefined || porContar ? nueva.id : ultima.id;
  });
  const vez = valores.veces.find(({ id }) => id === cualId) ?? nueva;
  const apuntada = vez !== nueva;

  const escribir = (cambio: Partial<Vez>): void =>
    cambiar(({ veces }) => ({
      veces: ponerVez(veces, { ...(veces.find(({ id }) => id === vez.id) ?? nueva), ...cambio }),
    }));
  const verOtra = (id: string): void => {
    setCambiando(null);
    setCualId(id);
  };
  const apuntarOtra = (): void => {
    const otra = vezPorContar({ ...predicacion, fecha: null, hora: null }, new Date());
    setNueva(otra);
    verOtra(otra.id);
  };
  const quitar = (): void => {
    const quedan = valores.veces.filter(({ id }) => id !== vez.id);
    cambiar({ veces: quedan });
    const ultima = quedan.at(-1);
    if (ultima === undefined) trasGuardar(alVolver);
    else verOtra(ultima.id);
  };

  const elDia = (cual: Vez): string => cuando({ fecha: cual.fecha, hora: null }) ?? cual.fecha;
  const duro = ({ minutos }: Vez): string | null =>
    minutos === null ? null : t('predicaciones.despues.duro', { count: minutos });
  const alternar = (que: LoQueSeCambia) => () => setCambiando(cambiando === que ? null : que);
  const deOtras = [...valores.veces].reverse();

  return (
    <MarcoQueSeGuarda
      titulo={t('predicaciones.despues.titulo')}
      deCual={predicacion.titulo}
      guardado={guardado}
      alTocar={alTocar}
      alVolver={alVolver}
      fallo={error}
      pie={
        <Boton
          etiqueta={t('predicaciones.despues.listo')}
          onPress={() => {
            if (!apuntada) escribir({});
            trasGuardar(alVolver);
          }}
        />
      }
    >
      {() => (
        <Desplazable separacion="lg">
          <GrupoFilas>
            <FilaDesplegable
              icono="calendario"
              nombre={t('predicaciones.despues.cuando')}
              valor={elDia(vez)}
              abierta={cambiando === 'fecha'}
              alAlternar={alternar('fecha')}
            >
              <CampoFecha
                etiqueta={t('predicaciones.despues.cuando')}
                valor={vez.fecha}
                cuando="pasado"
                obligatoria
                alCambiar={(fecha) => {
                  if (fecha !== '') escribir({ fecha });
                }}
              />
            </FilaDesplegable>
            <FilaDesplegable
              icono="lugar"
              nombre={t('predicaciones.despues.donde')}
              valor={vez.lugar.trim() || t('predicaciones.despues.sinLugar')}
              vacia={vez.lugar.trim() === ''}
              abierta={cambiando === 'lugar'}
              alAlternar={alternar('lugar')}
            >
              <CampoTexto
                etiqueta={t('predicaciones.despues.donde')}
                value={vez.lugar}
                maxLength={LARGO_DEL_LUGAR}
                onChangeText={(lugar) => escribir({ lugar })}
                onBlur={() => void asentar()}
              />
            </FilaDesplegable>
            <FilaDesplegable
              icono="historial"
              nombre={t('predicaciones.despues.cuanto')}
              valor={duro(vez) ?? t('predicaciones.despues.sinDuracion')}
              vacia={vez.minutos === null}
              abierta={cambiando === 'minutos'}
              alAlternar={alternar('minutos')}
            >
              <Opciones<number | null>
                titulo={t('predicaciones.despues.cuanto')}
                valor={vez.minutos}
                opciones={[
                  { valor: null, etiqueta: t('predicaciones.despues.sinMinutos') },
                  // La que se midió no es redonda, y se ofrece también.
                  ...[
                    ...new Set([
                      ...MINUTOS_DE_UNA_PREDICACION,
                      ...(vez.minutos === null ? [] : [vez.minutos]),
                    ]),
                  ]
                    .sort((uno, otro) => uno - otro)
                    .map((minutos) => ({
                      valor: minutos,
                      etiqueta: t('predicaciones.pulpito.minutos', { count: minutos }),
                    })),
                ]}
                alElegir={(minutos) => escribir({ minutos })}
              />
            </FilaDesplegable>
          </GrupoFilas>
          <CampoTexto
            etiqueta={t('predicaciones.despues.comoFue')}
            placeholder={t('predicaciones.despues.comoFueAyuda')}
            opcional
            multiline
            lineas={4}
            value={vez.comoFue}
            onChangeText={(comoFue) => escribir({ comoFue })}
            onBlur={() => void asentar()}
          />
          <CampoTexto
            etiqueta={t('predicaciones.despues.cambiaria')}
            placeholder={t('predicaciones.despues.cambiariaAyuda')}
            opcional
            multiline
            lineas={3}
            value={vez.cambiaria}
            onChangeText={(cambiaria) => escribir({ cambiaria })}
            onBlur={() => void asentar()}
          />
          <NotaPrivada texto={t('predicaciones.formulario.privacidad')} />
          {alCitar === undefined && alRecordar === undefined ? null : (
            <GrupoFilas>
              {alCitar === undefined ? null : (
                <Fila
                  icono="reunion"
                  titulo={t('predicaciones.despues.hablar')}
                  detalle={t('predicaciones.despues.hablarDetalle')}
                  alPulsar={() => trasGuardar(alCitar)}
                />
              )}
              {alRecordar === undefined ? null : (
                <Fila
                  icono="memorial"
                  tinte="dorado"
                  titulo={t('predicaciones.despues.memorial')}
                  detalle={t('predicaciones.despues.memorialDetalle')}
                  alPulsar={() => trasGuardar(() => alRecordar(vez))}
                />
              )}
            </GrupoFilas>
          )}
          {deOtras.length < 2 && !(deOtras.length === 1 && !apuntada) ? null : (
            <Seccion titulo={t('predicaciones.despues.veces')}>
              <GrupoFilas>
                {deOtras.map((una) => (
                  <Fila
                    key={una.id}
                    icono="calendario"
                    titulo={elDia(una)}
                    detalle={
                      [
                        [una.lugar.trim(), duro(una)].filter(Boolean).join(' · '),
                        una.comoFue.trim().slice(0, 120),
                      ]
                        .filter((renglon) => renglon !== '')
                        .join('\n') || t('predicaciones.despues.sinContar')
                    }
                    elegida={una.id === vez.id}
                    {...(una.id === vez.id
                      ? { fin: <Icono nombre="hecho" color={colores.acento} tamano={20} /> }
                      : {})}
                    alPulsar={() => verOtra(una.id)}
                  />
                ))}
              </GrupoFilas>
            </Seccion>
          )}
          <Boton
            variante="secundario"
            icono="repetir"
            etiqueta={t('predicaciones.otraVez.accion')}
            cargando={enMarcha}
            onPress={() => trasGuardar(() => void intentar(alUsarOtraVez, 'errores.guardar'))}
          />
          {!apuntada ? null : (
            <View>
              <Boton
                variante="texto"
                etiqueta={t('predicaciones.despues.otra')}
                onPress={() => trasGuardar(apuntarOtra)}
              />
              <BotonConPregunta
                key={vez.id}
                etiqueta={t('predicaciones.despues.quitar.accion')}
                pregunta={t('predicaciones.despues.quitar.pregunta')}
                confirmar={t('predicaciones.despues.quitar.confirmar')}
                alConfirmar={quitar}
              />
            </View>
          )}
        </Desplazable>
      )}
    </MarcoQueSeGuarda>
  );
}

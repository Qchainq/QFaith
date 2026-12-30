// El ensayo: la quinta parada. Se da en voz alta con lo mismo que se tendrá delante, y al
// acabar se ve cuánto duró cada parte.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useAhora } from '@modules/agenda/hooks/useAhora';
import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { EstadoVacio } from '@shared/components/EstadoVacio';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Icono } from '@shared/components/Icono';
import { Seccion } from '@shared/components/Seccion';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { diaDe } from '@shared/i18n/fechas';
import { horaDe } from '@shared/i18n/horas';
import type { Ensayo } from '@shared/services/contenido/predicacion';
import { useTema } from '@shared/theme/ProveedorTema';

import { AntesDeEmpezar, PieDeAntes } from '../components/AntesDeEmpezar';
import { Atril } from '../components/Atril';
import { useCuando } from '../components/cuando';
import type { PropsDeParada } from '../components/deParada';
import { MarcoDeParada, NADA_QUE_GUARDAR } from '../components/MarcoDeParada';
import { ResultadoDelEnsayo } from '../components/ResultadoDelEnsayo';
import { useCronometro } from '../hooks/useCronometro';
import { useGustosDelAtril, type GustosDelAtril } from '../hooks/useGustosDelAtril';
import { useApuntarEnsayo, useCambiarPredicacion } from '../hooks/usePredicaciones';
import { comoEnsayo, relojLegible } from '../models/cronometro';
import { conLosTiemposDe } from '../use-cases/duracion';
import { partesParaDar, segundosPrevistos, SOLO_LA_IDEA } from '../use-cases/pulpito';
import { bloquesDe } from '../use-cases/taller';

export interface PropsPantallaEnsayo extends PropsDeParada {
  /** La letra elegida al leer. */
  readonly letra: number;
  readonly alCambiarLetra: (letra: number) => void;
}

/** El último primero: es el que se mira. */
const delUltimoAlPrimero = (ensayos: readonly Ensayo[]): readonly Ensayo[] =>
  [...ensayos].reverse();

export function PantallaEnsayo({
  predicacion,
  alTocar,
  alIr,
  alVolver,
  letra,
  alCambiarLetra,
}: PropsPantallaEnsayo) {
  const reloj = useCronometro();
  const apuntarEnsayo = useApuntarEnsayo();
  const { cronometro } = reloj;
  const gustos = useGustosDelAtril();
  const { conVacias } = gustos;
  // Lo que se da es lo que había al empezar: no puede cambiar a mitad.
  const [alEmpezar, setAlEmpezar] = useState(predicacion);
  const partes = useMemo(() => partesParaDar(predicacion, { conVacias }), [conVacias, predicacion]);
  const lasQueSeDan = useMemo(
    () => partesParaDar(alEmpezar, { conVacias }),
    [alEmpezar, conVacias],
  );

  if (
    lasQueSeDan.length > 0 &&
    cronometro?.predicacionId === predicacion.id &&
    cronometro.para === 'ensayo'
  ) {
    return (
      <Atril
        predicacion={predicacion}
        partes={lasQueSeDan}
        gustos={gustos}
        cronometro={cronometro}
        reloj={reloj}
        letra={letra}
        alCambiarLetra={alCambiarLetra}
        alTerminar={async () => {
          // Primero se guarda: si no se puede, el tiempo sigue aquí y se vuelve a intentar.
          await apuntarEnsayo.mutateAsync({
            id: predicacion.id,
            ensayo: comoEnsayo(cronometro, Date.now()),
          });
          reloj.terminar();
        }}
        alSalir={() => void reloj.terminar()}
      />
    );
  }
  return (
    <Preparado
      predicacion={predicacion}
      partes={partes}
      gustos={gustos}
      alTocar={alTocar}
      alIr={alIr}
      alVolver={alVolver}
      letra={letra}
      alCambiarLetra={alCambiarLetra}
      mirando={reloj.mirando}
      alEmpezar={(bloqueId) => {
        setAlEmpezar(predicacion);
        reloj.empezar({ predicacionId: predicacion.id, para: 'ensayo', bloqueId });
      }}
    />
  );
}

function Preparado({
  predicacion,
  partes,
  gustos,
  alTocar,
  alIr,
  alVolver,
  letra,
  alCambiarLetra,
  mirando,
  alEmpezar,
}: Omit<PropsPantallaEnsayo, 'alLeer'> & {
  readonly partes: ReturnType<typeof partesParaDar>;
  readonly gustos: GustosDelAtril;
  readonly mirando: boolean;
  readonly alEmpezar: (bloqueId: string) => void;
}) {
  const { t } = useTranslation();
  const { colores } = useTema();
  const cambiar = useCambiarPredicacion();
  const { error, enMarcha, intentar } = useIntento();
  const [conLetra, setConLetra] = useState(false);
  /** Cuándo se empezó el que se está viendo, si no es el último. */
  const [elegido, setElegido] = useState<string | null>(null);
  /** El que ya se ha puesto como lo previsto. */
  const [puesto, setPuesto] = useState<string | null>(null);
  const cuandoFue = useCuando(diaDe(useAhora().toISOString()));
  const legible = ({ fecha }: Ensayo): string =>
    cuandoFue({ fecha: diaDe(fecha), hora: horaDe(fecha) }) ?? '';

  const ensayos = delUltimoAlPrimero(predicacion.ensayos);
  const delante = ensayos.find(({ fecha }) => fecha === elegido) ?? ensayos[0];
  const primera = partes[0];
  const conBosquejo = primera !== undefined && primera.id !== SOLO_LA_IDEA;

  const ponerEstosTiempos = (ensayo: Ensayo): void =>
    void intentar(async () => {
      const antes = bloquesDe(predicacion);
      await cambiar.mutateAsync({
        id: predicacion.id,
        antes: { bloques: antes },
        ahora: { bloques: conLosTiemposDe(antes, ensayo) },
      });
      setPuesto(ensayo.fecha);
    }, 'errores.guardar');

  return (
    <MarcoDeParada
      parada="ensayo"
      predicacion={predicacion}
      guardado={NADA_QUE_GUARDAR}
      alTocar={alTocar}
      alIr={alIr}
      alVolver={alVolver}
      fallo={error}
      {...(primera === undefined
        ? {}
        : {
            pie: (
              <PieDeAntes
                letra={letra}
                alCambiarLetra={alCambiarLetra}
                conLetra={conLetra}
                alCerrarLetra={() => setConLetra(false)}
                etiqueta={t(
                  ensayos.length === 0
                    ? 'predicaciones.ensayo.empezar'
                    : 'predicaciones.ensayo.otraVez',
                )}
                // Aún no se sabe si había uno en marcha: empezar otro lo borraría.
                deshabilitado={mirando}
                alEmpezar={() => alEmpezar(primera.id)}
              />
            ),
          })}
    >
      {() => (
        <Desplazable separacion="lg">
          {primera === undefined ? (
            <EstadoVacio
              icono="organizar"
              titulo={t('predicaciones.pulpito.vacio.titulo')}
              mensaje={t('predicaciones.pulpito.vacio.texto')}
            >
              <Boton
                variante="secundario"
                etiqueta={t('predicaciones.ensayo.irAlBosquejo')}
                onPress={() => alIr('bosquejo')}
              />
            </EstadoVacio>
          ) : delante === undefined ? (
            <Texto tono="secundario" style={{ textAlign: 'center' }}>
              {t('predicaciones.ensayo.invita')}
            </Texto>
          ) : (
            <>
              <ResultadoDelEnsayo
                ensayo={delante}
                partes={partes}
                previstos={segundosPrevistos(predicacion, partes)}
                cuando={legible(delante)}
              />
              {!conBosquejo ? null : puesto === delante.fecha ? (
                <Aviso clase="hecho" texto={t('predicaciones.ensayo.yaPuestos')} />
              ) : (
                <Boton
                  variante="secundario"
                  etiqueta={t('predicaciones.ensayo.ponerlos')}
                  cargando={enMarcha}
                  onPress={() => ponerEstosTiempos(delante)}
                />
              )}
              {ensayos.length < 2 ? null : (
                <Seccion titulo={t('predicaciones.ensayo.anteriores')}>
                  <GrupoFilas>
                    {ensayos.map((ensayo) => (
                      <Fila
                        key={ensayo.fecha}
                        icono="historial"
                        titulo={legible(ensayo)}
                        valor={relojLegible(ensayo.segundos * 1000)}
                        elegida={ensayo === delante}
                        {...(ensayo === delante
                          ? { fin: <Icono nombre="hecho" color={colores.acento} tamano={20} /> }
                          : {})}
                        alPulsar={() => setElegido(ensayo.fecha)}
                      />
                    ))}
                  </GrupoFilas>
                </Seccion>
              )}
            </>
          )}
          {primera === undefined ? null : (
            <AntesDeEmpezar
              predicacion={predicacion}
              partes={partes}
              gustos={gustos}
              letra={letra}
              alVerLetra={() => setConLetra(true)}
            />
          )}
        </Desplazable>
      )}
    </MarcoDeParada>
  );
}

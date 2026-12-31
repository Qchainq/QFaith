// Un grupo por dentro, para quien lo lleva: cuándo se reúne y quién está. Pantalla pura.
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { Boton } from '@shared/components/Boton';
import { BotonDeIcono } from '@shared/components/BotonDeIcono';
import { CajaPunteada } from '@shared/components/CajaPunteada';
import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Texto } from '@shared/components/Texto';
import type { CargaFallida } from '@shared/errores/fallos';
import type {
  GrupoDeIglesia,
  PersonaDeIglesia as Persona,
} from '@shared/services/supabase/repositorioOrganizarIglesia';

import { ASPECTO_DE_GRUPO, useCuandoSeReune } from '../components/deUnGrupo';
import { ElegirPersona, type PropsElegirPersona } from '../components/ElegirPersona';
import { HojaConPregunta } from '../components/HojaConPregunta';
import { PersonaEnFila } from '../components/PersonaDeIglesia';
import { SolicitudesPorContestar } from '../components/SolicitudesPorContestar';
import type { AccionDeIglesia } from '../use-cases/gestionIglesia';
import type { PersonaDelGrupoConNombre } from '../use-cases/personas';

export interface PropsPantallaGrupo {
  readonly grupo: GrupoDeIglesia;
  /** `undefined` mientras no se hayan podido traer. */
  readonly delGrupo: readonly PersonaDelGrupoConNombre[] | undefined;
  /** De entre quiénes se elige a quien lo lleva. */
  readonly deLaIglesia: Pick<PropsElegirPersona, 'personas' | 'sinCargar'>;
  readonly sinCargar: CargaFallida | null;
  readonly trabajando: boolean;
  /** Clave de i18n de lo último que se pulsó y no salió. */
  readonly fallo: string | null;
  readonly alEditar: () => void;
  readonly alPonerEvento: () => void;
  /** Lo que leen juntos. */
  readonly lectura?: ReactNode;
  readonly alContestar: (accion: AccionDeIglesia) => void;
  readonly alSacar: (membresiaId: string, alSalirBien: () => void) => void;
  /** Lo que solo hace quien lleva la iglesia. */
  readonly alPonerQuienLoLleva?: ((persona: Persona | null) => void) | undefined;
  readonly alCerrarGrupo?: (() => void) | undefined;
  readonly alVolver: () => void;
}

type Abierto =
  | { readonly que: 'quienLoLleva' | 'cerrar' }
  | { readonly que: 'sacar'; readonly persona: PersonaDelGrupoConNombre };

export function PantallaGrupo({
  grupo,
  delGrupo,
  deLaIglesia,
  sinCargar,
  trabajando,
  fallo,
  alEditar,
  alPonerEvento,
  lectura = null,
  alContestar,
  alSacar,
  alPonerQuienLoLleva,
  alCerrarGrupo,
  alVolver,
}: PropsPantallaGrupo) {
  const { t } = useTranslation();
  const cuando = useCuandoSeReune()(grupo.horario);
  const [abierto, setAbierto] = useState<Abierto | null>(null);
  const cerrar = (): void => setAbierto(null);
  const sinNombre = t('iglesia.sinNombre');

  const dentro = delGrupo?.filter(({ espera }) => !espera);
  const quienLoLleva = dentro?.find(({ loLleva }) => loLleva);
  const lineaDeQuien =
    grupo.quienLoLleva === null
      ? t('iglesia.grupo.nadieTodavia')
      : (quienLoLleva?.nombre ?? sinNombre);

  return (
    <PantallaBase
      titulo={grupo.nombre}
      descripcion={t(`iglesia.grupos.tipos.${grupo.clase}`)}
      fallo={fallo}
      alVolver={alVolver}
      sinPestanas={abierto !== null}
      botones={[{ icono: 'editar', etiqueta: t('iglesia.grupo.editar'), alPulsar: alEditar }]}
      menu={
        alCerrarGrupo === undefined
          ? []
          : [
              {
                icono: 'archivar',
                etiqueta: t('iglesia.grupo.cerrar'),
                destructivo: true,
                alPulsar: () => setAbierto({ que: 'cerrar' }),
              },
            ]
      }
      encima={
        abierto?.que === 'quienLoLleva' && alPonerQuienLoLleva !== undefined
          ? {
              titulo: t('iglesia.grupo.quienLoLleva'),
              alCerrar: cerrar,
              contenido: (
                <ElegirPersona
                  {...deLaIglesia}
                  alElegir={(persona) => {
                    cerrar();
                    alPonerQuienLoLleva(persona);
                  }}
                />
              ),
            }
          : null
      }
      pie={
        abierto?.que === 'cerrar' && alCerrarGrupo !== undefined ? (
          <HojaConPregunta
            titulo={t('iglesia.grupo.cerrar')}
            quePasa={t('iglesia.grupo.cerrarQuePasa')}
            confirmar={t('iglesia.grupo.cerrarSi')}
            trabajando={trabajando}
            alConfirmar={alCerrarGrupo}
            alCerrar={cerrar}
          />
        ) : abierto?.que === 'sacar' ? (
          <HojaConPregunta
            titulo={t('iglesia.grupo.sacar', { nombre: abierto.persona.nombre ?? sinNombre })}
            quePasa={t('iglesia.grupo.sacarQuePasa')}
            confirmar={t('iglesia.grupo.sacarSi')}
            trabajando={trabajando}
            alConfirmar={() => alSacar(abierto.persona.membresiaId, cerrar)}
            alCerrar={cerrar}
          />
        ) : undefined
      }
    >
      <Desplazable>
        {grupo.descripcion === null || grupo.descripcion === '' ? null : (
          <Texto>{grupo.descripcion}</Texto>
        )}
        <GrupoFilas>
          <Fila
            {...ASPECTO_DE_GRUPO[grupo.clase]}
            icono="calendario"
            titulo={t('iglesia.grupo.cuando')}
            detalle={cuando ?? t('iglesia.grupo.sinDecir')}
            alPulsar={alEditar}
          />
          <Fila
            icono="perfil"
            tinte="arcilla"
            titulo={t('iglesia.grupo.quienLoLleva')}
            detalle={lineaDeQuien}
            {...(alPonerQuienLoLleva === undefined
              ? {}
              : { alPulsar: () => setAbierto({ que: 'quienLoLleva' }) })}
          />
        </GrupoFilas>
        <Boton
          variante="secundario"
          icono="calendario"
          etiqueta={t('iglesia.grupo.ponerEvento')}
          onPress={alPonerEvento}
        />
        {lectura}
        <AvisoDeCarga carga={sinCargar} />
        <SolicitudesPorContestar
          solicitudes={(delGrupo ?? [])
            .filter(({ espera }) => espera)
            .map(({ membresiaId, nombre }) => ({
              id: membresiaId,
              clase: 'grupo',
              iglesiaId: grupo.iglesiaId,
              nombre,
              donde: grupo.nombre,
            }))}
          trabajando={trabajando}
          alHacer={alContestar}
        />
        {dentro === undefined ? null : (
          <Seccion titulo={t('iglesia.grupo.quienEsta')}>
            {dentro.length === 0 ? (
              <CajaPunteada texto={t('iglesia.grupo.sinNadie')} />
            ) : (
              <GrupoFilas>
                {dentro.map((persona) => (
                  <PersonaEnFila
                    key={persona.membresiaId}
                    nombre={persona.nombre}
                    {...(persona.loLleva ? { detalle: t('iglesia.grupo.loLleva') } : {})}
                    fin={
                      persona.loLleva ? null : (
                        <BotonDeIcono
                          icono="cerrar"
                          etiqueta={t('iglesia.grupo.sacar', {
                            nombre: persona.nombre ?? sinNombre,
                          })}
                          inactivo={trabajando}
                          alPulsar={() => setAbierto({ que: 'sacar', persona })}
                        />
                      )
                    }
                  />
                ))}
              </GrupoFilas>
            )}
          </Seccion>
        )}
      </Desplazable>
    </PantallaBase>
  );
}

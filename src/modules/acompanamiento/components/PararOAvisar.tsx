// Terminar, dejar de recibir y avisar de un abuso: siempre a mano, por los dos lados, sin dar
// explicaciones y sin decírselo a la otra persona.
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { EscribirAAlguien } from '@modules/ayuda/components/EscribirAAlguien';
import { HojaConPregunta } from '@modules/iglesia/components/HojaConPregunta';
import { PantallaAvisarDeAbuso } from '@modules/iglesia/screens/PantallaAvisarDeAbuso';
import { useSincronizacion } from '@modules/sincronizacion/services/contextoSincronizacion';
import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { MOTIVOS_DE_ACOMPANAMIENTO } from '@shared/services/supabase/repositorioComparticion';

import { useHacerEntreDos } from '../hooks/useEntreDos';
import { protegerse, terminar } from '../use-cases/entreDos';

/** Ya traducido: cada lado lo cuenta desde su sitio. */
export interface ComoTermina {
  readonly titulo: string;
  readonly detalle: string;
  readonly quePasa: string;
  readonly confirmar: string;
}

export interface PararOAvisar {
  /** Van dentro de un `GrupoFilas`. */
  readonly filas: ReactNode;
  /** En el pie. `null` si no se está preguntando nada. */
  readonly hoja: ReactNode;
  /** En lugar de la pantalla entera. `null` si no se está avisando. */
  readonly pantalla: ReactNode;
  /** Clave de i18n de lo último que no salió. */
  readonly fallo: string | null;
}

type Abierto = 'terminar' | 'dejar' | 'avisar' | 'avisado' | 'avisadoYTerminado';

export function usePararOAvisar({
  acompanamientoId,
  hoy,
  termina,
  alTerminado,
}: {
  readonly acompanamientoId: string;
  readonly hoy: string;
  /** `null` si ya terminó: avisar y dejar de recibir se puede igual. */
  readonly termina: ComoTermina | null;
  /** Ya no hay nada entre las dos personas. */
  readonly alTerminado: () => void;
}): PararOAvisar {
  const { t } = useTranslation();
  const { usuarioId } = useSincronizacion();
  const { hacer } = useHacerEntreDos();
  const { error, enMarcha, intentar } = useIntento();
  const [abierto, setAbierto] = useState<Abierto | null>(null);

  const acabar = async (tarea: () => Promise<unknown>): Promise<void> => {
    const salio = await intentar(tarea, 'errores.cambio');
    setAbierto(null);
    if (salio) alTerminado();
  };

  let pantalla: ReactNode = null;
  if (abierto === 'avisar') {
    pantalla = (
      <PantallaAvisarDeAbuso
        motivos={MOTIVOS_DE_ACOMPANAMIENTO}
        nota={t('acompanamiento.participar.parar.avisarNota')}
        deAlguien
        siDejaDeRecibir={t('acompanamiento.participar.parar.dejarAlAvisar')}
        trabajando={enMarcha}
        fallo={error}
        alEnviar={(motivo, dejarDeRecibir) =>
          void intentar(async () => {
            await hacer((fuentes) =>
              protegerse(
                fuentes,
                acompanamientoId,
                { hacer: 'avisar', motivo, dejarDeRecibir },
                hoy,
              ),
            );
            setAbierto(dejarDeRecibir ? 'avisadoYTerminado' : 'avisado');
          }, 'errores.cambio')
        }
        alCerrar={() => setAbierto(null)}
      />
    );
  } else if (abierto === 'avisado' || abierto === 'avisadoYTerminado') {
    const cerrar = (): void => {
      setAbierto(null);
      if (abierto === 'avisadoYTerminado') alTerminado();
    };
    pantalla = (
      <PantallaBase
        forma="clara"
        seCierra
        titulo={t('compartir.recibidas.avisar')}
        alVolver={cerrar}
        pie={<Boton variante="secundario" etiqueta={t('comun.cerrar')} onPress={cerrar} />}
      >
        <Desplazable separacion="lg">
          <Aviso clase="hecho" texto={t('acompanamiento.participar.parar.avisado')} />
          {/* Quien avisa puede estar pasándolo mal, y por aquí nadie va a acudir. */}
          <Texto>{t('acompanamiento.participar.parar.siNecesitas')}</Texto>
          <EscribirAAlguien />
        </Desplazable>
      </PantallaBase>
    );
  }

  return {
    pantalla,
    fallo: error,
    filas: (
      <>
        {termina === null ? null : (
          <Fila
            icono="salir"
            titulo={termina.titulo}
            detalle={termina.detalle}
            alPulsar={() => setAbierto('terminar')}
          />
        )}
        <Fila
          icono="ocultar"
          titulo={t('compartir.recibidas.dejar')}
          alPulsar={() => setAbierto('dejar')}
        />
        <Fila
          icono="aviso"
          tinte="error"
          titulo={t('compartir.recibidas.avisar')}
          detalle={t('acompanamiento.participar.parar.avisarDetalle')}
          alPulsar={() => setAbierto('avisar')}
        />
      </>
    ),
    hoja:
      abierto === 'terminar' && termina !== null ? (
        <HojaConPregunta
          titulo={termina.titulo}
          quePasa={termina.quePasa}
          confirmar={termina.confirmar}
          trabajando={enMarcha}
          alConfirmar={() =>
            void acabar(() =>
              hacer((fuentes) => terminar(fuentes, { acompanamientoId, usuarioId }, hoy)),
            )
          }
          alCerrar={() => setAbierto(null)}
        />
      ) : abierto === 'dejar' ? (
        <HojaConPregunta
          titulo={t('compartir.recibidas.dejar')}
          quePasa={t('acompanamiento.participar.parar.dejarPregunta')}
          confirmar={t('compartir.recibidas.dejarSi')}
          trabajando={enMarcha}
          alConfirmar={() =>
            void acabar(() =>
              hacer((fuentes) =>
                protegerse(fuentes, acompanamientoId, { hacer: 'dejarDeRecibir' }, hoy),
              ),
            )
          }
          alCerrar={() => setAbierto(null)}
        />
      ) : null,
  };
}

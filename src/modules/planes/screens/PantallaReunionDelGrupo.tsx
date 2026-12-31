// Preparar la reunión: cuándo es y de qué hablar, con lo leído esa semana y tres preguntas ya
// puestas. Pantalla pura.
//
// Queda en la agenda de quien la prepara, cifrada como lo demás. A nadie le llega un aviso.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { CampoFecha } from '@shared/components/CampoFecha';
import { CampoHora } from '@shared/components/CampoHora';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable, Tramo } from '@shared/components/Desplazable';
import { ListaPorMarcar } from '@shared/components/ListaPorMarcar';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { useIntento } from '@shared/errores/fallos';
import { diaDeLaSemanaEnFrase } from '@shared/i18n/fechas';
import type { Paso } from '@shared/services/contenido/lider';
import { leerHora } from '@shared/services/notificaciones/programacion';
import { useTema } from '@shared/theme/ProveedorTema';

import type { CalendarioDelGrupo } from '../models/grupo';
import { puntosDeLaReunion, type ReunionDelGrupo } from '../use-cases/reunionDelGrupo';

export interface PropsPantallaReunionDelGrupo {
  readonly calendario: CalendarioDelGrupo;
  /** Con quién es: el grupo, la iglesia o el nombre de la lectura. */
  readonly nombre: string;
  readonly hoy: string;
  /** El que tendrá la cita. No cambia mientras la pantalla siga abierta. */
  readonly id: string;
  readonly alApuntar: (reunion: ReunionDelGrupo) => Promise<void>;
  /** Sin ella, se dice que está y ya. */
  readonly alAbrirEnLaAgenda?: ((apunteId: string, dia: string) => void) | undefined;
  readonly alVolver: () => void;
}

export function PantallaReunionDelGrupo({
  calendario,
  nombre,
  hoy,
  id,
  alApuntar,
  alAbrirEnLaAgenda,
  alVolver,
}: PropsPantallaReunionDelGrupo) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const [titulo, setTitulo] = useState(t('planes.grupo.reunion.nombrePuesto', { nombre }));
  const [dia, setDia] = useState(hoy);
  const [hora, setHora] = useState('');
  // Mientras no se toquen, los puntos son los del día que se elija.
  const [tocados, setTocados] = useState<readonly Paso[] | null>(null);
  const puntos =
    tocados ??
    puntosDeLaReunion(t, calendario, dia).map((texto, i) => ({
      id: `${id}-${i + 1}`,
      texto,
      hecho: false,
    }));
  const [apuntada, setApuntada] = useState(false);
  const { error, enMarcha, intentar } = useIntento();
  const horaBuena = hora.trim() === '' ? null : leerHora(hora);
  const noVale = titulo.trim() === '' || (hora.trim() !== '' && horaBuena === null);

  return (
    <PantallaBase
      forma="clara"
      titulo={t('planes.grupo.reunion.titulo')}
      descripcion={t('planes.grupo.reunion.nota')}
      conCandado
      sinPestanas
      seCierra
      alVolver={alVolver}
      volverInactivo={enMarcha}
      sinGuardar={!apuntada && (tocados !== null || hora !== '')}
      fallo={error}
      pie={
        apuntada ? (
          <>
            <Aviso
              clase="hecho"
              texto={t('planes.grupo.reunion.hecha', {
                dia: diaDeLaSemanaEnFrase(dia, i18n.language),
              })}
            />
            <Boton
              etiqueta={
                alAbrirEnLaAgenda === undefined
                  ? t('comun.cerrar')
                  : t('planes.grupo.reunion.abrir')
              }
              onPress={() =>
                alAbrirEnLaAgenda === undefined ? alVolver() : alAbrirEnLaAgenda(id, dia)
              }
            />
          </>
        ) : (
          <Boton
            etiqueta={t('planes.grupo.reunion.apuntar')}
            deshabilitado={noVale}
            cargando={enMarcha}
            onPress={() =>
              void intentar(async () => {
                await alApuntar({
                  id,
                  titulo,
                  dia,
                  hora: horaBuena,
                  puntos: puntos.filter(({ texto }) => texto.trim() !== ''),
                });
                setApuntada(true);
              }, 'errores.guardar')
            }
          />
        )
      }
    >
      <Desplazable separacion="xl">
        <Tramo style={{ gap: espaciado.md }}>
          <CampoFecha
            etiqueta={t('planes.grupo.reunion.dia')}
            valor={dia}
            alCambiar={setDia}
            cuando="porVenir"
            obligatoria
          />
          <CampoHora
            etiqueta={t('planes.grupo.reunion.hora')}
            valor={hora}
            alCambiar={setHora}
            opcional
          />
          <CampoTexto
            etiqueta={t('planes.grupo.reunion.campo')}
            value={titulo}
            onChangeText={setTitulo}
            autoCapitalize="sentences"
          />
        </Tramo>
        <Seccion
          titulo={t('planes.grupo.reunion.puntos')}
          descripcion={t('planes.grupo.reunion.puntosNota')}
        >
          <Superficie relleno="md">
            <ListaPorMarcar
              pasos={puntos}
              alCambiar={setTocados}
              campo={t('agenda.encuentro.punto')}
              anadir={t('agenda.encuentro.anadirPunto')}
              quitar={(texto) => t('agenda.encuentro.quitarPunto', { texto })}
              noCabe={t('agenda.encuentro.noCabe')}
            />
          </Superficie>
        </Seccion>
      </Desplazable>
    </PantallaBase>
  );
}

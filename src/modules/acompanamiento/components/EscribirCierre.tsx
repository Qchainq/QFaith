// Los campos con que se da por terminado un camino. Pantalla pura.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { Aviso } from '@shared/components/Aviso';
import { CampoFecha } from '@shared/components/CampoFecha';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { Elecciones } from '@shared/components/Elecciones';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Interruptor } from '@shared/components/Interruptor';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { Opciones } from '@shared/components/Opciones';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { useTema } from '@shared/theme/ProveedorTema';

import type { FormularioCierre } from '../models/formularios';
import {
  LARGO_DE_UN_AVANCE,
  LARGO_DE_UNAS_PALABRAS,
  MOTIVOS_DE_CIERRE,
  type ContenidoProceso,
  type MotivoDeCierre,
} from '../models/registros';
import { loQueQueda } from '../use-cases/enElCamino';
import { CabenPocas } from './CabenPocas';
import { Entrada } from './Entrada';
import { MandarPalabras } from './MandarPalabras';

/** Con el motivo ya elegido. */
export type CierreEscrito = FormularioCierre & { readonly motivo: MotivoDeCierre };

export interface PropsEscribirCierre {
  readonly nombre: string;
  readonly hoy: string;
  /** Con `cierre`, ya terminó y se corrige lo que se dijo. */
  readonly proceso: Pick<
    ContenidoProceso,
    'inicio' | 'objetivos' | 'temas' | 'cierre' | 'cierreDeAntes'
  >;
  /** Participa, y le llegará. */
  readonly loVera: boolean;
  readonly aMedias?: AMedias<FormularioCierre>;
  /** Mira antes lo que va a leer la persona: puede lanzar su aviso. */
  readonly alGuardar: (escrito: CierreEscrito) => Promise<void>;
  readonly alVolver: () => void;
}

export function EscribirCierre({
  nombre,
  hoy,
  proceso,
  loVera,
  aMedias,
  alGuardar,
  alVolver,
}: PropsEscribirCierre) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const { cierre, cierreDeAntes, inicio } = proceso;
  // Lo que se escribió la otra vez vuelve a estar aquí, pero no el día: termina ahora.
  const dicho = cierre ?? cierreDeAntes;
  const formulario = useFormulario<FormularioCierre>({
    partida: {
      motivo: cierre?.motivo ?? null,
      dia: cierre?.dia ?? hoy,
      balance: dicho?.balance ?? '',
      palabras: dicho?.palabras ?? '',
      quedan: {},
      temasHablados: false,
    },
    esNuevo: cierre === null,
    aMedias,
  });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  const { motivo, palabras, quedan } = valores;
  const { error, enMarcha, intentar } = useIntento(valores);
  const [faltaMotivo, setFaltaMotivo] = useState(false);
  const abierto = loQueQueda(proceso);
  const accion = cierre === null ? 'acompanamiento.proceso.cierre.boton' : 'comun.guardar';

  const guardar = (): void => {
    if (motivo === null) {
      setFaltaMotivo(true);
      return;
    }
    void intentar(async () => {
      await alGuardar({ ...valores, motivo });
      await descartar();
    }, 'errores.guardar');
  };

  return (
    <PantallaBase
      forma="formulario"
      titulo={t(`acompanamiento.proceso.cierre.${cierre === null ? 'titulo' : 'corregir'}`)}
      alVolver={alVolver}
      volverInactivo={enMarcha}
      sinGuardar={sinGuardar}
      alDescartar={() => void descartar()}
      fallo={faltaMotivo && motivo === null ? 'acompanamiento.proceso.cierre.faltaMotivo' : error}
      guardar={{
        etiqueta: t(enMarcha ? 'comun.guardando' : accion),
        cargando: enMarcha,
        alPulsar: guardar,
      }}
    >
      <Desplazable separacion="lg">
        <AvisoDeBorrador formulario={formulario} />
        {cierre === null ? (
          <Entrada
            titulo={t('acompanamiento.proceso.cierre.saludo')}
            texto={t('acompanamiento.proceso.cierre.entrada')}
          />
        ) : null}
        <Elecciones
          titulo={t('acompanamiento.proceso.cierre.motivo')}
          opciones={MOTIVOS_DE_CIERRE.map((cual) => ({
            valor: cual,
            titulo: t(`acompanamiento.cierres.${cual}`),
          }))}
          valor={motivo}
          alElegir={(cual) => cambiar({ motivo: cual })}
        />
        <CampoFecha
          etiqueta={t('acompanamiento.proceso.cierre.dia')}
          cuando="pasado"
          obligatoria
          desde={inicio}
          valor={valores.dia}
          alCambiar={(dia) => cambiar({ dia })}
        />

        <View style={{ gap: espaciado.sm }}>
          <CampoTexto
            etiqueta={t('acompanamiento.proceso.cierre.balance')}
            ayuda={t('acompanamiento.proceso.cierre.balanceAyuda')}
            opcional
            value={valores.balance}
            onChangeText={(balance) => cambiar({ balance })}
            maxLength={LARGO_DE_UN_AVANCE}
            multiline
            lineas={4}
            autoCapitalize="sentences"
          />
          <CabenPocas texto={valores.balance} largo={LARGO_DE_UN_AVANCE} />
          <NotaPrivada
            alineada="inicio"
            texto={t('acompanamiento.proceso.cierre.soloTuyo', { nombre })}
          />
        </View>

        <View style={{ gap: espaciado.sm }}>
          <CampoTexto
            etiqueta={t('acompanamiento.proceso.cierre.palabras', { nombre })}
            ayuda={t('acompanamiento.proceso.cierre.palabrasAyuda')}
            opcional
            value={palabras}
            onChangeText={(escritas) => cambiar({ palabras: escritas })}
            maxLength={LARGO_DE_UNAS_PALABRAS}
            multiline
            lineas={4}
            autoCapitalize="sentences"
          />
          <CabenPocas texto={palabras} largo={LARGO_DE_UNAS_PALABRAS} />
          {loVera ? null : (
            <Texto nivel="nota" tono="secundario">
              {t('acompanamiento.proceso.cierre.noLasVe', { nombre })}
            </Texto>
          )}
          {loVera || palabras.trim() === '' ? null : <MandarPalabras texto={palabras.trim()} />}
        </View>
        {loVera ? (
          <Aviso
            tinte="arcilla"
            icono="persona"
            titulo={t('acompanamiento.proceso.cierre.loVera.titulo', { nombre })}
            texto={t('acompanamiento.proceso.cierre.loVera.texto')}
          />
        ) : null}

        {abierto.objetivos.length + abierto.temas.length === 0 ? null : (
          <Seccion
            titulo={t('acompanamiento.proceso.cierre.abierto.titulo')}
            descripcion={t('acompanamiento.proceso.cierre.abierto.ayuda')}
          >
            {abierto.objetivos.map(({ id, texto }) => (
              <Superficie key={id} relleno="md" separacion="sm">
                <Texto>{texto}</Texto>
                <Opciones
                  opciones={(['', 'logrado', 'dejado'] as const).map((queda) => {
                    const etiqueta = t(
                      `acompanamiento.proceso.cierre.abierto.${queda === '' ? 'comoEsta' : queda}`,
                    );
                    return { valor: queda, etiqueta, nombre: `${texto}: ${etiqueta}` };
                  })}
                  valor={quedan[id] ?? ''}
                  alElegir={(queda) => {
                    const { [id]: _antes, ...otros } = quedan;
                    cambiar({ quedan: queda === '' ? otros : { ...otros, [id]: queda } });
                  }}
                />
              </Superficie>
            ))}
            {abierto.temas.length === 0 ? null : (
              <GrupoFilas>
                <Interruptor
                  etiqueta={t('acompanamiento.proceso.cierre.abierto.temas')}
                  explicacion={abierto.temas.map(({ texto }) => texto).join(' · ')}
                  valor={valores.temasHablados}
                  alCambiar={(temasHablados) => cambiar({ temasHablados })}
                />
              </GrupoFilas>
            )}
          </Seccion>
        )}
      </Desplazable>
    </PantallaBase>
  );
}

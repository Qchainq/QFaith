// La ficha de una lectura antes de unirse: qué se lee, desde cuándo, cuánto al día, quién la
// organiza, y qué verán las demás personas. Pantalla pura.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Boton } from '@shared/components/Boton';
import { Desplazable } from '@shared/components/Desplazable';
import { Elecciones } from '@shared/components/Elecciones';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { Icono, type NombreIcono } from '@shared/components/Icono';
import { Interruptor } from '@shared/components/Interruptor';
import type { AccionDeMenu } from '@shared/components/MenuDeCabecera';
import { PantallaBase, type PropsPantallaBase } from '@shared/components/PantallaBase';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { fechaLegible } from '@shared/i18n/fechas';
import { useTema } from '@shared/theme/ProveedorTema';

import { CampoDeMiNombre } from '../components/ConQuienSeLee';
import { QueVeranDeMi } from '../components/QueVeranDeMi';
import { useFrasesDelGrupo } from '../hooks/useFrasesDelGrupo';
import { useFrasesDelPlan } from '../hooks/useFrasesDelPlan';
import { cuandoTerminaElGrupo, dondeVaElGrupo } from '../models/grupo';
import { tiempoEnCorto, tiempoEnFrase } from '../models/lectura';
import { pideNombre, type LecturaDelGrupo } from '../models/loDelGrupo';
import { eleccionDeLecturas } from '../models/reparto';
import type { DesdeDonde } from '../use-cases/lecturaEnGrupo';
import { planDelGrupo } from '../use-cases/guiaDelGrupo';
import { cuantoPide, nombreDeLoElegido } from '../use-cases/proponerPlan';

export interface PropsPantallaUnirseAlGrupo {
  readonly lectura: LecturaDelGrupo;
  readonly hoy: string;
  readonly trabajando: boolean;
  /** Clave de i18n de lo último que no salió. */
  readonly fallo: string | null;
  /** Se ha avisado de su nombre: ya traducido. */
  readonly hecho?: string | null;
  readonly menu: readonly AccionDeMenu[];
  /** Lo que se pregunta desde abajo, en vez del botón. */
  readonly hoja?: PropsPantallaBase['pie'];
  /** Con el que se entra. Solo se pregunta en las que no son de una iglesia. */
  readonly miNombre: string;
  readonly alNombrarme: (nombre: string) => void;
  readonly alUnirse: (como: { readonly comparto: boolean; readonly desde: DesdeDonde }) => void;
  readonly alVolver: () => void;
}

function Dato({
  icono,
  que,
  children,
  detalle,
}: {
  readonly icono: NombreIcono;
  readonly que: string;
  readonly children: string;
  readonly detalle?: string | undefined;
}) {
  const { colores, espaciado } = useTema();
  return (
    <View accessible style={{ flexDirection: 'row', gap: espaciado.md - 2 }}>
      <View style={{ paddingTop: 2 }}>
        <Icono nombre={icono} color={colores.tintes.oliva.color} tamano={20} />
      </View>
      <View style={{ flex: 1, gap: 1 }}>
        <Texto nivel="nota" tono="secundario">
          {que}
        </Texto>
        <Texto nivel="boton">{children}</Texto>
        {detalle === undefined ? null : (
          <Texto nivel="nota" tono="secundario">
            {detalle}
          </Texto>
        )}
      </View>
    </View>
  );
}

export function PantallaUnirseAlGrupo({
  lectura,
  hoy,
  trabajando,
  fallo,
  hecho = null,
  menu,
  hoja,
  miNombre,
  alNombrarme,
  alUnirse,
  alVolver,
}: PropsPantallaUnirseAlGrupo) {
  const { t, i18n } = useTranslation();
  const frases = useFrasesDelGrupo(hoy);
  const delPlan = useFrasesDelPlan(hoy);
  const { lecturas, dias, participo } = lectura;
  // Ya se participa y falta el plan: lo que se eligió compartir sigue puesto.
  const [comparto, setComparto] = useState(participo && lectura.comparto);
  const [desde, setDesde] = useState<DesdeDonde>('conElGrupo');
  const donde = dondeVaElGrupo(lectura, hoy);
  const aMitad = donde.clase !== 'terminado' && donde.numero > 1 ? donde.numero : null;
  const guiado = planDelGrupo(lectura, i18n.language)?.plan ?? null;
  const muchas = lecturas.length > 1;
  const queSeLee = eleccionDeLecturas(lecturas);
  const nombre = nombreDeLoElegido(t, i18n.language, queSeLee);
  const { capitulosAlDia, unoODos, minutosAlDia } = cuantoPide(lecturas);

  return (
    <PantallaBase
      titulo={lectura.titulo}
      descripcion={frases.conQuien(lectura)}
      cabeceraSeVa
      sinPestanas
      alVolver={alVolver}
      volverInactivo={trabajando}
      menu={menu}
      fallo={fallo}
      pie={
        hoja ?? (
          <Boton
            etiqueta={t(`planes.grupo.ficha.${participo ? 'ponerlaEnMarcha' : 'unirme'}`)}
            cargando={trabajando}
            onPress={() => alUnirse({ comparto, desde: aMitad === null ? 'principio' : desde })}
          />
        )
      }
    >
      <Desplazable separacion="xl">
        {hecho === null ? null : <Aviso clase="hecho" texto={hecho} />}
        {participo ? <Aviso texto={t('planes.grupo.ficha.yaEstas')} /> : null}
        {guiado === null ? null : (
          <Texto nivel="lectura" serif>
            {guiado.descripcion}
          </Texto>
        )}
        <Superficie separacion="ml">
          {guiado === null ? null : (
            <Dato
              icono="planes"
              que={t('planes.grupo.guiado.que')}
              detalle={t('planes.grupo.guiado.cadaDia')}
            >
              {t('planes.grupo.guiado.plan', { count: guiado.dias })}
            </Dato>
          )}
          <Dato
            icono="biblia"
            que={t('planes.grupo.ficha.que')}
            {...(muchas
              ? {
                  detalle: t('planes.grupo.ficha.termina', {
                    dia: fechaLegible(cuandoTerminaElGrupo(lectura), i18n.language),
                  }),
                }
              : {})}
          >
            {/* Uno guiado va de un libro a otro: decir solo cuántos parecería leerlos enteros. */}
            {guiado === null || queSeLee.tipo !== 'libros'
              ? nombre
              : t('planes.grupo.ficha.pasajesDe', { que: nombre })}
          </Dato>
          <Dato icono="duracion" que={t('planes.grupo.ficha.cuanto')}>
            {guiado === null
              ? t(`planes.grupo.ficha.${unoODos ? 'cuantoUnoODos' : 'cuantoDetalle'}`, {
                  count: capitulosAlDia,
                  tiempo: tiempoEnCorto(t, minutosAlDia),
                  dias: delPlan.queDias(dias),
                })
              : t('planes.grupo.guiado.cuanto', {
                  tiempo: tiempoEnFrase(t, guiado.guia.minutos),
                  dias: delPlan.queDias(dias),
                })}
          </Dato>
          <Dato icono="calendario" que={t('planes.grupo.ficha.desde')}>
            {frases.cuandoEmpieza(lectura.empieza)}
          </Dato>
          {lectura.organiza === null ? null : (
            <Dato icono="persona" que={t('planes.grupo.ficha.quien')}>
              {lectura.organiza}
            </Dato>
          )}
          <Dato icono="iglesia" que={t('planes.grupo.ficha.cuantas')}>
            {t('planes.grupo.personas', { count: lectura.personas })}
          </Dato>
        </Superficie>

        {aMitad === null ? null : (
          <Elecciones<DesdeDonde>
            titulo={t('planes.grupo.ficha.porDonde')}
            opciones={[
              {
                valor: 'conElGrupo',
                titulo: t('planes.grupo.ficha.conElGrupo'),
                detalle: t('planes.grupo.ficha.conElGrupoDetalle', {
                  lectura: frases.enFrase(lectura, aMitad),
                }),
              },
              {
                valor: 'principio',
                titulo: t('planes.grupo.ficha.principio'),
                detalle: t('planes.grupo.ficha.principioDetalle', {
                  lectura: frases.enFrase(lectura, 1),
                }),
              },
            ]}
            valor={desde}
            alElegir={setDesde}
            deshabilitado={trabajando}
          />
        )}

        <QueVeranDeMi iglesia={lectura.iglesia} />
        {participo || !pideNombre({ id: lectura.iglesiaId }) ? null : (
          <CampoDeMiNombre nombre={miNombre} alEscribir={alNombrarme} />
        )}
        <GrupoFilas>
          <Interruptor
            etiqueta={t('planes.grupo.compartir.etiqueta')}
            explicacion={t('planes.grupo.compartir.explicacion')}
            valor={comparto}
            alCambiar={setComparto}
          />
        </GrupoFilas>
      </Desplazable>
    </PantallaBase>
  );
}

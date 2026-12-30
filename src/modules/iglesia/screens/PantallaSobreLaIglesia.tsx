// De qué iglesia se trata, quién la lleva y cómo encontrarla. Pantalla pura.
//
// La ve cualquiera que esté dentro. Si nadie la administra se dice: con nadie que acepte a
// quien pide entrar ni que cambie nada, hay que saber a quién acudir (Documento 8).
import { useTranslation } from 'react-i18next';

import { Aviso } from '@shared/components/Aviso';
import { AvisoDeCarga } from '@shared/components/AvisoDeCarga';
import { BotonConPregunta } from '@shared/components/BotonConPregunta';
import { Desplazable } from '@shared/components/Desplazable';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Seccion } from '@shared/components/Seccion';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import type { CargaFallida } from '@shared/errores/fallos';
import type { FichaDeIglesia } from '@shared/services/supabase/repositorioOrganizarIglesia';

import { CodigoDeIglesia } from '../components/CodigoDeIglesia';
import { PersonaEnFila } from '../components/PersonaDeIglesia';
import type { Iglesia, Persona, RolIglesia } from '../models/iglesia';

export interface PropsPantallaSobreLaIglesia {
  readonly iglesia: Iglesia;
  /** Con la dirección y el correo. Falta mientras no se haya podido traer. */
  readonly ficha: FichaDeIglesia | null;
  /** `undefined` mientras no se sepa. */
  readonly laLlevan: readonly Persona[] | undefined;
  readonly sinCargar: CargaFallida | null;
  readonly fallo: string | null;
  /** El de quien mira. */
  readonly miEncargo: RolIglesia;
  readonly trabajando: boolean;
  readonly alDejarElEncargo: () => void;
  readonly alAbrirFuera: (enlace: string) => void;
  readonly alAvisar: () => void;
  readonly alCerrar: () => void;
}

export function PantallaSobreLaIglesia({
  iglesia,
  ficha,
  laLlevan,
  sinCargar,
  fallo,
  miEncargo,
  trabajando,
  alDejarElEncargo,
  alAbrirFuera,
  alAvisar,
  alCerrar,
}: PropsPantallaSobreLaIglesia) {
  const { t } = useTranslation();
  const descripcion = ficha?.descripcion ?? iglesia.descripcion;
  const ciudad = ficha?.ciudad ?? iglesia.ciudad;
  const direccion = ficha?.direccion ?? null;
  const correo = ficha?.correo ?? null;
  const web = ficha?.web ?? null;
  const donde = [direccion, ciudad].filter(Boolean).join(', ');
  const sinNadie = laLlevan?.every(({ rol }) => rol !== 'administrator') ?? false;

  return (
    <PantallaBase
      titulo={iglesia.nombre}
      {...(ciudad === null ? {} : { descripcion: ciudad })}
      alVolver={alCerrar}
      fallo={fallo}
      menu={[{ icono: 'bandera', etiqueta: t('iglesia.avisar.titulo'), alPulsar: alAvisar }]}
    >
      <Desplazable>
        {descripcion === null || descripcion === '' ? null : <Texto>{descripcion}</Texto>}
        {sinCargar === null ? null : <AvisoDeCarga carga={sinCargar} />}
        {sinNadie ? (
          <Aviso
            tinte="dorado"
            titulo={t('iglesia.sobre.sinNadie')}
            texto={t('iglesia.sobre.sinNadieTexto')}
          />
        ) : null}
        {laLlevan === undefined || laLlevan.length === 0 ? null : (
          <Seccion titulo={t('iglesia.sobre.laLlevan')}>
            <GrupoFilas>
              {laLlevan.map(({ usuarioId, nombre, rol }) => (
                <PersonaEnFila
                  key={usuarioId}
                  nombre={nombre}
                  detalle={t(`iglesia.roles.${rol}`)}
                />
              ))}
            </GrupoFilas>
          </Seccion>
        )}
        {donde === '' && correo === null && web === null ? null : (
          <Seccion titulo={t('iglesia.sobre.encontrarla')}>
            <GrupoFilas>
              {donde === '' ? null : (
                <Fila
                  icono="lugar"
                  tinte="arcilla"
                  titulo={t('iglesia.sobre.donde')}
                  detalle={donde}
                />
              )}
              {correo === null ? null : (
                <Fila
                  icono="correo"
                  tinte="azul"
                  titulo={t('iglesia.sobre.correo')}
                  detalle={correo}
                  alPulsar={() => alAbrirFuera(`mailto:${correo}`)}
                />
              )}
              {web === null ? null : (
                <Fila
                  icono="idioma"
                  tinte="oliva"
                  titulo={t('iglesia.sobre.web')}
                  detalle={web.replace(/^https:\/\//i, '')}
                  alPulsar={() => alAbrirFuera(web)}
                />
              )}
            </GrupoFilas>
          </Seccion>
        )}
        {miEncargo === 'member' || miEncargo === 'visitor' ? null : (
          <Seccion titulo={t('iglesia.persona.tuEncargo')}>
            <Superficie separacion="sm">
              <Texto nivel="subtitulo">{t(`iglesia.roles.${miEncargo}`)}</Texto>
              <Texto nivel="nota" tono="secundario">
                {t(`iglesia.persona.puede.${miEncargo}`)}
              </Texto>
            </Superficie>
            <BotonConPregunta
              etiqueta={t('iglesia.sobre.dejar')}
              pregunta={t('iglesia.sobre.dejarQuePasa')}
              confirmar={t('iglesia.sobre.dejarSi')}
              alConfirmar={alDejarElEncargo}
              deshabilitado={trabajando}
            />
          </Seccion>
        )}
        <Seccion titulo={t('iglesia.invitar.titulo')}>
          <Texto nivel="nota" tono="secundario">
            {t('iglesia.sobre.invita')}
          </Texto>
          <CodigoDeIglesia nombre={iglesia.nombre} codigo={ficha?.codigo ?? iglesia.slug} />
        </Seccion>
      </Desplazable>
    </PantallaBase>
  );
}

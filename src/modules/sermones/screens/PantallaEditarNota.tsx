// Escribir una nota de un sermón, o cambiarla.
//
// Se escribe mientras alguien habla: solo hace falta una cosa, y lo demás espera debajo.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard, View } from 'react-native';

import { SeccionPasajes } from '@modules/biblia/components/SeccionPasajes';
import { pasajesAlGuardar } from '@modules/biblia/use-cases/enlazarPasajes';
import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { Boton } from '@shared/components/Boton';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { Fila } from '@shared/components/Fila';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Rotulo } from '@shared/components/Rotulo';
import { useIntento } from '@shared/errores/fallos';
import type { Referencia } from '@shared/services/contenido/referencia';
import { useTema } from '@shared/theme/ProveedorTema';

import { CampoDeFrase } from '../components/CampoDeFrase';
import { useCuandoEs } from '../hooks/useCuandoEs';
import type { AccionSermon, BorradorNota, FormularioNota, NotaSermon } from '../models/sermon';

export interface PropsPantallaEditarNota {
  readonly nota?: NotaSermon;
  /** El que se está escuchando, si lo publicó la iglesia. */
  readonly sermon?: { readonly id: string; readonly titulo: string | null } | null;
  /** Lo que se propuso a partir de ella. */
  readonly propositos?: readonly AccionSermon[];
  /** Dónde queda a salvo lo que se escribe mientras no se guarda. */
  readonly aMedias?: AMedias<FormularioNota>;
  readonly alGuardar: (borrador: BorradorNota) => Promise<void>;
  /**
   * Abre un propósito de esta nota, o uno nuevo. Antes hay que guardarla: con `null`, no
   * tiene nada por guardar.
   */
  readonly alProponer: (borrador: BorradorNota | null, accion?: AccionSermon) => Promise<void>;
  readonly alCancelar: () => void;
  readonly alEliminar?: (id: string) => Promise<void>;
  /** Abre un pasaje en la Biblia. */
  readonly alLeer?: ((pasaje: Referencia) => void) | undefined;
}

const escritas = (frases: readonly string[]): string[] =>
  frases.map((frase) => frase.trim()).filter((frase) => frase !== '');

export function PantallaEditarNota({
  nota,
  sermon = null,
  propositos = [],
  aMedias,
  alGuardar,
  alProponer,
  alCancelar,
  alEliminar,
  alLeer,
}: PropsPantallaEditarNota) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const cuandoEs = useCuandoEs();

  const formulario = useFormulario<FormularioNota>({
    partida: {
      titulo: nota?.titulo ?? sermon?.titulo ?? '',
      texto: nota?.texto ?? '',
      destacados: nota?.destacados ?? [],
      pasajes: nota?.pasajes ?? [],
      pasaje: '',
      // El sermón de origen se conserva al editar: es lo que ata la nota a lo
      // que se estaba escuchando.
      sermonId: nota?.sermonId ?? sermon?.id ?? null,
    },
    esNuevo: nota === undefined,
    aMedias,
    // Abrir el campo para otra frase, sin escribirla, no es haber cambiado nada.
    loQueCuenta: ({ destacados, ...resto }) => ({ ...resto, destacados: escritas(destacados) }),
  });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  const { titulo, texto, destacados, pasajes, pasaje } = valores;
  const { error, enMarcha, intentar } = useIntento(valores);
  const [conPasaje, setConPasaje] = useState(false);

  // Siempre hay sitio para una.
  const frases = destacados.length === 0 ? [''] : destacados;
  const cambiarFrase = (posicion: number, escrita: string): void =>
    cambiar({ destacados: frases.map((frase, i) => (i === posicion ? escrita : frase)) });

  const borrador = (): BorradorNota => ({
    ...(nota === undefined ? {} : { id: nota.id }),
    sermonId: valores.sermonId,
    titulo,
    texto,
    destacados: escritas(destacados),
    pasajes: pasajesAlGuardar(t, valores),
  });
  const guardar = () =>
    intentar(async () => {
      await alGuardar(borrador());
      await descartar();
    }, 'errores.guardar');
  const proponer = (accion?: AccionSermon) =>
    intentar(async () => {
      Keyboard.dismiss();
      await alProponer(nota === undefined || sinGuardar ? borrador() : null, accion);
      await descartar();
    }, 'errores.guardar');

  const conPasajes = conPasaje || pasajes.length > 0 || pasaje !== '';
  return (
    <PantallaBase
      titulo={t('sermones.nota')}
      forma="formulario"
      alVolver={alCancelar}
      sinGuardar={sinGuardar}
      alDescartar={() => void descartar()}
      fallo={error}
      guardar={{
        etiqueta: t('sermones.guardar'),
        alPulsar: () => void guardar(),
        cargando: enMarcha,
      }}
    >
      <Desplazable separacion="ml">
        <AvisoDeBorrador formulario={formulario} />
        <CampoTexto
          etiqueta={t('sermones.campoTema')}
          value={titulo}
          onChangeText={(escrito) => cambiar({ titulo: escrito })}
          autoCapitalize="sentences"
        />
        <CampoTexto
          etiqueta={t('sermones.campoTexto')}
          value={texto}
          onChangeText={(escrito) => cambiar({ texto: escrito })}
          multiline
          lineas={4}
          autoCapitalize="sentences"
        />
        <View style={{ gap: espaciado.sm }}>
          <Rotulo texto={t('sermones.campoDestacado')} opcional />
          {frases.map((frase, posicion) => (
            <CampoDeFrase
              key={posicion}
              etiqueta={t('sermones.campoDestacado')}
              ejemplo={t('sermones.ejemploDestacado')}
              valor={frase}
              alCambiar={(escrita) => cambiarFrase(posicion, escrita)}
            />
          ))}
          {frases.at(-1)?.trim() === '' ? null : (
            <Fichas>
              <Ficha
                suelta
                icono="anadir"
                etiqueta={t('sermones.otraFrase')}
                alPulsar={() => cambiar({ destacados: [...frases, ''] })}
              />
            </Fichas>
          )}
        </View>
        {conPasajes ? (
          <SeccionPasajes
            escritos={valores}
            alCambiar={cambiar}
            alLeer={alLeer}
            escribiendo={conPasaje}
          />
        ) : null}
        <GrupoFilas>
          {conPasajes ? null : (
            <Fila
              icono="biblia"
              titulo={t('sermones.anadirPasaje')}
              alPulsar={() => setConPasaje(true)}
            />
          )}
          {propositos.map((accion) => {
            const detalle = cuandoEs(accion);
            return (
              <Fila
                key={accion.id}
                icono={accion.completadaEn === null ? 'accion' : 'hecho'}
                tinte="oliva"
                titulo={accion.texto}
                {...(detalle === null ? {} : { detalle })}
                alPulsar={() => void proponer(accion)}
                deshabilitada={enMarcha}
              />
            );
          })}
          <Fila
            icono={propositos.length === 0 ? 'hecho' : 'anadir'}
            tinte="oliva"
            titulo={t('sermones.anadirProposito')}
            alPulsar={() => void proponer()}
            deshabilitada={enMarcha}
          />
        </GrupoFilas>
        <NotaPrivada texto={t('sermones.soloTu')} />
        {alEliminar === undefined || nota === undefined ? null : (
          <Boton
            variante="texto"
            destructivo
            etiqueta={t('sermones.eliminar')}
            onPress={() =>
              void intentar(async () => {
                await alEliminar(nota.id);
                await descartar();
              }, 'errores.eliminar')
            }
          />
        )}
      </Desplazable>
    </PantallaBase>
  );
}

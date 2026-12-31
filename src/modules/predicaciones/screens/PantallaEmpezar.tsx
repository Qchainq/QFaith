// «¿De qué vas a hablar?». Con un pasaje o un tema basta: lo demás llega mientras se
// prepara. O solo la idea, para lo que se ocurre en un autobús.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import type { AvisosDelFormulario } from '@modules/notificaciones/components/SeccionRecordatorio';
import { Boton } from '@shared/components/Boton';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Segmentos } from '@shared/components/Segmentos';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { CLASES_DE_PREDICACION } from '@shared/services/contenido/lider';
import { claveDeReferencia, referenciaLegible } from '@shared/services/contenido/referencia';
import { useTema } from '@shared/theme/ProveedorTema';

import { CuandoYDonde } from '../components/CuandoYDonde';
import { empezarVacio, type FormularioEmpezar } from '../models/formularioEmpezar';
import type { PredicacionPorGuardar } from '../models/predicacion';
import { cuandoAlGuardar } from '../use-cases/cuandoEscrito';
import { comoSeLlamaria, paraEmpezar, soloLaIdea } from '../use-cases/empezar';
import { conLoDeAntes } from '../use-cases/loQueQuedoAMedias';

/** Lo que ya se sabe de una que se empieza desde su serie. */
export type LoQueYaSeSabe = Partial<
  Pick<FormularioEmpezar, 'clase' | 'hora' | 'lugar' | 'minutos' | 'serie'>
>;

export interface PropsPantallaEmpezar {
  /** El día que se estaba mirando. */
  readonly dia?: string | undefined;
  readonly yaSeSabe?: LoQueYaSeSabe | undefined;
  /** Dónde queda a salvo lo que se escribe mientras no se guarda. */
  readonly aMedias?: AMedias<FormularioEmpezar>;
  /** Para decir antes de guardar si el aviso va a sonar. */
  readonly avisos: AvisosDelFormulario;
  /** `soloIdea`: se apunta y ya está, sin entrar a prepararla. */
  readonly alEmpezar: (nueva: PredicacionPorGuardar, soloIdea: boolean) => Promise<void>;
  readonly alCancelar: () => void;
}

export function PantallaEmpezar({
  dia,
  yaSeSabe,
  aMedias,
  avisos,
  alEmpezar,
  alCancelar,
}: PropsPantallaEmpezar) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const [partida] = useState(() => ({ ...empezarVacio(dia), ...yaSeSabe }));
  const formulario = useFormulario<FormularioEmpezar>({
    partida,
    ...(yaSeSabe === undefined ? {} : { alEntrar: yaSeSabe }),
    esNuevo: true,
    aMedias,
    // Pasar de una forma de apuntarla a la otra no es haber escrito nada.
    loQueCuenta: ({ soloLaIdea: _, ...resto }) => resto,
  });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  const { sobre, titulo, soloLaIdea: soloIdea, clase, serie, deAntes } = valores;
  const { error, enMarcha, intentar } = useIntento(valores);
  const [conTitulo, setConTitulo] = useState(titulo !== '');
  const { titulo: automatico, posibles } = comoSeLlamaria(t, sobre);
  const sinNada = sobre.trim() === '';

  const guardar = () =>
    intentar(async () => {
      const nueva = soloIdea
        ? soloLaIdea(t, sobre)
        : paraEmpezar(t, {
            sobre,
            titulo,
            clase,
            ...cuandoAlGuardar(valores),
            lugar: valores.lugar.trim(),
            minutos: valores.minutos,
            serie: serie.trim(),
          });
      await alEmpezar(conLoDeAntes(t, nueva, deAntes), soloIdea);
      await descartar();
    }, 'errores.guardar');

  return (
    <PantallaBase
      titulo={t(soloIdea ? 'predicaciones.empezar.unaIdea' : 'predicaciones.formulario.nueva')}
      forma="formulario"
      alVolver={alCancelar}
      sinGuardar={sinGuardar}
      alDescartar={() => void descartar()}
      fallo={error}
      guardar={{
        etiqueta: t(soloIdea ? 'comun.guardar' : 'predicaciones.empezar.accion'),
        alPulsar: () => void guardar(),
        cargando: enMarcha,
      }}
    >
      <Desplazable separacion="ml">
        <AvisoDeBorrador formulario={formulario} />
        {deAntes === null ? null : <LoDeAntes deAntes={deAntes} />}
        <View style={{ gap: espaciado.md }}>
          <Texto nivel="tituloSecundario" serif accessibilityRole="header">
            {t(soloIdea ? 'predicaciones.empezar.queSeTeOcurre' : 'predicaciones.empezar.deQue')}
          </Texto>
          {soloIdea ? (
            <Superficie>
              <CampoTexto
                key="idea"
                enLaHoja="texto"
                etiqueta={t('predicaciones.empezar.queSeTeOcurre')}
                placeholder={t('predicaciones.empezar.ideaEjemplo')}
                value={sobre}
                onChangeText={(escrito) => cambiar({ sobre: escrito })}
                autoFocus
                multiline
                lineas={6}
                autoCapitalize="sentences"
              />
            </Superficie>
          ) : (
            <CampoTexto
              key="sobre"
              etiqueta={t('predicaciones.empezar.campo')}
              // En cuanto se escribe, el ejemplo ya no hace falta: se dice cómo se va a llamar.
              ayuda={
                sinNada || conTitulo
                  ? t('predicaciones.empezar.ayuda')
                  : t('predicaciones.empezar.seLlamara', { titulo: automatico })
              }
              value={sobre}
              onChangeText={(escrito) => cambiar({ sobre: escrito })}
              autoFocus={sobre === ''}
              autoCapitalize="sentences"
              returnKeyType="done"
            />
          )}
          {soloIdea || posibles.length < 2 ? null : (
            <Fichas>
              {posibles.map((uno) => {
                const legible = referenciaLegible(t, uno);
                return (
                  <Ficha
                    key={claveDeReferencia(uno)}
                    accion
                    icono="biblia"
                    etiqueta={legible}
                    alPulsar={() => cambiar({ sobre: legible })}
                  />
                );
              })}
            </Fichas>
          )}
          {soloIdea || sinNada ? null : conTitulo ? (
            <CampoTexto
              etiqueta={t('predicaciones.formulario.titulo')}
              opcional
              placeholder={automatico}
              value={titulo}
              onChangeText={(escrito) => cambiar({ titulo: escrito })}
              autoCapitalize="sentences"
            />
          ) : (
            <View style={{ alignItems: 'flex-start' }}>
              <Boton
                variante="texto"
                compacto
                etiqueta={t('predicaciones.empezar.otroTitulo')}
                onPress={() => setConTitulo(true)}
              />
            </View>
          )}
        </View>
        {soloIdea ? (
          <Texto nivel="nota" tono="secundario">
            {t('predicaciones.empezar.ideaAyuda')}
          </Texto>
        ) : (
          <>
            <Segmentos
              nombre={t('predicaciones.formulario.clase')}
              esAjuste
              opciones={CLASES_DE_PREDICACION.map((valor) => ({
                valor,
                etiqueta: t(`predicaciones.clases.${valor}`),
              }))}
              valor={clase}
              alElegir={(elegida) => cambiar({ clase: elegida })}
            />
            <CuandoYDonde valores={valores} alCambiar={cambiar} avisos={avisos} />
            {serie.trim() === '' ? null : (
              <Fichas>
                <Ficha
                  conAspa
                  icono="organizar"
                  etiqueta={t('predicaciones.serie.deCual', { serie })}
                  nombre={t('predicaciones.serie.quitarla', { serie })}
                  alPulsar={() => cambiar({ serie: '' })}
                />
              </Fichas>
            )}
          </>
        )}
        <Boton
          variante="texto"
          icono={soloIdea ? 'predicacion' : 'luz'}
          etiqueta={t(
            soloIdea ? 'predicaciones.empezar.prepararla' : 'predicaciones.empezar.soloLaIdea',
          )}
          onPress={() => cambiar({ soloLaIdea: !soloIdea })}
        />
        <NotaPrivada texto={t('predicaciones.formulario.privacidad')} />
      </Desplazable>
    </PantallaBase>
  );
}

/** Lo que se escribió donde ya no hay campo: se enseña, y se guarda con lo demás. */
function LoDeAntes({ deAntes }: { readonly deAntes: NonNullable<FormularioEmpezar['deAntes']> }) {
  const { t } = useTranslation();
  const escrito = [deAntes.idea, deAntes.bosquejo]
    .map((texto) => texto.trim())
    .filter((texto) => texto !== '');
  if (escrito.length === 0) return null;
  return (
    <Superficie separacion="sm">
      <Texto nivel="nota" tono="secundario">
        {t('predicaciones.empezar.tambienSeGuarda')}
      </Texto>
      {escrito.map((texto, i) => (
        <Texto key={i} selectable>
          {texto}
        </Texto>
      ))}
    </Superficie>
  );
}

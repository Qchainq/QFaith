// Exactamente lo que recibe la otra persona. Se pinta de la misma hoja que se sella y se envía
// (`hojas.ts`), nunca de lo que hay guardado: así esto no puede decir una cosa y salir otra.
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Aviso } from '@shared/components/Aviso';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { useCitaDicha, useDiaDicho } from '../hooks/useDeDos';
import type { EncargoVisto, HojaDeQuienAcompana, HojaDeQuienEsAcompanado } from '../models/hojas';
import type { Comparto } from '../models/registros';
import type { ComoLlega } from '../use-cases/participar';
import { InsigniaDeEstado } from './InsigniaDeEstado';

/** Un dato, o varios. Sin nada dentro se dice, que no es lo mismo que no nombrarlo. */
function Dato({
  que,
  nada,
  children,
}: {
  readonly que: string;
  readonly nada: string;
  readonly children: readonly ReactNode[];
}) {
  const { espaciado } = useTema();
  return (
    <View style={{ gap: espaciado.xs }}>
      <Texto nivel="nota" tono="secundario">
        {que}
      </Texto>
      {children.length === 0 ? (
        <Texto tono="secundario">{nada}</Texto>
      ) : (
        <View style={{ gap: espaciado.sm + espaciado.xs }}>{children}</View>
      )}
    </View>
  );
}

function ConDetalle({ texto, detalles }: { texto: string; detalles: readonly (string | null)[] }) {
  return (
    <View accessible>
      <Texto>{texto}</Texto>
      {detalles.map((detalle) =>
        detalle === null || detalle === '' ? null : (
          <Texto key={detalle} nivel="nota" tono="secundario">
            {detalle}
          </Texto>
        ),
      )}
    </View>
  );
}

export function LoQueVeDeQuienAcompana({
  hoja,
  comparto,
  hoy,
  sinAgenda,
}: {
  readonly hoja: HojaDeQuienAcompana;
  readonly comparto: Comparto;
  readonly hoy: string;
  /** No se ha podido abrir la agenda: de ella no se sabe qué ve. */
  readonly sinAgenda: boolean;
}) {
  const { t } = useTranslation();
  const dicho = useDiaDicho(hoy);
  const cita = useCitaDicha(hoy);
  const de = (cual: string): string => t(`acompanamiento.participar.asiLoVe.${cual}`);
  const { objetivos, etapa, proxima, encargos, palabras, fin } = hoja;
  const noSeSabe = sinAgenda && (comparto.proxima || comparto.encargos);
  return (
    <>
      {noSeSabe ? <Aviso texto={t('acompanamiento.participar.comparto.sinAgenda')} /> : null}
      <Superficie separacion="ml">
        <Dato que={de('teLlama')} nada={de('noLoVe')}>
          {[<Texto key="nombre">{hoja.nombre}</Texto>]}
        </Dato>
        <Dato que={t('miProceso.objetivos.enPie')} nada={de('sinObjetivos')}>
          {objetivos.map(({ id, texto, estado, revisar }) => (
            <View key={id} style={{ gap: 4 }}>
              <ConDetalle
                texto={texto}
                detalles={[
                  revisar === null
                    ? null
                    : t('acompanamiento.participar.asiLoVe.mirar', { dia: dicho(revisar) }),
                ]}
              />
              <InsigniaDeEstado estado={estado} />
            </View>
          ))}
        </Dato>
        <Dato que={t('miProceso.dentro.etapa')} nada={de('noLoVe')}>
          {etapa === null
            ? []
            : [<Texto key="etapa">{t(`acompanamiento.etapas.${etapa}.nombre`)}</Texto>]}
        </Dato>
        {sinAgenda && comparto.proxima ? null : (
          <Dato
            que={t('miProceso.dentro.proxima')}
            nada={
              comparto.proxima ? t('acompanamiento.participar.comparto.sinProxima') : de('noLoVe')
            }
          >
            {proxima === null ? [] : [<Texto key="cuando">{cita(proxima)}</Texto>]}
          </Dato>
        )}
        {sinAgenda && comparto.encargos ? null : (
          <Dato
            que={t('miProceso.encargos.titulo')}
            nada={
              encargos === null ? de('noLoVe') : t('acompanamiento.participar.comparto.sinEncargos')
            }
          >
            {(encargos ?? []).map(({ id, texto, dia, hecho }) => (
              <ConDetalle
                key={id}
                texto={texto}
                detalles={[hecho ? de('hecho') : null, dia === null ? null : dicho(dia)]}
              />
            ))}
          </Dato>
        )}
        <Dato que={de('palabras')} nada={de('ningunas')}>
          {palabras === null ? [] : [<Texto key="palabras">{palabras.texto}</Texto>]}
        </Dato>
        {fin === null ? null : (
          <Dato que={de('despedida')} nada={de('ningunas')}>
            {fin.palabras === '' ? [] : [<Texto key="fin">{fin.palabras}</Texto>]}
          </Dato>
        )}
      </Superficie>
    </>
  );
}

export function LoQueVeDeQuienEsAcompanado({
  hoja,
  hoy,
  textoDe,
  encargos,
}: {
  readonly hoja: HojaDeQuienEsAcompanado;
  readonly hoy: string;
  /** Qué dice ese objetivo, o `null` si ya no está. */
  readonly textoDe: (objetivoId: string) => string | null;
  /** Los que se ven. De uno que ya no se ve solo se sabe que se marcó. */
  readonly encargos: readonly EncargoVisto[];
}) {
  const { t } = useTranslation();
  const dicho = useDiaDicho(hoy);
  const de = (cual: string): string => t(`miProceso.queVe.${cual}`);
  return (
    <Superficie separacion="ml">
      <Dato que={de('nombre')} nada={de('nada')}>
        {hoja.nombre === '' ? [] : [<Texto key="nombre">{hoja.nombre}</Texto>]}
      </Dato>
      <Dato que={de('hablar')} nada={de('nada')}>
        {hoja.hablar === null ? [] : [<Texto key="hablar">{dicho(hoja.hablar.dia)}</Texto>]}
      </Dato>
      <Dato que={de('respuestas')} nada={de('nada')}>
        {hoja.respuestas.map(({ id, objetivoId, respuesta, nota, dia, texto }) => (
          <ConDetalle
            key={id}
            texto={texto ?? textoDe(objetivoId) ?? de('objetivoDeAntes')}
            detalles={[
              `${t(`miProceso.objetivos.${respuesta}`)} · ${dicho(dia)}`,
              nota === '' ? null : t('miProceso.queVe.conSusPalabras', { texto: nota }),
            ]}
          />
        ))}
      </Dato>
      <Dato que={de('propuestos')} nada={de('nada')}>
        {hoja.propuestos.map(({ id, texto, dia }) => (
          <ConDetalle key={id} texto={texto} detalles={[dicho(dia)]} />
        ))}
      </Dato>
      <Dato que={de('avances')} nada={de('nada')}>
        {hoja.avances.map(({ id, texto, dia, objetivoId }) => (
          <ConDetalle key={id} texto={texto} detalles={[dicho(dia), textoDe(objetivoId)]} />
        ))}
      </Dato>
      <Dato que={de('hechos')} nada={de('nada')}>
        {hoja.hechos.map((id) => (
          <Texto key={id}>
            {encargos.find((encargo) => encargo.id === id)?.texto ?? de('encargoDeAntes')}
          </Texto>
        ))}
      </Dato>
    </Superficie>
  );
}

/** Que todavía no le ha llegado, o que todavía lo ve. Al día no hay nada que decir. */
export function SiLeLlega({
  como,
  textos,
}: {
  readonly como: ComoLlega | null;
  /** Ya traducidos por quien llama: cada lado lo dice desde su sitio. */
  readonly textos: Readonly<Record<Exclude<ComoLlega, 'alDia'>, string>>;
}) {
  return como === null || como === 'alDia' ? null : <Aviso icono="nube" texto={textos[como]} />;
}

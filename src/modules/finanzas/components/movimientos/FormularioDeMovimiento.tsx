// El formulario de un movimiento: arriba, decirlo con una frase; debajo, lo que hace falta; y
// plegado, todo lo demás.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard, View } from 'react-native';

import {
  useAnotarQueHayAdjuntos,
  type AdjuntosDelFormulario,
} from '@modules/archivos/hooks/useAdjuntosDelFormulario';
import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { Desplazable } from '@shared/components/Desplazable';
import { NotaPrivada } from '@shared/components/NotaPrivada';
import { PantallaBase } from '@shared/components/PantallaBase';
import type { MarcaDeVersion } from '@shared/database/tipos';
import { useIntento } from '@shared/errores/fallos';
import { useTema } from '@shared/theme/ProveedorTema';

import { useApuntar } from '../../hooks/useApuntar';
import { useAvisoDePago } from '../../hooks/useAvisoDePago';
import type { CualFormulario } from '../../models/clave';
import type { Movimiento } from '../../models/finanzas';
import { useEnFinanzas } from '../../services/contextoFinanzas';
import { entenderGasto } from '../../use-cases/entenderGasto';
import {
  alCambiar,
  conLoEntendido,
  enPartes,
  formularioDe,
  formularioNuevo,
  interesPropuesto,
  type FormularioMovimiento,
} from '../../use-cases/formularioMovimiento';
import {
  contenidoDe,
  loEscrito,
  loQueFalta,
  puedeRepetirse,
} from '../../use-cases/movimientoEscrito';
import { noVale } from '../../use-cases/noVale';
import type { Vez } from '../../use-cases/pagos';
import { vezCercana } from '../../use-cases/vezCercana';
import { ElMovimiento } from './ElMovimiento';
import { FraseRapida } from './FraseRapida';
import { MasDetalles } from './MasDetalles';
import { PreguntaDeVez } from './PreguntaDeVez';

export interface PropsFormularioDeMovimiento {
  readonly cual: CualFormulario;
  /** `undefined` si es nuevo. */
  readonly registro: Movimiento | undefined;
  readonly aMedias: AMedias<FormularioMovimiento>;
  readonly marca: MarcaDeVersion;
  readonly adjuntos: AdjuntosDelFormulario;
}

/** Lo que se iba a guardar cuando se vio que se parecía a un pago pendiente. */
interface PorConfirmar {
  readonly valores: FormularioMovimiento;
  readonly vez: Vez;
}

/** Con qué se empieza que se pueda decir con una frase. */
const SE_DICE = new Set<CualFormulario['como']>([null, 'gasto', 'ingreso']);

export function FormularioDeMovimiento({
  cual,
  registro,
  aMedias,
  marca,
  adjuntos,
}: PropsFormularioDeMovimiento) {
  const { t, i18n } = useTranslation();
  const { espaciado } = useTema();
  const { finanzas, libro, hoy, volver } = useEnFinanzas();
  const esNuevo = registro === undefined;
  const { origenId, seccion, encima, retirarTodos } = adjuntos;
  const [partida] = useState((): FormularioMovimiento => ({
    ...(registro === undefined
      ? formularioNuevo(cual, finanzas, libro, hoy)
      : formularioDe(registro)),
    id: origenId,
  }));
  const formulario = useFormulario<FormularioMovimiento>({
    partida,
    esNuevo,
    aMedias,
    // Un nombre a medio poner, sin escribirlo, no es haber cambiado nada.
    loQueCuenta: (todo) =>
      esNuevo
        ? loEscrito(todo, partida)
        : { ...todo, persona: enPartes(todo.persona), etiquetas: enPartes(todo.etiquetas) },
  });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  const { error, enMarcha, intentar } = useIntento(valores);
  useAnotarQueHayAdjuntos(esNuevo, adjuntos, cambiar);
  const aviso = useAvisoDePago();
  const apuntar = useApuntar({
    id: registro?.id,
    nuevoId: esNuevo && valores.conAdjuntos ? origenId : undefined,
    marca,
  });
  const [porConfirmar, setPorConfirmar] = useState<PorConfirmar | null>(null);

  const poner = (cambio: Partial<FormularioMovimiento>): void =>
    cambiar(alCambiar(valores, cambio, finanzas));

  // ── La frase ───────────────────────────────────────────────────────────
  const { frase } = valores;
  const conFrase = esNuevo && SE_DICE.has(cual.como);
  const dictando = conFrase && frase.trim() !== '';
  const quedaria = useMemo(
    (): FormularioMovimiento =>
      dictando
        ? {
            ...valores,
            ...conLoEntendido(
              valores,
              entenderGasto(frase, { idioma: i18n.language, hoy, finanzas }),
              finanzas,
            ),
          }
        : valores,
    [dictando, valores, frase, i18n.language, hoy, finanzas],
  );
  const donde = { libro, hoy, habia: registro };

  // ── Guardar ────────────────────────────────────────────────────────────

  /** `deLaVez`: sin decirlo, se mira si se parece a algo pendiente y se pregunta. */
  const guardar = (quedan: FormularioMovimiento, deLaVez?: Vez | null) =>
    intentar(async () => {
      const que = loQueFalta(quedan, finanzas, donde);
      if (que !== null) noVale(`finanzas.movimientos.falta.${que}`);
      const contenido = {
        ...contenidoDe(
          quedan,
          finanzas,
          quedan.interesSuyo ? (quedan.interes ?? 0) : interesPropuesto(quedan, finanzas, libro),
        ),
        ...(registro === undefined ? {} : { espacio: registro.espacio }),
      };
      const cuando = esNuevo && quedan.repite && puedeRepetirse(quedan) ? quedan.cuando : null;
      if (esNuevo && cuando === null && deLaVez === undefined) {
        const parecida = vezCercana(contenido, finanzas, libro, hoy);
        if (parecida !== null) {
          Keyboard.dismiss();
          setPorConfirmar({ valores: quedan, vez: parecida });
          return;
        }
      }
      await apuntar({ contenido, cuando, vez: deLaVez ?? null });
      await descartar();
      await aviso.trasGuardar(cuando);
      volver();
    }, 'errores.guardar').then((bien) => {
      // La hoja taparía lo que ha fallado.
      if (!bien) setPorConfirmar(null);
    });

  const titulo = esNuevo
    ? t(`finanzas.movimientos.nuevos.${valores.tipo}`)
    : t('finanzas.movimientos.escribir.cambiar');

  return (
    <PantallaBase
      titulo={titulo}
      forma="formulario"
      alVolver={volver}
      sinGuardar={sinGuardar}
      alDescartar={() => {
        void descartar();
        if (esNuevo) void retirarTodos();
      }}
      fallo={error}
      {...(dictando
        ? {}
        : {
            guardar: {
              etiqueta: t('comun.guardar'),
              alPulsar: () => void guardar(valores),
              cargando: enMarcha,
            },
          })}
      encima={encima}
      pie={
        porConfirmar === null ? undefined : (
          <PreguntaDeVez
            vez={porConfirmar.vez}
            guardando={enMarcha}
            alSerlo={() => void guardar(porConfirmar.valores, porConfirmar.vez)}
            alNoSerlo={() => void guardar(porConfirmar.valores, null)}
            alCerrar={() => setPorConfirmar(null)}
          />
        )
      }
    >
      <Desplazable separacion="ml">
        <AvisoDeBorrador formulario={formulario} />
        {conFrase ? (
          <FraseRapida
            frase={frase}
            alEscribir={(escrita) => cambiar({ frase: escrita })}
            quedaria={quedaria}
            falta={dictando ? loQueFalta(quedaria, finanzas, donde) : null}
            guardando={enMarcha}
            alConfirmar={() => {
              Keyboard.dismiss();
              void guardar(quedaria);
            }}
            alCompletar={(categoria: string | null = quedaria.categoria) => {
              Keyboard.dismiss();
              cambiar({ ...quedaria, categoria, frase: '' });
            }}
          />
        ) : null}
        {dictando ? null : (
          <View style={{ gap: espaciado.ml }}>
            <ElMovimiento valores={valores} alCambiar={poner} />
            <MasDetalles
              valores={valores}
              alCambiar={poner}
              recibo={seccion}
              aviso={aviso}
              esNuevo={esNuevo}
            />
            <NotaPrivada texto={t('finanzas.movimientos.escribir.privado')} />
          </View>
        )}
      </Desplazable>
    </PantallaBase>
  );
}

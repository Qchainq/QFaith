// Escribir o editar una entrada del diario, en una hoja en blanco.
//
// El texto vive en el estado del componente hasta que se guarda; fuera de ahí
// solo existe cifrado, también el borrador. Nada de lo que se escribe aquí pasa
// por un log, por analítica ni por el título de una pantalla (invariante 2).
import { useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, Keyboard, View, type ScrollView } from 'react-native';

import {
  useAnotarQueHayAdjuntos,
  type AdjuntosDelFormulario,
} from '@modules/archivos/hooks/useAdjuntosDelFormulario';
import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { Boton } from '@shared/components/Boton';
import { Calendario } from '@shared/components/Calendario';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Desplazable } from '@shared/components/Desplazable';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { Icono } from '@shared/components/Icono';
import { Interruptor } from '@shared/components/Interruptor';
import { Opciones } from '@shared/components/Opciones';
import { PantallaBase } from '@shared/components/PantallaBase';
import { Pulsable } from '@shared/components/Pulsable';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import { useIntento } from '@shared/errores/fallos';
import { EL_PRIMER_DIA } from '@shared/i18n/calendario';
import { fechaBreve } from '@shared/i18n/fechas';
import { useFechaLegible } from '@shared/i18n/useFechaLegible';
import type { SermonEnlazado } from '@shared/services/contenido/sermonEnlazado';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

import { BarraDeEscritura } from '../components/BarraDeEscritura';
import { PonerEtiqueta } from '../components/PonerEtiqueta';
import {
  fechaDeHoy,
  TIPOS_ENTRADA,
  type BorradorEntrada,
  type EntradaDiario,
  type FormularioEntrada,
} from '../models/entradaDiario';
import { claveDeEtiqueta } from '../models/etiquetas';

export interface PropsPantallaEntradaDiario {
  /** Ausente al crear una entrada nueva. */
  readonly entrada?: EntradaDiario;
  /** De qué día es una nueva, mientras no se diga otro. Si no, de hoy. */
  readonly dia?: string | undefined;
  /** Dónde queda a salvo lo que se escribe mientras no se guarda. */
  readonly aMedias?: AMedias<FormularioEntrada>;
  /** Sus fotos y archivos, que se guardan aparte. */
  readonly adjuntos?: AdjuntosDelFormulario;
  readonly alGuardar: (borrador: BorradorEntrada) => Promise<void>;
  readonly alCancelar: () => void;
  readonly alEliminar?: (id: string) => Promise<void>;
  /** De qué sermón habla: cómo se elige, y cómo se ve el que se ha elegido. */
  readonly sermon?: {
    readonly elegir: (alElegir: (valor: SermonEnlazado) => void) => ReactNode;
    readonly puesto: (valor: SermonEnlazado, alQuitar: () => void) => ReactNode;
  };
}

/** Lo que se abre encima de la barra. */
type Panel = 'tipo' | 'etiqueta' | 'arca';

/** En el borrador van en una línea, separadas por comas. */
const separarEtiquetas = (texto: string): string[] =>
  texto
    .split(',')
    .map((etiqueta) => etiqueta.trim())
    .filter((etiqueta) => etiqueta.length > 0);

export function PantallaEntradaDiario({
  entrada,
  dia,
  aMedias,
  adjuntos,
  alGuardar,
  alCancelar,
  alEliminar,
  sermon: elSermon,
}: PropsPantallaEntradaDiario) {
  const { t, i18n } = useTranslation();
  const { colores, espaciado } = useTema();
  const legible = useFechaLegible();

  const esNueva = entrada === undefined;
  const id = entrada?.id ?? adjuntos?.origenId ?? '';

  const formulario = useFormulario<FormularioEntrada>({
    partida: {
      id,
      conAdjuntos: false,
      titulo: entrada?.titulo ?? '',
      cuerpo: entrada?.cuerpo ?? '',
      etiquetas: (entrada?.etiquetas ?? []).join(', '),
      tipo: entrada?.tipo ?? 'general',
      fecha: entrada?.fecha ?? dia ?? fechaDeHoy(),
      enArca: entrada?.protegidaConArca ?? false,
      sermon: entrada?.sermon ?? null,
    },
    esNuevo: esNueva,
    aMedias,
  });
  const { valores, cambiar, sinGuardar, descartar } = formulario;
  const { titulo, cuerpo, tipo, fecha, enArca, sermon } = valores;
  const etiquetas = separarEtiquetas(valores.etiquetas);
  const { error, enMarcha, intentar } = useIntento();
  useAnotarQueHayAdjuntos(esNueva, adjuntos, cambiar);

  const hoja = useRef<ScrollView>(null);
  const [eligiendoDia, setEligiendoDia] = useState(false);
  const [eligiendoSermon, setEligiendoSermon] = useState(false);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [porPoner, setPorPoner] = useState('');

  const alternar = (cual: Panel): void => {
    // Lo que se elige con el dedo no cabe con el teclado abierto.
    if (cual !== 'etiqueta') Keyboard.dismiss();
    setPanel(panel === cual ? null : cual);
  };
  const ponerDia = (elegido: string): void => {
    cambiar({ fecha: elegido });
    setEligiendoDia(false);
    // El calendario desaparece: sin esto no se sabría si ha valido.
    AccessibilityInfo.announceForAccessibility(legible(elegido));
  };
  /** Las que ya hay y las que se escriban, sin repetir ninguna. */
  const conEstas = (escritas: string): string[] => {
    const claves = new Set(etiquetas.map(claveDeEtiqueta));
    const nuevas = separarEtiquetas(escritas).filter((una) => {
      const clave = claveDeEtiqueta(una);
      return !claves.has(clave) && claves.add(clave);
    });
    return [...etiquetas, ...nuevas];
  };
  const poner = (escritas: string): void => {
    cambiar({ etiquetas: conEstas(escritas).join(', ') });
    setPorPoner('');
  };

  const guardar = () =>
    intentar(async () => {
      Keyboard.dismiss();
      await alGuardar({
        ...(id === '' ? {} : { id }),
        titulo,
        cuerpo,
        // También la que se ha dejado escrita sin decir que ya está.
        etiquetas: conEstas(porPoner),
        tipo,
        fecha,
        esFavorita: entrada?.esFavorita ?? false,
        protegidaConArca: enArca,
        sermon,
      });
      await descartar();
    }, 'errores.guardar');

  const paneles: Record<Panel, ReactNode> = {
    tipo: (
      <Opciones
        titulo={t('diario.campoTipo')}
        opciones={TIPOS_ENTRADA.map((valor) => ({
          valor,
          etiqueta: t(`diario.tipos.${valor}`),
        }))}
        valor={tipo}
        alElegir={(elegido) => {
          cambiar({ tipo: elegido });
          setPanel(null);
        }}
      />
    ),
    etiqueta: (
      <PonerEtiqueta
        puestas={etiquetas}
        escrita={porPoner}
        alEscribir={(escrita) => {
          // Una coma es que ya está.
          if (escrita.includes(',')) poner(escrita);
          else setPorPoner(escrita);
        }}
        alPoner={poner}
      />
    ),
    arca: (
      <Interruptor
        icono="privacidad"
        etiqueta={t('arca.guardar')}
        detalle={t('arca.guardarDetalle')}
        valor={enArca}
        alCambiar={(valor) => cambiar({ enArca: valor })}
      />
    ),
  };

  return (
    <PantallaBase
      titulo={esNueva ? t('diario.nueva') : t('diario.editar')}
      forma="formulario"
      enHoja
      alVolver={alCancelar}
      sinGuardar={sinGuardar || porPoner.trim() !== ''}
      alDescartar={() => {
        void descartar();
        if (esNueva) void adjuntos?.retirarTodos();
      }}
      fallo={error}
      guardar={{
        etiqueta: t('diario.guardar'),
        alPulsar: () => void guardar(),
        cargando: enMarcha,
      }}
      enMedio={
        <Pulsable
          onPress={() => {
            Keyboard.dismiss();
            setEligiendoDia(!eligiendoDia);
            hoja.current?.scrollTo({ y: 0, animated: false });
          }}
          accessibilityLabel={`${t('diario.campoFecha')}: ${legible(fecha)}`}
          accessibilityState={{ expanded: eligiendoDia }}
          estiloInterior={{
            minHeight: AREA_TACTIL_MINIMA,
            flexDirection: 'row',
            alignItems: 'center',
            gap: espaciado.xs + 2,
          }}
        >
          <Texto nivel="etiqueta" style={{ flexShrink: 1 }}>
            {fechaBreve(fecha, i18n.language, fechaDeHoy())}
          </Texto>
          <Icono
            nombre={eligiendoDia ? 'plegar' : 'desplegar'}
            color={colores.textoSecundario}
            tamano={16}
          />
        </Pulsable>
      }
      encima={
        // Lo de los adjuntos primero: puede ser una grabación, que no se tapa con nada.
        adjuntos?.encima ??
        (eligiendoSermon && elSermon !== undefined
          ? {
              titulo: t('sermones.enlace.enlazar'),
              alCerrar: () => setEligiendoSermon(false),
              contenido: elSermon.elegir((elegido) => {
                cambiar({ sermon: elegido });
                setEligiendoSermon(false);
              }),
            }
          : null)
      }
      pie={
        <>
          {panel === null ? null : <Superficie relleno="md">{paneles[panel]}</Superficie>}
          <Fichas enLinea>
            <Ficha
              etiqueta={t(`diario.tipos.${tipo}`)}
              nombre={`${t('diario.campoTipo')}: ${t(`diario.tipos.${tipo}`)}`}
              tinte="azul"
              despliega
              alPulsar={() => alternar('tipo')}
            />
            {etiquetas.map((nombre) => (
              <Ficha
                key={nombre}
                etiqueta={nombre}
                nombre={t('diario.quitarEtiqueta', { nombre })}
                tinte="oliva"
                conAspa
                alPulsar={() =>
                  cambiar({ etiquetas: etiquetas.filter((otra) => otra !== nombre).join(', ') })
                }
              />
            ))}
            <Ficha
              icono="anadir"
              etiqueta={t('diario.etiqueta')}
              nombre={t('diario.nuevaEtiqueta')}
              suelta
              alPulsar={() => alternar('etiqueta')}
            />
          </Fichas>
          <BarraDeEscritura
            adjuntos={adjuntos}
            alEnlazarSermon={
              elSermon === undefined || sermon !== null
                ? undefined
                : () => {
                    Keyboard.dismiss();
                    setEligiendoSermon(true);
                  }
            }
            enArca={enArca}
            arcaAbierta={panel === 'arca'}
            alVerArca={() => alternar('arca')}
          />
        </>
      }
    >
      <Desplazable ref={hoja}>
        {eligiendoDia ? (
          <Calendario
            elegidos={[fecha]}
            empezarEn={fecha}
            hoy={fechaDeHoy()}
            desde={EL_PRIMER_DIA}
            hasta={fechaDeHoy()}
            alElegir={ponerDia}
          />
        ) : null}
        <AvisoDeBorrador formulario={formulario} />
        <View style={{ gap: espaciado.sm + espaciado.xs }}>
          <CampoTexto
            etiqueta={t('diario.campoTitulo')}
            placeholder={t('diario.campoTitulo')}
            enLaHoja="titulo"
            value={titulo}
            onChangeText={(escrito) => cambiar({ titulo: escrito })}
            autoCapitalize="sentences"
            // Dos líneas para leerlo entero. «Intro» no lo parte: cierra el teclado.
            multiline
            numberOfLines={1}
            submitBehavior="blurAndSubmit"
          />
          <CampoTexto
            etiqueta={t('diario.campoCuerpo')}
            placeholder={t('diario.campoCuerpo')}
            enLaHoja="texto"
            value={cuerpo}
            onChangeText={(escrito) => cambiar({ cuerpo: escrito })}
            multiline
            numberOfLines={6}
            autoCapitalize="sentences"
          />
        </View>
        {sermon === null ? null : elSermon?.puesto(sermon, () => cambiar({ sermon: null }))}
        {adjuntos?.enLaHoja}
        {entrada === undefined || alEliminar === undefined ? null : (
          <Boton
            variante="texto"
            destructivo
            etiqueta={t('diario.eliminar')}
            onPress={() =>
              void intentar(async () => {
                await alEliminar(entrada.id);
                await descartar();
              }, 'errores.eliminar')
            }
          />
        )}
      </Desplazable>
    </PantallaBase>
  );
}

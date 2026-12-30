// Un bloque del bosquejo: plegado, para ver el conjunto; abierto, para escribir en él.
//
// Se recuerda como está (`memo`): con treinta bloques delante, escribir en uno no puede
// volver a pintar los demás. Por eso recibe las acciones siempre iguales y los nombres ya
// escritos.
import { memo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { BotonDeIcono } from '@shared/components/BotonDeIcono';
import { CampoTexto } from '@shared/components/CampoTexto';
import { Emblema } from '@shared/components/Emblema';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { Icono } from '@shared/components/Icono';
import { Pulsable } from '@shared/components/Pulsable';
import { Superficie } from '@shared/components/Superficie';
import { Texto } from '@shared/components/Texto';
import {
  LARGO_DEL_BOSQUEJO,
  LARGO_DEL_TITULO_DE_UN_BLOQUE,
  type Bloque,
} from '@shared/services/contenido/predicacion';
import {
  claveDeReferencia,
  referenciaLegible,
  type Referencia,
} from '@shared/services/contenido/referencia';
import { useTema } from '@shared/theme/ProveedorTema';
import { AREA_TACTIL_MINIMA } from '@shared/theme/tokens';

import { useEstrecho } from '../hooks/useEstrecho';
import { ayudaDelBloque } from '../use-cases/plantillas';
import { ASPECTO_DEL_BLOQUE } from './aspectoDelBloque';
import { useMinutosDe } from './minutosDe';

/** Lo que se cambia de un bloque en una hoja aparte. */
export type HojaDeBloque = 'clase' | 'minutos' | 'pasajes' | 'traer';

/** Siempre las mismas mientras la pantalla esté abierta. */
export interface AccionesDelBloque {
  readonly cambiar: (id: string, cambio: Partial<Omit<Bloque, 'id'>>) => void;
  readonly mover: (id: string, hacia: -1 | 1) => void;
  readonly duplicar: (id: string) => void;
  readonly quitar: (id: string) => void;
  /** Elegir cómo. `cursor`: por dónde se iba escribiendo, si se ha tocado el texto. */
  readonly partir: (id: string, cursor: number | null) => void;
  readonly abrir: (id: string) => void;
  readonly plegar: (id: string) => void;
  readonly pedir: (hoja: HojaDeBloque, id: string) => void;
  readonly guardarConLasMias: (id: string) => void;
  readonly leer?: ((pasaje: Referencia) => void) | undefined;
}

export interface PropsTarjetaDeBloque {
  readonly bloque: Bloque;
  /** «Punto 2». */
  readonly parte: string;
  /** «Punto 2, Las guía»: lo que dicen sus botones. */
  readonly entero: string;
  readonly abierto: boolean;
  /** Se están ordenando: plegado, y con sus dos flechas. */
  readonly ordenando: boolean;
  readonly esElPrimero: boolean;
  readonly esElUltimo: boolean;
  /** Acaba de ponerse: se empieza a escribir en él. */
  readonly reciente: boolean;
  /** Es una ilustración, y está entre las apuntadas. */
  readonly conLasMias: boolean;
  readonly acciones: AccionesDelBloque;
}

export const TarjetaDeBloque = memo(function TarjetaDeBloque(props: PropsTarjetaDeBloque) {
  return props.abierto && !props.ordenando ? <Abierto {...props} /> : <Plegado {...props} />;
});

/** Con esto basta para reconocerlo: el resto no cabe, y cortarlo entero cuesta. */
const PARA_RECONOCERLO = 160;

function Plegado({
  bloque,
  parte,
  entero,
  ordenando,
  esElPrimero,
  esElUltimo,
  acciones,
}: PropsTarjetaDeBloque) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  const { id, clase, titulo, texto } = bloque;
  const { icono, tinte } = ASPECTO_DEL_BLOQUE[clase];
  const suTitulo = titulo.trim();
  const loEscrito = texto.trim().slice(0, PARA_RECONOCERLO).replace(/\s+/g, ' ');
  const minutos = useMinutosDe()(bloque);
  const estrecho = useEstrecho();
  const cuerpo = (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: espaciado.sm + espaciado.xs,
        minHeight: AREA_TACTIL_MINIMA,
      }}
    >
      {estrecho ? null : <Emblema icono={icono} tinte={tinte} tamano="pequeno" />}
      <View style={{ flex: 1 }}>
        <Texto nivel="nota" tono="secundario" numberOfLines={estrecho ? 2 : 1}>
          {[parte, minutos].filter((uno) => uno !== '').join(' · ')}
        </Texto>
        {suTitulo === '' ? null : (
          <Texto nivel="boton" numberOfLines={ordenando && !estrecho ? 1 : 2}>
            {suTitulo}
          </Texto>
        )}
        {ordenando && suTitulo !== '' ? null : loEscrito !== '' ? (
          <Texto
            nivel="nota"
            tono={suTitulo === '' ? 'principal' : 'secundario'}
            numberOfLines={ordenando || suTitulo !== '' ? 1 : 2}
          >
            {loEscrito}
          </Texto>
        ) : suTitulo === '' ? (
          <Texto nivel="nota" tono="tenue" numberOfLines={ordenando ? 1 : 2}>
            {ayudaDelBloque(t, bloque)}
          </Texto>
        ) : null}
      </View>
      {ordenando ? (
        <View style={{ flexDirection: 'row', gap: espaciado.xs }}>
          <BotonDeIcono
            destacado
            icono="subir"
            etiqueta={t('predicaciones.porBloques.subir', { bloque: entero })}
            inactivo={esElPrimero}
            alPulsar={() => acciones.mover(id, -1)}
          />
          <BotonDeIcono
            destacado
            icono="bajar"
            etiqueta={t('predicaciones.porBloques.bajar', { bloque: entero })}
            inactivo={esElUltimo}
            alPulsar={() => acciones.mover(id, 1)}
          />
        </View>
      ) : (
        <Icono nombre="desplegar" color={colores.textoTenue} tamano={20} />
      )}
    </View>
  );
  return ordenando ? (
    <Superficie relleno="sm" estilo={{ paddingLeft: espaciado.md }}>
      {cuerpo}
    </Superficie>
  ) : (
    <Pulsable
      onPress={() => acciones.abrir(id)}
      accessibilityLabel={t('predicaciones.porBloques.abrir', { bloque: entero })}
      accessibilityState={{ expanded: false }}
      {...(minutos === '' ? {} : { accessibilityValue: { text: minutos } })}
    >
      <Superficie relleno="md">{cuerpo}</Superficie>
    </Pulsable>
  );
}

function Abierto({
  bloque,
  parte,
  entero,
  esElPrimero,
  esElUltimo,
  reciente,
  conLasMias,
  acciones,
}: PropsTarjetaDeBloque) {
  const { t } = useTranslation();
  const { colores, espaciado } = useTema();
  const { id, clase, titulo, texto, pasajes } = bloque;
  const { icono, tinte } = ASPECTO_DEL_BLOQUE[clase];
  const minutos = useMinutosDe()(bloque);
  const estrecho = useEstrecho();
  const conHistoria = titulo.trim() !== '' || texto.trim() !== '';
  // Al tocar las tijeras se suelta el campo: hay que haberlo apuntado antes.
  const cursor = useRef<number | null>(null);
  return (
    <Superficie relleno="md" separacion="md">
      <Pulsable
        onPress={() => acciones.plegar(id)}
        accessibilityLabel={t('predicaciones.porBloques.plegar', { bloque: entero })}
        accessibilityState={{ expanded: true }}
        accessibilityHint={ayudaDelBloque(t, bloque)}
        estiloInterior={{
          minHeight: AREA_TACTIL_MINIMA,
          flexDirection: 'row',
          alignItems: 'center',
          gap: espaciado.sm + espaciado.xs,
        }}
      >
        {estrecho ? null : <Emblema icono={icono} tinte={tinte} tamano="pequeno" />}
        <View style={{ flex: 1 }}>
          <Texto nivel="boton">{parte}</Texto>
          {/* Se queda mientras se escribe: es cuando más ayuda. */}
          <Texto nivel="nota" tono="secundario">
            {ayudaDelBloque(t, bloque)}
          </Texto>
        </View>
        <Icono nombre="plegar" color={colores.textoTenue} tamano={20} />
      </Pulsable>

      <View style={{ gap: espaciado.sm }}>
        <CampoTexto
          enLaHoja="parte"
          etiqueta={t('predicaciones.porBloques.tituloDe', { parte })}
          placeholder={t('predicaciones.porBloques.titulo')}
          value={titulo}
          onChangeText={(escrito) => acciones.cambiar(id, { titulo: escrito.replace(/\n/g, ' ') })}
          maxLength={LARGO_DEL_TITULO_DE_UN_BLOQUE}
          autoCapitalize="sentences"
          // Uno largo baja de renglón en vez de esconderse por la izquierda.
          multiline
          lineas={1}
          submitBehavior="blurAndSubmit"
        />
        <CampoTexto
          enLaHoja="detalle"
          etiqueta={t('predicaciones.porBloques.textoDe', { parte })}
          placeholder={t('predicaciones.porBloques.texto')}
          value={texto}
          onChangeText={(escrito) => acciones.cambiar(id, { texto: escrito })}
          onSelectionChange={({ nativeEvent }) => {
            cursor.current = nativeEvent.selection.start;
          }}
          maxLength={LARGO_DEL_BOSQUEJO}
          autoCapitalize="sentences"
          autoFocus={reciente}
          multiline
          lineas={3}
        />
      </View>

      <Fichas>
        {pasajes.map((pasaje) => {
          const legible = referenciaLegible(t, pasaje);
          return (
            <Ficha
              key={claveDeReferencia(pasaje)}
              tinte="azul"
              icono="biblia"
              etiqueta={legible}
              accion
              alPulsar={() =>
                acciones.leer === undefined ? acciones.pedir('pasajes', id) : acciones.leer(pasaje)
              }
            />
          );
        })}
        <Ficha
          accion
          icono={pasajes.length === 0 ? 'biblia' : 'editar'}
          etiqueta={t(pasajes.length === 0 ? 'biblia.enlazar.pasaje' : 'biblia.enlazar.titulo')}
          nombre={t('predicaciones.porBloques.pasajesDe', { bloque: entero })}
          alPulsar={() => acciones.pedir('pasajes', id)}
        />
        <Ficha
          accion
          icono="historial"
          etiqueta={minutos === '' ? t('predicaciones.porBloques.minutos') : minutos}
          nombre={[t('predicaciones.porBloques.minutosDe', { bloque: entero }), minutos]
            .filter((uno) => uno !== '')
            .join('. ')}
          alPulsar={() => acciones.pedir('minutos', id)}
        />
        {clase !== 'ilustracion' || conLasMias ? null : conHistoria ? (
          <Ficha
            accion
            icono="guardado"
            etiqueta={t('predicaciones.porBloques.guardarConLasMias')}
            alPulsar={() => acciones.guardarConLasMias(id)}
          />
        ) : (
          <Ficha
            tinte="arcilla"
            icono="foto"
            accion
            etiqueta={t('predicaciones.porBloques.traerUnaMia')}
            alPulsar={() => acciones.pedir('traer', id)}
          />
        )}
      </Fichas>
      {clase === 'ilustracion' && conLasMias ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaciado.xs + 2 }}>
          <Icono nombre="hecho" color={colores.exito} tamano={15} />
          <Texto nivel="nota" tono="exito" style={{ flexShrink: 1 }}>
            {t('predicaciones.porBloques.yaEstaConLasMias')}
          </Texto>
        </View>
      ) : null}

      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          // Los dibujos quedan alineados con lo escrito, no con sus bordes invisibles.
          marginHorizontal: -espaciado.sm,
          marginBottom: -espaciado.sm,
          paddingTop: espaciado.xs,
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: colores.separador,
        }}
      >
        <View style={{ flexDirection: 'row' }}>
          <BotonDeIcono
            icono="subir"
            etiqueta={t('predicaciones.porBloques.subir', { bloque: entero })}
            inactivo={esElPrimero}
            alPulsar={() => acciones.mover(id, -1)}
          />
          <BotonDeIcono
            icono="bajar"
            etiqueta={t('predicaciones.porBloques.bajar', { bloque: entero })}
            inactivo={esElUltimo}
            alPulsar={() => acciones.mover(id, 1)}
          />
        </View>
        <View style={{ flexDirection: 'row' }}>
          <BotonDeIcono
            icono="partir"
            etiqueta={t('predicaciones.porBloques.partir.accion', { bloque: entero })}
            inactivo={texto.trim() === ''}
            alPulsar={() => acciones.partir(id, cursor.current)}
          />
          <BotonDeIcono
            icono="etiqueta"
            etiqueta={t('predicaciones.porBloques.cambiarQueEs', { bloque: entero })}
            alPulsar={() => acciones.pedir('clase', id)}
          />
          <BotonDeIcono
            icono="copiar"
            etiqueta={t('predicaciones.porBloques.duplicar', { bloque: entero })}
            alPulsar={() => acciones.duplicar(id)}
          />
          <BotonDeIcono
            icono="papelera"
            etiqueta={t('predicaciones.porBloques.quitar', { bloque: entero })}
            alPulsar={() => acciones.quitar(id)}
          />
        </View>
      </View>
    </Superficie>
  );
}

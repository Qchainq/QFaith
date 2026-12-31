// Reflexionar sobre un pasaje: qué me enseña, qué puedo aprender y cómo lo aplico hoy.
//
// Ninguna hace falta: con contestar una ya hay una reflexión. Lo que se escribe solo existe aquí
// y en su copia cifrada hasta que se guarda en el diario (invariante 2).
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useAyudaAntes } from '@modules/acompanamiento/components/AyudaAntes';
import type { Pasaje } from '@modules/biblia/hooks/usePasaje';
import { AvisoDeBorrador } from '@modules/borradores/components/AvisoDeBorrador';
import { useConIdentificador } from '@modules/borradores/hooks/useConIdentificador';
import { useFormulario } from '@modules/borradores/hooks/useFormulario';
import type { AMedias } from '@modules/borradores/models/borrador';
import { Boton } from '@shared/components/Boton';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

import { ElPasaje } from '../components/ElPasaje';
import { HojaDeReflexion, type PasoDelRecorrido } from '../components/HojaDeReflexion';
import { Pregunta } from '../components/Pregunta';
import { useGuardarYSalir } from '../hooks/useGuardarYSalir';
import {
  LA_DE_HOY,
  loEscritoEn,
  PREGUNTAS,
  type FormularioDePasaje,
  type Pregunta as QuePregunta,
} from '../models/reflexion';

export interface PropsPantallaReflexionDePasaje {
  /** Con el que se guardará. */
  readonly id: string;
  readonly clave: string;
  readonly cita: string;
  readonly pasaje: Pick<Pasaje, 'texto' | 'atribucion'> | null | undefined;
  /** Con poco tiempo, una pregunta sola. Las otras se pueden pedir. */
  readonly soloUna: boolean;
  readonly paso: PasoDelRecorrido | undefined;
  readonly aMedias: AMedias<FormularioDePasaje>;
  /** Devuelve el identificador de la entrada del diario. */
  readonly alGuardar: (valores: FormularioDePasaje) => Promise<string>;
  readonly alTerminar: (entradaId: string | null) => void;
  readonly alVolver: (() => void) | undefined;
}

const seContesto = (valores: FormularioDePasaje, pregunta: QuePregunta): boolean =>
  valores[pregunta].trim() !== '';

export function PantallaReflexionDePasaje({
  id,
  clave,
  cita,
  pasaje,
  soloUna,
  paso,
  aMedias,
  alGuardar,
  alTerminar,
  alVolver,
}: PropsPantallaReflexionDePasaje) {
  const { t } = useTranslation();
  const { espaciado } = useTema();
  const conSuId = useConIdentificador({ registroId: id, clave, aMedias });
  const formulario = useFormulario<FormularioDePasaje>({
    partida: { id, ensena: '', aprende: '', aplica: '' },
    esNuevo: true,
    loQueCuenta: loEscritoEn,
    aMedias: conSuId.aMedias,
  });
  const { valores, cambiar, sinGuardar, descartar, dejarComoEstaba } = formulario;
  const { error, enMarcha, guardar } = useGuardarYSalir(formulario, alGuardar, alTerminar);
  // Lo que ya se había contestado se ve siempre, aunque hoy solo se pregunte una.
  const [todas, setTodas] = useState(
    () => !soloUna || PREGUNTAS.some((una) => una !== LA_DE_HOY && seContesto(valores, una)),
  );
  const escrito = loEscritoEn(valores);
  const ayuda = useAyudaAntes(escrito.join('\n'), t('comun.guardar'));
  // La ayuda sale donde se está escribiendo, y no debajo de todo.
  const [enCual, setEnCual] = useState<QuePregunta>(LA_DE_HOY);

  return (
    <HojaDeReflexion
      titulo={t('reflexion.pasaje.pantalla')}
      paso={paso}
      alVolver={alVolver}
      alSeguir={() => {
        dejarComoEstaba();
        alTerminar(null);
      }}
      escribir={{
        hayAlgo: escrito.length > 0,
        sinGuardar,
        enMarcha,
        fallo: error,
        alDescartar: () => void descartar(),
        alGuardar: guardar,
        seCorrige: false,
        hoja: ayuda.hoja,
      }}
    >
      <AvisoDeBorrador formulario={formulario} />
      <ElPasaje cita={cita} pasaje={pasaje} />
      <View style={{ gap: espaciado.md }}>
        {todas ? (
          <Texto nivel="nota" tono="secundario">
            {t('reflexion.pasaje.opcionales')}
          </Texto>
        ) : null}
        {PREGUNTAS.filter((una) => todas || una === LA_DE_HOY).map((una) => (
          <View key={una} style={{ gap: espaciado.md }}>
            <Pregunta
              pregunta={t(`reflexion.pasaje.preguntas.${una}`)}
              pista={t(`reflexion.pasaje.pistas.${una}`)}
              valor={valores[una]}
              lineas={todas ? 2 : 4}
              alEscribir={(texto) => {
                setEnCual(una);
                cambiar({ [una]: texto });
              }}
            />
            {una === enCual ? ayuda.tarjeta : null}
          </View>
        ))}
        {todas ? null : (
          <Boton
            variante="texto"
            etiqueta={t('reflexion.pasaje.lasOtras')}
            onPress={() => setTodas(true)}
          />
        )}
      </View>
    </HojaDeReflexion>
  );
}

// Acompañar bien: lo que ayuda, lo que no toca y qué hacer cuando algo es grave.
//
// Los textos los aprueba quien lleva el proyecto; los de cuando es grave, con más motivo: no se
// cambian de paso. No hay teléfonos escritos: el de otro país haría perder tiempo.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { HojaHablarAhora, TarjetaHablarAhora } from '@modules/ayuda/components/HablarAhora';
import { Aviso } from '@shared/components/Aviso';
import type { Encima } from '@shared/components/CapaEncima';
import { Desplazable, Tramo } from '@shared/components/Desplazable';
import { FilaDesplegable } from '@shared/components/FilaDesplegable';
import { GrupoFilas } from '@shared/components/GrupoFilas';
import type { NombreIcono } from '@shared/components/Icono';
import { Seccion } from '@shared/components/Seccion';
import { Texto } from '@shared/components/Texto';
import { useTema } from '@shared/theme/ProveedorTema';

interface Apartado {
  readonly id: string;
  readonly icono: NombreIcono;
  readonly puntos: readonly string[];
}

/** En el orden en que se leen; dentro de lo grave, en el que hay que hacerlo. */
export const GUIA = [
  {
    grupo: 'diaADia',
    apartados: [
      { id: 'noEsDirigir', icono: 'persona', puntos: ['suVida', 'opinion', 'decirNo'] },
      { id: 'escuchar', icono: 'conversacion', puntos: ['espera', 'conTusPalabras', 'gracias'] },
      {
        id: 'loQueCuenta',
        icono: 'privacidad',
        puntos: ['esSuyo', 'elLimite', 'noPrometas', 'escribePoco'],
      },
      { id: 'limites', icono: 'ocaso', puntos: ['cuando', 'noEresLaUnica', 'descansa'] },
      { id: 'donde', icono: 'lugar', puntos: ['aLaVista', 'queSeSepa', 'menores', 'normas'] },
      { id: 'noTeToca', icono: 'ayuda', puntos: ['salud', 'legal', 'dinero', 'derivar'] },
    ],
  },
  {
    grupo: 'grave',
    apartados: [
      {
        id: 'abuso',
        icono: 'seguridad',
        puntos: [
          'escucha',
          'avisa',
          'conElla',
          'noAvises',
          'noInvestigues',
          'noLosJuntes',
          'noLePidas',
        ],
      },
      {
        id: 'suicidio',
        icono: 'oracion',
        puntos: ['enSerio', 'pregunta', 'noSolo', 'alejar', 'profesional', 'noSecreto'],
      },
      {
        id: 'autoridad',
        icono: 'iglesia',
        puntos: ['igual', 'fuera', 'noAvises', 'silencio', 'deLosTuyos', 'aTi'],
      },
    ],
  },
  {
    grupo: 'tuCuidado',
    apartados: [
      {
        id: 'senales',
        icono: 'ver',
        puntos: ['control', 'dependencia', 'ocultas', 'atraccion', 'queHacer'],
      },
    ],
  },
] as const satisfies readonly { grupo: string; apartados: readonly Apartado[] }[];

/** `alHablar` abre la hoja de la Ayuda, que va en el pie de quien la enseñe. */
export function Guia({ alHablar }: { readonly alHablar: () => void }) {
  const { t } = useTranslation();
  return (
    <Desplazable separacion="lg">
      <Aviso
        tinte="error"
        icono="llamar"
        titulo={t('acompanamiento.guia.peligro.titulo')}
        texto={t('acompanamiento.guia.peligro.texto')}
      />
      {GUIA.map(({ grupo, apartados }) => (
        <Tramo key={grupo}>
          <Seccion titulo={t(`acompanamiento.guia.grupos.${grupo}`)}>
            <GrupoFilas>
              {apartados.map(({ id, icono, puntos }) => (
                <UnApartado key={id} id={id} icono={icono} puntos={puntos} />
              ))}
            </GrupoFilas>
          </Seccion>
        </Tramo>
      ))}
      {/* También para quien acompaña: a lo mejor es quien lo está pasando mal. */}
      <TarjetaHablarAhora alPulsar={alHablar} />
      <Texto nivel="nota" tono="secundario" style={{ textAlign: 'center' }}>
        {t('acompanamiento.guia.nota')}
      </Texto>
    </Desplazable>
  );
}

function UnApartado({ id, icono, puntos }: Apartado) {
  const { t } = useTranslation();
  const [abierto, setAbierto] = useState(false);
  const titulo = t(`acompanamiento.guia.apartados.${id}.titulo`);
  return (
    <FilaDesplegable
      icono={icono}
      nombre={titulo}
      valor={titulo}
      abierta={abierto}
      alAlternar={() => setAbierto(!abierto)}
    >
      {puntos.map((punto) => (
        <Punto key={punto} texto={t(`acompanamiento.guia.apartados.${id}.puntos.${punto}`)} />
      ))}
    </FilaDesplegable>
  );
}

function Punto({ texto }: { readonly texto: string }) {
  const { colores, espaciado, radios, tipografia } = useTema();
  const lado = 6;
  return (
    <View style={{ flexDirection: 'row', gap: espaciado.sm + espaciado.xs }}>
      <View
        style={{
          width: lado,
          height: lado,
          marginTop: (tipografia.escala.texto.alturaLinea - lado) / 2,
          borderRadius: radios.completo,
          backgroundColor: colores.tintes.arcilla.vivo,
        }}
      />
      <Texto selectable style={{ flex: 1 }}>
        {texto}
      </Texto>
    </View>
  );
}

function GuiaSuelta() {
  const [hablando, setHablando] = useState(false);
  return (
    <>
      <Guia alHablar={() => setHablando(true)} />
      {hablando ? <HojaHablarAhora alCerrar={() => setHablando(false)} /> : null}
    </>
  );
}

/** La misma, sobre un formulario: lo que se escribía sigue debajo. */
export function useGuiaEncima(): { readonly abrir: () => void; readonly encima: Encima | null } {
  const { t } = useTranslation();
  const [abierta, setAbierta] = useState(false);
  return {
    abrir: () => setAbierta(true),
    encima: abierta
      ? {
          titulo: t('acompanamiento.guia.titulo'),
          contenido: <GuiaSuelta />,
          alCerrar: () => setAbierta(false),
        }
      : null,
  };
}

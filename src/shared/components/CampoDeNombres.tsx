// Varios nombres en un mismo campo: cada uno en su ficha, con un aspa para quitarlo, y al
// final cómo poner otro.
//
// Fuera de aquí van en una línea, separados por comas. Mientras se escribe, lo último de la
// línea es lo que se lleva escrito: así también se guarda, y queda en el borrador, el que
// se deja sin decir que ya está.
import { useState } from 'react';
import { View } from 'react-native';

import { CampoTexto } from '@shared/components/CampoTexto';
import { Ficha, Fichas } from '@shared/components/Ficha';
import { Rotulo } from '@shared/components/Rotulo';
import { useTema } from '@shared/theme/ProveedorTema';

const LARGO = 120;

export const nombresDe = (linea: string): string[] =>
  linea
    .split(',')
    .map((nombre) => nombre.trim())
    .filter((nombre) => nombre !== '');

export interface PropsCampoDeNombres {
  /** De qué son. Todo ya traducido por quien llama. */
  readonly etiqueta: string;
  readonly opcional?: boolean;
  /** «Persona»: va detrás de un «+». */
  readonly anadir: string;
  /** Qué se escribe en el campo que sale al añadir. */
  readonly campo: string;
  readonly quitar: (nombre: string) => string;
  readonly valor: string;
  readonly alCambiar: (valor: string) => void;
}

export function CampoDeNombres({
  etiqueta,
  opcional = false,
  anadir,
  campo,
  quitar,
  valor,
  alCambiar,
}: PropsCampoDeNombres) {
  const { espaciado } = useTema();
  const [escribiendo, setEscribiendo] = useState(false);
  const partes = valor.split(',');
  const escrito = escribiendo ? (partes.at(-1) ?? '').trimStart() : '';
  const puestos = nombresDe((escribiendo ? partes.slice(0, -1) : partes).join(','));

  const componer = (nombres: readonly string[], ultimo?: string): void => {
    // Uno repetido, con otras mayúsculas o no, es la misma persona.
    const vistos = new Set<string>();
    const distintos = nombres.filter((nombre) => {
      const clave = nombre.toLocaleLowerCase();
      return !vistos.has(clave) && vistos.add(clave);
    });
    alCambiar([...distintos, ...(ultimo === undefined ? [] : [ultimo])].join(', '));
  };

  return (
    <View style={{ gap: espaciado.sm }}>
      <Rotulo texto={etiqueta} opcional={opcional} />
      <Fichas>
        {puestos.map((nombre) => (
          <Ficha
            key={nombre}
            etiqueta={nombre}
            nombre={quitar(nombre)}
            conAspa
            alPulsar={() =>
              componer(
                puestos.filter((otro) => otro !== nombre),
                escribiendo ? escrito : undefined,
              )
            }
          />
        ))}
        {escribiendo ? null : (
          <Ficha
            suelta
            icono="anadir"
            etiqueta={anadir}
            nombre={campo}
            alPulsar={() => {
              setEscribiendo(true);
              componer(puestos, '');
            }}
          />
        )}
      </Fichas>
      {escribiendo ? (
        <CampoTexto
          etiqueta={campo}
          enPildora="perfil"
          placeholder={campo}
          value={escrito}
          onChangeText={(texto) => componer(puestos, texto)}
          maxLength={LARGO}
          autoFocus
          autoCapitalize="words"
          returnKeyType="done"
          // Se pueden poner varios seguidos.
          submitBehavior="submit"
          onSubmitEditing={() => {
            if (escrito.trim() !== '') componer([...puestos, escrito.trim()], '');
          }}
          onBlur={() => {
            componer([...puestos, ...nombresDe(escrito)]);
            setEscribiendo(false);
          }}
        />
      ) : null}
    </View>
  );
}

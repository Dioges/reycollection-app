// Campos com máscara dos formulários. O valor guardado fica em texto simples ("8.5", "19.90"), o mesmo que o
// formulário já usava; a máscara só muda o que aparece e o que é aceito ao digitar (regras em gameForm.ts).
import type { Ref } from 'react';
import { INPUT } from './styles';
import { priceDisplay, priceFromInput, ratingDisplay, ratingFromInput } from './gameForm';

interface Props {
  value: string;
  onChange: (value: string) => void;
  inputRef?: Ref<HTMLInputElement>;
}

export function RatingInput({ value, onChange, inputRef }: Props) {
  return (
    <input
      ref={inputRef}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      placeholder="0 a 10"
      value={ratingDisplay(value)}
      onChange={(e) => onChange(ratingFromInput(e.target.value, value))}
      className={INPUT}
    />
  );
}

export function PriceInput({ value, onChange, inputRef }: Props) {
  return (
    <input
      ref={inputRef}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      placeholder="R$ 0,00"
      value={priceDisplay(value)}
      onChange={(e) => onChange(priceFromInput(e.target.value))}
      className={INPUT}
    />
  );
}

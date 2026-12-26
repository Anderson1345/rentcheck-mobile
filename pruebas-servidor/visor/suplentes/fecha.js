import { createElement } from 'react';

export default function Fecha({ value, minimumDate, maximumDate, onChange }) {
  const dia = (d) => d?.toISOString().slice(0, 10);
  return createElement('input', {
    type: 'date',
    'aria-label': 'Calendario',
    defaultValue: dia(value),
    min: dia(minimumDate),
    max: dia(maximumDate),
    onChange: (e) => e.target.value && onChange?.({ type: 'set' }, new Date(`${e.target.value}T12:00:00Z`)),
  });
}
export const DateTimePickerAndroid = { open: () => undefined, dismiss: async () => true };

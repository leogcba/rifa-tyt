import type { Rule } from 'antd/es/form';

export const DNI_LENGTH_MIN = 7;
export const DNI_LENGTH_MAX = 8;

export function normalizeDniInput(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, DNI_LENGTH_MAX);
}

export function isValidDni(dni: string): boolean {
  return /^\d{7,8}$/.test(dni);
}

export const dniFormRules: Rule[] = [
  { required: true, message: 'Ingresá el DNI' },
  {
    validator: async (_rule, value) => {
      const d = normalizeDniInput(String(value ?? ''));
      if (!isValidDni(d)) {
        throw new Error(`El DNI debe tener ${DNI_LENGTH_MIN} u ${DNI_LENGTH_MAX} dígitos`);
      }
    },
  },
];

export const dniInputProps = {
  inputMode: 'numeric' as const,
  maxLength: DNI_LENGTH_MAX,
  placeholder: `${DNI_LENGTH_MIN} u ${DNI_LENGTH_MAX} dígitos`,
  autoComplete: 'off',
};
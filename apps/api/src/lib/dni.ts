export function normalizeDni(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 8);
}

export function validateDni(dni: string): boolean {
  return /^\d{7,8}$/.test(dni);
}
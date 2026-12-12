/** Cliente SQL tag de Neon (tipado laxo para plantillas). */
export type SqlTag = (
  strings: TemplateStringsArray,
  ...values: unknown[]
) => Promise<Record<string, unknown>[]>;
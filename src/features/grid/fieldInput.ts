/** Input rules for Access-style fields stored in SQLite. */
export function fieldInputKind(type: string): 'boolean' | 'date' | 'datetime-local' | 'number' | 'text' {
  const declared = type.toUpperCase().split('(')[0].trim();
  if (['BOOLEAN', 'BOOL'].includes(declared)) return 'boolean';
  if (declared === 'DATE') return 'date';
  if (['DATETIME', 'TIMESTAMP'].includes(declared)) return 'datetime-local';
  if (['INTEGER', 'INT', 'BIGINT', 'SMALLINT', 'TINYINT', 'REAL', 'FLOAT', 'DOUBLE', 'NUMERIC', 'DECIMAL'].includes(declared)) return 'number';
  return 'text';
}

export function isValidNumericDraft(value: string, type: string): boolean {
  const declared = type.toUpperCase().split('(')[0].trim();
  const integer = ['INTEGER', 'INT', 'BIGINT', 'SMALLINT', 'TINYINT'].includes(declared);
  return integer ? /^-?\d*$/.test(value) : /^-?(?:\d+(?:[.,]\d*)?|[.,]\d*)?$/.test(value);
}

export function parseFieldNumber(value: string, type: string): number | null {
  const trimmed = value.trim();
  if (!trimmed || !isValidNumericDraft(trimmed, type)) return null;
  const number = Number(trimmed.replace(',', '.'));
  return Number.isFinite(number) ? number : null;
}

export function dateInputValue(value: string, kind: 'date' | 'datetime-local'): string {
  if (kind === 'date') return value.slice(0, 10);
  return value.replace(' ', 'T').slice(0, 16);
}

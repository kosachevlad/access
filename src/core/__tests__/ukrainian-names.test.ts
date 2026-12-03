import { describe, expect, it } from 'vitest';
import { validateDbName } from '../db/db-name';
import { validateTableName } from '../../features/designer/TableDesigner';
import { validateColumnName } from '../../features/designer/ColumnRow';

describe('Ukrainian database names', () => {
  it('accepts the learner library schema', () => {
    expect(validateDbName('Бібліотека').valid).toBe(true);
    expect(validateTableName('Книги').valid).toBe(true);
    expect(validateColumnName('Автор').valid).toBe(true);
    expect(validateColumnName('Рік_видання').valid).toBe(true);
    expect(validateColumnName('Назва книги').valid).toBe(true);
    expect(validateColumnName('Ім’я автора').valid).toBe(true);
  });

  it('still rejects unsafe names', () => {
    expect(validateDbName('../Бібліотека').valid).toBe(false);
    expect(validateTableName('Книги;DROP').valid).toBe(false);
    expect(validateColumnName('Назва;DROP').valid).toBe(false);
  });
});

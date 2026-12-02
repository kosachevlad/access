import { describe, expect, it, vi } from 'vitest'

describe('Ukrainian interface labels', () => {
  it('uses familiar database terminology', async () => {
    const { t } = await vi.importActual<typeof import('./uk')>('./uk')
    expect(t('Tables')).toBe('Таблиці')
    expect(t('Fields')).toBe('Поля')
    expect(t('Primary Key')).toBe('Первинний ключ')
    expect(t('Query Builder')).toBe('Конструктор запитів')
  })

  it('uses Ukrainian plural forms', async () => {
    const { pluralUk } = await vi.importActual<typeof import('./uk')>('./uk')
    expect(pluralUk(1, 'запис', 'записи', 'записів')).toBe('запис')
    expect(pluralUk(2, 'запис', 'записи', 'записів')).toBe('записи')
    expect(pluralUk(5, 'запис', 'записи', 'записів')).toBe('записів')
    expect(pluralUk(11, 'запис', 'записи', 'записів')).toBe('записів')
    expect(pluralUk(21, 'запис', 'записи', 'записів')).toBe('запис')
  })
})

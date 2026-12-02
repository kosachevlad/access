import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { EditableCell } from '../GridCell';
import { AddRowDialog } from '../AddRowDialog';
import { fieldInputKind, parseFieldNumber } from '../fieldInput';
import type { ColumnInfo } from '../../../types';

const column = (name: string, type: string): ColumnInfo => ({
  cid: 0, name, type, notnull: false, dfltValue: null, pk: 0, generated: null, hidden: false,
});

describe('field-aware record editors', () => {
  it('recognizes Access-like SQLite declarations and rejects partial numbers', () => {
    expect(fieldInputKind('BOOLEAN')).toBe('boolean');
    expect(fieldInputKind('DATE')).toBe('date');
    expect(fieldInputKind('DATETIME')).toBe('datetime-local');
    expect(fieldInputKind('NUMERIC')).toBe('number');
    expect(parseFieldNumber('12abc', 'NUMERIC')).toBeNull();
    expect(parseFieldNumber('12,50', 'NUMERIC')).toBe(12.5);
    expect(parseFieldNumber('1.5', 'INTEGER')).toBeNull();
  });

  it('shows a Yes/No select in an existing boolean cell', () => {
    const onUpdateValue = vi.fn();
    render(<EditableCell value={0} columnType="BOOLEAN"
      editState={{ rowIndex: 0, columnName: 'active', originalValue: 0, currentValue: '0', isDirty: false }}
      isEditing onUpdateValue={onUpdateValue} onCommit={vi.fn().mockResolvedValue(true)} onCancel={vi.fn()} />);
    fireEvent.change(screen.getByTestId('edit-boolean-select'), { target: { value: '1' } });
    expect(onUpdateValue).toHaveBeenCalledWith('1');
  });

  it('keeps legacy invalid boolean values visible until corrected', () => {
    render(<EditableCell value="фів" columnType="BOOLEAN" editState={null} isEditing={false}
      onUpdateValue={vi.fn()} onCommit={vi.fn().mockResolvedValue(true)} onCancel={vi.fn()} />);
    expect(screen.getByText('фів')).toBeInTheDocument();
  });

  it('shows a date picker and ignores letters in a numeric cell', () => {
    const onUpdateValue = vi.fn();
    const props = { isEditing: true, onUpdateValue, onCommit: vi.fn().mockResolvedValue(true), onCancel: vi.fn() };
    const { rerender } = render(<EditableCell {...props} value="2026-12-02" columnType="DATE"
      editState={{ rowIndex: 0, columnName: 'day', originalValue: '2026-12-02', currentValue: '2026-12-02', isDirty: false }} />);
    expect(screen.getByTestId('edit-input')).toHaveAttribute('type', 'date');
    rerender(<EditableCell {...props} value={10} columnType="NUMERIC"
      editState={{ rowIndex: 0, columnName: 'price', originalValue: 10, currentValue: '10', isDirty: false }} />);
    fireEvent.change(screen.getByTestId('edit-input'), { target: { value: '12abc' } });
    expect(onUpdateValue).not.toHaveBeenCalled();
  });

  it('offers Yes/No, date picker, and numeric input when adding a row', () => {
    const columns = [column('active', 'BOOLEAN'), column('day', 'DATE'), column('price', 'NUMERIC')];
    const onSubmit = vi.fn();
    render(<AddRowDialog isOpen requiredColumns={[]} allColumns={columns} onClose={vi.fn()} onSubmit={onSubmit} />);
    expect(screen.getByTestId('field-active').tagName).toBe('SELECT');
    expect(screen.getByTestId('field-day')).toHaveAttribute('type', 'date');
    expect(screen.getByTestId('field-price')).toHaveAttribute('type', 'number');
    fireEvent.change(screen.getByTestId('field-active'), { target: { value: '0' } });
    fireEvent.change(screen.getByTestId('field-day'), { target: { value: '2026-12-02' } });
    fireEvent.change(screen.getByTestId('field-price'), { target: { value: '12.5' } });
    fireEvent.submit(screen.getByTestId('field-price').closest('form')!);
    expect(onSubmit).toHaveBeenCalledWith({ active: 0, day: '2026-12-02', price: 12.5 });
  });
});

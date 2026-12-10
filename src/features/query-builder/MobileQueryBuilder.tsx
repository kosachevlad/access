import { useState } from 'react';
import type { QueryResult } from '../../types';
import type { TableBoxColumnData, WhereBuilderColumn, WhereCondition, SortCondition, TableBoxNodeType } from './';
import { WhereBuilder } from './';

type Step = 'table' | 'fields' | 'conditions' | 'results';

interface Props {
  tables: string[];
  tableColumns: Record<string, TableBoxColumnData[]>;
  nodes: TableBoxNodeType[];
  whereColumns: WhereBuilderColumn[];
  whereConditions: WhereCondition[];
  whereLogic: 'AND' | 'OR';
  sortConditions: SortCondition[];
  sql: string;
  params: unknown[];
  isValid: boolean;
  onNodesChange: (nodes: TableBoxNodeType[]) => void;
  onWhereChange: (conditions: WhereCondition[]) => void;
  onWhereLogicChange: (logic: 'AND' | 'OR') => void;
  onSortChange: (conditions: SortCondition[]) => void;
  onExecute: (sql: string, params: unknown[]) => Promise<QueryResult>;
}

const button = 'min-h-11 rounded-lg border border-navy-300 px-4 text-sm font-medium text-navy-800';
const primary = 'min-h-11 rounded-lg bg-blue-600 px-5 text-sm font-semibold text-white disabled:bg-slate-300';

export function MobileQueryBuilder(props: Props) {
  const [step, setStep] = useState<Step>(() => props.nodes.length === 1 && props.nodes[0].data.selectedColumns.length ? 'fields' : 'table');
  const [search, setSearch] = useState('');
  const [result, setResult] = useState<QueryResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const node = props.nodes[0];
  const columns = node ? props.tableColumns[node.data.tableName] ?? node.data.columns : [];
  const selected = node?.data.selectedColumns ?? [];
  const available = columns.map(col => ({ value: `t1."${col.name.replaceAll('"', '""')}"`, label: col.name }));

  const selectTable = (name: string) => {
    const cols = props.tableColumns[name] ?? [];
    props.onNodesChange([{
      id: `table-${name}-${Date.now()}`,
      type: 'tableBox',
      position: { x: 80, y: 80 },
      data: { tableName: name, alias: 't1', columns: cols, selectedColumns: cols.map(col => col.name) },
    }]);
    props.onWhereChange([]);
    props.onSortChange([]);
    setResult(null);
    setStep('fields');
  };

  const selectFields = (names: string[]) => {
    if (!node) return;
    props.onNodesChange([{ ...node, data: { ...node.data, selectedColumns: names } }]);
    setResult(null);
  };

  const run = async () => {
    if (!props.isValid || running) return;
    setRunning(true);
    setError(null);
    setStep('results');
    try {
      setResult(await props.onExecute(props.sql, props.params));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не вдалося виконати запит');
    } finally {
      setRunning(false);
    }
  };

  const labels: Record<Step, string> = { table: 'Таблиця', fields: 'Поля', conditions: 'Умови', results: 'Результат' };
  const number = { table: 1, fields: 2, conditions: 3, results: 4 }[step];

  return <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden bg-white" data-testid="mobile-query-builder">
    <div className="shrink-0 border-b border-navy-200 px-4 py-3">
      <div className="text-xs font-medium text-navy-500">Крок {number} із 4</div>
      <h2 className="mt-1 text-lg font-semibold text-navy-900">{labels[step]}</h2>
      <div className="mt-3 grid grid-cols-4 gap-1" aria-label="Хід створення запиту">
        {(['table', 'fields', 'conditions', 'results'] as Step[]).map((item, index) =>
          <div key={item} className={`h-1.5 rounded-full ${index < number ? 'bg-blue-600' : 'bg-slate-200'}`} />)}
      </div>
    </div>

    <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-4 py-4" style={{ overscrollBehavior: 'contain' }}>
      {step === 'table' && <>
        <p className="mb-4 text-sm text-navy-600">Виберіть таблицю, у якій шукатимете записи.</p>
        <label className="mb-3 block text-sm font-medium text-navy-700">Пошук таблиці
          <input className="mt-1 min-h-11 w-full rounded-lg border border-navy-300 px-3" value={search} onChange={e => setSearch(e.target.value)} placeholder="Назва таблиці" />
        </label>
        <div className="space-y-2">
          {props.tables.filter(name => name.toLocaleLowerCase('uk').includes(search.toLocaleLowerCase('uk'))).map(name =>
            <button key={name} type="button" className="flex min-h-12 w-full items-center justify-between rounded-lg border border-navy-300 px-4 text-left font-medium text-navy-800" onClick={() => selectTable(name)}>
              <span className="truncate">{name}</span><span aria-hidden="true">›</span>
            </button>)}
        </div>
        {props.tables.length === 0 && <p className="text-sm text-navy-600">Спочатку створіть таблицю в конструкторі.</p>}
      </>}

      {step === 'fields' && node && <>
        <p className="mb-4 text-sm text-navy-600">Таблиця «{node.data.tableName}». Виберіть поля, які з’являться в результаті.</p>
        <button type="button" className={`${button} mb-3 w-full text-left`} onClick={() => selectFields(columns.map(col => col.name))}>Вибрати всі поля</button>
        <div className="space-y-2">
          {columns.map(col => <label key={col.name} className="flex min-h-12 items-center gap-3 rounded-lg border border-navy-200 px-3 text-sm text-navy-800">
            <input type="checkbox" className="h-5 w-5 shrink-0" checked={selected.includes(col.name)} onChange={e => selectFields(e.target.checked ? [...selected, col.name] : selected.filter(name => name !== col.name))} />
            <span className="min-w-0 break-words">{col.name}</span>
          </label>)}
        </div>
        {columns.length === 0 && <p className="text-sm text-navy-600">Завантаження полів…</p>}
        <p className="mt-3 text-sm text-navy-500">Вибрано: {selected.length} із {columns.length}</p>
      </>}

      {step === 'conditions' && node && <div className="space-y-6">
        <div><p className="mb-3 text-sm text-navy-600">Вкажіть умови пошуку або залиште їх порожніми, щоб показати всі записи.</p>
          <WhereBuilder columns={props.whereColumns} conditions={props.whereConditions} logic={props.whereLogic} onConditionsChange={props.onWhereChange} onLogicChange={props.onWhereLogicChange} />
        </div>
        <section className="border-t border-navy-200 pt-4">
          <h3 className="mb-3 font-semibold text-navy-800">Сортування</h3>
          <div className="space-y-3">{props.sortConditions.map(sort => <div key={sort.id} className="rounded-lg border border-navy-200 p-3">
            <label className="block text-sm text-navy-700">Поле
              <select className="mt-1 min-h-11 w-full rounded-lg border border-navy-300 px-2" value={sort.column} onChange={e => props.onSortChange(props.sortConditions.map(item => item.id === sort.id ? { ...item, column: e.target.value } : item))}>
                {available.map(col => <option key={col.value} value={col.value}>{col.label}</option>)}
              </select>
            </label>
            <div className="mt-3 flex items-end gap-2"><label className="min-w-0 flex-1 text-sm text-navy-700">Порядок
              <select className="mt-1 min-h-11 w-full rounded-lg border border-navy-300 px-2" value={sort.direction} onChange={e => props.onSortChange(props.sortConditions.map(item => item.id === sort.id ? { ...item, direction: e.target.value as 'ASC' | 'DESC' } : item))}>
                <option value="ASC">За зростанням</option><option value="DESC">За спаданням</option>
              </select></label>
              <button type="button" className={button} aria-label="Видалити сортування" onClick={() => props.onSortChange(props.sortConditions.filter(item => item.id !== sort.id))}>×</button>
            </div>
          </div>)}</div>
          <button type="button" className={`${button} mt-3 w-full`} disabled={available.length === 0} onClick={() => props.onSortChange([...props.sortConditions, { id: crypto.randomUUID(), column: available[0].value, direction: 'ASC' }])}>+ Додати сортування</button>
        </section>
      </div>}

      {step === 'results' && <>
        {running && <p role="status" className="text-sm text-navy-600">Виконання запиту…</p>}
        {error && <div role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>}
        {result && <>
          <p className="mb-3 text-sm font-medium text-navy-700">Знайдено записів: {result.totalRows ?? result.rows.length}</p>
          <div className="max-w-full overflow-x-auto rounded-lg border border-navy-200" tabIndex={0} aria-label="Результати запиту">
            <table className="min-w-full border-collapse text-left text-sm"><thead className="bg-slate-100"><tr>{result.columns.map((name, index) => <th key={`${name}-${index}`} className="whitespace-nowrap border-b border-navy-200 px-3 py-2 font-semibold">{name}</th>)}</tr></thead>
              <tbody>{result.rows.map((row, rowIndex) => <tr key={rowIndex} className="border-t border-navy-100">{row.map((cell, index) => <td key={index} className="max-w-64 whitespace-nowrap px-3 py-3">{cell === null ? '—' : cell instanceof Uint8Array ? '[Дані]' : String(cell)}</td>)}</tr>)}</tbody>
            </table>
          </div>
          {result.rows.length === 0 && <p className="mt-3 text-sm text-navy-600">За цими умовами записів немає.</p>}
        </>}
        <details className="mt-6 rounded-lg border border-navy-200 p-3 text-sm"><summary className="cursor-pointer font-medium text-navy-700">Переглянути SQL</summary><pre className="mt-3 overflow-x-auto whitespace-pre-wrap break-words text-xs">{props.sql}</pre></details>
      </>}
    </div>

    {step !== 'table' && <div className="flex shrink-0 gap-2 border-t border-navy-200 bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <button type="button" className={`${button} flex-1`} onClick={() => setStep(step === 'fields' ? 'table' : step === 'conditions' ? 'fields' : 'conditions')}>Назад</button>
      {step === 'fields' && <button type="button" className={`${primary} flex-1`} disabled={!node || selected.length === 0} onClick={() => setStep('conditions')}>Далі</button>}
      {step === 'conditions' && <button type="button" className={`${primary} flex-1`} disabled={!props.isValid || running} onClick={() => void run()}>Виконати</button>}
      {step === 'results' && <button type="button" className={`${primary} flex-1`} disabled={!props.isValid || running} onClick={() => void run()}>Повторити</button>}
    </div>}
  </div>;
}


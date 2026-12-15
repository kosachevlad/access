import { t } from '../../i18n/uk';
/**
 * QueryBuilderView
 *
 * Integrates the visual query builder with worker-backed schema/SQL execution.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  QueryBuilder,
  OrderByBuilder,
  WhereBuilder,
  LimitControl,
  SqlPreviewPanel,
  generateSql,
  type JoinConfig,
  type TableBoxNodeType,
  type TableBoxColumnData,
  type JoinEdgeType,
  type SortCondition,
  type WhereCondition,
  type WhereBuilderColumn,
  type AvailableColumn,
} from './';
import { getWorkerClient } from '../../core/worker/client';
import { openDb, useActiveDb, useTables, useQueryBuilderState, setQueryBuilderState } from '../../store';
import { quoteIdentifier } from '../../core/db/ddl';
import type { QueryBuilderState } from '../../store';
import { useResizable } from '../../shared/hooks/useResizable';
import { ResizeHandle } from '../../shared/components/ResizeHandle';
import type { TableInfo } from '../../types';
import { MobileQueryBuilder } from './MobileQueryBuilder';

/** Default height for SQL preview panel */
const SQL_PREVIEW_DEFAULT_HEIGHT = 420;
/** Minimum height for SQL preview panel */
const SQL_PREVIEW_MIN_HEIGHT = 180;
/** Maximum height for SQL preview panel */
const SQL_PREVIEW_MAX_HEIGHT = 900;

export interface QueryBuilderViewProps {
  /** Whether database is read-only */
  isReadOnly?: boolean;
  /** Callback to open SQL editor */
  onOpenSql?: (sql: string) => void;
  /** Callback when dirty state changes */
  onDirtyChange?: (dirty: boolean) => void;
}

export function QueryBuilderView({
  isReadOnly = false,
  onOpenSql,
  onDirtyChange,
}: QueryBuilderViewProps) {
  const client = useMemo(() => getWorkerClient(), []);
  const activeDb = useActiveDb();
  const tables = useTables();
  const savedState = useQueryBuilderState();
  const [tableColumns, setTableColumns] = useState<Record<string, TableBoxColumnData[]>>({});
  const [tableInfoMap, setTableInfoMap] = useState<Record<string, TableInfo>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isMobile, setIsMobile] = useState(() => window.matchMedia('(max-width: 767px)').matches);

  useEffect(() => {
    const media = window.matchMedia('(max-width: 767px)');
    const update = () => setIsMobile(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  // Initialize state from saved store or empty defaults
  const [nodes, setNodes] = useState<TableBoxNodeType[]>(() => savedState?.nodes ?? []);
  const [joins, setJoins] = useState<JoinConfig[]>(() => savedState?.joins ?? []);
  const [whereConditions, setWhereConditions] = useState<WhereCondition[]>(() => savedState?.whereConditions ?? []);
  const [whereLogic, setWhereLogic] = useState<'AND' | 'OR'>(() => savedState?.whereLogic ?? 'AND');
  const [sortConditions, setSortConditions] = useState<SortCondition[]>(() => savedState?.sortConditions ?? []);
  const [limit, setLimit] = useState<number | null>(() => savedState?.limit ?? null);
  const [isDirty, setIsDirty] = useState(false);
  const hasInitializedRef = useRef(savedState !== null);

  // Resizable SQL preview panel
  const {
    size: sqlPreviewHeight,
    isDragging: isSqlPreviewDragging,
    handleMouseDown: handleSqlPreviewResizeStart,
  } = useResizable({
    storageKey: 'query-builder-sql-preview-height',
    initialSize: SQL_PREVIEW_DEFAULT_HEIGHT,
    minSize: SQL_PREVIEW_MIN_HEIGHT,
    maxSize: SQL_PREVIEW_MAX_HEIGHT,
    direction: 'vertical',
    handlePosition: 'start', // Dragging up increases height
  });

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  // Track if we had saved state initially to know when to clear
  const hadSavedStateRef = useRef(savedState !== null);

  // Persist Query Builder state to store whenever it changes
  useEffect(() => {
    // Only save if we have some state (at least one node or condition)
    const hasState = nodes.length > 0 || whereConditions.length > 0 || sortConditions.length > 0 || limit !== null;

    if (hasState) {
      // Strip callback functions from nodes before saving (they'll be re-attached on restore)
      const serializableNodes = nodes.map(node => ({
        ...node,
        data: {
          ...node.data,
          onSelectionChange: undefined,
          onRemove: undefined,
        },
      }));

      const stateToSave: QueryBuilderState = {
        nodes: serializableNodes,
        joins,
        whereConditions,
        whereLogic,
        sortConditions,
        limit,
      };
      setQueryBuilderState(stateToSave);
      hadSavedStateRef.current = true;
    } else if (hadSavedStateRef.current) {
      // Clear state if everything is empty and there was previously saved state
      setQueryBuilderState(null);
      hadSavedStateRef.current = false;
    }
    // Note: Intentionally not including savedState in deps to avoid infinite loop
    // The ref tracks whether we need to clear on empty state
  }, [nodes, joins, whereConditions, whereLogic, sortConditions, limit]);

  const markDirty = useCallback(() => {
    setIsDirty(true);
  }, []);

  const markClean = useCallback(() => {
    setIsDirty(false);
  }, []);

  useEffect(() => {
    let cancelled = false;

    if (!activeDb || tables.length === 0) {
      setTableColumns({});
      setTableInfoMap({});
      return;
    }

    const load = async (attempt = 0) => {
      setLoading(true);
      setError(null);
      try {
        const infos = await Promise.all(tables.map((name) => client.getTableInfo(name)));
        if (cancelled) return;

        const columnsMap: Record<string, TableBoxColumnData[]> = {};
        const infoMap: Record<string, TableInfo> = {};

        for (const info of infos) {
          infoMap[info.name] = info;
          columnsMap[info.name] = info.columns
            .filter((col) => !col.hidden)
            .map((col) => ({
              name: col.name,
              type: col.type || 'TEXT',
              isPrimaryKey: col.pk > 0,
              generated: col.generated,
            }));
        }

        setTableColumns(columnsMap);
        setTableInfoMap(infoMap);
      } catch (err) {
        if (cancelled) return;
        const message = err instanceof Error ? err.message : 'Failed to load schema';
        if (message.includes('No database open') && attempt < 1) {
          try {
            await openDb(activeDb.name);
            if (cancelled) return;
            await load(attempt + 1);
            return;
          } catch (openErr) {
            const openMessage =
              openErr instanceof Error ? openErr.message : 'Failed to open database';
            setError(openMessage);
            setTableColumns({});
            setTableInfoMap({});
            return;
          }
        }
        setError(message);
        setTableColumns({});
        setTableInfoMap({});
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [activeDb, client, tables]);

  const availableColumns = useMemo<AvailableColumn[]>(() => {
    const cols: AvailableColumn[] = [];

    for (const node of nodes) {
      const info = tableInfoMap[node.data.tableName];
      const columns = info?.columns ?? [];
      for (const col of columns) {
        if (col.hidden) continue;
        cols.push({
          value: `${node.data.alias}.${quoteIdentifier(col.name)}`,
          label: `${node.data.alias}.${col.name} (${node.data.tableName})`,
        });
      }
    }

    return cols;
  }, [nodes, tableInfoMap]);

  const whereColumns = useMemo<WhereBuilderColumn[]>(() => {
    const cols: WhereBuilderColumn[] = [];

    for (const node of nodes) {
      const info = tableInfoMap[node.data.tableName];
      const columns = info?.columns ?? [];
      for (const col of columns) {
        if (col.hidden) continue;
        cols.push({
          name: `${node.data.alias}.${quoteIdentifier(col.name)}`,
          type: col.type || 'TEXT',
          nullable: !col.notnull,
        });
      }
    }

    return cols;
  }, [nodes, tableInfoMap]);

  const sqlResult = useMemo(() => {
    return generateSql({
      tableNodes: nodes,
      joins,
      whereConditions,
      whereColumns,
      whereLogic,
      sortConditions,
      limit,
    });
  }, [nodes, joins, whereConditions, whereColumns, whereLogic, sortConditions, limit]);

  const previewSql = sqlResult.isValid ? sqlResult.sql : '';
  const previewParams = sqlResult.isValid ? sqlResult.params : [];

  const handleStateChange = useCallback(
    (nextNodes: TableBoxNodeType[], _nextEdges: JoinEdgeType[]) => {
      setNodes(nextNodes);
      if (!hasInitializedRef.current) {
        hasInitializedRef.current = true;
        return;
      }
      if (nodes.length === 0 && nextNodes.length === 0) {
        return;
      }
      markDirty();
    },
    [markDirty, nodes]
  );

  const handleJoinsChange = useCallback(
    (nextJoins: JoinConfig[]) => {
      setJoins(nextJoins);
      if (joins.length === 0 && nextJoins.length === 0) {
        return;
      }
      markDirty();
    },
    [joins, markDirty]
  );

  const handleWhereChange = useCallback(
    (nextConditions: WhereCondition[]) => {
      setWhereConditions(nextConditions);
      if (whereConditions.length === 0 && nextConditions.length === 0) {
        return;
      }
      markDirty();
    },
    [markDirty, whereConditions]
  );

  const handleWhereLogicChange = useCallback(
    (nextLogic: 'AND' | 'OR') => {
      if (nextLogic === whereLogic) {
        return;
      }
      setWhereLogic(nextLogic);
      markDirty();
    },
    [markDirty, whereLogic]
  );

  const handleSortChange = useCallback(
    (nextSort: SortCondition[]) => {
      setSortConditions(nextSort);
      if (sortConditions.length === 0 && nextSort.length === 0) {
        return;
      }
      markDirty();
    },
    [markDirty, sortConditions]
  );

  const handleLimitChange = useCallback(
    (nextLimit: number | null) => {
      if (nextLimit === limit) {
        return;
      }
      setLimit(nextLimit);
      markDirty();
    },
    [limit, markDirty]
  );

  const handleExecute = useCallback(
    async (sql: string, params?: unknown[]) => {
      const result = await client.query(sql, params);
      markClean();
      return result;
    },
    [client, markClean]
  );

  const handleOpenInEditor = useCallback(
    (sql: string) => {
      markClean();
      onDirtyChange?.(false);
      onOpenSql?.(sql);
    },
    [markClean, onDirtyChange, onOpenSql]
  );

  const handleMobileNodesChange = useCallback((nextNodes: TableBoxNodeType[]) => {
    setNodes(nextNodes);
    setJoins([]);
    markDirty();
  }, [markDirty]);

  return (
    <div className="flex flex-col h-full min-h-0 overflow-hidden" data-testid="query-builder-view">
      {error && (
        <div className="px-4 py-2 text-sm text-red-700 bg-red-50 border-b border-red-200" data-testid="query-builder-error">
          {error}
        </div>
      )}

      {isMobile ? <MobileQueryBuilder
        tables={tables}
        tableColumns={tableColumns}
        nodes={nodes}
        whereColumns={whereColumns}
        whereConditions={whereConditions}
        whereLogic={whereLogic}
        sortConditions={sortConditions}
        sql={previewSql}
        params={previewParams}
        isValid={sqlResult.isValid}
        onNodesChange={handleMobileNodesChange}
        onWhereChange={handleWhereChange}
        onWhereLogicChange={handleWhereLogicChange}
        onSortChange={handleSortChange}
        onExecute={handleExecute}
      /> : <>
      <div className="flex-1 min-h-0 flex">
        <div className="flex-[3] min-w-0">
          <QueryBuilder
            tables={tables}
            tableColumns={tableColumns}
            initialNodes={savedState?.nodes}
            initialJoins={savedState?.joins}
            onTablesChange={() => markDirty()}
            onJoinsChange={handleJoinsChange}
            onStateChange={handleStateChange}
          />
        </div>

        <div className="flex-[2] min-w-[320px] border-l border-navy-200 bg-white flex flex-col">
          <div className="h-12 px-4 bg-white border-b border-navy-200 flex items-center shrink-0">
            <h3 className="text-sm font-semibold text-navy-800">{t("Filters")}</h3>
          </div>
          <div className="flex-1 min-h-0 overflow-auto p-4 space-y-6">
            <WhereBuilder
              columns={whereColumns}
              conditions={whereConditions}
              logic={whereLogic}
              onConditionsChange={handleWhereChange}
              onLogicChange={handleWhereLogicChange}
            />

            <OrderByBuilder
              sortConditions={sortConditions}
              onSortConditionsChange={handleSortChange}
              availableColumns={availableColumns}
            />

            <LimitControl limit={limit} onLimitChange={handleLimitChange} />
          </div>
        </div>
      </div>

      {/* Resize handle for SQL preview panel */}
      <ResizeHandle
        direction="vertical"
        onMouseDown={handleSqlPreviewResizeStart}
        isDragging={isSqlPreviewDragging}
        className="border-t border-navy-200"
        data-testid="sql-preview-resize-handle"
      />

      <div className="bg-white min-h-0 overflow-hidden" style={{ height: sqlPreviewHeight, maxHeight: 'calc(100% - 180px)', flexShrink: 0 }}>
        {!sqlResult.isValid && (
          <div className="px-4 py-2 text-sm text-amber-700 bg-amber-50 border-b border-amber-200" data-testid="query-builder-warning">
            {t(sqlResult.validationMessage ?? 'Add tables and columns to generate SQL')}
          </div>
        )}
        <SqlPreviewPanel
          sql={previewSql}
          params={previewParams}
          onExecute={handleExecute}
          onOpenInEditor={handleOpenInEditor}
          onCancel={() => client.cancel()}
          isReadOnly={isReadOnly}
          isGenerating={loading}
          height="100%"
          showSql={false}
        />
      </div>
      </>}
    </div>
  );
}

export default QueryBuilderView;


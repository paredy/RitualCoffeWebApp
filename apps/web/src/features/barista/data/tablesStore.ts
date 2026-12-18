export interface BaristaTable {
  id: string;
  name: string;
  active: boolean;
}

export interface TableGroup {
  id: string;
  label: string;
  tableIds: string[];
  createdAt: number;
}

export interface SelectableTableOption {
  value: string;
  label: string;
  tag?: string;
}

const TABLES_STORAGE_KEY = 'ritual_barista_tables_v1';
const TABLE_GROUPS_STORAGE_KEY = 'ritual_barista_table_groups_v1';

const DEFAULT_TABLES: BaristaTable[] = [
  { id: 'mesa-1', name: 'Mesa 1', active: true },
  { id: 'mesa-2', name: 'Mesa 2', active: true },
  { id: 'mesa-3', name: 'Mesa 3 (Barra)', active: true },
  { id: 'mesa-4', name: 'Mesa 4 (Terraza)', active: true },
  { id: 'para-llevar', name: 'Para Llevar', active: true },
];

export function loadTables(): BaristaTable[] {
  try {
    const raw = localStorage.getItem(TABLES_STORAGE_KEY);
    if (!raw) return DEFAULT_TABLES;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_TABLES;
    return parsed;
  } catch {
    return DEFAULT_TABLES;
  }
}

export function saveTables(tables: BaristaTable[]): void {
  try {
    localStorage.setItem(TABLES_STORAGE_KEY, JSON.stringify(tables));
  } catch {
    // Ignore storage errors
  }
}

export function loadTableGroups(): TableGroup[] {
  try {
    const raw = localStorage.getItem(TABLE_GROUPS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
}

export function saveTableGroups(groups: TableGroup[]): void {
  try {
    localStorage.setItem(TABLE_GROUPS_STORAGE_KEY, JSON.stringify(groups));
  } catch {
    // Ignore storage errors
  }
}

export function getSelectableTableOptions(): SelectableTableOption[] {
  const tables = loadTables().filter((t) => t.active);
  const groups = loadTableGroups();
  const groupedTableIds = new Set(groups.flatMap((g) => g.tableIds));

  const groupOptions: SelectableTableOption[] = groups
    .filter((g) => g.tableIds.length >= 2)
    .map((g) => ({
      value: g.label,
      label: g.label,
      tag: 'Unida',
    }));

  const individualOptions: SelectableTableOption[] = tables
    .filter((t) => !groupedTableIds.has(t.id))
    .map((t) => ({
      value: t.name,
      label: t.name,
    }));

  const combined = [...groupOptions, ...individualOptions];
  return combined.length > 0
    ? combined
    : [{ value: 'Mesa 1', label: 'Mesa 1' }];
}

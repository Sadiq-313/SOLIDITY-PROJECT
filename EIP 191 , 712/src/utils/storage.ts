import type { HistoryRecord } from '../types/signature';

const STORAGE_KEY = 'dsvs-signature-history-v1';
const THEME_KEY = 'dsvs-theme';

export function loadHistory(): HistoryRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as HistoryRecord[];
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
}

function saveHistory(records: HistoryRecord[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Storage full or unavailable — history is best-effort only.
  }
  window.dispatchEvent(new Event('dsvs-history-changed'));
}

export function addHistoryRecord(record: Omit<HistoryRecord, 'id' | 'timestamp'>): HistoryRecord {
  const full: HistoryRecord = {
    ...record,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    timestamp: Date.now(),
  };
  const records = loadHistory();
  records.unshift(full);
  saveHistory(records.slice(0, 200));
  return full;
}

export function removeHistoryRecord(id: string): void {
  saveHistory(loadHistory().filter((r) => r.id !== id));
}

export function clearHistory(): void {
  saveHistory([]);
}

export function loadTheme(): 'dark' | 'light' {
  // Light is the default theme. Dark is used only when the user
  // explicitly saved 'dark' with the theme toggle.
  try {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function saveTheme(theme: 'dark' | 'light'): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore
  }
}

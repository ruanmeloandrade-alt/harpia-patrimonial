export type DashboardPeriod = {
  from: string | null; // YYYY-MM-DD
  to: string | null; // YYYY-MM-DD
  label: string;
  preset: PresetKey;
};

export type PresetKey =
  'today' | 'yesterday' | '7d' | '30d' | '90d' | 'this_month' | 'last_month' | 'this_year' | 'all' | 'custom';

export function ymd(d: Date) {
  const yr = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yr}-${m}-${dd}`;
}

export function buildPreset(key: PresetKey): DashboardPeriod {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const from = new Date(today);
  switch (key) {
    case 'today':
      return { from: ymd(today), to: ymd(today), label: 'Hoje', preset: 'today' };
    case 'yesterday': {
      from.setDate(today.getDate() - 1);
      return { from: ymd(from), to: ymd(from), label: 'Ontem', preset: 'yesterday' };
    }
    case '7d':
      from.setDate(today.getDate() - 6);
      return { from: ymd(from), to: ymd(today), label: 'Últimos 7 dias', preset: '7d' };
    case '30d':
      from.setDate(today.getDate() - 29);
      return { from: ymd(from), to: ymd(today), label: 'Últimos 30 dias', preset: '30d' };
    case '90d':
      from.setDate(today.getDate() - 89);
      return { from: ymd(from), to: ymd(today), label: 'Últimos 90 dias', preset: '90d' };
    case 'this_month': {
      const first = new Date(today.getFullYear(), today.getMonth(), 1);
      return { from: ymd(first), to: ymd(today), label: 'Mês atual', preset: 'this_month' };
    }
    case 'last_month': {
      const first = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const last = new Date(today.getFullYear(), today.getMonth(), 0);
      return { from: ymd(first), to: ymd(last), label: 'Mês passado', preset: 'last_month' };
    }
    case 'this_year': {
      const first = new Date(today.getFullYear(), 0, 1);
      return { from: ymd(first), to: ymd(today), label: 'Este ano', preset: 'this_year' };
    }
    case 'all':
      return { from: null, to: null, label: 'Todo o período', preset: 'all' };
    case 'custom':
    default:
      return { from: null, to: null, label: 'Personalizado', preset: 'custom' };
  }
}

export const DEFAULT_PERIOD: DashboardPeriod = buildPreset('30d');

export const PRESETS: { key: PresetKey; label: string }[] = [
  { key: 'today', label: 'Hoje' },
  { key: 'yesterday', label: 'Ontem' },
  { key: '7d', label: 'Últimos 7 dias' },
  { key: '30d', label: 'Últimos 30 dias' },
  { key: '90d', label: 'Últimos 90 dias' },
  { key: 'this_month', label: 'Mês atual' },
  { key: 'last_month', label: 'Mês passado' },
  { key: 'this_year', label: 'Este ano' },
  { key: 'all', label: 'Todo o período' },
];

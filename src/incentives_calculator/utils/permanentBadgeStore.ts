import { normalizeArabicNameKey, normalizeBadgeKey, normalizeNameKey } from './badgeRegistry';

export type DirectorySheetType = 'incentives' | 'payments' | 'both';

export interface PermanentBadgeRecord {
  id?: number;
  sheet_type: DirectorySheetType;
  badge_no: string;
  canonical_name: string;
  aliases: string[];
  branch?: string;
  role?: string;
  notes?: string;
}

const LOCAL_CACHE_KEY = 'hris_incentives_permanent_badge_directory_v1';

export function buildNameMatchKeys(name: string): string[] {
  const keys = new Set<string>();
  const trimmed = String(name || '').trim();
  if (!trimmed) return [];
  const enKey = normalizeNameKey(trimmed);
  if (enKey) keys.add(enKey);
  const arKey = normalizeArabicNameKey(trimmed);
  if (arKey) keys.add(arKey);
  // Also stripped-spaces lowercase fallback
  const compact = trimmed.toLowerCase().replace(/\s+/g, ' ');
  if (compact) keys.add(compact);
  return Array.from(keys);
}

export function loadLocalBadgeDirectory(): PermanentBadgeRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalBadgeDirectory(records: PermanentBadgeRecord[]): void {
  try {
    localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(records));
  } catch {}
}

export async function fetchPermanentBadgeDirectory(): Promise<PermanentBadgeRecord[]> {
  try {
    const res = await fetch('/api/incentives-directory');
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) {
        saveLocalBadgeDirectory(data);
        return data;
      }
    }
  } catch {}
  return loadLocalBadgeDirectory();
}

export async function bulkSavePermanentBadges(
  entries: Array<{
    sheet_type: DirectorySheetType;
    badge_no: string;
    canonical_name: string;
    aliases?: string[];
    branch?: string;
    role?: string;
  }>,
  forceManualUpdate: boolean = false
): Promise<PermanentBadgeRecord[]> {
  const valid = entries.filter((e) => e.badge_no.trim() && e.canonical_name.trim());
  if (valid.length === 0) return loadLocalBadgeDirectory();

  try {
    await fetch('/api/incentives-directory/bulk-upsert', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entries: valid, forceManualUpdate }),
    });
  } catch {}

  return await fetchPermanentBadgeDirectory();
}

/**
 * Resolves a permanent locked Badge No & Canonical Name for any incoming row
 * from either Incentives or Loan Payments sheets:
 * 1. Matches by Badge No first -> locks BOTH badge_no and canonical_name permanently.
 * 2. If Badge No is absent in the uploaded sheet, matches by Name or any saved Alias ->
 *    auto-applies the saved permanent badge_no AND canonical_name so they NEVER reset on new uploads.
 */
export function buildPermanentLookup(
  records: PermanentBadgeRecord[],
  sheetType: 'incentives' | 'payments'
): {
  byBadge: Map<string, PermanentBadgeRecord>;
  byName: Map<string, PermanentBadgeRecord>;
} {
  const byBadge = new Map<string, PermanentBadgeRecord>();
  const byName = new Map<string, PermanentBadgeRecord>();

  // Prioritize records specifically tagged for this sheetType, then 'both'
  const sorted = [...records].sort((a, b) => {
    const aSpec = a.sheet_type === sheetType ? 0 : a.sheet_type === 'both' ? 1 : 2;
    const bSpec = b.sheet_type === sheetType ? 0 : b.sheet_type === 'both' ? 1 : 2;
    return aSpec - bSpec;
  });

  for (const rec of sorted) {
    if (rec.sheet_type !== sheetType && rec.sheet_type !== 'both') continue;
    const bKey = normalizeBadgeKey(rec.badge_no);
    if (bKey && !byBadge.has(bKey)) {
      byBadge.set(bKey, rec);
    }
    const allNames = [rec.canonical_name, ...(rec.aliases || [])];
    for (const nm of allNames) {
      for (const nKey of buildNameMatchKeys(nm)) {
        if (!byName.has(nKey)) {
          byName.set(nKey, rec);
        }
      }
    }
  }

  return { byBadge, byName };
}

export function findPermanentMatch(
  lookup: {
    byBadge: Map<string, PermanentBadgeRecord>;
    byName: Map<string, PermanentBadgeRecord>;
  },
  incomingBadge: string,
  incomingName: string
): PermanentBadgeRecord | null {
  const bKey = normalizeBadgeKey(incomingBadge);
  if (bKey) {
    const byB = lookup.byBadge.get(bKey);
    if (byB) return byB;
  }
  for (const nKey of buildNameMatchKeys(incomingName)) {
    const byN = lookup.byName.get(nKey);
    if (byN) return byN;
  }
  return null;
}

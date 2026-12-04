import { createAdminClient } from '@/lib/supabase/admin';
import {
  DEFAULT_DISPATCH_ZONE_CONFIG,
  DispatchRider,
  DispatchZoneConfig,
  normalizeDispatchZoneConfig,
} from './dispatchConfig';

const ZONE_CONFIG_TYPE = 'dispatch_zone_config';
const ZONE_CONFIG_TITLE = 'PLATFORM_DISPATCH_ZONES';
const RIDER_TYPE = 'dispatch_rider';

/**
 * Fetches live flat zone delivery pricing from Supabase (always fresh, zero schema migration needed).
 */
export async function fetchLiveDispatchConfig(): Promise<DispatchZoneConfig> {
  try {
    const adminClient = createAdminClient();
    const { data, error } = await adminClient
      .from('notifications')
      .select('id, message, created_at')
      .eq('type', ZONE_CONFIG_TYPE)
      .eq('title', ZONE_CONFIG_TITLE)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error || !data?.message) {
      return DEFAULT_DISPATCH_ZONE_CONFIG;
    }

    const parsed = JSON.parse(data.message);
    return normalizeDispatchZoneConfig(parsed);
  } catch (err) {
    console.warn('[DispatchConfig] Falling back to default zone rates:', err);
    return DEFAULT_DISPATCH_ZONE_CONFIG;
  }
}

export async function saveLiveDispatchConfig(
  nextPartial: Partial<DispatchZoneConfig>
): Promise<DispatchZoneConfig> {
  const existing = await fetchLiveDispatchConfig();
  const merged = normalizeDispatchZoneConfig({
    ...existing,
    ...nextPartial,
    updatedAt: new Date().toISOString(),
  });

  const adminClient = createAdminClient();
  const { data: existingRow } = await adminClient
    .from('notifications')
    .select('id')
    .eq('type', ZONE_CONFIG_TYPE)
    .eq('title', ZONE_CONFIG_TITLE)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  const serialized = JSON.stringify(merged);
  if (existingRow?.id) {
    const { error } = await adminClient
      .from('notifications')
      .update({ message: serialized })
      .eq('id', existingRow.id);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await adminClient.from('notifications').insert({
      title: ZONE_CONFIG_TITLE,
      message: serialized,
      type: ZONE_CONFIG_TYPE,
      read: true,
    });
    if (error) throw new Error(error.message);
  }

  return merged;
}

export async function fetchAllDispatchRiders(): Promise<Array<{ rowId: string; rider: DispatchRider }>> {
  try {
    const adminClient = createAdminClient();
    const { data, error } = await adminClient
      .from('notifications')
      .select('id, title, message, created_at')
      .eq('type', RIDER_TYPE)
      .order('created_at', { ascending: false })
      .limit(200);

    if (error || !Array.isArray(data)) return [];

    const out: Array<{ rowId: string; rider: DispatchRider }> = [];
    for (const row of data) {
      try {
        const parsed = JSON.parse(row.message || '{}');
        if (parsed && parsed.id && parsed.fullName) {
          out.push({
            rowId: String(row.id),
            rider: {
              ...parsed,
              createdAt: parsed.createdAt || row.created_at,
            } as DispatchRider,
          });
        }
      } catch {}
    }
    return out;
  } catch (err) {
    console.warn('[DispatchRiders] Error loading riders:', err);
    return [];
  }
}

export async function findDispatchRiderById(
  riderId: string
): Promise<{ rowId: string; rider: DispatchRider } | null> {
  const cleanId = String(riderId || '').trim();
  if (!cleanId) return null;
  const all = await fetchAllDispatchRiders();
  return all.find((entry) => entry.rider.id === cleanId) || null;
}

export async function upsertDispatchRider(rider: DispatchRider): Promise<DispatchRider> {
  const adminClient = createAdminClient();
  const existing = await findDispatchRiderById(rider.id);
  const payload: DispatchRider = {
    ...rider,
    updatedAt: new Date().toISOString(),
  };

  if (existing) {
    const { error } = await adminClient
      .from('notifications')
      .update({
        title: `DISPATCH_RIDER:${payload.id}`,
        message: JSON.stringify(payload),
      })
      .eq('id', existing.rowId);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await adminClient.from('notifications').insert({
      title: `DISPATCH_RIDER:${payload.id}`,
      message: JSON.stringify(payload),
      type: RIDER_TYPE,
      read: true,
    });
    if (error) throw new Error(error.message);
  }

  return payload;
}

export async function deleteDispatchRiderById(riderId: string): Promise<boolean> {
  const existing = await findDispatchRiderById(riderId);
  if (!existing) return false;
  const adminClient = createAdminClient();
  const { error } = await adminClient
    .from('notifications')
    .delete()
    .eq('id', existing.rowId);
  if (error) throw new Error(error.message);
  return true;
}

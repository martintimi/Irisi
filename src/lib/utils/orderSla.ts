// Shared Made-to-Order SLA & 48-Hour Post-Delivery Escrow Inspection Engine

export interface FitNotes {
  height?: string;
  topLength?: string;
  trouserLength?: string;
}

export function sanitizeFitNotes(raw?: Partial<FitNotes> | null): FitNotes | null {
  if (!raw || typeof raw !== 'object') return null;
  const height = String(raw.height || '').trim().slice(0, 40);
  const topLength = String(raw.topLength || '').trim().slice(0, 40);
  const trouserLength = String(raw.trouserLength || '').trim().slice(0, 40);
  if (!height && !topLength && !trouserLength) return null;
  return {
    ...(height ? { height } : {}),
    ...(topLength ? { topLength } : {}),
    ...(trouserLength ? { trouserLength } : {}),
  };
}

export function hasAnyFitNotes(notes?: FitNotes | null): boolean {
  return Boolean(notes && (notes.height || notes.topLength || notes.trouserLength));
}

export function parseProductionMaxDays(productionDays?: string, isMadeToOrder = false): number {
  const raw = String(productionDays || '').trim();
  const matches = raw.match(/\d+/g);
  if (matches && matches.length > 0) {
    const nums = matches.map((n) => parseInt(n, 10)).filter((n) => Number.isFinite(n) && n > 0);
    if (nums.length > 0) {
      return Math.max(1, Math.min(21, Math.max(...nums)));
    }
  }
  return isMadeToOrder ? 7 : 2;
}

export function formatDurationCompact(ms: number): string {
  const abs = Math.abs(ms);
  const totalMins = Math.floor(abs / 60000);
  const days = Math.floor(totalMins / (60 * 24));
  const hours = Math.floor((totalMins % (60 * 24)) / 60);
  const mins = totalMins % 60;

  if (days >= 1) {
    return hours > 0 ? `${days}d ${hours}h` : `${days}d`;
  }
  if (hours >= 1) {
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  }
  return `${Math.max(1, mins)}m`;
}

export interface PackageSlaInfo {
  isMadeToOrder: boolean;
  productionDaysLabel: string;
  deadlineIso: string;
  deadlineFormatted: string;
  remainingMs: number;
  isOverdue: boolean;
  isCancelled: boolean;
  extensionCount: number;
  extendedHours: number;
  humanRemaining: string;
}

/**
 * Computes dispatch SLA deadline for a vendor package:
 * - Made-to-Order: promised production lead time + 24h grace (+ any buyer 48h extensions)
 * - Ready-to-Ship: 48h dispatch SLA (+ any buyer 48h extensions)
 */
export function computePackageSlaInfo(
  pkg: any,
  orderCreatedAt?: string,
  items?: any[],
  nowMs: number = Date.now()
): PackageSlaInfo {
  const mtoItem = (items || []).find(
    (it: any) => it?.fulfillmentType === 'made_to_order' || it?.fulfillment_type === 'made_to_order'
  );
  const isMadeToOrder = Boolean(pkg?.isMadeToOrder || mtoItem);
  const productionDaysLabel =
    pkg?.productionDays ||
    pkg?.productionLeadTime ||
    mtoItem?.productionLeadTime ||
    mtoItem?.productionDays ||
    mtoItem?.production_days ||
    (isMadeToOrder ? '5–7 days' : '1–2 days');

  const baseCreatedMs = orderCreatedAt ? new Date(orderCreatedAt).getTime() : nowMs;
  const safeCreatedMs = Number.isFinite(baseCreatedMs) ? baseCreatedMs : nowMs;

  const extendedHours = Math.max(0, Number(pkg?.slaExtendedHours || 0));
  const extensionCount = Math.max(0, Number(pkg?.slaExtensionCount || 0));

  let deadlineMs: number;
  if (pkg?.slaDeadlineAt) {
    const parsed = new Date(pkg.slaDeadlineAt).getTime();
    deadlineMs = Number.isFinite(parsed) ? parsed : safeCreatedMs + 48 * 3600_000;
  } else {
    // Promised lead time + 24h grace for Made-to-Order; 48h for Ready-to-Ship
    const maxDays = parseProductionMaxDays(productionDaysLabel, isMadeToOrder);
    const totalHours = (isMadeToOrder ? (maxDays + 1) * 24 : 48) + extendedHours;
    deadlineMs = safeCreatedMs + totalHours * 3600_000;
  }

  const stage = Number(pkg?.trackingStage ?? pkg?.packageStage ?? 1);
  const statusStr = String(pkg?.status || pkg?.packageStatus || '').toLowerCase();
  const isCancelled = Boolean(pkg?.slaCancelled || statusStr === 'cancelled_sla' || statusStr === 'refunded');
  const isDisputed = statusStr === 'disputed';
  const remainingMs = deadlineMs - nowMs;
  const isOverdue = !isCancelled && !isDisputed && stage < 3 && remainingMs <= 0;

  const deadlineDate = new Date(deadlineMs);
  const deadlineFormatted = deadlineDate.toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });

  const humanRemaining = isCancelled
    ? 'Cancelled · 100% Refund Queued'
    : remainingMs > 0
    ? `${formatDurationCompact(remainingMs)} left to dispatch`
    : `Overdue by ${formatDurationCompact(remainingMs)}`;

  return {
    isMadeToOrder,
    productionDaysLabel,
    deadlineIso: deadlineDate.toISOString(),
    deadlineFormatted,
    remainingMs,
    isOverdue,
    isCancelled,
    extensionCount,
    extendedHours,
    humanRemaining,
  };
}

export interface EscrowInspectionWindow {
  isDelivered: boolean;
  isReleased: boolean;
  isDisputed: boolean;
  releasedBy?: string;
  deliveredAtIso?: string;
  autoReleaseAtIso?: string;
  remainingMs: number;
  isEligibleForAutoRelease: boolean;
  humanRemaining: string;
}

export const ESCROW_INSPECTION_HOURS = 48;

/**
 * Computes the 48-hour post-delivery buyer inspection & auto-release escrow window.
 */
export function computeEscrowInspectionWindow(
  pkg: any,
  order?: any,
  nowMs: number = Date.now()
): EscrowInspectionWindow {
  const stage = Number(pkg?.trackingStage ?? pkg?.packageStage ?? 1);
  const statusStr = String(pkg?.status || pkg?.packageStatus || order?.status || '').toLowerCase();
  const isDisputed =
    statusStr === 'disputed' ||
    String(order?.status || '').toLowerCase() === 'disputed' ||
    String(order?.customer_measurements?.escrowStatus || '').toLowerCase() === 'disputed';

  const isDelivered = stage >= 4 || statusStr === 'delivered';
  const pkgEscrowStatus = String(pkg?.escrowStatus || '').toLowerCase();
  const orderEscrowStatus = String(order?.customer_measurements?.escrowStatus || '').toLowerCase();

  // If package has explicit released status, or legacy order was buyer-approved
  const isReleased =
    !isDisputed &&
    (pkgEscrowStatus === 'released' ||
      orderEscrowStatus === 'released' ||
      Boolean(pkg?.escrowReleasedAt) ||
      Boolean(order?.customer_measurements?.buyerApprovedAt));

  const releasedBy = pkg?.escrowReleasedBy || (order?.customer_measurements?.buyerApprovedAt ? 'buyer_approved' : undefined);

  if (!isDelivered) {
    return {
      isDelivered: false,
      isReleased: false,
      isDisputed,
      remainingMs: ESCROW_INSPECTION_HOURS * 3600_000,
      isEligibleForAutoRelease: false,
      humanRemaining: 'Starts once delivered',
    };
  }

  const rawDelivered =
    pkg?.deliveredAt ||
    order?.customer_measurements?.deliveredAt ||
    pkg?.lastUpdated ||
    order?.updated_at ||
    order?.created_at;

  const deliveredMs = rawDelivered ? new Date(rawDelivered).getTime() : nowMs;
  const safeDeliveredMs = Number.isFinite(deliveredMs) ? deliveredMs : nowMs;
  const autoReleaseMs = safeDeliveredMs + ESCROW_INSPECTION_HOURS * 3600_000;
  const remainingMs = autoReleaseMs - nowMs;
  const isEligibleForAutoRelease = !isDisputed && !isReleased && remainingMs <= 0;

  const humanRemaining = isDisputed
    ? 'Escrow frozen during dispute review'
    : isReleased
    ? releasedBy === 'auto_48h_cron'
      ? 'Auto-released after 48h inspection window'
      : 'Approved & released to brand'
    : remainingMs > 0
    ? `${formatDurationCompact(remainingMs)} left to inspect or report issue`
    : '48h window elapsed · eligible for auto-release';

  return {
    isDelivered: true,
    isReleased,
    isDisputed,
    releasedBy,
    deliveredAtIso: new Date(safeDeliveredMs).toISOString(),
    autoReleaseAtIso: new Date(autoReleaseMs).toISOString(),
    remainingMs,
    isEligibleForAutoRelease,
    humanRemaining,
  };
}

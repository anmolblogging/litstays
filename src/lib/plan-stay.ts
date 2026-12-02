import type { VillaSlug } from './availability-rules';

export type PlanStayDetail = { villa?: VillaSlug | ''; checkIn?: string; checkOut?: string; guests?: string };
export const planStayEvent = 'litstays:plan-stay';

// Opens the "Plan your stay" popup (mounted once in the root layout), prefilled with what the visitor chose.
export function openPlanStay(detail: PlanStayDetail = {}) {
  window.dispatchEvent(new CustomEvent<PlanStayDetail>(planStayEvent, { detail }));
}

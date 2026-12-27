// All boundaries are fixed instants in Asia/Hebron (UTC+02 in December).
export const NEW_YEAR_SALE = Object.freeze({
  id: 'new-year-2027',
  startsAt: '2026-12-27T17:18:59+02:00',
  secondPhaseAt: '2026-12-28T17:18:59+02:00',
  thirdPhaseAt: '2026-12-29T17:18:59+02:00',
  endsAt: '2027-01-01T00:00:00+02:00',
  timeZone: 'Asia/Hebron'
});
const start = Date.parse(NEW_YEAR_SALE.startsAt);
const second = Date.parse(NEW_YEAR_SALE.secondPhaseAt);
const third = Date.parse(NEW_YEAR_SALE.thirdPhaseAt);
const end = Date.parse(NEW_YEAR_SALE.endsAt);

export function saleState(now = Date.now()) {
  const time = Number(now instanceof Date ? now.getTime() : now);
  const percent = time >= start && time < end ? (time < second ? 15 : time < third ? 13 : 10) : 0;
  const nextChangeAt = time < start ? start : time < second ? second : time < third ? third : time < end ? end : null;
  return { id: NEW_YEAR_SALE.id, percent, active: percent > 0, nextChangeAt, endsAt: end,
    cacheKey: `${NEW_YEAR_SALE.id}-${time < start ? 'upcoming' : percent || 'ended'}` };
}

export function applyNewYearSale(product, now = Date.now()) {
  const previous = product.sale_base;
  const base = previous?.campaign === NEW_YEAR_SALE.id ? previous : {
    campaign: NEW_YEAR_SALE.id, price: product.price, original_price: product.original_price ?? null,
    discount_pct: product.discount_pct ?? null, on_sale: !!product.on_sale
  };
  const state = saleState(now);
  const validPrice = base.price !== null && base.price !== undefined && base.price !== '' && Number.isFinite(Number(base.price)) && Number(base.price) >= 0;
  const restored = { ...product, price: base.price, original_price: base.original_price,
    discount_pct: base.discount_pct, on_sale: base.on_sale, sale_base: base, sale_campaign: null };
  if (!state.active || !validPrice) return restored;
  const cents = Math.round(Number(base.price) * 100);
  return { ...restored, price: Math.round(cents * (100 - state.percent) / 100) / 100,
    original_price: Number(base.price), discount_pct: state.percent, on_sale: true,
    sale_campaign: { id: state.id, percent: state.percent, next_change_at: state.nextChangeAt, ends_at: state.endsAt } };
}

export function saleCacheSeconds(now = Date.now(), maximum = 30) {
  const next = saleState(now).nextChangeAt;
  return next === null ? maximum : Math.max(0, Math.min(maximum, Math.floor((next - Number(now)) / 1000)));
}

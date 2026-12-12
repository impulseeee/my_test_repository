// Unique IDs belong to a model or a single merchant listing. Never combine on title alone.
const code = (v) =>
  v
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');
export function mergedProducts(catalog, online, remembered, query, scope) {
  const byId = new Map(catalog.map((r) => [r.id, r]));
  if (!query) {
    if (scope === 'history' || scope === 'favorites') {
      for (const row of remembered) if (!byId.has(row.id) && row.offers?.length) byId.set(row.id, row);
    }
    return [...byId.values()];
  }
  const wanted = code(query);
  for (const update of online) {
    if (!update.offers?.length) continue;
    const local = byId.get(update.id);
    const row =
      local &&
      (local.checked >= update.checked ||
        local.offers.length > update.offers.length ||
        (local.exact && Date.now() - local.checked < 180000))
        ? local
        : update;
    const exact = code(row.name) === wanted || code(row.title) === wanted;
    const pinned = local && local.rank < 50;
    const rank = exact ? -1 : pinned ? local.rank : Math.min(local?.rank ?? Infinity, update.rank);
    byId.set(row.id, {
      ...row,
      rank,
      remote: true,
      canVerify: !!local && row.id.startsWith('z'),
      image: local?.image || row.image,
      fallback: local?.fallback || row.fallback,
    });
  }
  return [...byId.values()];
}

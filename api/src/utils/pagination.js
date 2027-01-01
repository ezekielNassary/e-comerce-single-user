/** Shared query-string helpers for paginated list endpoints. */

export function parsePagination(query, { defaultLimit = 10, maxLimit = 100 } = {}) {
  const rawPage = Number.parseInt(query.page, 10);
  const rawLimit = Number.parseInt(query.limit, 10);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
  const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, maxLimit) : defaultLimit;
  return { page, limit, offset: (page - 1) * limit };
}

export function buildMeta({ page, limit, total }) {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1,
  };
}

/** Pick a whitelisted sort column, falling back to a safe default. */
export function parseSort(query, allowed, fallback) {
  const rawSort = String(query.sort || '').trim();
  const sort = allowed.includes(rawSort) ? rawSort : fallback;
  const order = String(query.order || '').toLowerCase() === 'asc' ? 'ASC' : 'DESC';
  return { sort, order };
}

export function likeParam(value) {
  return `%${String(value).replace(/[%_\\]/g, '\\$&')}%`;
}

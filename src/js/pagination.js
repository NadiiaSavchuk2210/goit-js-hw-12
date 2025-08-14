const paginationInitState = {
  page: 1,
  limit: 15,
  totalHits: 0,
  totalPages: 1,
};

export let pagination = { ...paginationInitState };

export function updatePagination({ page, totalHits, reset = false } = {}) {
  if (reset) {
    pagination = { ...paginationInitState };
    return;
  }

  if (typeof page === 'number' && page > 0) {
    pagination.page = page;
  }

  if (typeof totalHits === 'number' && totalHits >= 0) {
    pagination.totalHits = totalHits;
    pagination.totalPages = Math.ceil(totalHits / pagination.limit);
  }
}

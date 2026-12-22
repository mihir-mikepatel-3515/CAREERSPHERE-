export function isConfirmedStatus(status) {
  return /^(applied|applied — user confirmed|submitted|completed)$/i.test(String(status).trim());
}

export function confirmedDate(record) {
  const confirmation = record.timeline?.find(event => isConfirmedStatus(event.status));
  return confirmation?.date || (isConfirmedStatus(record.status) ? record.appliedAt || record.updatedAt : null);
}

export function completedCount(records) {
  return new Set(records.filter(record => record.jobId && confirmedDate(record))
    .map(record => String(record.jobId))).size;
}

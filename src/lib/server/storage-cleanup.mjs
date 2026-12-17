export async function removeUserResumeFiles(bucket, userId) {
  if (!bucket || !userId) throw new Error("A storage bucket and user ID are required.");
  let removed = 0;
  while (true) {
    const { data: files, error: listError } = await bucket.list(userId, { limit: 100, offset: 0 });
    if (listError) throw listError;
    const paths = (files || []).filter((file) => file.id).map((file) => `${userId}/${file.name}`);
    if (!paths.length) return removed;
    const { error: removeError } = await bucket.remove(paths);
    if (removeError) throw removeError;
    removed += paths.length;
  }
}

import "server-only";

const model = "Xenova/all-MiniLM-L6-v2";
export const embeddingVersion = model + "/q8-v1";
let loading;
let extractor;
let retryAt = 0;
const queries = new Map();

function loadExtractor() {
  if (loading) return loading;
  if (Date.now() < retryAt) return Promise.resolve(null);
  loading = import("@huggingface/transformers")
    .then(({ pipeline }) => pipeline("feature-extraction", model, {
      dtype:"q8",local_files_only:true,session_options:{intraOpNumThreads:2,interOpNumThreads:1},
    }))
    .then(instance => { extractor = instance; return instance; })
    .catch(() => { loading = null; retryAt = Date.now() + 60000; return null; });
  return loading;
}

async function embed(instance, input) {
  const result = await instance(input, { pooling:"mean", normalize:true, truncation:true });
  return result.tolist();
}

export async function queryEmbedding(query, signal) {
  if (!query || signal?.aborted) return null;
  const key = query.trim().toLowerCase();
  if (queries.has(key)) return queries.get(key);
  if (!extractor) {
    void loadExtractor();
    return null;
  }
  try {
    const [vector] = await embed(extractor,key);
    if (queries.size >= 100) queries.delete(queries.keys().next().value);
    const value = JSON.stringify(vector);
    queries.set(key,value);
    return value;
  } catch { return null; }
}

export async function indexVacancyEmbeddings(db) {
  const instance = await loadExtractor();
  if (!instance) return {outcome:"model-unavailable"};
  const {data,error} = await db.rpc("claim_job_embeddings",{p_model:embeddingVersion,p_limit:16});
  if (error) throw error;
  if (!data.length) return {outcome:"idle"};
  const vectors = await embed(instance,data.map(job => job.content));
  const writes = await Promise.all(data.map((job,index) => db.from("job_embeddings").update({
    embedding:JSON.stringify(vectors[index]),
  }).eq("job_id",job.job_id).eq("source_fingerprint",job.fingerprint).eq("attempted_at",job.claimed_at)
    .select("job_id").maybeSingle()));
  if (writes.some(write => write.error)) throw new Error("Could not store vacancy embeddings.");
  return {outcome:"indexed",count:writes.filter(write => write.data).length};
}

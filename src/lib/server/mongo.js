import mongoose from "mongoose";

const MONGODB_URI = process.env.MONGODB_URI;

let cached = globalThis.__careerSphereMongo;
if (!cached) {
  cached = globalThis.__careerSphereMongo = { connection: null, promise: null };
}

export async function connectMongo() {
  if (!MONGODB_URI) throw new Error("MONGODB_URI is not configured.");
  if (cached.connection?.readyState === 1) return cached.connection;
  if (!cached.promise) {
    cached.promise = mongoose.connect(MONGODB_URI, {
      bufferCommands: false,
      serverSelectionTimeoutMS: 12000,
    }).then((instance) => instance.connection).catch((error) => {
      cached.promise = null;
      throw error;
    });
  }
  cached.connection = await cached.promise;
  return cached.connection;
}

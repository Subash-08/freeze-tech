import { MongoClient } from "mongodb";

/** @type {{ ready?: Promise<{ client: MongoClient, db: import("mongodb").Db }> }} */
const connection = globalThis.freezeTechMongo ??= {};

function connect() {
  if (!connection.ready) {
    const uri = process.env.MONGODB_URI?.trim();
    const name = process.env.MONGODB_DB?.trim();
    if (!uri || !/^mongodb(?:\+srv)?:\/\//.test(uri) || !name) {
      throw new Error("Set MONGODB_URI and MONGODB_DB in .env.local.");
    }
    const client = new MongoClient(uri, {
      serverSelectionTimeoutMS: 8000,
      maxPoolSize: 10,
    });
    connection.ready = (async () => {
      try {
        await client.connect();
        const db = client.db(name);
        await Promise.all([
          db.collection("users").createIndex({ email: 1 }, { unique: true }),
          db.collection("sign_in_limits").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
          db.collection("documents").createIndexes([
            { key: { kind: 1, financialYear: 1, numberKey: 1 }, unique: true },
            { key: { kind: 1, date: -1, updatedAt: -1 } },
          ]),
        ]);
        return { client, db };
      } catch (error) {
        await client.close();
        throw error;
      }
    })().catch((error) => {
      connection.ready = undefined;
      throw error;
    });
  }
  return connection.ready;
}

export async function database() {
  return (await connect()).db;
}

export async function closeDatabase() {
  if (!connection.ready) return;
  const { client } = await connection.ready;
  connection.ready = undefined;
  await client.close();
}

import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import nextEnv from "@next/env";
import { MongoServerError } from "mongodb";
import { z } from "zod";
import { closeDatabase, database } from "../lib/database.mjs";
import { hashPassword } from "../lib/password.mjs";

nextEnv.loadEnvConfig(process.cwd());
const configPath = process.argv[2];
const schema = z.object({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  password: z.string().min(12).max(256),
});

try {
  const input = configPath
    ? JSON.parse(await readFile(configPath, "utf8"))
    : { email: process.env.OWNER_EMAIL, password: process.env.OWNER_PASSWORD };
  const config = schema.safeParse(input);
  if (!config.success) {
    throw new Error(configPath
      ? "The account file must contain a valid email and a password with 12 to 256 characters."
      : "Set OWNER_EMAIL to a valid email and OWNER_PASSWORD to a password with 12 to 256 characters in .env.local.");
  }
  const { email, password } = config.data;
  const passwordHash = await hashPassword(password);
  try {
    const result = await (await database()).collection("users").updateOne({ email }, {
      $setOnInsert: { _id: randomUUID(), email, passwordHash },
    }, { upsert: true });
    console.log(result.upsertedCount ? `Created account for ${email}.` : `An account for ${email} already exists.`);
  } catch (error) {
    if (!(error instanceof MongoServerError && error.code === 11000 && error.keyPattern?.email === 1)) throw error;
    console.log(`An account for ${email} already exists.`);
  }
} catch (error) {
  if (error instanceof SyntaxError) console.error("The account configuration must be valid JSON.");
  else if (error instanceof Error && (error.name.startsWith("Mongo") || ("code" in error && error.code === "ECONNREFUSED"))) {
    console.error("Could not create the account in MongoDB. Check the connection settings, Atlas network access, and database user permissions.");
  } else console.error(error instanceof Error ? error.message : "Account creation failed.");
  process.exitCode = 1;
} finally {
  await closeDatabase();
}

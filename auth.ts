import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { MongoServerError } from "mongodb";
import { database } from "@/lib/database.mjs";
import { verifyPassword } from "@/lib/password.mjs";

const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  password: z.string().min(1).max(256),
});
const dummyHash = `${"0".repeat(32)}:${"0".repeat(128)}`;

async function allowAttempt(key: string) {
  const limits = (await database()).collection<{ _id: string; attempts: number; expiresAt: Date }>("sign_in_limits");
  const now = new Date();
  const expired = { $lte: [{ $ifNull: ["$expiresAt", now] }, now] };
  const takeAttempt = (upsert: boolean) => limits.findOneAndUpdate({ _id: key }, [{
    $set: {
      attempts: { $cond: [expired, 1, { $min: [9, { $add: ["$attempts", 1] }] }] },
      expiresAt: { $cond: [expired, new Date(now.getTime() + 15 * 60_000), "$expiresAt"] },
    },
  }], { upsert, returnDocument: "after", projection: { attempts: 1 } });
  try {
    return ((await takeAttempt(true))?.attempts ?? 9) <= 8;
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) {
      return ((await takeAttempt(false))?.attempts ?? 9) <= 8;
    }
    throw error;
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  pages: { signIn: "/login" },
  session: { strategy: "jwt", maxAge: 60 * 60 * 12 },
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(raw) {
        const parsed = credentialsSchema.safeParse(raw);
        if (!parsed.success) return null;
        const { email, password } = parsed.data;
        const db = await database();
        const user = await db.collection<{ _id: string; email: string; passwordHash: string }>("users").findOne({ email });
        const key = user ? email : "unknown";
        if (!await allowAttempt(key)) return null;
        if (!await verifyPassword(password, user?.passwordHash ?? dummyHash) || !user) return null;
        await db.collection<{ _id: string }>("sign_in_limits").deleteOne({ _id: key });
        return { id: user._id, email: user.email };
      },
    }),
  ],
});

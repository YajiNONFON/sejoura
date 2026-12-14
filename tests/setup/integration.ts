import { afterAll, afterEach, beforeAll } from "vitest";
import { createPrismaClient, setDbForTests } from "../../src/shared/db";
import { setAuthProviderForTests } from "../../src/shared/auth/provider";
import { setClockForTests } from "../../src/shared/clock";
import { appUrl } from "./env";
import { FakeAuthProvider } from "./fake-auth";

export const provider = new FakeAuthProvider();
const prisma = createPrismaClient(appUrl());

beforeAll(() => {
  setDbForTests(prisma);
  setAuthProviderForTests(provider);
});
afterEach(() => {
  setClockForTests(null);
  provider.current = null;
  provider.signOuts = [];
  provider.created = [];
  provider.passwordUpdates = [];
});
afterAll(async () => {
  setDbForTests(null);
  setAuthProviderForTests(null);
  await prisma.$disconnect();
});

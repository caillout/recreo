"use server";

import { getStore } from "@/lib/queries";
import { registerTutor, type RegisterTutorResult } from "@/lib/tutors";

export async function registerTutorAction(input: unknown, jury: boolean): Promise<RegisterTutorResult> {
  const store = await getStore();
  return registerTutor(store.id, input, jury === true);
}

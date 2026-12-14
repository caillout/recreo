"use server";

import { refresh } from "next/cache";
import { deleteTutorData, updateChildRules } from "@/lib/tutors";

export async function updateRulesAction(token: string, childId: string, input: { dailyLimit: number; blocked: string[] }) {
  const r = await updateChildRules(token, childId, input);
  if (r.ok) refresh();
  return r;
}

export async function deleteDataAction(token: string) {
  return deleteTutorData(token);
}

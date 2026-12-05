import { Response } from "express";
import { eq } from "drizzle-orm";
import { db } from "../db";
import { schools, sppg } from "../db/skema";

export const getParamString = (value: string | string[] | undefined): string => {
  if (typeof value === "string") return value;
  if (Array.isArray(value) && typeof value[0] === "string") return value[0];
  return "";
};

export const getQueryString = (value: unknown): string | undefined => {
  if (typeof value === "string") return value;
  if (Array.isArray(value) && typeof value[0] === "string") return value[0];
  return undefined;
};

export const invalidUuidResponse = (res: Response, label: string) => {
  return res.status(400).json({
    success: false,
    message: `Format ${label} tidak valid`,
  });
};

export const getAuthenticatedSppg = async (userId: string) => {
  const [sppgData] = await db.select().from(sppg).where(eq(sppg.userId, userId));
  return sppgData ?? null;
};

export const getAuthenticatedSchool = async (userId: string) => {
  const [schoolData] = await db.select().from(schools).where(eq(schools.userId, userId));
  return schoolData ?? null;
};

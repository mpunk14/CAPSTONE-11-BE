import { and, desc, eq } from "drizzle-orm";
import { db } from "../db";
import { schoolReports } from "../db/skema";
import { CreateLaporanDTO, LaporanFilters } from "../types/laporan.type";

export const createLaporanService = async (data: CreateLaporanDTO) => {
  const [newLaporan] = await db
    .insert(schoolReports)
    .values({
      schoolId: data.schoolId,
      sppgId: data.sppgId,
      note: data.note,
      rating: data.rating ?? null,
      status: data.status,
    })
    .returning();

  return newLaporan;
};

export const getSemuaLaporanService = async (filters: LaporanFilters = {}) => {
  const conditions = [];

  if (filters.sppgId) {
    conditions.push(eq(schoolReports.sppgId, filters.sppgId));
  }

  if (filters.schoolId) {
    conditions.push(eq(schoolReports.schoolId, filters.schoolId));
  }

  const query = db.select().from(schoolReports);
  const filteredQuery = conditions.length > 0 ? query.where(and(...conditions)) : query;

  return filteredQuery.orderBy(desc(schoolReports.submittedAt));
};

export const getLaporanByIdService = async (id: string) => {
  const [report] = await db.select().from(schoolReports).where(eq(schoolReports.id, id));
  return report;
};

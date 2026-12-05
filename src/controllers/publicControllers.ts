import { Request, Response } from "express";
import { and, desc, eq } from "drizzle-orm";
import { db } from "../db/index";
import { sppg, schools, menus, articles, notifications } from "../db/skema";
import { isUuid } from "../utils/uuid";
import { createStudentCount } from "../utils/formatters";
import { getParamString, getQueryString, invalidUuidResponse } from "../utils/request";

type SppgRow = typeof sppg.$inferSelect;
type SchoolRow = typeof schools.$inferSelect;

const parseCoordinate = (value: string | number | null | undefined) => {
  if (value === null || value === undefined || value === "") return null;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const normalizeSppgForPublicMap = (partnerSppg: SppgRow | null) => {
  if (!partnerSppg) return null;

  const lat = parseCoordinate(partnerSppg.lat);
  const lng = parseCoordinate(partnerSppg.lng);

  return {
    ...partnerSppg,
    sppgId: partnerSppg.id,
    sppgName: partnerSppg.name,
    nama: partnerSppg.name,
    alamat: partnerSppg.address,
    kapasitas: partnerSppg.capacityPerDay ?? 0,
    location: partnerSppg.address,
    latitude: lat,
    longitude: lng,
    coordinates: { lat, lng },
  };
};

const enrichSchoolForPublicMap = (school: SchoolRow, partnerSppg: SppgRow | null = null) => {
  const studentCount = createStudentCount(school);
  const schoolLat = parseCoordinate(school.lat);
  const schoolLng = parseCoordinate(school.lng);
  const sppgLat = parseCoordinate(partnerSppg?.lat);
  const sppgLng = parseCoordinate(partnerSppg?.lng);
  const partnerSppgName = partnerSppg?.name ?? null;

  return {
    ...school,
    nama: school.schoolName,
    alamat: school.address,
    siswa: studentCount,
    studentCount,
    studentsCount: studentCount,
    jumlahSiswa: studentCount,
    capacity: studentCount,
    sppgName: partnerSppgName,
    partnerSppgName,
    affiliatedKitchen: partnerSppgName,
    sppg: normalizeSppgForPublicMap(partnerSppg),
    location: school.address,
    latitude: schoolLat,
    longitude: schoolLng,
    coordinates: { lat: schoolLat, lng: schoolLng },
    mapOverlay: {
      school: {
        id: school.id,
        name: school.schoolName,
        address: school.address,
        lat: schoolLat,
        lng: schoolLng,
        studentCount,
      },
      sppg: partnerSppg
        ? {
            id: partnerSppg.id,
            name: partnerSppg.name,
            address: partnerSppg.address,
            lat: sppgLat,
            lng: sppgLng,
          }
        : null,
      connection:
        partnerSppg && schoolLat !== null && schoolLng !== null && sppgLat !== null && sppgLng !== null
          ? {
              from: { lat: sppgLat, lng: sppgLng },
              to: { lat: schoolLat, lng: schoolLng },
              type: "sppg-school",
            }
          : null,
    },
  };
};

export const getAllSekolah = async (_req: Request, res: Response) => {
  try {
    const [schoolRows, sppgRows] = await Promise.all([
      db.select().from(schools),
      db.select().from(sppg),
    ]);

    const sppgById = new Map(sppgRows.map((item) => [item.id, item]));
    const data = schoolRows.map((school) =>
      enrichSchoolForPublicMap(school, school.sppgId ? sppgById.get(school.sppgId) ?? null : null),
    );
    return res.json({ success: true, data });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Internal Server Error" });
  }
};

export const getMenu = async (req: Request, res: Response) => {
  try {
    const sppgId =
      getParamString(req.params.sppgId) ||
      getQueryString(req.query.sppgId) ||
      getQueryString(req.query.sppg_id);
    const schoolId = getQueryString(req.query.schoolId) ?? getQueryString(req.query.sekolah_id);

    if (sppgId && !isUuid(sppgId)) return invalidUuidResponse(res, "ID SPPG");
    if (schoolId && !isUuid(schoolId)) return invalidUuidResponse(res, "ID Sekolah");

    if (sppgId) {
      const data = await db.select().from(menus).where(eq(menus.sppgId, sppgId));
      return res.json({ success: true, data });
    }

    if (schoolId) {
      const [school] = await db.select({ sppgId: schools.sppgId }).from(schools).where(eq(schools.id, schoolId));
      if (!school || !school.sppgId) return res.json({ success: true, data: [] });

      const data = await db.select().from(menus).where(eq(menus.sppgId, school.sppgId));
      return res.json({ success: true, data });
    }

    const data = await db.select().from(menus);
    return res.json({ success: true, data });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Internal Server Error" });
  }
};

export const getAllArtikel = async (_req: Request, res: Response) => {
  try {
    const data = await db.select().from(articles);
    return res.json({ success: true, data });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Internal Server Error" });
  }
};

export const getArtikelById = async (req: Request, res: Response) => {
  try {
    const id = getParamString(req.params.id);
    if (!isUuid(id)) return invalidUuidResponse(res, "ID Artikel");

    const [data] = await db.select().from(articles).where(eq(articles.id, id));
    if (!data) return res.status(404).json({ success: false, message: "Artikel tidak ditemukan" });

    return res.json({ success: true, data });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Internal Server Error" });
  }
};

export const getNotifikasi = async (req: Request, res: Response) => {
  try {
    const sppgId = getQueryString(req.query.sppgId) ?? getQueryString(req.query.sppg_id);
    const schoolId = getQueryString(req.query.schoolId) ?? getQueryString(req.query.sekolah_id);

    if (sppgId && !isUuid(sppgId)) return invalidUuidResponse(res, "ID SPPG");
    if (schoolId && !isUuid(schoolId)) return invalidUuidResponse(res, "ID Sekolah");

    const conditions = [];
    if (sppgId) conditions.push(eq(notifications.sppgId, sppgId));
    if (schoolId) conditions.push(eq(notifications.schoolId, schoolId));

    const query = db.select().from(notifications);
    const filteredQuery = conditions.length > 0 ? query.where(and(...conditions)) : query;
    const data = await filteredQuery.orderBy(desc(notifications.createdAt));

    return res.json({ success: true, data });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Internal Server Error" });
  }
};

export const updateNotifikasiStatus = async (req: Request, res: Response) => {
  try {
    const id = getParamString(req.params.id);
    if (!isUuid(id)) return invalidUuidResponse(res, "ID Notifikasi");

    const nextStatus = typeof req.body?.status === "string" ? req.body.status : "";
    const allowedStatuses = ["new", "received", "reviewed"] as const;

    if (!allowedStatuses.includes(nextStatus as (typeof allowedStatuses)[number])) {
      return res.status(400).json({ success: false, message: "Status tidak valid" });
    }

    const [updatedNotification] = await db
      .update(notifications)
      .set({ status: nextStatus as (typeof allowedStatuses)[number] })
      .where(eq(notifications.id, id))
      .returning();

    if (!updatedNotification) {
      return res.status(404).json({ success: false, message: "Notifikasi tidak ditemukan" });
    }

    return res.json({ success: true, data: updatedNotification });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Internal Server Error" });
  }
};

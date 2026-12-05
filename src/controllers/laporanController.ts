import { Request, Response } from "express";
import { createLaporanService, getSemuaLaporanService, getLaporanByIdService } from "../services/laporan.service";
import { LaporanStatus } from "../types/laporan.type";
import { isUuid } from "../utils/uuid";
import { getAuthenticatedSchool, getParamString, getQueryString, invalidUuidResponse } from "../utils/request";

const parseRating = (value: unknown): number | null | undefined => {
  if (value === undefined || value === null || value === "") return undefined;
  const rating = Number(value);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return null;
  return rating;
};

export const createLaporan = async (req: Request, res: Response): Promise<any> => {
  try {
    const userId = req.user?.id;
    const note = req.body.note ?? req.body.catatan;
    const rating = parseRating(req.body.rating);

    if (!userId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    if (!note || typeof note !== "string" || !note.trim()) {
      return res.status(400).json({ success: false, message: "Catatan wajib diisi" });
    }

    if (rating === null) {
      return res.status(400).json({ success: false, message: "Rating harus berupa angka 1 sampai 5" });
    }

    const school = await getAuthenticatedSchool(userId);

    if (!school) {
      return res.status(404).json({ success: false, message: "Data sekolah milik user ini tidak ditemukan" });
    }

    if (!school.sppgId) {
      return res.status(400).json({ success: false, message: "Sekolah belum terhubung dengan SPPG" });
    }

    const payload = {
      note: note.trim(),
      status: "submitted" as LaporanStatus,
      sppgId: school.sppgId,
      schoolId: school.id,
      rating,
    };

    const result = await createLaporanService(payload);

    return res.status(201).json({
      success: true,
      message: "Laporan berhasil dibuat",
      data: result,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Internal Server Error" });
  }
};

export const getLaporan = async (req: Request, res: Response): Promise<any> => {
  try {
    const sppgId = getQueryString(req.query.sppgId) ?? getQueryString(req.query.sppg_id);
    const schoolId =
      getQueryString(req.query.schoolId) ??
      getQueryString(req.query.school_id) ??
      getQueryString(req.query.sekolah_id);

    if (sppgId && !isUuid(sppgId)) {
      return invalidUuidResponse(res, "ID SPPG");
    }

    if (schoolId && !isUuid(schoolId)) {
      return invalidUuidResponse(res, "ID Sekolah");
    }

    const result = await getSemuaLaporanService({ sppgId, schoolId });

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Internal Server Error" });
  }
};

export const getLaporanById = async (req: Request, res: Response): Promise<any> => {
  try {
    const id = getParamString(req.params.id);

    if (!isUuid(id)) {
      return invalidUuidResponse(res, "ID");
    }

    const result = await getLaporanByIdService(id);

    if (!result) {
      return res.status(404).json({ success: false, message: "Data Laporan tidak ditemukan" });
    }

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Internal Server Error" });
  }
};

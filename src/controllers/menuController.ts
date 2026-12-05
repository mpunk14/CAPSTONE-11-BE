import { Request, Response } from "express";
import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "../db";
import { menus } from "../db/skema";
import {
  CsvValidationError,
  ParsedMenuCsvRow,
  ParsedNutritionCsvRow,
  parseMenuCsvContent,
  parseNutritionCsvContent,
} from "../services/csvParserService";
import { getAuthenticatedSppg } from "../utils/request";

type CsvUpsertConfig<TRow extends { menuDate: string }> = {
  parse: (content: string) => TRow[];
  successMessage: string;
  buildUpdateSet: (row: TRow) => Partial<typeof menus.$inferInsert>;
  buildInsertValues: (sppgId: string, row: TRow) => typeof menus.$inferInsert;
};

const handleMenuCsvUpsert = async <TRow extends { menuDate: string }>(
  req: Request,
  res: Response,
  config: CsvUpsertConfig<TRow>,
): Promise<any> => {
  const file = req.file as Express.Multer.File | undefined;
  const fileName = file?.originalname ?? "unknown.csv";

  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    if (!file) {
      return res.status(400).json({ success: false, message: "File CSV wajib diunggah" });
    }

    const sppgData = await getAuthenticatedSppg(userId);
    if (!sppgData) {
      return res.status(404).json({ success: false, message: "Data SPPG milik user ini tidak ditemukan" });
    }

    const rows = config.parse(file.buffer.toString("utf-8"));
    const uniqueDates = Array.from(new Set(rows.map((row) => row.menuDate)));

    const { insertedRows, updatedRows } = await db.transaction(async (tx) => {
      const existingRows = await tx
        .select({ menuDate: menus.menuDate })
        .from(menus)
        .where(and(eq(menus.sppgId, sppgData.id), inArray(menus.menuDate, uniqueDates)));

      const existingDates = new Set(existingRows.map((row) => String(row.menuDate)));
      const toInsert: Array<typeof menus.$inferInsert> = [];
      let updatedCount = 0;

      for (const row of rows) {
        if (existingDates.has(row.menuDate)) {
          await tx
            .update(menus)
            .set({
              ...config.buildUpdateSet(row),
              updatedAt: new Date(),
            })
            .where(and(eq(menus.sppgId, sppgData.id), eq(menus.menuDate, row.menuDate)));
          updatedCount += 1;
        } else {
          existingDates.add(row.menuDate);
          toInsert.push(config.buildInsertValues(sppgData.id, row));
        }
      }

      if (toInsert.length > 0) {
        await tx.insert(menus).values(toInsert);
      }

      return { insertedRows: toInsert.length, updatedRows: updatedCount };
    });

    return res.status(201).json({
      success: true,
      message: config.successMessage,
      data: {
        fileName,
        uploadedRows: rows.length,
        insertedRows,
        updatedRows,
      },
    });
  } catch (error) {
    if (error instanceof CsvValidationError) {
      return res.status(400).json({ success: false, message: error.message });
    }

    return res.status(500).json({ success: false, message: "Internal Server Error" });
  }
};

export const uploadMenuCsv = (req: Request, res: Response) =>
  handleMenuCsvUpsert<ParsedMenuCsvRow>(req, res, {
    parse: parseMenuCsvContent,
    successMessage: "CSV menu berhasil diunggah",
    buildUpdateSet: (row) => ({
      rice: row.rice,
      sideDish: row.sideDish,
      fruit: row.fruit,
      calories: row.calories ?? undefined,
      protein: row.protein ?? undefined,
      carbohydrate: row.carbohydrate ?? undefined,
      fat: row.fat ?? undefined,
      fiber: row.fiber ?? undefined,
    }),
    buildInsertValues: (sppgId, row) => ({
      sppgId,
      menuDate: row.menuDate,
      rice: row.rice,
      sideDish: row.sideDish,
      fruit: row.fruit,
      calories: row.calories ?? null,
      protein: row.protein ?? null,
      carbohydrate: row.carbohydrate ?? null,
      fat: row.fat ?? null,
      fiber: row.fiber ?? null,
    }),
  });

export const uploadNutritionCsv = (req: Request, res: Response) =>
  handleMenuCsvUpsert<ParsedNutritionCsvRow>(req, res, {
    parse: parseNutritionCsvContent,
    successMessage: "CSV nutrisi berhasil diunggah",
    buildUpdateSet: (row) => ({
      calories: row.calories,
      protein: row.protein,
      carbohydrate: row.carbohydrate,
      fat: row.fat,
      fiber: row.fiber,
    }),
    buildInsertValues: (sppgId, row) => ({
      sppgId,
      menuDate: row.menuDate,
      rice: null,
      sideDish: null,
      fruit: null,
      calories: row.calories,
      protein: row.protein,
      carbohydrate: row.carbohydrate,
      fat: row.fat,
      fiber: row.fiber,
    }),
  });

export const getMenuRiwayat = async (req: Request, res: Response): Promise<any> => {
  try {
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    const sppgData = await getAuthenticatedSppg(userId);
    if (!sppgData) {
      return res.status(404).json({ success: false, message: "Data SPPG milik user ini tidak ditemukan" });
    }

    const rows = await db
      .select({
        uploadDate: menus.updatedAt,
      })
      .from(menus)
      .where(eq(menus.sppgId, sppgData.id))
      .orderBy(desc(menus.updatedAt));

    const data = rows.map((row) => ({
      uploadDate: row.uploadDate,
      fileName: "menu-upload.csv",
      status: "success",
      rowCount: 1,
    }));

    return res.status(200).json({
      success: true,
      data,
    });
  } catch {
    return res.status(500).json({ success: false, message: "Internal Server Error" });
  }
};

import { Request, Response } from "express";
import { CloudinaryMulterFile, resolveCloudinaryImageUrl } from "../utils/formatters";

export const testUpload = async (req: Request, res: Response): Promise<any> => {
  try {
    const file = req.file as CloudinaryMulterFile | undefined;

    if (!file) {
      return res.status(400).json({
        success: false,
        message: "File gambar wajib diunggah",
      });
    }

    const imageUrl = resolveCloudinaryImageUrl(file);

    if (!imageUrl) {
      return res.status(400).json({
        success: false,
        message: "Upload gambar ke Cloudinary gagal. Coba unggah ulang.",
      });
    }

    return res.status(201).json({
      success: true,
      imageUrl,
      publicId: file.public_id,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};

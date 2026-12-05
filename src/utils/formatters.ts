import { cloudinary } from "../config/cloudinary";
import { schoolReports, schools } from "../db/skema";

type SchoolCountSource = Pick<typeof schools.$inferSelect, "studentCount" | "npsn">;
type RatingSource = Pick<typeof schoolReports.$inferSelect, "rating">;

export type CloudinaryMulterFile = Express.Multer.File & {
  secure_url?: string;
  path?: string;
  url?: string;
  filename?: string;
  public_id?: string;
};

export const formatDateLabel = (dateValue: string | Date) => {
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "2-digit",
    month: "long",
  });
};

export const createStudentCount = (school: SchoolCountSource) => {
  if (typeof school.studentCount === "number") return school.studentCount;
  const seed = Number(school.npsn.slice(-2));
  return Number.isFinite(seed) ? 300 + seed * 4 : 360;
};

export const averageRating = (reports: RatingSource[], fallback = 4.8) => {
  const ratings = reports
    .map((report) => report.rating)
    .filter((rating): rating is number => typeof rating === "number");

  if (!ratings.length) return fallback;
  const total = ratings.reduce((sum, rating) => sum + rating, 0);
  return Number((total / ratings.length).toFixed(1));
};

export const isHttpUrl = (value: string) => /^https?:\/\//i.test(value);

export const resolveCloudinaryImageUrl = (file?: CloudinaryMulterFile): string | null => {
  const directUrl = file?.secure_url ?? file?.path ?? file?.url ?? null;
  if (directUrl && isHttpUrl(directUrl)) return directUrl;

  const publicId = file?.public_id ?? file?.filename ?? null;
  if (publicId && typeof publicId === "string") {
    const builtUrl = cloudinary.url(publicId, { secure: true });
    if (builtUrl && isHttpUrl(builtUrl)) return builtUrl;
  }

  return null;
};

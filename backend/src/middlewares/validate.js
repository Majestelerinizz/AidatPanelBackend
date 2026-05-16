import { z } from "zod";

/**
 * Zod schema validation middleware'i oluşturur
 * @param {z.ZodSchema} schema - Zod schema objesi
 * @returns {Function} Express middleware
 * 
 * Kullanım:
 * router.post("/register", validate(registerSchema), register);
 */
export const validate = (schema) => {
  return (req, res, next) => {
    try {
      if (!req.validated) req.validated = {};

      if (schema.body) {
        const parsed = schema.body.parse(req.body);
        req.validated.body = parsed;
        req.body = parsed;
      }

      if (schema.query) {
        const parsed = schema.query.parse(req.query);
        req.validated.query = parsed;
        // Express 5: req.query salt okunur; atama yapılamaz.
      }

      if (schema.params) {
        const parsed = schema.params.parse(req.params);
        req.validated.params = parsed;
        try {
          req.params = parsed;
        } catch {
          // Express 5'te req.params salt okunur olabilir; doğrulama yine yapıldı.
        }
      }

      next();
    } catch (error) {
      next(error);
    }
  };
};

/**
 * Auth endpoint'leri için validation schemaları
 */
export const authSchemas = {
  register: {
    body: z.object({
      name: z
        .string()
        .min(2, "İsim en az 2 karakter olmalıdır")
        .max(50, "İsim en fazla 50 karakter olabilir"),
      email: z
        .string()
        .email("Geçerli bir email adresi giriniz"),
      password: z
        .string()
        .min(6, "Şifre en az 6 karakter olmalıdır")
        .max(100, "Şifre en fazla 100 karakter olabilir"),
    }),
  },

  login: {
    body: z.object({
      identifier: z
        .string()
        .min(1, "Email veya telefon numarası gereklidir"),
      password: z
        .string()
        .min(1, "Şifre gereklidir"),
    }),
  },

  refreshToken: {
    body: z.object({
      refreshToken: z.string().min(1, "Refresh token gereklidir"),
    }),
  },

  updateFcmToken: {
    body: z.object({
      fcmToken: z.preprocess(
        (val) => (val === "" ? null : val),
        z.union([
          z.string().min(10, "Geçerli bir FCM token giriniz").max(4096),
          z.null(),
        ])
      ),
    }),
  },

  join: {
    body: z.object({
      name: z
        .string()
        .min(2, "İsim en az 2 karakter olmalıdır")
        .max(50, "İsim en fazla 50 karakter olabilir"),
      email: z
        .string()
        .email("Geçerli bir email adresi giriniz"),
      password: z
        .string()
        .min(6, "Şifre en az 6 karakter olmalıdır")
        .max(100, "Şifre en fazla 100 karakter olabilir"),
      inviteCode: z
        .string()
        .min(1, "Davet kodu gereklidir")
        .max(20, "Davet kodu en fazla 20 karakter olabilir"),
    }),
  },
};

/**
 * Building endpoint'leri için validation schemaları
 * Yusuf'un kullanması için hazır
 */
export const buildingSchemas = {
  create: {
    body: z.object({
      name: z
        .string()
        .min(2, "Bina adı en az 2 karakter olmalıdır")
        .max(100, "Bina adı en fazla 100 karakter olabilir"),
      address: z
        .string()
        .min(5, "Adres en az 5 karakter olmalıdır")
        .max(200, "Adres en fazla 200 karakter olabilir"),
      city: z
        .string()
        .min(2, "Şehir en az 2 karakter olmalıdır")
        .max(50, "Şehir en fazla 50 karakter olabilir"),
    }),
  },

  update: {
    params: z.object({
      id: z.string().uuid("Geçerli bir ID giriniz"),
    }),
    body: z.object({
      name: z
        .string()
        .min(2, "Bina adı en az 2 karakter olmalıdır")
        .max(100, "Bina adı en fazla 100 karakter olabilir")
        .optional(),
      address: z
        .string()
        .min(5, "Adres en az 5 karakter olmalıdır")
        .max(200, "Adres en fazla 200 karakter olabilir")
        .optional(),
      city: z
        .string()
        .min(2, "Şehir en az 2 karakter olmalıdır")
        .max(50, "Şehir en fazla 50 karakter olabilir")
        .optional(),
    }),
  },

  getById: {
    params: z.object({
      id: z.string().uuid("Geçerli bir ID giriniz"),
    }),
  },

  delete: {
    params: z.object({
      id: z.string().uuid("Geçerli bir ID giriniz"),
    }),
  },
};

/**
 * Apartment endpoint'leri için validation schemaları
 */
export const apartmentSchemas = {
  create: {
    params: z.object({
      buildingId: z.string().uuid("Geçerli bir bina ID'si giriniz"),
    }),
    body: z.object({
      number: z
        .string()
        .min(1, "Daire numarası gereklidir")
        .max(10, "Daire numarası en fazla 10 karakter olabilir"),
      floor: z
        .number()
        .int("Kat tam sayı olmalıdır")
        .min(-5, "Kat -5'ten küçük olamaz")
        .max(200, "Kat 200'den büyük olamaz")
        .optional(),
    }),
  },

  getByBuilding: {
    params: z.object({
      buildingId: z.string().uuid("Geçerli bir bina ID'si giriniz"),
    }),
  },

  delete: {
    params: z.object({
      buildingId: z.string().uuid("Geçerli bir bina ID'si giriniz"),
      id: z.string().uuid("Geçerli bir daire ID'si giriniz"),
    }),
  },

  update: {
    params: z.object({
      buildingId: z.string().uuid("Geçerli bir bina ID'si giriniz"),
      id: z.string().uuid("Geçerli bir daire ID'si giriniz"),
    }),
    body: z.object({
      number: z
        .string()
        .min(1, "Daire numarası gereklidir")
        .max(10, "Daire numarası en fazla 10 karakter olabilir")
        .optional(),
      floor: z
        .number()
        .int("Kat tam sayı olmalıdır")
        .min(-5, "Kat -5'ten küçük olamaz")
        .max(200, "Kat 200'den büyük olamaz")
        .optional(),
    }),
  },
};

const ticketCategoryEnum = z.enum([
  "ELECTRIC",
  "WATER",
  "ELEVATOR",
  "CLEANING",
  "SECURITY",
  "OTHER",
]);

const ticketPriorityEnum = z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]);

const ticketStatusEnum = z.enum(["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"]);

/** electric | ELECTRIC vb. → Prisma enum değeri */
const ticketCategoryInput = z.preprocess((val) => {
  if (typeof val !== "string") return val;
  const map = {
    electric: "ELECTRIC",
    water: "WATER",
    elevator: "ELEVATOR",
    cleaning: "CLEANING",
    security: "SECURITY",
    other: "OTHER",
  };
  const k = val.trim().toLowerCase();
  if (map[k]) return map[k];
  return val.trim().toUpperCase();
}, ticketCategoryEnum);

const ticketPriorityInput = z.preprocess((val) => {
  if (typeof val !== "string") return val;
  const map = {
    low: "LOW",
    medium: "MEDIUM",
    high: "HIGH",
    urgent: "URGENT",
  };
  const k = val.trim().toLowerCase();
  if (map[k]) return map[k];
  return val.trim().toUpperCase();
}, ticketPriorityEnum);

const ticketStatusInput = z.preprocess((val) => {
  if (typeof val !== "string") return val;
  const v = val.trim();
  const lower = v.toLowerCase().replace(/-/g, "_");
  if (lower === "open") return "OPEN";
  if (lower === "inprogress" || lower === "in_progress") return "IN_PROGRESS";
  if (lower === "resolved") return "RESOLVED";
  if (lower === "closed") return "CLOSED";
  return v.toUpperCase();
}, ticketStatusEnum);

const paginationQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const ticketSchemas = {
  create: {
    body: z.object({
      title: z.string().min(3, "Başlık en az 3 karakter olmalıdır").max(200, "Başlık en fazla 200 karakter olabilir"),
      description: z
        .string()
        .min(10, "Açıklama en az 10 karakter olmalıdır")
        .max(5000, "Açıklama en fazla 5000 karakter olabilir"),
      category: ticketCategoryInput,
      priority: ticketPriorityInput.optional(),
      apartmentId: z.string().uuid("Geçerli bir daire ID'si giriniz").optional(),
      imageUrls: z.array(z.string().max(2000)).max(5, "En fazla 5 görsel URL'si").optional(),
    }),
  },

  listMy: {
    query: paginationQuery.extend({
      status: ticketStatusInput.optional(),
      category: ticketCategoryInput.optional(),
      priority: ticketPriorityInput.optional(),
    }),
  },

  managerList: {
    query: paginationQuery.extend({
      buildingId: z.string().uuid("Geçerli bir bina ID'si giriniz").optional(),
      status: ticketStatusInput.optional(),
      category: ticketCategoryInput.optional(),
      priority: ticketPriorityInput.optional(),
    }),
  },

  ticketIdParams: {
    params: z.object({
      id: z.string().uuid("Geçerli bir talep ID'si giriniz"),
    }),
  },

  updateStatus: {
    params: z.object({
      id: z.string().uuid("Geçerli bir talep ID'si giriniz"),
    }),
    body: z.object({
      status: ticketStatusInput,
    }),
  },

  addComment: {
    params: z.object({
      id: z.string().uuid("Geçerli bir talep ID'si giriniz"),
    }),
    body: z.object({
      message: z
        .string()
        .min(1, "Mesaj gereklidir")
        .max(2000, "Mesaj en fazla 2000 karakter olabilir"),
    }),
  },

  listComments: {
    params: z.object({
      id: z.string().uuid("Geçerli bir talep ID'si giriniz"),
    }),
  },

  assignTicket: {
    params: z.object({
      id: z.string().uuid("Geçerli bir talep ID'si giriniz"),
    }),
    body: z.object({
      assignedToUserId: z.union([
        z.string().uuid("Geçerli bir kullanıcı ID'si giriniz"),
        z.null(),
      ]),
    }),
  },
};

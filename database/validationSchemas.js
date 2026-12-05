import { z } from 'zod';

export const archiveCategorySchema = z.object({
  name_ar: z.string().trim().min(1).max(160).optional(),
  name_en: z.string().trim().min(1).max(160).optional(),
  code: z.string().trim().max(40).optional(),
  color: z.string().trim().max(32).default('#0d9488'),
  icon: z.string().trim().max(64).default('folder'),
  retention_days: z.coerce.number().int().min(1).max(36500).default(1825),
  requires_expiry: z.union([z.boolean(), z.number().int().min(0).max(1)]).optional().default(0),
  user_name: z.string().trim().max(160).optional()
}).refine(data => Boolean(data.name_ar || data.name_en), {
  message: 'Either name_ar or name_en is required'
});

export const archiveWorkflowSchema = z.object({
  name: z.string().trim().min(1).max(200),
  trigger_event: z.enum(['document_uploaded', 'document_archived', 'document_expiring']).default('document_uploaded'),
  webhook_url: z.string().trim().max(500).optional().default(''),
  description: z.string().trim().max(500).optional().default(''),
  is_active: z.union([z.boolean(), z.number().int().min(0).max(1)]).optional().default(1),
  user_name: z.string().trim().max(160).optional()
});

export const archiveDocumentPatchSchema = z.object({
  title: z.string().trim().min(1).max(255).optional(),
  description: z.string().max(5000).nullable().optional(),
  category_id: z.coerce.number().int().positive().nullable().optional(),
  issue_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  expiry_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  tags: z.string().max(500).nullable().optional(),
  ocr_text: z.string().max(50000).nullable().optional(),
  status: z.enum(['active', 'archived']).optional(),
  user_name: z.string().trim().max(160).optional()
});

export const loginPayloadSchema = z.object({
  username: z.string().trim().min(1).max(120),
  password: z.string().min(1).max(255)
});

export function validateBody(schema) {
  return (req, res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Validation failed',
        issues: parsed.error.issues.map(i => ({ path: i.path.join('.'), message: i.message }))
      });
    }
    req.body = parsed.data;
    next();
  };
}

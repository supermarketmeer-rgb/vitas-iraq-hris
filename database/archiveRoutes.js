import multer from 'multer';
import path from 'path';
import {
  archiveCategorySchema,
  archiveWorkflowSchema,
  archiveDocumentPatchSchema,
  validateBody
} from './validationSchemas.js';

const DEFAULT_CATEGORIES = [
  { name_ar: 'عقود العمل والتعيين', name_en: 'Employment Contracts', code: 'CONTRACT', color: '#0d9488', icon: 'description', retention_days: 3650, requires_expiry: 1 },
  { name_ar: 'الهويات وجوازات السفر', name_en: 'National ID & Passports', code: 'ID_PASS', color: '#2563eb', icon: 'badge', retention_days: 1825, requires_expiry: 1 },
  { name_ar: 'الشهادات العلمية والأكاديمية', name_en: 'Academic Certificates', code: 'CERT', color: '#7c3aed', icon: 'school', retention_days: 3650, requires_expiry: 0 },
  { name_ar: 'الأوامر الإدارية والتنقلات', name_en: 'Admin Orders & Transfers', code: 'ADMIN_ORD', color: '#0284c7', icon: 'gavel', retention_days: 3650, requires_expiry: 0 },
  { name_ar: 'التقارير الطبية والصحية', name_en: 'Medical Reports', code: 'MEDICAL', color: '#dc2626', icon: 'medical_services', retention_days: 1825, requires_expiry: 1 },
  { name_ar: 'تقييمات الأداء والترقيات', name_en: 'Performance Reviews', code: 'PERF', color: '#d97706', icon: 'trending_up', retention_days: 3650, requires_expiry: 0 },
  { name_ar: 'الوثائق المالية والضريبية', name_en: 'Financial & Tax Documents', code: 'FIN_TAX', color: '#059669', icon: 'receipt_long', retention_days: 2555, requires_expiry: 0 },
  { name_ar: 'مستندات وملفات أخرى', name_en: 'Other Documents', code: 'OTHER', color: '#64748b', icon: 'folder', retention_days: 1825, requires_expiry: 0 }
];

const archiveUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 }, // 15MB max (fits safely in MySQL MEDIUMBLOB)
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const allowedExts = new Set(['.pdf', '.jpg', '.jpeg', '.png', '.webp', '.doc', '.docx', '.xls', '.xlsx', '.txt']);
    if (allowedExts.has(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported file type. Allowed: PDF, JPG, PNG, WEBP, DOC, DOCX, XLS, XLSX, TXT.'));
    }
  }
});

export function mountArchiveRoutes(app, db) {
  const promiseDb = db.promise();
  let tablesInitialized = false;

  async function ensureArchiveTables() {
    if (tablesInitialized) return;

    await promiseDb.query(`
      CREATE TABLE IF NOT EXISTS archive_categories (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name_ar VARCHAR(160) NOT NULL,
        name_en VARCHAR(160) NOT NULL,
        code VARCHAR(40) NOT NULL,
        color VARCHAR(32) DEFAULT '#0d9488',
        icon VARCHAR(64) DEFAULT 'folder',
        retention_days INT DEFAULT 1825,
        requires_expiry TINYINT(1) DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await promiseDb.query(`
      CREATE TABLE IF NOT EXISTS archive_documents (
        id INT AUTO_INCREMENT PRIMARY KEY,
        employee_id VARCHAR(64) NULL,
        employee_name VARCHAR(255) NULL,
        badge_no VARCHAR(64) NULL,
        category_id INT NULL,
        title VARCHAR(255) NOT NULL,
        description TEXT NULL,
        file_name VARCHAR(255) NOT NULL,
        file_mime VARCHAR(128) DEFAULT 'application/octet-stream',
        file_size INT DEFAULT 0,
        file_data MEDIUMBLOB NULL,
        issue_date DATE NULL,
        expiry_date DATE NULL,
        tags VARCHAR(500) NULL,
        ocr_text MEDIUMTEXT NULL,
        status ENUM('active', 'archived') DEFAULT 'active',
        uploaded_by VARCHAR(160) DEFAULT 'System Admin',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_archive_emp (employee_id),
        INDEX idx_archive_cat (category_id),
        INDEX idx_archive_exp (expiry_date),
        INDEX idx_archive_status (status)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await promiseDb.query(`
      CREATE TABLE IF NOT EXISTS archive_workflows (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(200) NOT NULL,
        trigger_event VARCHAR(80) NOT NULL DEFAULT 'document_uploaded',
        webhook_url VARCHAR(500) NULL,
        description VARCHAR(500) NULL,
        is_active TINYINT(1) DEFAULT 1,
        last_triggered_at TIMESTAMP NULL,
        last_status VARCHAR(80) NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await promiseDb.query(`
      CREATE TABLE IF NOT EXISTS archive_audit_logs (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_name VARCHAR(160) DEFAULT 'System Admin',
        user_role VARCHAR(80) DEFAULT 'Admin',
        action VARCHAR(64) NOT NULL,
        document_id INT NULL,
        document_title VARCHAR(255) NULL,
        employee_name VARCHAR(255) NULL,
        details TEXT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_audit_action (action),
        INDEX idx_audit_created (created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // Seed default categories if empty
    const [[{ cnt }]] = await promiseDb.query('SELECT COUNT(*) AS cnt FROM archive_categories');
    if (cnt === 0) {
      for (const c of DEFAULT_CATEGORIES) {
        await promiseDb.query(
          `INSERT INTO archive_categories (name_ar, name_en, code, color, icon, retention_days, requires_expiry)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [c.name_ar, c.name_en, c.code, c.color, c.icon, c.retention_days, c.requires_expiry]
        );
      }
    }

    tablesInitialized = true;
  }

  async function writeAudit({ user_name = 'System Admin', user_role = 'Admin', action, document_id = null, document_title = null, employee_name = null, details = null }) {
    try {
      await promiseDb.query(
        `INSERT INTO archive_audit_logs (user_name, user_role, action, document_id, document_title, employee_name, details)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [user_name, user_role, action, document_id, document_title, employee_name, details]
      );
    } catch (e) {
      console.warn('[Archive Audit] Failed to log:', e.message);
    }
  }

  async function fireWebhooks(triggerEvent, payload) {
    try {
      const [workflows] = await promiseDb.query(
        'SELECT * FROM archive_workflows WHERE is_active = 1 AND trigger_event = ? AND webhook_url IS NOT NULL AND webhook_url != ""',
        [triggerEvent]
      );
      for (const wf of workflows) {
        try {
          const resp = await fetch(wf.webhook_url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ event: triggerEvent, workflow: wf.name, timestamp: new Date().toISOString(), data: payload })
          });
          await promiseDb.query(
            'UPDATE archive_workflows SET last_triggered_at = NOW(), last_status = ? WHERE id = ?',
            [resp.ok ? `OK (${resp.status})` : `HTTP ${resp.status}`, wf.id]
          );
        } catch (err) {
          await promiseDb.query(
            'UPDATE archive_workflows SET last_triggered_at = NOW(), last_status = ? WHERE id = ?',
            [`Error: ${String(err.message || err).slice(0, 60)}`, wf.id]
          );
        }
      }
    } catch (e) {
      console.warn('[Archive Workflows] Fire error:', e.message);
    }
  }

  // Ensure tables on any /api/archive request
  app.use('/api/archive', async (_req, res, next) => {
    try {
      await ensureArchiveTables();
      next();
    } catch (err) {
      console.error('[Archive Init Error]:', err);
      res.status(500).json({ error: 'Archive database initialization failed', details: err.message });
    }
  });

  // ------------------------------------------------------------------
  // 1. CATEGORIES
  // ------------------------------------------------------------------
  app.get('/api/archive/categories', async (_req, res) => {
    try {
      const [rows] = await promiseDb.query(`
        SELECT c.*,
          (SELECT COUNT(*) FROM archive_documents d WHERE d.category_id = c.id) AS doc_count
        FROM archive_categories c
        ORDER BY c.id ASC
      `);
      res.json(rows);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/archive/categories', validateBody(archiveCategorySchema), async (req, res) => {
    try {
      const { name_ar, name_en, code, color = '#0d9488', icon = 'folder', retention_days = 1825, requires_expiry = 0, user_name } = req.body;
      if (!name_ar && !name_en) return res.status(400).json({ error: 'Category name is required' });
      const finalAr = name_ar || name_en;
      const finalEn = name_en || name_ar;
      const finalCode = (code || finalEn.slice(0, 10)).toUpperCase().replace(/[^A-Z0-9_]/g, '_');

      const [result] = await promiseDb.query(
        `INSERT INTO archive_categories (name_ar, name_en, code, color, icon, retention_days, requires_expiry)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [finalAr, finalEn, finalCode, color, icon, Number(retention_days) || 1825, requires_expiry ? 1 : 0]
      );
      await writeAudit({
        user_name: user_name || 'System Admin',
        action: 'CATEGORY_CREATE',
        document_title: finalEn,
        details: `Created category "${finalEn}" (${finalCode})`
      });
      const [[created]] = await promiseDb.query('SELECT *, 0 AS doc_count FROM archive_categories WHERE id = ?', [result.insertId]);
      res.status(201).json(created);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.put('/api/archive/categories/:id', async (req, res) => {
    try {
      const { name_ar, name_en, code, color, icon, retention_days, requires_expiry, user_name } = req.body;
      await promiseDb.query(
        `UPDATE archive_categories
         SET name_ar = COALESCE(?, name_ar),
             name_en = COALESCE(?, name_en),
             code = COALESCE(?, code),
             color = COALESCE(?, color),
             icon = COALESCE(?, icon),
             retention_days = COALESCE(?, retention_days),
             requires_expiry = COALESCE(?, requires_expiry)
         WHERE id = ?`,
        [name_ar ?? null, name_en ?? null, code ?? null, color ?? null, icon ?? null, retention_days ?? null, requires_expiry !== undefined ? (requires_expiry ? 1 : 0) : null, req.params.id]
      );
      await writeAudit({
        user_name: user_name || 'System Admin',
        action: 'CATEGORY_UPDATE',
        document_title: name_en || name_ar || `#${req.params.id}`,
        details: `Updated category #${req.params.id}`
      });
      const [[updated]] = await promiseDb.query('SELECT * FROM archive_categories WHERE id = ?', [req.params.id]);
      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.delete('/api/archive/categories/:id', async (req, res) => {
    try {
      const [[cat]] = await promiseDb.query('SELECT * FROM archive_categories WHERE id = ?', [req.params.id]);
      if (!cat) return res.status(404).json({ error: 'Category not found' });
      await promiseDb.query('UPDATE archive_documents SET category_id = NULL WHERE category_id = ?', [req.params.id]);
      await promiseDb.query('DELETE FROM archive_categories WHERE id = ?', [req.params.id]);
      await writeAudit({
        user_name: req.query.user_name || 'System Admin',
        action: 'CATEGORY_DELETE',
        document_title: cat.name_en,
        details: `Deleted category "${cat.name_en}"`
      });
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ------------------------------------------------------------------
  // 2. DOCUMENTS (LIST, SEARCH, EXPIRY, UPLOAD, VIEW/DOWNLOAD, UPDATE, DELETE)
  // ------------------------------------------------------------------
  app.get('/api/archive/documents', async (req, res) => {
    try {
      const { employee_id, category_id, status, q, expiry_filter, date_from, date_to } = req.query;
      const where = [];
      const params = [];

      if (employee_id) {
        where.push('d.employee_id = ?');
        params.push(String(employee_id));
      }
      if (category_id && category_id !== 'all') {
        where.push('d.category_id = ?');
        params.push(Number(category_id));
      }
      if (status && status !== 'all') {
        where.push('d.status = ?');
        params.push(String(status));
      }
      if (q && String(q).trim()) {
        const like = `%${String(q).trim()}%`;
        where.push('(d.title LIKE ? OR d.description LIKE ? OR d.tags LIKE ? OR d.ocr_text LIKE ? OR d.employee_name LIKE ? OR d.badge_no LIKE ? OR d.file_name LIKE ?)');
        params.push(like, like, like, like, like, like, like);
      }
      if (expiry_filter === 'expired') {
        where.push('d.expiry_date IS NOT NULL AND d.expiry_date < CURDATE()');
      } else if (expiry_filter === 'expiring_30') {
        where.push('d.expiry_date IS NOT NULL AND d.expiry_date >= CURDATE() AND d.expiry_date <= DATE_ADD(CURDATE(), INTERVAL 30 DAY)');
      } else if (expiry_filter === 'expiring_90') {
        where.push('d.expiry_date IS NOT NULL AND d.expiry_date >= CURDATE() AND d.expiry_date <= DATE_ADD(CURDATE(), INTERVAL 90 DAY)');
      } else if (expiry_filter === 'valid') {
        where.push('(d.expiry_date IS NULL OR d.expiry_date > DATE_ADD(CURDATE(), INTERVAL 30 DAY))');
      } else if (expiry_filter === 'has_expiry') {
        where.push('d.expiry_date IS NOT NULL');
      }
      if (date_from) {
        where.push('DATE(d.created_at) >= ?');
        params.push(String(date_from));
      }
      if (date_to) {
        where.push('DATE(d.created_at) <= ?');
        params.push(String(date_to));
      }

      const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
      const [rows] = await promiseDb.query(
        `SELECT d.id, d.employee_id, d.employee_name, d.badge_no, d.category_id,
                d.title, d.description, d.file_name, d.file_mime, d.file_size,
                DATE_FORMAT(d.issue_date, '%Y-%m-%d') AS issue_date,
                DATE_FORMAT(d.expiry_date, '%Y-%m-%d') AS expiry_date,
                d.tags, d.ocr_text, d.status, d.uploaded_by, d.created_at, d.updated_at,
                c.name_ar AS category_name_ar, c.name_en AS category_name_en, c.color AS category_color, c.icon AS category_icon,
                DATEDIFF(d.expiry_date, CURDATE()) AS days_until_expiry
         FROM archive_documents d
         LEFT JOIN archive_categories c ON d.category_id = c.id
         ${whereSql}
         ORDER BY d.created_at DESC
         LIMIT 500`,
        params
      );
      res.json(rows);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/archive/documents', archiveUpload.single('file'), async (req, res) => {
    try {
      const file = req.file;
      if (!file) return res.status(400).json({ error: 'No file uploaded' });

      const {
        employee_id = null,
        employee_name = null,
        badge_no = null,
        category_id = null,
        title,
        description = null,
        issue_date = null,
        expiry_date = null,
        tags = null,
        ocr_text = null,
        uploaded_by = 'System Admin'
      } = req.body;

      const finalTitle = (title && String(title).trim()) || file.originalname;
      const safeFileName = Buffer.from(file.originalname || 'document', 'latin1').toString('utf8');

      const [result] = await promiseDb.query(
        `INSERT INTO archive_documents
          (employee_id, employee_name, badge_no, category_id, title, description, file_name, file_mime, file_size, file_data, issue_date, expiry_date, tags, ocr_text, status, uploaded_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)`,
        [
          employee_id || null,
          employee_name || null,
          badge_no || null,
          category_id ? Number(category_id) : null,
          finalTitle,
          description || null,
          safeFileName,
          file.mimetype || 'application/octet-stream',
          file.size || file.buffer.length,
          file.buffer,
          issue_date || null,
          expiry_date || null,
          tags || null,
          ocr_text || null,
          uploaded_by || 'System Admin'
        ]
      );

      const newId = result.insertId;
      await writeAudit({
        user_name: uploaded_by || 'System Admin',
        action: 'UPLOAD',
        document_id: newId,
        document_title: finalTitle,
        employee_name: employee_name || null,
        details: `Uploaded "${safeFileName}" (${Math.round((file.size || 0) / 1024)} KB)`
      });

      // Fire any active n8n/webhook workflows asynchronously
      fireWebhooks('document_uploaded', {
        id: newId,
        title: finalTitle,
        file_name: safeFileName,
        employee_id,
        employee_name,
        badge_no,
        expiry_date
      });

      const [[created]] = await promiseDb.query(
        `SELECT d.id, d.employee_id, d.employee_name, d.badge_no, d.category_id,
                d.title, d.description, d.file_name, d.file_mime, d.file_size,
                DATE_FORMAT(d.issue_date, '%Y-%m-%d') AS issue_date,
                DATE_FORMAT(d.expiry_date, '%Y-%m-%d') AS expiry_date,
                d.tags, d.ocr_text, d.status, d.uploaded_by, d.created_at,
                c.name_ar AS category_name_ar, c.name_en AS category_name_en, c.color AS category_color
         FROM archive_documents d
         LEFT JOIN archive_categories c ON d.category_id = c.id
         WHERE d.id = ?`,
        [newId]
      );
      res.status(201).json(created);
    } catch (err) {
      console.error('[Archive Upload Error]:', err);
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/archive/documents/:id/file', async (req, res) => {
    try {
      const [[doc]] = await promiseDb.query(
        'SELECT id, title, employee_name, file_name, file_mime, file_data FROM archive_documents WHERE id = ?',
        [req.params.id]
      );
      if (!doc || !doc.file_data) return res.status(404).json({ error: 'File not found' });

      const isDownload = req.query.download === '1' || req.query.download === 'true';
      await writeAudit({
        user_name: req.query.user_name || 'System Admin',
        action: isDownload ? 'DOWNLOAD' : 'VIEW',
        document_id: doc.id,
        document_title: doc.title,
        employee_name: doc.employee_name,
        details: isDownload ? `Downloaded "${doc.file_name}"` : `Previewed "${doc.file_name}"`
      });

      const disposition = isDownload ? 'attachment' : 'inline';
      const safeName = String(doc.file_name || 'document').replace(/["\r\n]/g, '_');
      res.setHeader('Content-Type', doc.file_mime || 'application/octet-stream');
      res.setHeader('Content-Disposition', `${disposition}; filename*=UTF-8''${encodeURIComponent(safeName)}`);
      res.send(doc.file_data);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.patch('/api/archive/documents/:id', validateBody(archiveDocumentPatchSchema), async (req, res) => {
    try {
      const { title, description, category_id, issue_date, expiry_date, tags, ocr_text, status, user_name } = req.body;
      const [[existing]] = await promiseDb.query('SELECT id, title, employee_name, status FROM archive_documents WHERE id = ?', [req.params.id]);
      if (!existing) return res.status(404).json({ error: 'Document not found' });

      await promiseDb.query(
        `UPDATE archive_documents
         SET title = COALESCE(?, title),
             description = COALESCE(?, description),
             category_id = COALESCE(?, category_id),
             issue_date = COALESCE(?, issue_date),
             expiry_date = COALESCE(?, expiry_date),
             tags = COALESCE(?, tags),
             ocr_text = COALESCE(?, ocr_text),
             status = COALESCE(?, status)
         WHERE id = ?`,
        [title ?? null, description ?? null, category_id ?? null, issue_date ?? null, expiry_date ?? null, tags ?? null, ocr_text ?? null, status ?? null, req.params.id]
      );

      const action = status && status !== existing.status
        ? (status === 'archived' ? 'ARCHIVE' : 'RESTORE')
        : 'UPDATE';

      await writeAudit({
        user_name: user_name || 'System Admin',
        action,
        document_id: existing.id,
        document_title: title || existing.title,
        employee_name: existing.employee_name,
        details: `Updated document metadata${status ? ` (status: ${status})` : ''}`
      });

      if (action === 'ARCHIVE') {
        fireWebhooks('document_archived', { id: existing.id, title: existing.title, employee_name: existing.employee_name });
      }

      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.delete('/api/archive/documents/:id', async (req, res) => {
    try {
      const [[existing]] = await promiseDb.query('SELECT id, title, employee_name, file_name FROM archive_documents WHERE id = ?', [req.params.id]);
      if (!existing) return res.status(404).json({ error: 'Document not found' });

      await promiseDb.query('DELETE FROM archive_documents WHERE id = ?', [req.params.id]);
      await writeAudit({
        user_name: req.query.user_name || 'System Admin',
        action: 'DELETE',
        document_id: existing.id,
        document_title: existing.title,
        employee_name: existing.employee_name,
        details: `Permanently deleted "${existing.file_name}"`
      });
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ------------------------------------------------------------------
  // 3. WORKFLOWS & n8n WEBHOOKS
  // ------------------------------------------------------------------
  app.get('/api/archive/workflows', async (_req, res) => {
    try {
      const [rows] = await promiseDb.query('SELECT * FROM archive_workflows ORDER BY created_at DESC');
      res.json(rows);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/archive/workflows', validateBody(archiveWorkflowSchema), async (req, res) => {
    try {
      const { name, trigger_event = 'document_uploaded', webhook_url = '', description = '', is_active = 1, user_name } = req.body;
      if (!name) return res.status(400).json({ error: 'Workflow name is required' });
      const [result] = await promiseDb.query(
        `INSERT INTO archive_workflows (name, trigger_event, webhook_url, description, is_active)
         VALUES (?, ?, ?, ?, ?)`,
        [name, trigger_event, webhook_url, description, is_active ? 1 : 0]
      );
      await writeAudit({
        user_name: user_name || 'System Admin',
        action: 'WORKFLOW_CREATE',
        document_title: name,
        details: `Created workflow "${name}" on trigger ${trigger_event}`
      });
      const [[created]] = await promiseDb.query('SELECT * FROM archive_workflows WHERE id = ?', [result.insertId]);
      res.status(201).json(created);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.put('/api/archive/workflows/:id', async (req, res) => {
    try {
      const { name, trigger_event, webhook_url, description, is_active } = req.body;
      await promiseDb.query(
        `UPDATE archive_workflows
         SET name = COALESCE(?, name),
             trigger_event = COALESCE(?, trigger_event),
             webhook_url = COALESCE(?, webhook_url),
             description = COALESCE(?, description),
             is_active = COALESCE(?, is_active)
         WHERE id = ?`,
        [name ?? null, trigger_event ?? null, webhook_url ?? null, description ?? null, is_active !== undefined ? (is_active ? 1 : 0) : null, req.params.id]
      );
      const [[updated]] = await promiseDb.query('SELECT * FROM archive_workflows WHERE id = ?', [req.params.id]);
      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.delete('/api/archive/workflows/:id', async (req, res) => {
    try {
      await promiseDb.query('DELETE FROM archive_workflows WHERE id = ?', [req.params.id]);
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/archive/workflows/:id/test', async (req, res) => {
    try {
      const [[wf]] = await promiseDb.query('SELECT * FROM archive_workflows WHERE id = ?', [req.params.id]);
      if (!wf) return res.status(404).json({ error: 'Workflow not found' });
      if (!wf.webhook_url) return res.status(400).json({ error: 'No webhook URL configured for this workflow' });

      let statusLabel = '';
      let ok = false;
      try {
        const resp = await fetch(wf.webhook_url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            event: wf.trigger_event,
            test: true,
            workflow: wf.name,
            source: 'VITAS Iraq HRIS Digital Archive',
            timestamp: new Date().toISOString()
          })
        });
        ok = resp.ok;
        statusLabel = resp.ok ? `Test OK (${resp.status})` : `Test HTTP ${resp.status}`;
      } catch (err) {
        statusLabel = `Test Failed: ${String(err.message || err).slice(0, 50)}`;
      }

      await promiseDb.query(
        'UPDATE archive_workflows SET last_triggered_at = NOW(), last_status = ? WHERE id = ?',
        [statusLabel, wf.id]
      );
      await writeAudit({
        user_name: req.body?.user_name || 'System Admin',
        action: 'WORKFLOW_TEST',
        document_title: wf.name,
        details: statusLabel
      });
      res.json({ ok, status: statusLabel });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ------------------------------------------------------------------
  // 4. AUDIT LOGS
  // ------------------------------------------------------------------
  app.get('/api/archive/audit-logs', async (req, res) => {
    try {
      const { action, q, limit = 200 } = req.query;
      const where = [];
      const params = [];

      if (action && action !== 'all') {
        where.push('action = ?');
        params.push(String(action));
      }
      if (q && String(q).trim()) {
        const like = `%${String(q).trim()}%`;
        where.push('(user_name LIKE ? OR document_title LIKE ? OR employee_name LIKE ? OR details LIKE ?)');
        params.push(like, like, like, like);
      }

      const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
      const safeLimit = Math.min(Math.max(Number(limit) || 200, 10), 1000);
      const [rows] = await promiseDb.query(
        `SELECT * FROM archive_audit_logs ${whereSql} ORDER BY created_at DESC LIMIT ?`,
        [...params, safeLimit]
      );
      res.json(rows);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ------------------------------------------------------------------
  // 5. REPORTS & ANALYTICS SUMMARY
  // ------------------------------------------------------------------
  app.get('/api/archive/summary', async (_req, res) => {
    try {
      const [[totals]] = await promiseDb.query(`
        SELECT
          COUNT(*) AS total_documents,
          SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS active_documents,
          SUM(CASE WHEN status = 'archived' THEN 1 ELSE 0 END) AS archived_documents,
          COALESCE(SUM(file_size), 0) AS total_bytes,
          COUNT(DISTINCT employee_id) AS covered_employees,
          SUM(CASE WHEN expiry_date IS NOT NULL AND expiry_date < CURDATE() THEN 1 ELSE 0 END) AS expired_count,
          SUM(CASE WHEN expiry_date IS NOT NULL AND expiry_date >= CURDATE() AND expiry_date <= DATE_ADD(CURDATE(), INTERVAL 30 DAY) THEN 1 ELSE 0 END) AS expiring_30_count,
          SUM(CASE WHEN expiry_date IS NOT NULL AND expiry_date > DATE_ADD(CURDATE(), INTERVAL 30 DAY) AND expiry_date <= DATE_ADD(CURDATE(), INTERVAL 90 DAY) THEN 1 ELSE 0 END) AS expiring_90_count
        FROM archive_documents
      `);

      const [byCategory] = await promiseDb.query(`
        SELECT c.id, c.name_ar, c.name_en, c.color, c.code,
               COUNT(d.id) AS count,
               COALESCE(SUM(d.file_size), 0) AS bytes
        FROM archive_categories c
        LEFT JOIN archive_documents d ON d.category_id = c.id
        GROUP BY c.id
        ORDER BY count DESC, c.id ASC
      `);

      const [monthlyTrend] = await promiseDb.query(`
        SELECT DATE_FORMAT(created_at, '%Y-%m') AS month, COUNT(*) AS count
        FROM archive_documents
        WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
        GROUP BY DATE_FORMAT(created_at, '%Y-%m')
        ORDER BY month ASC
      `);

      const [[{ audit_count }]] = await promiseDb.query('SELECT COUNT(*) AS audit_count FROM archive_audit_logs');
      const [[{ active_workflows }]] = await promiseDb.query('SELECT COUNT(*) AS active_workflows FROM archive_workflows WHERE is_active = 1');

      res.json({
        totals: {
          ...totals,
          audit_count,
          active_workflows
        },
        byCategory,
        monthlyTrend
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
}

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  archiveCategorySchema,
  archiveWorkflowSchema,
  archiveDocumentPatchSchema,
  loginPayloadSchema,
  validateBody
} from '../database/validationSchemas.js';
import { mountArchiveRoutes } from '../database/archiveRoutes.js';

describe('VITAS Iraq HRIS — Validation Schemas', () => {
  it('accepts valid archive category payload and applies defaults', () => {
    const res = archiveCategorySchema.safeParse({ name_ar: 'عقود العمل', name_en: 'Contracts' });
    assert.equal(res.success, true);
    assert.equal(res.data.retention_days, 1825);
    assert.equal(res.data.color, '#0d9488');
  });

  it('rejects empty archive category payload', () => {
    const res = archiveCategorySchema.safeParse({});
    assert.equal(res.success, false);
  });

  it('validates archive workflow trigger enum', () => {
    const ok = archiveWorkflowSchema.safeParse({
      name: 'Notify HR',
      trigger_event: 'document_uploaded',
      webhook_url: 'https://n8n.example.com/webhook/test'
    });
    assert.equal(ok.success, true);

    const bad = archiveWorkflowSchema.safeParse({
      name: 'Bad Trigger',
      trigger_event: 'invalid_event'
    });
    assert.equal(bad.success, false);
  });

  it('validates document patch dates and status enum', () => {
    const ok = archiveDocumentPatchSchema.safeParse({
      title: 'Updated Contract',
      expiry_date: '2027-12-31',
      status: 'archived'
    });
    assert.equal(ok.success, true);

    const badDate = archiveDocumentPatchSchema.safeParse({
      expiry_date: '31/12/2027'
    });
    assert.equal(badDate.success, false);
  });

  it('validates login payload', () => {
    assert.equal(loginPayloadSchema.safeParse({ username: 'admin', password: 'secret' }).success, true);
    assert.equal(loginPayloadSchema.safeParse({ username: '', password: '' }).success, false);
  });

  it('validateBody middleware returns 400 on invalid body and calls next() on valid body', () => {
    const mw = validateBody(loginPayloadSchema);
    let statusCode = 200;
    let jsonPayload = null;
    let nextCalled = false;

    mw(
      { body: { username: '' } },
      { status(code) { statusCode = code; return this; }, json(data) { jsonPayload = data; } },
      () => { nextCalled = true; }
    );
    assert.equal(statusCode, 400);
    assert.equal(nextCalled, false);
    assert.ok(Array.isArray(jsonPayload.issues));

    mw(
      { body: { username: 'admin', password: 'pw' } },
      { status() { return this; }, json() {} },
      () => { nextCalled = true; }
    );
    assert.equal(nextCalled, true);
  });
});

describe('VITAS Iraq HRIS — Digital Archive Route Mounting', () => {
  it('mounts all expected /api/archive/* endpoints cleanly', () => {
    const registered = [];
    const fakeApp = {
      use(p) { registered.push(`USE ${p}`); },
      get(p) { registered.push(`GET ${p}`); },
      post(p) { registered.push(`POST ${p}`); },
      put(p) { registered.push(`PUT ${p}`); },
      patch(p) { registered.push(`PATCH ${p}`); },
      delete(p) { registered.push(`DELETE ${p}`); }
    };
    const fakeDb = { promise: () => ({ query: async () => [[]] }) };

    mountArchiveRoutes(fakeApp, fakeDb);

    assert.ok(registered.includes('GET /api/archive/categories'));
    assert.ok(registered.includes('POST /api/archive/documents'));
    assert.ok(registered.includes('GET /api/archive/documents/:id/file'));
    assert.ok(registered.includes('GET /api/archive/workflows'));
    assert.ok(registered.includes('GET /api/archive/audit-logs'));
    assert.ok(registered.includes('GET /api/archive/summary'));
  });
});

describe('VITAS Iraq HRIS — Production Hygiene', () => {
  it('has .env.example and protects .env in .gitignore', () => {
    const root = process.cwd();
    assert.equal(fs.existsSync(path.join(root, '.env.example')), true);
    const gitignore = fs.readFileSync(path.join(root, '.gitignore'), 'utf8');
    assert.match(gitignore, /^\.env$/m);
  });
});

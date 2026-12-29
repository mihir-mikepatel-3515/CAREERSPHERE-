import test from "node:test";
import assert from "node:assert/strict";
import { resolveEnhancvTemplateId, RESUME_TEMPLATES } from "../src/data/resumeTemplates.js";

test("template URLs reject unknown IDs without breaking saved documents or legacy aliases", () => {
  const strict = { strict: true };
  for (const template of RESUME_TEMPLATES) {
    assert.equal(resolveEnhancvTemplateId(template.id, strict), template.id);
  }
  assert.equal(resolveEnhancvTemplateId("essential-ats", strict), "single-column");
  assert.equal(resolveEnhancvTemplateId("bad-id", strict), null);
  assert.equal(resolveEnhancvTemplateId("constructor", strict), null);
  assert.equal(resolveEnhancvTemplateId("bad-id"), RESUME_TEMPLATES[0].id);
});

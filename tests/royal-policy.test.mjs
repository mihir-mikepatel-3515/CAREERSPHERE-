import {test} from "node:test";
import assert from "node:assert/strict";
import {permitsGeneration} from "../src/lib/server/ai/costGuard.mjs";

test("protect free-only accounts even on mixed-price providers",()=>{
  const policy={freeOnly:true,allowPaid:true};
  for(const id of ["groq","gemini","openai","xai","anthropic","mistral","deepseek","openrouter"])
    assert.equal(permitsGeneration(id,"paid",policy,{}),false);
  assert.equal(permitsGeneration("openrouter","openrouter/free",policy),true);
  assert.equal(permitsGeneration("openrouter","org/model:free",policy),true);
  assert.equal(permitsGeneration("groq","model",policy,{CAREERSPHERE_VERIFIED_FREE_ACCOUNTS:"groq"}),true);
  assert.equal(permitsGeneration("groq","model",{allowPaid:true,disabledProviders:["groq"]}),false);
  assert.equal(permitsGeneration("openrouter","openrouter/free",{routingMode:"local"}),false);
});

import { cleanEdit } from "../src/lib/server/ai/editSafety.mjs";

test("prose edits reject structured output and invented numbers or acronyms", () => {
  const source = "I tested 3 releases.";
  for (const edit of ['{"text":"test"}', '["test"]', "Tested 12 releases.", "Built AWS services."])
    assert.equal(cleanEdit(edit, source), "");
  assert.equal(cleanEdit("Revised text: **Tested** 3 releases.", source), "Tested 3 releases.");
});

import { offline } from "../src/lib/server/ai/offline.mjs";

test("local prose corrections retain line breaks and capitalize pronouns", () => {
  const summary = "i test software because i enjoy it\n- I review code";
  const edit = offline({ feature: "resume-assist", messages: [{ content: JSON.stringify({ summary }) }] });
  assert.equal(edit, "I test software because I enjoy it\n- I review code.");
});

import test from "node:test";
import assert from "node:assert/strict";
import {
  insertTranscribedText,
  SPEECH_LANGUAGES,
} from "../src/lib/speech/useLocalTranscription.js";

test("SPEECH_LANGUAGES supports English, Hindi, and Gujarati", () => {
  assert.deepEqual(
    SPEECH_LANGUAGES.map((l) => l.code),
    ["en", "hi", "gu"]
  );
});

test("insertTranscribedText appends safely, inserts at cursor, preserves Unicode, and avoids duplicates", () => {
  assert.equal(insertTranscribedText("", "Hello world"), "Hello world");
  assert.equal(insertTranscribedText("Hello", "world"), "Hello world");
  assert.equal(insertTranscribedText("Hello world", "world"), "Hello world"); // duplicate guard
  assert.equal(insertTranscribedText("I build apps.", "modern web", 8, 8), "I build modern web apps.");
  assert.equal(insertTranscribedText("मेरा नाम", "मिहिर है"), "मेरा नाम मिहिर है");
  assert.equal(insertTranscribedText("મારું નામ", "મિહિર છે"), "મારું નામ મિહિર છે");
});

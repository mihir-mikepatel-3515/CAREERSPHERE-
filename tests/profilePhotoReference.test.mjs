import { test } from "node:test";
import assert from "node:assert/strict";
import { ownedPhotoPath, photoEndpoint } from "../src/lib/profilePhotoReference.mjs";

const owner = "fixture-owner";
const path = owner + "/photo.png";
const origin = "http://127.0.0.1:54321";

test("stored and legacy photo references resolve to the same private object", () => {
  for (const ref of [
    path, "storage:" + path, photoEndpoint(path),
    origin + "/storage/v1/object/public/profile-photos/" + path,
    origin + "/storage/v1/object/sign/profile-photos/" + path + "?token=previous",
  ]) assert.equal(ownedPhotoPath(ref, owner, origin), path);
});

test("photo paths reject a different owner, traversal and an external origin", () => {
  for (const ref of [
    "storage:another-owner/photo.png",
    photoEndpoint(owner + "/../photo.png"),
    origin + "/storage/v1/object/public/profile-photos/" + owner + "/%2Fphoto.png",
    "https://example.org/storage/v1/object/public/profile-photos/" + path,
  ]) assert.equal(ownedPhotoPath(ref, owner, origin), "");
});

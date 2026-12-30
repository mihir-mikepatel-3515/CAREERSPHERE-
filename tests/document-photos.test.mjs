import test from "node:test";
import assert from "node:assert/strict";
import { RESUME_TEMPLATES } from "../src/data/resumeTemplates.js";
import { styleFor } from "../src/app/focus/studio.mjs";
import { publication } from "../src/lib/publication.mjs";

test("resume photo preferences cannot override photo-free designs", () => {
  assert.equal(RESUME_TEMPLATES.filter(t => t.supportsPhoto).length, 8);
  for (const {id, supportsPhoto} of RESUME_TEMPLATES) {
    assert.equal(styleFor(id).showPhoto, supportsPhoto, id);
    assert.equal(styleFor(id, {showPhoto:true}).showPhoto, supportsPhoto, id);
    assert.equal(styleFor(id, {showPhoto:false}).showPhoto, false, id);
  }
});

test("published portfolios include only opted-in, embedded photo bytes", () => {
  const profile = {personalInfo:{profilePhoto:"idb:private"}};
  const image = "data:image/png;base64,AAAA";
  const published = (showPhoto, photo) =>
    publication(profile, {showPhoto}, photo).profile.personalInfo.profilePhoto;
  assert.equal(published(true, image), image);
  assert.equal(published(false, image), undefined);
  assert.equal(published(undefined, image), undefined);
  assert.equal(published(true, "https://example.org/private.jpg"), undefined);
  assert.equal(published(true, "idb:private"), undefined);
  assert.equal(profile.personalInfo.profilePhoto, "idb:private");
});

import {googleAvatar} from "../src/lib/accountAvatar.mjs";
import {ownedPhotoPath} from "../src/lib/profilePhotoReference.mjs";

test("profile photo downloads only accept owned objects or linked Google images",()=>{
  const picture="https://lh3.googleusercontent.com/a/photo=s96-c";
  const user={app_metadata:{provider:"google"},user_metadata:{picture}};
  assert.equal(googleAvatar(user),picture);
  assert.equal(googleAvatar({...user,app_metadata:{provider:"email"}}),"");
  assert.equal(googleAvatar({...user,user_metadata:{picture:"https://lh3.googleusercontent.com.fake.test/a"}}),"");
  for(const kind of ["sign","authenticated","public"]){
    const base="https://storage.test/storage/v1/object/"+kind+"/profile-photos/";
    assert.equal(ownedPhotoPath(base+"me/pic.png?token=ignored","me","https://storage.test"),"me/pic.png");
    assert.equal(ownedPhotoPath(base+"another/pic.png","me","https://storage.test"),"");
    assert.equal(ownedPhotoPath(base+"me/%2e%2e/other/pic.png","me","https://storage.test"),"");
  }
});

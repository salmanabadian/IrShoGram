import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { after, before, beforeEach, test } from "node:test";

import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  deleteObject,
  getBytes,
  ref,
  uploadBytes,
} from "firebase/storage";

const projectId = "demo-irshogram-rules";
const smallImage = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
const replacementImage = new Uint8Array([0xff, 0xd8, 0xff, 0xd9, 0x01]);
let testEnvironment;

before(async () => {
  testEnvironment = await initializeTestEnvironment({
    projectId,
    storage: {
      rules: await readFile("storage.rules", "utf8"),
    },
  });
});

after(async () => {
  await testEnvironment?.cleanup();
});

beforeEach(async () => {
  await testEnvironment.clearStorage();
});

test("owners can upload images and videos only into their own media paths", async () => {
  const alice = testEnvironment.authenticatedContext("alice").storage();

  await assertSucceeds(uploadBytes(
    ref(alice, "users/alice/profile/avatar.jpg"),
    smallImage,
    { contentType: "image/jpeg" },
  ));
  await assertSucceeds(uploadBytes(
    ref(alice, "posts/alice/post.jpg"),
    smallImage,
    { contentType: "image/jpeg" },
  ));
  await assertSucceeds(uploadBytes(
    ref(alice, "stories/alice/story.mp4"),
    smallImage,
    { contentType: "video/mp4" },
  ));
  await assertSucceeds(uploadBytes(
    ref(alice, "reels/alice/reel.mp4"),
    smallImage,
    { contentType: "video/mp4" },
  ));
});

test("owners can upload every supported image and video MIME type", async () => {
  const alice = testEnvironment.authenticatedContext("alice").storage();
  const supportedUploads = [
    ["users/alice/profile/avatar.png", "image/png"],
    ["posts/alice/post.webp", "image/webp"],
    ["stories/alice/story.mov", "video/quicktime"],
    ["reels/alice/reel.mov", "video/quicktime"],
  ];

  for (const [path, contentType] of supportedUploads) {
    await assertSucceeds(uploadBytes(
      ref(alice, path),
      smallImage,
      { contentType },
    ));
  }
});

test("anonymous clients cannot upload into any social media path", async () => {
  const anonymous = testEnvironment.unauthenticatedContext().storage();
  const paths = [
    ["users/alice/profile/anonymous.jpg", "image/jpeg"],
    ["posts/alice/anonymous.jpg", "image/jpeg"],
    ["stories/alice/anonymous.jpg", "image/jpeg"],
    ["reels/alice/anonymous.mp4", "video/mp4"],
  ];

  for (const [path, contentType] of paths) {
    await assertFails(uploadBytes(
      ref(anonymous, path),
      smallImage,
      { contentType },
    ));
  }
});

test("clients cannot upload media into another user's storage path", async () => {
  const alice = testEnvironment.authenticatedContext("alice").storage();

  await assertFails(uploadBytes(
    ref(alice, "users/bob/profile/avatar.jpg"),
    smallImage,
    { contentType: "image/jpeg" },
  ));
  await assertFails(uploadBytes(
    ref(alice, "posts/bob/post.jpg"),
    smallImage,
    { contentType: "image/jpeg" },
  ));
  await assertFails(uploadBytes(
    ref(alice, "stories/bob/story.mp4"),
    smallImage,
    { contentType: "video/mp4" },
  ));
  await assertFails(uploadBytes(
    ref(alice, "reels/bob/reel.mp4"),
    smallImage,
    { contentType: "video/mp4" },
  ));
});

test("media uploads reject unsupported MIME types and files at the size limit", async () => {
  const alice = testEnvironment.authenticatedContext("alice").storage();
  const oversizedImage = new Uint8Array(10 * 1024 * 1024);

  await assertFails(uploadBytes(
    ref(alice, "posts/alice/document.pdf"),
    smallImage,
    { contentType: "application/pdf" },
  ));
  await assertFails(uploadBytes(
    ref(alice, "users/alice/profile/oversized.jpg"),
    oversizedImage,
    { contentType: "image/jpeg" },
  ));
  await assertFails(uploadBytes(
    ref(alice, "reels/alice/not-a-video.jpg"),
    smallImage,
    { contentType: "image/jpeg" },
  ));
  await assertFails(uploadBytes(
    ref(alice, "users/alice/profile/vector.svg"),
    smallImage,
    { contentType: "image/svg+xml" },
  ));
  await assertFails(uploadBytes(
    ref(alice, "posts/alice/animated.gif"),
    smallImage,
    { contentType: "image/gif" },
  ));
  await assertFails(uploadBytes(
    ref(alice, "reels/alice/unsupported.avi"),
    smallImage,
    { contentType: "video/x-msvideo" },
  ));
});

test("only authenticated users can read social media, and only owners can delete it", async () => {
  const paths = [
    "users/alice/profile/avatar.jpg",
    "posts/alice/shared.jpg",
    "stories/alice/story.jpg",
    "reels/alice/reel.mp4",
  ];

  await testEnvironment.withSecurityRulesDisabled(async (context) => {
    for (const path of paths) {
      await uploadBytes(ref(context.storage(), path), smallImage, {
        contentType: path.endsWith(".mp4") ? "video/mp4" : "image/jpeg",
      });
    }
  });

  const alice = testEnvironment.authenticatedContext("alice").storage();
  const bob = testEnvironment.authenticatedContext("bob").storage();
  const anonymous = testEnvironment.unauthenticatedContext().storage();

  for (const path of paths) {
    // Current policy intentionally permits signed-in reads. Private-account
    // media authorization remains unfinished and must be implemented separately.
    await assertSucceeds(getBytes(ref(alice, path)));
    await assertSucceeds(getBytes(ref(bob, path)));
    await assertFails(getBytes(ref(anonymous, path)));
    await assertFails(deleteObject(ref(bob, path)));
    await assertSucceeds(deleteObject(ref(alice, path)));
  }
});

test("only the media owner can replace an existing object in every media path", async () => {
  const paths = [
    "users/alice/profile/existing.jpg",
    "posts/alice/existing.jpg",
    "stories/alice/existing.jpg",
    "reels/alice/existing.mp4",
  ];

  await testEnvironment.withSecurityRulesDisabled(async (context) => {
    for (const path of paths) {
      await uploadBytes(ref(context.storage(), path), smallImage, {
        contentType: path.endsWith(".mp4") ? "video/mp4" : "image/jpeg",
      });
    }
  });

  const alice = testEnvironment.authenticatedContext("alice").storage();
  const bob = testEnvironment.authenticatedContext("bob").storage();

  for (const path of paths) {
    const contentType = path.endsWith(".mp4") ? "video/mp4" : "image/jpeg";
    await assertFails(uploadBytes(
      ref(bob, path),
      replacementImage,
      { contentType },
    ));
    await assertSucceeds(uploadBytes(
      ref(alice, path),
      replacementImage,
      { contentType },
    ));
  }
});

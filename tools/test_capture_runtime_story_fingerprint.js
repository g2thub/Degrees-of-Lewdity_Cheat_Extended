#!/usr/bin/env node
"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");

const source = fs.readFileSync(
  require("node:path").join(__dirname, "capture_runtime_story_fingerprint.js"),
  "utf8"
);

function passage(title, pid, tags, text) {
  return {
    title,
    tags,
    text,
    element: { getAttribute: key => key === "pid" ? pid : "" },
  };
}

async function capture(overrides) {
  globalThis.window = globalThis;
  globalThis.setup = {};
  globalThis.StartConfig = { version: "0.5.10.12" };
  globalThis.SugarCube = overrides.SugarCube;
  globalThis.Story = overrides.Story;
  globalThis.document = overrides.document;
  globalThis.modUtils = overrides.modUtils;
  await eval(source);
  return globalThis.CE_RUNTIME_STORY_FINGERPRINT;
}

(async () => {
  const regular = {};
  const storyApi = {
    add: item => { regular[item.title] = item; },
    getAllRegular: () => ({ ...regular }),
    getAllInit: () => [passage("StoryInit", "1", ["init"], "init")],
    getAllWidget: () => [passage("Widgets", "2", ["widget"], "widget")],
  };
  storyApi.add(passage("AddedAtRuntime", "99", [], "new"));
  const apiReport = await capture({
    SugarCube: { Story: storyApi },
    Story: undefined,
    document: { querySelectorAll: () => { throw new Error("DOM fallback must not run"); } },
    modUtils: {
      version: "2.101.1",
      getModListNameNoAlias: () => [],
      getAnyModByNameNoAlias: () => undefined,
    },
  });
  assert.equal(apiReport.story.enumerationSource, "sugarcube-story-api");
  assert.deepEqual(apiReport.story.passages.map(item => item.title), [
    "AddedAtRuntime", "StoryInit", "Widgets",
  ]);
  assert.equal(apiReport.modLoaderVersion, "2.101.1");

  const domNode = {
    getAttribute: key => ({ pid: "7", name: "Fallback", tags: "widget" })[key] || "",
    textContent: "fallback",
  };
  const fallbackReport = await capture({
    SugarCube: undefined,
    Story: undefined,
    document: { querySelectorAll: () => [domNode] },
    modUtils: {
      version() { return "2.function"; },
      getModListNameNoAlias: () => [],
      getAnyModByNameNoAlias: () => undefined,
    },
  });
  assert.equal(fallbackReport.story.enumerationSource, "dom-fallback");
  assert.equal(fallbackReport.story.passages[0].kind, "widget");
  assert.equal(fallbackReport.modLoaderVersion, "2.function");
  console.log("capture_runtime_story_fingerprint mock smoke: ok");
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});

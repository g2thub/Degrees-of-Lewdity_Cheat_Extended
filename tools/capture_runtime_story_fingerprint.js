/* Run after :storyready in the exact browser host used for CE E2E. */
(async () => {
  "use strict";

  const utf8 = new TextEncoder();
  const sha256 = async value => {
    const bytes = typeof value === "string" ? utf8.encode(value) : value;
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  };
  const canonicalize = value => {
    if (Array.isArray(value)) return value.map(canonicalize);
    if (value && typeof value === "object") {
      return Object.fromEntries(
        Object.keys(value).sort().map(key => [key, canonicalize(value[key])])
      );
    }
    return value;
  };
  const stableJson = value => JSON.stringify(canonicalize(value));
  const typeOf = value => {
    if (value === null) return "null";
    if (Array.isArray(value)) return "array";
    return typeof value;
  };
  const readModLoaderVersion = () => {
    try {
      const value = window.modUtils?.version;
      return typeof value === "function" ? value.call(window.modUtils) : value ?? null;
    } catch (error) {
      console.warn("CE runtime fingerprint could not read ModLoader version", error);
      return null;
    }
  };
  const enumerateStoryPassages = () => {
    const story = window.SugarCube?.Story || window.Story;
    if (
      typeof story?.getAllRegular === "function" &&
      typeof story?.getAllInit === "function" &&
      typeof story?.getAllWidget === "function"
    ) {
      const groups = [
        ["regular", Object.values(story.getAllRegular())],
        ["init", Array.from(story.getAllInit())],
        ["widget", Array.from(story.getAllWidget())],
      ];
      return {
        source: "sugarcube-story-api",
        passages: groups.flatMap(([kind, values]) => values.map(passage => ({
          kind,
          pid: passage.element?.getAttribute?.("pid") || "",
          title: passage.title || "",
          tags: Array.from(passage.tags || []).sort(),
          content: passage.text || "",
        }))),
      };
    }
    return {
      source: "dom-fallback",
      passages: Array.from(document.querySelectorAll("tw-storydata > tw-passagedata"))
        .map(node => {
          const tags = (node.getAttribute("tags") || "").split(/\s+/).filter(Boolean).sort();
          return {
            kind: tags.includes("init") ? "init" : tags.includes("widget") ? "widget" : "regular",
            pid: node.getAttribute("pid") || "",
            title: node.getAttribute("name") || "",
            tags,
            content: node.textContent || "",
          };
        }),
    };
  };
  const setupSurface = Object.keys(window.setup || {}).sort().map(key => {
    const value = window.setup[key];
    const type = typeOf(value);
    const row = { key, type };
    if (type === "function") row.functionSource = Function.prototype.toString.call(value);
    if (type === "object") row.keys = Object.keys(value).sort();
    if (type === "array") row.length = value.length;
    if (["string", "number", "boolean", "null"].includes(type)) row.value = value;
    return row;
  });
  const storyEnumeration = enumerateStoryPassages();
  storyEnumeration.passages.sort(
    (left, right) => left.title.localeCompare(right.title) || left.pid.localeCompare(right.pid)
  );
  const passageRows = await Promise.all(storyEnumeration.passages.map(async passage => ({
    kind: passage.kind,
    pid: passage.pid,
    title: passage.title,
    tags: passage.tags,
    contentLength: passage.content.length,
    contentSha256: await sha256(passage.content),
  })));
  const modNames = window.modUtils?.getModListNameNoAlias?.() || [];
  const mods = await Promise.all(modNames.map(async (name, index) => {
    const mod = window.modUtils.getAnyModByNameNoAlias(name);
    return {
      runtimeOrder: index + 1,
      name,
      version: mod?.version ?? null,
      bootJsonSha256: mod?.bootJson ? await sha256(stableJson(mod.bootJson)) : null,
    };
  }));
  const navigatorInfo = window.navigator;
  const userAgentData = navigatorInfo?.userAgentData;
  const report = {
    schemaVersion: 1,
    capturedAt: new Date().toISOString(),
    gameVersion: window.StartConfig?.version ?? null,
    modLoaderVersion: readModLoaderVersion(),
    browser: {
      userAgent: navigatorInfo?.userAgent ?? null,
      platform: userAgentData?.platform ?? navigatorInfo?.platform ?? null,
      vendor: navigatorInfo?.vendor ?? null,
      language: navigatorInfo?.language ?? null,
      userAgentData: userAgentData ? {
        brands: Array.from(userAgentData.brands || [], brand => ({
          brand: brand.brand,
          version: brand.version,
        })),
        mobile: Boolean(userAgentData.mobile),
        platform: userAgentData.platform ?? null,
      } : null,
    },
    mods,
    story: {
      enumerationSource: storyEnumeration.source,
      passageCount: passageRows.length,
      fingerprintSha256: await sha256(JSON.stringify(passageRows)),
      passages: passageRows,
    },
    setup: {
      keyCount: setupSurface.length,
      surfaceFingerprintSha256: await sha256(JSON.stringify(setupSurface)),
      surface: setupSurface,
    },
  };
  report.runtimeModSetAndOrderSha256 = await sha256(stableJson(report.mods.map(mod => ({
    runtimeOrder: mod.runtimeOrder,
    name: mod.name,
    version: mod.version,
    bootJsonSha256: mod.bootJsonSha256,
  }))));
  report.runtimeInventorySha256 = await sha256(stableJson({
    gameVersion: report.gameVersion,
    modLoaderVersion: report.modLoaderVersion,
    mods: report.mods.map(mod => ({
      runtimeOrder: mod.runtimeOrder,
      name: mod.name,
      version: mod.version,
    })),
    storyFingerprintSha256: report.story.fingerprintSha256,
    setupSurfaceFingerprintSha256: report.setup.surfaceFingerprintSha256,
  }));
  window.CE_RUNTIME_STORY_FINGERPRINT = report;
  console.log("CE runtime story fingerprint", report);
  return report;
})();

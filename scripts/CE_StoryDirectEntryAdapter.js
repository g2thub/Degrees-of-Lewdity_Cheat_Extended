/** Uniform direct-entry adapter for every catalogued story node. */
(function (root, factory) {
    "use strict";
    const api = factory();
    api.register = target => { if (target.setup && Object.isExtensible(target.setup)) target.setup.CEStoryDirectEntry = api; return api; };
    if (typeof module === "object" && module.exports) module.exports = api;
    if (typeof window !== "undefined") api.register(root);
})(typeof window !== "undefined" ? window : globalThis, function () {
    "use strict";
    const GAME_VERSION = "0.5.10.12";

    const nodeVersionPolicy = typeof require === "function"
        ? require("./CE_StoryVersionPolicy.js")
        : null;
    function versionPolicy(root) {
        return root?.setup?.CEStoryVersionPolicy
            || (typeof window !== "undefined" ? window.setup?.CEStoryVersionPolicy : null)
            || nodeVersionPolicy;
    }
    // Backward-compatible alias for callers of the short-lived 2026-08-20 API.
    function isVersionCompatible(eventVersion, gameVersion) {
        return versionPolicy()?.isHostVersionSupported?.(gameVersion, eventVersion) === true;
    }

    function currentVersion(root) { return root?.StartConfig?.version || null; }
    function storyApi(root) { return root?.SugarCube?.Story || root?.Story || null; }
    function engineApi(root) { return root?.SugarCube?.Engine || root?.Engine || null; }
    function passageExists(root, title) {
        const story = storyApi(root);
        return typeof story?.has === "function" && story.has(title);
    }
    function inspect(root, event) {
        const diagnostics=[];
        const policy = versionPolicy(root);
        let versionAssessment = null;
        if (!policy || typeof policy.assessHostVersion !== "function") {
            diagnostics.push({code:'version-policy-unavailable'});
        } else {
            if (!policy.validateCatalogVersion(event?.gameVersion)) {
                diagnostics.push({code:'unsupported-catalog-version', expected:GAME_VERSION, actual:event?.gameVersion||null});
            }
            versionAssessment = policy.assessHostVersion(currentVersion(root), event?.gameVersion);
            if (!versionAssessment.supported) {
                diagnostics.push({
                    code:'game-version-mismatch',
                    reason:versionAssessment.code,
                    expected:event?.gameVersion||GAME_VERSION,
                    actual:currentVersion(root),
                    supportedRange:versionAssessment.range,
                });
            }
        }
        if (typeof event?.storyStart !== 'string' || !event.storyStart.trim()) diagnostics.push({code:'story-start-invalid'});
        const story = storyApi(root);
        if (typeof story?.has !== 'function') diagnostics.push({code:'passage-api-unavailable'});
        else if (!passageExists(root,event.storyStart)) diagnostics.push({code:'story-start-unavailable', passage:event.storyStart});
        return Object.freeze({ok:diagnostics.length===0,eventId:event?.eventId,storyStart:event?.storyStart,writes:[],allowedPaths:[],diagnostics,versionAssessment});
    }
    function createEventAdapter(root,event) {
        return Object.freeze({
            inspect: () => inspect(root,event),
            launch: () => {
                const plan=inspect(root,event);
                if (!plan.ok) return {ok:false,reason:'conditions-unresolved',plan};
                const engine = engineApi(root);
                if (typeof engine?.play !== 'function') return {ok:false,reason:'native-navigation-unavailable',plan};
                try { engine.play(event.storyStart); return {ok:true,eventId:event.eventId,storyStart:event.storyStart,writes:[]}; }
                catch (error) { return {ok:false,reason:'native-navigation-error',error:String(error?.message||error),plan}; }
            },
        });
    }
    function createBrowserFacade(root, events=[]) {
        const byId=new Map(events.map(event=>[event.eventId,event]));
        return Object.freeze({
            eventIds:()=>[...byId.keys()],
            adapterFor:eventId=>{const e=byId.get(eventId); return e?createEventAdapter(root,e):null;},
            inspect:eventId=>{const a=byId.get(eventId); return a?inspect(root,a):null;},
            launch:eventId=>{const a=byId.get(eventId); return a?createEventAdapter(root,a).launch():{ok:false,reason:'event-not-found'};},
        });
    }
    return {GAME_VERSION,isVersionCompatible,versionPolicy,storyApi,engineApi,passageExists,inspect,createEventAdapter,createBrowserFacade};
});

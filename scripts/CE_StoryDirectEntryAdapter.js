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

    /**
     * Check if two game versions are compatible.
     * Allows build number differences (0.5.10.X) but blocks major/minor/patch changes.
     */
    function isVersionCompatible(eventVersion, gameVersion) {
        if (eventVersion === gameVersion) return true;
        if (!eventVersion || !gameVersion) return false;

        const eventParts = String(eventVersion).split('.');
        const gameParts = String(gameVersion).split('.');

        // Must have at least 3 parts (major.minor.patch)
        if (eventParts.length < 3 || gameParts.length < 3) return false;

        // Compare major.minor.patch (indices 0, 1, 2)
        // Allow build number (index 3) to differ
        for (let i = 0; i < 3; i++) {
            if (eventParts[i] !== gameParts[i]) return false;
        }

        return true;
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
        if (!isVersionCompatible(event?.gameVersion, GAME_VERSION)) diagnostics.push({code:'unsupported-catalog-version', expected:GAME_VERSION, actual:event?.gameVersion||null});
        if (typeof event?.storyStart !== 'string' || !event.storyStart.trim()) diagnostics.push({code:'story-start-invalid'});
        if (!isVersionCompatible(event?.gameVersion, currentVersion(root))) diagnostics.push({code:'game-version-mismatch', expected:event.gameVersion, actual:currentVersion(root)});
        const story = storyApi(root);
        if (typeof story?.has !== 'function') diagnostics.push({code:'passage-api-unavailable'});
        else if (!passageExists(root,event.storyStart)) diagnostics.push({code:'story-start-unavailable', passage:event.storyStart});
        return Object.freeze({ok:diagnostics.length===0,eventId:event.eventId,storyStart:event.storyStart,writes:[],allowedPaths:[],diagnostics});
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
    return {GAME_VERSION,isVersionCompatible,storyApi,engineApi,passageExists,inspect,createEventAdapter,createBrowserFacade};
});

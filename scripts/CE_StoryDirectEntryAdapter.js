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
    function currentVersion(root) { return root?.StartConfig?.version || null; }
    function passageExists(root, title) { return typeof root?.Story?.has === "function" && root.Story.has(title); }
    function inspect(root, event) {
        const diagnostics=[];
        if (event?.gameVersion !== GAME_VERSION) diagnostics.push({code:'unsupported-catalog-version', expected:GAME_VERSION, actual:event?.gameVersion||null});
        if (typeof event?.storyStart !== 'string' || !event.storyStart.trim()) diagnostics.push({code:'story-start-invalid'});
        if (currentVersion(root) !== event.gameVersion) diagnostics.push({code:'game-version-mismatch', expected:event.gameVersion, actual:currentVersion(root)});
        if (!passageExists(root,event.storyStart)) diagnostics.push({code:'story-start-unavailable', passage:event.storyStart});
        return Object.freeze({ok:diagnostics.length===0,eventId:event.eventId,storyStart:event.storyStart,writes:[],allowedPaths:[],diagnostics});
    }
    function createEventAdapter(root,event) {
        return Object.freeze({
            inspect: () => inspect(root,event),
            launch: () => {
                const plan=inspect(root,event);
                if (!plan.ok) return {ok:false,reason:'conditions-unresolved',plan};
                if (typeof root.Engine?.play !== 'function') return {ok:false,reason:'native-navigation-unavailable',plan};
                try { root.Engine.play(event.storyStart); return {ok:true,eventId:event.eventId,storyStart:event.storyStart,writes:[]}; }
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
    return {GAME_VERSION,inspect,createEventAdapter,createBrowserFacade};
});

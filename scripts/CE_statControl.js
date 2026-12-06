/*
=========================================================
Cheat Extended - VarHook 變數監聽框架
---------------------------------------------------------
功能：
- 監聽指定的 V.xxx 變數
- 攔截變數修改
- 計算變數差值
- 依註冊乘數轉換差值
- 將轉換後結果寫回變數

支援乘數類型：
1. 數字
2. 變數名稱 (自動從 V 讀取)
3. 函數 (動態計算)

格式：
    VarHook.register("stress",1,1)
    VarHook.register("stats.stress",1,1)

流程：
    V.stress += 5
        ↓
    setter 攔截
        ↓
    計算 diff
        ↓
    依註冊乘數轉換差值
        ↓
    將計算後結果加回原變數
=========================================================
*/

(function () {
    function getVars(){
        if (typeof State !== "undefined" && State && typeof State.variables === "object" && State.variables !== null){
            return State.variables;
        }
        if (typeof V === "object" && V !== null){
            return V;
        }
        return null;
    }

    function getSetup(){
        if (typeof setup === "object" && setup !== null){
            return setup;
        }
        if (typeof window !== "undefined" && window.setup && typeof window.setup === "object"){
            return window.setup;
        }
        return null;
    }

    function isFiniteNumberValue(value){
        return value !== undefined && value !== null && value !== "" && typeof value !== "boolean" && typeof value !== "object" && Number.isFinite(Number(value));
    }

    // Debug 開關（預設關閉，僅在 V.debug == 1 時輸出除錯日誌）
    const DEBUG = false;

    function isDebugEnabled(){
        return DEBUG || getVars()?.debug == 1;
    }

(function () {

    /* =====================================================
    狀態
    ===================================================== */

    // 註冊表
    const registry = {};

    // 已安裝 hook 的變數
    const installed = {};
    
    // [新增] 事件監聽表
    const events = {};      

    // 是否啟用 VarHook
    const initVars = getVars();
    if (initVars && typeof initVars.CE_VarHook_enable !== "boolean"){
        initVars.CE_VarHook_enable = false;
    }

    // macro操作旗標
    // 當 macro 修改變數時跳過 hook
    const initSetup = getSetup();
    if (initSetup && initSetup.CE_macroLock == null){
        initSetup.CE_macroLock = false;
    }

    // 防止 setter 自己寫回變數造成無限遞迴
    let lock = false;


    /* =====================================================
    Debug 輸出工具
    ===================================================== */

    function log(...msg){
        if (isDebugEnabled()) console.log("[Cheat Extended][VarHook]", ...msg);
    }

    function warn(...msg){
        console.warn("[Cheat Extended][VarHook]", ...msg);
    }

    function error(...msg){
        console.error("[Cheat Extended][VarHook]", ...msg);
    }


    /* =====================================================
    工具
    -----------------------------------------------------
    解析變數路徑並回傳父物件與 key

    例：
        stats.stress
        -> obj = V.stats
        -> key = stress
    ===================================================== */

    const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

    function getPositiveBound(raw, fallback){
        if (!isFiniteNumberValue(raw)) return fallback;
        const num = Number(raw);
        return num > 0 ? num : fallback;
    }

    function getNonNegativeBound(raw, fallback){
        if (!isFiniteNumberValue(raw)) return fallback;
        const num = Number(raw);
        return num >= 0 ? num : fallback;
    }

    const DEFAULT_STAT_BOUNDS = {
        pain: { min: 0, max: () => 200 },
        trauma: { min: 0, max: vars => getPositiveBound(vars?.traumamax, 5000) },
        control: { min: 0, max: vars => getPositiveBound(vars?.controlmax, 1000) },
        stress: { min: 0, max: vars => getPositiveBound(vars?.stressmax, 10000) },
        arousal: { min: 0, max: vars => getPositiveBound(vars?.arousalmax, 10000) },
        tiredness: { min: 0, max: () => 2000 },
        angelBanish: { min: 0, max: vars => getNonNegativeBound(vars?.angelBanishMax, Infinity) },
        oxygen: { min: 0, max: vars => getNonNegativeBound(vars?.oxygenmax, Infinity) }
    };

    function resolveBounds(path, config, vars){
        const fallback = Object.prototype.hasOwnProperty.call(DEFAULT_STAT_BOUNDS, path)
            ? DEFAULT_STAT_BOUNDS[path]
            : null;
        const min = Number.isFinite(config?.min)
            ? config.min
            : (fallback ? fallback.min : -Infinity);
        let max = Infinity;
        if (typeof config?.max === "function"){
            max = Number(config.max(vars));
        } else if (Number.isFinite(config?.max)){
            max = config.max;
        } else if (fallback){
            max = Number(fallback.max(vars));
        }
        if (Number.isNaN(max)) max = Infinity;
        return { min, max: Math.max(min, max) };
    }

    function clampToBounds(value, bounds){
        if (!bounds) return value;
        let out = value;
        if (Number.isFinite(bounds.min)) out = Math.max(bounds.min, out);
        if (Number.isFinite(bounds.max)) out = Math.min(bounds.max, out);
        return Object.is(out, -0) ? 0 : out;
    }

    function getParentAndKey(path){

        if (typeof path !== "string" || !path) return null;
        const parts = path.split(".");
        if (parts.some(part => !part || FORBIDDEN_KEYS.has(part))) return null;

        let obj = getVars();
        if (!obj) return null;

        for (let i=0; i<parts.length-1; i++){
            if (!Object.prototype.hasOwnProperty.call(obj, parts[i])) return null;
            obj = obj[parts[i]];
            if (!obj || typeof obj !== "object") return null;
        }
        
        return {
            obj,
            key: parts[parts.length-1]
        };
    }

    /* =====================================================
    乘數解析器
    -----------------------------------------------------
    支援三種類型：

    number
    string (V.xxx)
    function
    ===================================================== */

    function resolveMultiplier(mult){
        try{
            if (typeof mult === "number"){
                if (!Number.isFinite(mult)) {
                    warn("Multiplier number is non-finite:", mult, "using default 1");
                    return 1;
                }
                return mult;
            }

            if (typeof mult === "string"){
                const vars = getVars();
                const v = vars ? vars[mult] : undefined;
            
                if (v === undefined) {
                    warn("Multiplier variable not found:", mult, "using default 1");
                    return 1;
                }                
                if (!isFiniteNumberValue(v)) {
                    warn("Multiplier variable is invalid:", mult, v, "using default 1");
                    return 1;
                }
                return Number(v);
            }

            if (typeof mult === "function"){
                const raw = mult();
                const num = Number(raw);
                if (!isFiniteNumberValue(raw) || !Number.isFinite(num)) {
                    warn("Multiplier function returned invalid number:", mult, raw, "using default 1");
                    return 1;
                }
                return num;
            }

            if (mult == null) {
                warn("Multiplier is null/undefined, using default 1");
                return 1;
            }

            if (typeof mult === "boolean") {
                warn("Multiplier is boolean:", mult, "using default 1");
                return 1;
            }

            if (typeof mult === "object") {
                warn("Multiplier is object/array:", mult, "using default 0");
                return 1;
            }

            warn("Multiplier unknown type:", mult, "using default 1");
            return 1;

        } catch(e){
            error("multiplier resolve error:", mult, e);
            return 1;
        }
    }

    /* =====================================================
    差值轉換
    -----------------------------------------------------
    依註冊乘數計算最終變動量
    ===================================================== */

    function convertDiff(path, diff){

        const config = registry[path];

        if (!config) return diff;

        let mult;

        if (diff > 0){
            mult = resolveMultiplier(config.pos);
        }
        else if (diff < 0){
            mult = resolveMultiplier(config.neg);
        }
        else{
            return 0;
        }
        return diff * mult;
    }

    /* =====================================================
    註冊函數
    -----------------------------------------------------
    posMult  = 正向變化乘數
    negMult  = 負向變化乘數
    ===================================================== */

    function register(varPath, posMult, negMult, options){
        if (typeof varPath !== "string" || !varPath) return;
        const parts = varPath.split(".");
        if (parts.some(part => !part || FORBIDDEN_KEYS.has(part))) return;

        const opts = typeof options === "string"
            ? { toggleVar: options }
            : (options && typeof options === "object" ? options : {});

        registry[varPath] = {

            pos: posMult,
            neg: negMult,
            toggleVar: typeof opts.toggleVar === "string" && opts.toggleVar ? opts.toggleVar : null,
            min: Number.isFinite(opts.min) ? opts.min : null,
            max: opts.max !== undefined ? opts.max : null
        };

        log("register:", varPath, posMult, negMult);
    }
    
    /* =====================================================
    事件監聽註冊
    -----------------------------------------------------
    用途：
        監聽指定變數在 VarHook 修改後的變化

    用法：
        VarHook.on("變數路徑", callback)

    callback 參數：
        oldValue  修改前數值
        newValue  修改後數值
        diff      最終套用的變化量

    範例：
        VarHook.on("angelBanish",(oldVal,newVal,diff)=>{
            console.log(oldVal,"→",newVal);
        });
    ===================================================== */    
    function on(varPath, callback){

        if (!events[varPath]){
            events[varPath] = [];
        }

        events[varPath].push(callback);

        log("event registered:", varPath);
    }


    /* =====================================================
    Hook 安裝
    -----------------------------------------------------
    對指定變數安裝 setter hook
    ===================================================== */

    function installVarHook(path){

        try{

            if (installed[path]){
                log("skip installed:", path);
                return;
            }

            const resolved = getParentAndKey(path);

            if (!resolved){
                log("path not found:", path);
                return;
            }

            const { obj, key } = resolved;

            if (!Object.prototype.hasOwnProperty.call(obj, key)){
                log("variable not found:", path);
                return;
            }

            const existingDesc = Object.getOwnPropertyDescriptor(obj, key);
            if (existingDesc && existingDesc.configurable === false){
                warn("variable not configurable:", path);
                return;
            }
            if (existingDesc && existingDesc.get && existingDesc.get._CE_varHook){
                installed[path] = true;
                return;
            }

            let _value = obj[key];

            log("install hook:", path);

            const getter = function(){
                return _value;
            };
            getter._CE_varHook = true;

            Object.defineProperty(obj, key, {

                configurable: true,
                enumerable: true,
                
                get: getter,

                set(newValue){
                    try{
                        const old = _value;
                        _value = newValue;
                        const vars = getVars();
                        const macroLock = Boolean(getSetup()?.CE_macroLock);

                        // VarHook 未啟用
                        
                        if (!vars?.CE_VarHook_enable){
                            log("VarHook disable", path);
                            return;
                        }
                        

                        // macro 修改變數時跳過
                        if (macroLock){
                            log("macroLock skip:", path);
                            return;
                        }

                        // setter 寫回保護
                        if (lock){
                            log("locked skip:", path);
                            return;
                        }

                        if (!(path in registry)){
                            warn("no registry:", path);
                            return;
                        }

                        const config = registry[path];
                        if (config.toggleVar && !vars[config.toggleVar]){
                            log("stat toggle disabled:", path, config.toggleVar);
                            return;
                        }

                        if (old === newValue){
                            log("no change:", path);
                            return;
                        }
                        
                        const bounds = resolveBounds(path, config, vars);

                        if (!isFiniteNumberValue(newValue)){
                            warn("non numeric value:", path, old, newValue);
                            if (isFiniteNumberValue(old)){
                                _value = old;
                            }
                            return;
                        }

                        const newNum = Number(newValue);
                        if (!isFiniteNumberValue(old)){
                            _value = clampToBounds(newNum, bounds);
                            return;
                        }

                        const oldNum = Number(old);
                        const floorMin = Number.isFinite(bounds.min) ? bounds.min : 0;
                        const safeOld = clampToBounds(Math.max(floorMin, oldNum), bounds);
                        const safeNew = Math.max(floorMin, newNum);
                        const diff = safeNew - safeOld;

                        if (diff === 0){
                            _value = clampToBounds(safeOld, bounds);
                            log("no effective change:", path);
                            return;
                        }

                        log(
                            "change detected:",
                            path,
                            "old:", safeOld,
                            "new:", safeNew,
                            "diff:", diff
                        );

                        const adjustedDiff = convertDiff(path, diff);

                        if(!Number.isFinite(adjustedDiff)){
                            warn("invalid diff:", adjustedDiff);
                            _value = clampToBounds(safeOld, bounds);
                            return;
                        }
                                               
                        log("adjustedDiff:", adjustedDiff);

                        const newValueFinal = clampToBounds(safeOld + adjustedDiff, bounds);
                        const appliedDiff = newValueFinal - safeOld;

                        log(
                            "change:", path, 
                            "old:", safeOld,
                            "→", 
                            "new:", newValueFinal, 
                            "diff:", diff, 
                            "adjustedDiff:", adjustedDiff
                        );

                        lock = true;
                        _value = newValueFinal;
                        lock = false;
                        
                        /* =============
                        觸發事件
                        =============== */

                        if (events[path]){

                            for (const cb of events[path]){
                                try{
                                    cb(safeOld, newValueFinal, appliedDiff);
                                }catch(e){
                                    error("VarHook event error:", path, e);
                                }
                            }
                        }
                    }
                    catch(e){
                        error("setter error:", path, e);
                        lock = false;
                    }
                }
            });
            installed[path] = true;
        }
        catch(e){
            error("installVarHook error:", path, e);
        }
    }

    /* =====================================================
    安裝所有註冊 hook
    ===================================================== */

    function installAll(){
        
        log("installAll start");

        try{
            const vars = getVars();
            if (vars && typeof vars.CE_VarHook_enable !== "boolean"){
                vars.CE_VarHook_enable = false;
            }
            for (const v in registry){
                installVarHook(v);
            }
        }
        catch(e){
            error("installAll error:", e);
        }
    }

    /* =====================================================
    Passage 切換時重新掛載 hook
    -----------------------------------------------------
    SugarCube 特性：

    passage 切換時 State.variables 會 clone
    因此需要重新掛載 hook
    ===================================================== */

    if (typeof $ === "function" && typeof document !== "undefined"){
        $(document).on(":passagestart", () => {
            log("passage start reinstall");

            for (const v in installed){
                installed[v] = false;
            }
            installAll();
        });
    }


    /* =====================================================
    對外 API
    ===================================================== */
    const rootObj = typeof window !== "undefined" ? window : globalThis;
    rootObj.VarHook = {
        register,
        installAll,
        on
    };
})();

/*
=========================================================
初始化註冊
=========================================================
*/
if (typeof $ === "function" && typeof document !== "undefined"){
    $(document).one(':passagestart',()=>{
        
    // ------------------- Pain -------------------
    VarHook.register(
        "pain",
        "CE_painMultiplier",
        "CE_painNegativeMultiplier",
        { toggleVar: "CE_painCheat" }
    );

    // ------------------- Trauma -------------------
    VarHook.register(
        "trauma",
        "CE_traumaMultiplier",
        "CE_traumaNegativeMultiplier",
        { toggleVar: "CE_traumaCheat" }
    );

    // ------------------- Control -------------------
    VarHook.register(
        "control",
        "CE_controlMultiplier",
        "CE_controlNegativeMultiplier",
        { toggleVar: "CE_controlCheat" }
    );

    // ------------------- Stress -------------------
    VarHook.register(
        "stress",
        "CE_stressMultiplier",
        "CE_stressNegativeMultiplier",
        { toggleVar: "CE_stressCheat" }
    );

    // ------------------- Arousal -------------------
    VarHook.register(
        "arousal",
        "CE_arousalMultiplier",
        "CE_arousalNegativeMultiplier",
        { toggleVar: "CE_arousalCheat" }
    );

    /// ------------------- Tiredness -------------------
    VarHook.register(
        "tiredness",
        "CE_tiredMultiplier",
        "CE_tiredNegativeMultiplier",
        { toggleVar: "CE_tiredCheat" }
    );
    
    /// ------------------- angelBanish(觸手放逐) -------------------
    
    VarHook.register(
        "angelBanish", 
        1, 
        () => getVars()?.CE_noAngelBanishLoss ? 0 : 1,
        { toggleVar: "CE_noAngelBanishLoss" }
    );
    
    /// ------------------- oxygen(氧氣) -------------------
    
    VarHook.register(
        "oxygen", 
        1, 
        () => getVars()?.CE_lockOxygenEnabled ? 0 : 1,
        { toggleVar: "CE_lockOxygenEnabled" }
    );

    VarHook.installAll();

    });
}

/**
 * ========================================================
 * Cheat Extended 宏 Hook 通用函數說明
 * ========================================================
 *
 * 功能：
 *  1. 安全 hook Twine/SugarCube 宏，保留原始 this 上下文。
 *  2. 可修改任意數量參數（args），支援正負倍率、單倍率或自訂邏輯。
 *  3. 支援 log 輸出前後參數變化。
 *  4. 可快速擴充新宏，只需呼叫 hookMacro()。
 *
 * 核心函數：
 *  hookMacro(macroName, options)
 *
 * 參數說明：
 *  - macroName : 字串，宏的名稱 (Macro.get(macroName))
 *  - options : 物件，包含以下欄位：
 *      * cheatVar        : V 物件上的開關名稱 (boolean)，開啟/關閉作弊
 *      * multiplierVar   : V 物件上的正數倍率名稱 (number)
 *      * negativeVar     : V 物件上的負數倍率名稱 (number，可選)
 *      * modifyFunc      : 函數 (args) → 回傳修改後的 args 陣列
 *                          args 是宏原始傳入的參數陣列，可修改任意參數或新增參數
 *      * logFunc         : 函數 (macroName, oldArgs, newArgs)，可自訂 log
 *
 * 使用範例：
 * hookMacro('pain', {
 *     cheatVar: 'CE_painCheat',
 *     multiplierVar: 'CE_painMultiplier',
 *     negativeVar: 'CE_painNegativeMultiplier',
 *     modifyFunc: args => {
 *         args[0] = args[0] > 0 ? args[0] * V.CE_painMultiplier : args[0] * V.CE_painNegativeMultiplier;
 *         args[1] = args[1] ?? 4; // 保留或補預設值
 *         return args;
 *     },
 *     logFunc: (name, oldArgs, newArgs) => console.log(`😌 ${name} ${oldArgs[0]} → ${newArgs[0]}`)
 * });
 *
 * 注意事項：
 *  1. 所有宏的 this 上下文會被保留，不會丟失隱藏屬性。
 *  2. 若宏有多個參數需修改，可全部寫在 modifyFunc 中操作。
 *  3. 不需要修改的參數可以直接保留。
 *  4. 若需要新增參數，也可以在 modifyFunc 裡補入 args 陣列。
 *  5. logFunc 可自訂 log 或直接省略。
 *
 * ========================================================
 * 作者: CahtGpt & 隨風飄逸
 * 日期: 2025-12-05
 * ========================================================
 */

(function(){
    let macroLockDepth = 0;

    function getFiniteMultiplier(vars, varName, fallback = 1){
        if (!vars || !varName) return fallback;
        const raw = vars[varName];
        if (!isFiniteNumberValue(raw)) return fallback;
        const num = Number(raw);
        return num >= 0 ? num : fallback;
    }

    function scaleMacroArgs(vars, args, multiplierVar, negativeVar, options = {}){
        if (!Array.isArray(args) || args.length === 0) return args;
        if (!isFiniteNumberValue(args[0])) return args;

        const amount = Number(args[0]);
        if (amount > 0){
            const posMult = getFiniteMultiplier(vars, multiplierVar, 1);
            args[0] = amount * posMult;
        } else if (amount < 0 && !options.positiveOnly){
            const negMult = getFiniteMultiplier(vars, negativeVar, 1);
            args[0] = amount * negMult;
        }

        if (options.defaultSecondArg !== undefined){
            args[1] = args[1] ?? options.defaultSecondArg;
        }
        return args;
    }

    // ------------------- 通用 Hook 函數 -------------------
    function hookMacro(macroName, {
        cheatVar,          // V.CE_xxx 作弊開關
        multiplierVar,     // V.CE_xxxMultiplier 正數倍率
        negativeVar,       // V.CE_xxxNegativeMultiplier 負數倍率（可選）
        modifyFunc,        // 自訂修改函數 (args, vars) → 回傳新的 args
        logFunc            // 自訂 log 函數 (macroName, oldArgs, newArgs)
    }) {
        const macro = (typeof Macro !== 'undefined' && typeof Macro?.get === 'function')
            ? Macro.get(macroName)
            : null;
        if (!macro) {
            if (isDebugEnabled()) {
                console.warn(`[Cheat Extended][macroHook] ⚠️ 找不到宏: ${macroName}`);
            }
            return;
        }
        
        if (macro._CE_hooked) {
            return; // 已經hook過，靜默跳過
        }    
        
        macro._CE_hooked = true;

        const originalHandler = macro.handler;

        // 初始化作弊變數
        const initVars = getVars();
        if (initVars) {
            if (typeof initVars[cheatVar] !== 'boolean') initVars[cheatVar] = false;
            if (multiplierVar && !isFiniteNumberValue(initVars[multiplierVar])) initVars[multiplierVar] = 1;
            if (negativeVar && !isFiniteNumberValue(initVars[negativeVar])) initVars[negativeVar] = 1;
        }

        macro.handler = function(){
            const vars = getVars();
            let args = Array.from(this.args || []);
            const oldArgs = [...args];

            if (vars && vars[cheatVar] && modifyFunc) {
                args = modifyFunc(args, vars);
            }

            // 覆寫回 this.args
            if (this.args) {
                for (let i = 0; i < args.length; i++) this.args[i] = args[i];
            }

            if (logFunc && isDebugEnabled()) logFunc(macroName, oldArgs, args);

            const s = getSetup();
            macroLockDepth += 1;
            if (s) s.CE_macroLock = true;
            try {
                return originalHandler.call(this);
            }
            finally {
                macroLockDepth = Math.max(0, macroLockDepth - 1);
                const endSetup = getSetup();
                if (endSetup) endSetup.CE_macroLock = macroLockDepth > 0;
                if (s && s !== endSetup) s.CE_macroLock = macroLockDepth > 0;
            }
        };

        if (isDebugEnabled()) {
            console.log(`[Cheat Extended][macroHook] ✅ 宏 ${macroName} 已 Hook`);
        }
    }
    
    const setupObj = getSetup();
    if (setupObj) {
        setupObj.CE_registerMacroHooks = function(){
        // ------------------- Pain / Masopain -------------------
        ['pain','masopain'].forEach(name => {
            hookMacro(name, {
                cheatVar: 'CE_painCheat',
                multiplierVar: 'CE_painMultiplier',
                negativeVar: 'CE_painNegativeMultiplier',
                modifyFunc: (args, vars) => scaleMacroArgs(vars, args, 'CE_painMultiplier', 'CE_painNegativeMultiplier', {
                    defaultSecondArg: name === 'pain' ? 4 : undefined
                }),
                logFunc: (name, oldArgs, newArgs) => console.log(`[Cheat Extended][macroHook] 😌 ${name} ${oldArgs[0]} → ${newArgs[0]}`)
            });
        });

        // ------------------- Trauma -------------------
        ['trauma','combattrauma','straighttrauma'].forEach(name => {
            hookMacro(name, {
                cheatVar: 'CE_traumaCheat',
                multiplierVar: 'CE_traumaMultiplier',
                negativeVar: 'CE_traumaNegativeMultiplier',
                modifyFunc: (args, vars) => scaleMacroArgs(vars, args, 'CE_traumaMultiplier', 'CE_traumaNegativeMultiplier'),
                logFunc: (name, oldArgs, newArgs) => console.log(`[Cheat Extended][macroHook] 💀 ${name} ${oldArgs[0]} → ${newArgs[0]}`)
            });
        });

        // ------------------- Control -------------------
        ['control','combatcontrol'].forEach(name => {
            hookMacro(name, {
                cheatVar: 'CE_controlCheat',
                multiplierVar: 'CE_controlMultiplier',
                negativeVar: 'CE_controlNegativeMultiplier',
                modifyFunc: (args, vars) => scaleMacroArgs(vars, args, 'CE_controlMultiplier', 'CE_controlNegativeMultiplier'),
                logFunc: (name, oldArgs, newArgs) => console.log(`[Cheat Extended][macroHook] 🎮 ${name} ${oldArgs[0]} → ${newArgs[0]}`)
            });
        });

        // ------------------- Stress -------------------
        hookMacro('stress', {
            cheatVar: 'CE_stressCheat',
            multiplierVar: 'CE_stressMultiplier',
            negativeVar: 'CE_stressNegativeMultiplier',
            modifyFunc: (args, vars) => scaleMacroArgs(vars, args, 'CE_stressMultiplier', 'CE_stressNegativeMultiplier'),
            logFunc: (name, oldArgs, newArgs) => console.log(`[Cheat Extended][macroHook] 😰 ${name} ${oldArgs[0]} → ${newArgs[0]}`)
        });

        // ------------------- Sensitivity -------------------
        ['breast','mouth','genital','bottom'].forEach(key => {
            hookMacro(key + '_sensitivity', {
                cheatVar: 'CE_sensCheat',
                multiplierVar: 'CE_sensMultiplier',
                negativeVar: 'CE_sensNegativeMultiplier',
                modifyFunc: (args, vars) => scaleMacroArgs(vars, args, 'CE_sensMultiplier', 'CE_sensNegativeMultiplier'),
                logFunc: (name, oldArgs, newArgs) => console.log(`[Cheat Extended][macroHook] 🥵 ${name} ${oldArgs[0]} → ${newArgs[0]}`)
            });
        });

        // ------------------- Arousal -------------------
        ['arousal','breastarousal','genitalarousal'].forEach(name => {
            hookMacro(name, {
                cheatVar: 'CE_arousalCheat',
                multiplierVar: 'CE_arousalMultiplier',
                negativeVar: 'CE_arousalNegativeMultiplier',
                modifyFunc: (args, vars) => scaleMacroArgs(vars, args, 'CE_arousalMultiplier', 'CE_arousalNegativeMultiplier'),
                logFunc: (name, oldArgs, newArgs) => console.log(`[Cheat Extended][macroHook] 🔥 ${name} ${oldArgs[0]} → ${newArgs[0]}`)
            });
        });

        // ------------------- Tiredness -------------------
        hookMacro('tiredness', {
            cheatVar: 'CE_tiredCheat',
            multiplierVar: 'CE_tiredMultiplier',
            negativeVar: 'CE_tiredNegativeMultiplier',
            modifyFunc: (args, vars) => scaleMacroArgs(vars, args, 'CE_tiredMultiplier', 'CE_tiredNegativeMultiplier'),
            logFunc: (name, oldArgs, newArgs) => console.log(`[Cheat Extended][macroHook] 😴 ${name} ${oldArgs[0]} → ${newArgs[0]}`)
        });

        // ------------------- SexSkill -------------------
        [
            "oralskill","vaginalskill","penileskill","handskill","analskill",
            "feetskill","bottomskill","thighskill","chestskill",
            "beauty","seductionskill","skulduggery"
        ].forEach(name => {
            hookMacro(name, {
                cheatVar: 'CE_skillCheat',
                multiplierVar: 'CE_skillMultiplier',
                modifyFunc: (args, vars) => scaleMacroArgs(vars, args, 'CE_skillMultiplier', null, { positiveOnly: true }),
                logFunc: (name, oldArgs, newArgs) => console.log(`[Cheat Extended][macroHook] 💪 ${name} ${oldArgs[0]} → ${newArgs[0]}`)
            });
        });
        };
    }

    if (typeof $ === "function" && typeof document !== "undefined") {
        $(document).on(':passagedisplay', function () {
            getSetup()?.CE_registerMacroHooks?.();
        });
    }

})();
})();
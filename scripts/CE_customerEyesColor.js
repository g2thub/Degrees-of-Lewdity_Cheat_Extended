/* =========================
   自訂眼睛顏色系統 (DOL Style) - 左右眼版本
   ========================= */

/* -------------------------
    更新模型顯示
    ------------------------- */
var pendingEyesSidebarTimer = typeof pendingEyesSidebarTimer !== 'undefined' ? pendingEyesSidebarTimer : null;

function executeEyesSidebarRefresh(useFullRedraw = false) {
    if (typeof Renderer !== 'undefined' && Renderer?.lastAnimation) {
        if (useFullRedraw) {
            if (typeof Renderer.lastAnimation.stop === 'function') {
                Renderer.lastAnimation.stop();
            }
            if (typeof Renderer.animateLayersAgain === 'function') {
                Renderer.animateLayersAgain();
            }
        } else {
            if (typeof Renderer.lastAnimation.invalidateCaches === 'function') {
                Renderer.lastAnimation.invalidateCaches();
            }
            if (typeof Renderer.lastAnimation.redraw === 'function') {
                Renderer.lastAnimation.redraw();
            }
        }
    }
    //Renderer.CanvasModelCaches = {};
    if (typeof Wikifier !== 'undefined' && typeof Wikifier.wikifyEval === 'function') {
        Wikifier.wikifyEval('<<updatesidebarimg true>>');
    }
}

function refreshEyesSidebar(useFullRedraw = false, delay = 50) {
    if (pendingEyesSidebarTimer !== null) {
        clearTimeout(pendingEyesSidebarTimer);
    }
    pendingEyesSidebarTimer = setTimeout(() => {
        pendingEyesSidebarTimer = null;
        executeEyesSidebarRefresh(useFullRedraw);
    }, delay);
}

function throttledRefreshEyesSidebar(useFullRedraw = false, delay = 80) {
    if (pendingEyesSidebarTimer !== null) return;
    pendingEyesSidebarTimer = setTimeout(() => {
        pendingEyesSidebarTimer = null;
        executeEyesSidebarRefresh(useFullRedraw);
    }, delay);
}

var FORBIDDEN_EYE_KEYS = typeof FORBIDDEN_EYE_KEYS !== 'undefined'
    ? FORBIDDEN_EYE_KEYS
    : new Set(['__proto__', 'constructor', 'prototype']);
var vanillaEyeVars = typeof vanillaEyeVars !== 'undefined' ? vanillaEyeVars : null;
var ceManagedEyeVars = typeof ceManagedEyeVars !== 'undefined' ? ceManagedEyeVars : new Set();
var lastSyncedEyeSignature = typeof lastSyncedEyeSignature !== 'undefined' ? lastSyncedEyeSignature : null;

function getEyeVars() {
    if (typeof State !== 'undefined' && State && typeof State.variables === 'object' && State.variables !== null) {
        return State.variables;
    }
    if (typeof V === 'object' && V !== null) {
        return V;
    }
    return null;
}

function isValidCustomEyeVar(variable) {
    return typeof variable === 'string' && variable.length > 0 && !FORBIDDEN_EYE_KEYS.has(variable);
}

function ensureVanillaEyeVars() {
    const eyes = typeof setup === 'object' && setup !== null ? setup?.colours?.eyes : null;
    if (!Array.isArray(eyes)) return null;
    if (vanillaEyeVars === null) {
        vanillaEyeVars = new Set();
        for (const entry of eyes) {
            if (entry && typeof entry.variable === 'string' && !ceManagedEyeVars.has(entry.variable)) {
                vanillaEyeVars.add(entry.variable);
            }
        }
    }
    return vanillaEyeVars;
}

function isVanillaEyeVar(variable) {
    const vanilla = ensureVanillaEyeVars();
    return Boolean(vanilla && vanilla.has(variable));
}

function computeEyeSignature(vars) {
    if (!vars) return '';
    const customPart = Array.isArray(vars.customEye)
        ? vars.customEye
            .map(e => (e && typeof e === 'object'
                ? [
                    String(e.variable ?? ''),
                    String(e.name ?? ''),
                    String(e.name_cap ?? ''),
                    String(e.csstext ?? ''),
                    e.natural ? '1' : '0',
                    e.lens ? '1' : '0',
                    String(e.canvasfilter?.blend ?? ''),
                    String(e.canvasfilter?.brightness ?? 0)
                ].join('|')
                : ''))
            .join(';')
        : '';
    const nativeCustomPart = Array.isArray(vars.custom_eyecolours)
        ? vars.custom_eyecolours.map(e => String(e?.variable ?? '')).join(',')
        : '';
    return `${customPart}##${nativeCustomPart}`;
}

var eyeNextIdBySave = typeof eyeNextIdBySave !== 'undefined' ? eyeNextIdBySave : new WeakMap();
var fallbackNextEyeId = typeof fallbackNextEyeId !== 'undefined' ? fallbackNextEyeId : 1;

function generateNextEyeId(vars) {
    const list = Array.isArray(vars?.customEye) ? vars.customEye : [];
    const eyes = typeof setup === 'object' && setup !== null && Array.isArray(setup?.colours?.eyes) ? setup.colours.eyes : [];
    const vanilla = ensureVanillaEyeVars();
    let maxExisting = 0;
    for (const e of list) {
        if (!e) continue;
        for (const field of [e.variable, e.name]) {
            if (typeof field === 'string') {
                const m = field.match(/^(?:eye|自訂眼色)(\d+)$/);
                if (m) maxExisting = Math.max(maxExisting, Number(m[1]));
            }
        }
    }
    const savedNext = (vars && typeof vars === 'object') ? (eyeNextIdBySave.get(vars) || 1) : fallbackNextEyeId;
    let candidateId = Math.max(savedNext, maxExisting + 1);
    while (true) {
        const variable = `eye${candidateId}`;
        const name = `自訂眼色${candidateId}`;
        const takenInCustom = list.some(e => e && (e.variable === variable || e.name === name));
        const takenInVanilla = Boolean(vanilla && vanilla.has(variable));
        const takenInSetup = eyes.some(e => e && e.variable === variable);
        if (!takenInCustom && !takenInVanilla && !takenInSetup) {
            if (vars && typeof vars === 'object') {
                eyeNextIdBySave.set(vars, candidateId + 1);
            } else {
                fallbackNextEyeId = candidateId + 1;
            }
            return candidateId;
        }
        candidateId++;
    }
}

function pushCustomEyesToSetup(varsOverride){
    const colours = typeof setup === 'object' && setup !== null ? setup?.colours : null;
    if (!colours || !Array.isArray(colours.eyes)) return false;

    const vars = varsOverride || getEyeVars();
    const vanilla = ensureVanillaEyeVars();
    const customList = Array.isArray(vars?.customEye) ? vars.customEye : [];

    const validEntries = [];
    const activeVars = new Set();
    customList.forEach(e => {
        if (!e || !isValidCustomEyeVar(e.variable)) return;
        if (vanilla && vanilla.has(e.variable)) return;
        activeVars.add(e.variable);
        validEntries.push(e);
    });

    // 清理上一份存檔遺留的自訂眼色，但保留原版眼色
    colours.eyes = colours.eyes.filter(eye => {
        const variable = eye && eye.variable;
        if (typeof variable !== 'string') return true;
        if (vanilla && vanilla.has(variable)) return true;
        if (ceManagedEyeVars.has(variable) && !activeVars.has(variable)) {
            ceManagedEyeVars.delete(variable);
            return false;
        }
        return true;
    });

    // 新增或更新當前存檔的自訂眼色
    validEntries.forEach(e => {
        const idx = colours.eyes.findIndex(eye => eye && eye.variable === e.variable);
        if(idx === -1){
            colours.eyes.push({...e});
        } else {
            // 覆蓋原本物件，但保留 reference key（避免重複）
            colours.eyes[idx] = {...e};
        }
        ceManagedEyeVars.add(e.variable);
    });

    // 原版顏色定義後會執行這段建立setup.colours.eyes_map，供後續使用
    colours.eyes_map = {};
    if (typeof buildColourMap === 'function') {
        buildColourMap("eyes");
        if (Array.isArray(vars?.custom_eyecolours) && vars.custom_eyecolours.length) {
            buildColourMap("eyes", "custom_eyecolours");
        }
    }

    lastSyncedEyeSignature = computeEyeSignature(vars);
    return true;
}

function syncCustomEyesIfNeeded(varsOverride) {
    const colours = typeof setup === 'object' && setup !== null ? setup?.colours : null;
    if (!colours || !Array.isArray(colours.eyes)) return false;
    const vars = varsOverride || getEyeVars();
    const vanilla = ensureVanillaEyeVars();
    const sig = computeEyeSignature(vars);
    const hasCustomEntries = Array.isArray(vars?.customEye) && vars.customEye.some(
        e => e && isValidCustomEyeVar(e.variable) && !(vanilla && vanilla.has(e.variable))
    );
    const needsCleanup = ceManagedEyeVars.size > 0 && !hasCustomEntries;
    let missingFromSetup = false;

    if (!needsCleanup && lastSyncedEyeSignature === sig && Array.isArray(vars?.customEye)) {
        for (const e of vars.customEye) {
            if (e && isValidCustomEyeVar(e.variable) && !(vanilla && vanilla.has(e.variable))) {
                if (!colours.eyes.some(eye => eye && eye.variable === e.variable)) {
                    missingFromSetup = true;
                    break;
                }
            }
        }
    }

    if (needsCleanup || lastSyncedEyeSignature !== sig || missingFromSetup || (typeof setup === 'object' && setup?.eyeCustomInit)) {
        const ok = pushCustomEyesToSetup(vars);
        if (ok && typeof setup === 'object' && setup !== null) {
            delete setup.eyeCustomInit;
        }
        return ok;
    }
    return true;
}

function setPlayerEyeColour(variable, which='both'){
    const vars = getEyeVars();
    if (!vars) return;
    if(which==='left' || which==='both') vars.leftEyeColour = variable;
    if(which==='right' || which==='both') vars.rightEyeColour = variable;
    refreshEyesSidebar();
}

function checkCEC(saveObj) {
    console.log(`[cheat extended][eyesCustom] 🧾 正在執行瞳色資料檢查……`);
    const loadedVars = saveObj?.state?.history?.[saveObj.state.index]?.variables || getEyeVars();
    if (typeof setup === 'object' && setup !== null) {
        setup.eyeCustomInit = true;
    }
    syncCustomEyesIfNeeded(loadedVars);
}

if (typeof Save !== 'undefined' && typeof Save?.onLoad?.add === 'function') {
    Save.onLoad.add(checkCEC);
}

if (typeof $ === 'function') {
    $(document).one(':passageinit', () => {
        syncCustomEyesIfNeeded();
    });

    $(document).on(':passageinit', () => {
        syncCustomEyesIfNeeded();
    });

    $(document).on(':passagedisplay', () => {
        if (typeof setup === 'object' && setup?.eyeCustomInit) {
            console.log('[cheat extended][eyesCustom] 🔹 初始化自訂瞳色...');
            syncCustomEyesIfNeeded();
        }
    });
}

var eyeOutputCleanups = typeof eyeOutputCleanups !== 'undefined' ? eyeOutputCleanups : new WeakMap();
var activeEyeManagers = typeof activeEyeManagers !== 'undefined' ? activeEyeManagers : new Set();

function appendEyeNodeToOutput(output, node) {
    if (!output) return;
    if (typeof output.appendChild === 'function') {
        output.appendChild(node);
    } else if (typeof output.append === 'function') {
        output.append(node);
    } else if (typeof $ === 'function') {
        $(output).append(node);
    }
}

function destroyEyeSpectrumInputs(inputs) {
    while (inputs.length) {
        const el = inputs.pop();
        if (typeof $ !== 'function') continue;
        try {
            const $el = $(el);
            if ($el && typeof $el.spectrum === 'function') {
                $el.spectrum('destroy');
            }
        } catch (e) { /* ignore cleanup errors */ }
    }
}

if (typeof Macro !== 'undefined' && typeof Macro?.add === 'function') {
Macro.add('eyeCustomManager', {
    handler() {
        const prevForOutput = this.output && typeof this.output === 'object'
            ? eyeOutputCleanups.get(this.output)
            : null;
        if (typeof prevForOutput === 'function') {
            prevForOutput();
        }
        for (const entry of [...activeEyeManagers]) {
            if (entry.container && entry.container.isConnected === false) {
                entry.cleanup();
            }
        }

        const container = document.createElement('div');
        container.className = 'dol-settings dol-shadow';
        if(!V.customEye) V.customEye = [];
        // 按鈕文字
        setup.eyeButtonLabels ??= {
            left: '設定左眼',
            right: '設定右眼',
            both: '設定雙眼'        
        };
        const self = this;
        const activeSpectrumInputs = [];
        const cleanup = () => {
            destroyEyeSpectrumInputs(activeSpectrumInputs);
            activeEyeManagers.delete(managerEntry);
        };
        const managerEntry = { container, cleanup };
        activeEyeManagers.add(managerEntry);
        if (this.output && typeof this.output === 'object') {
            eyeOutputCleanups.set(this.output, cleanup);
        }

        function render() {
            destroyEyeSpectrumInputs(activeSpectrumInputs);
            container.innerHTML = '';

            const header = document.createElement('div');
            header.className = 'dol-header';
            const titleSpan = document.createElement('span');
            titleSpan.className = 'dol-title';
            titleSpan.textContent = '自訂眼睛顏色管理器';
            header.appendChild(titleSpan);
            container.appendChild(header);

            const body = document.createElement('div');
            body.className = 'dol-body';
            container.appendChild(body);

            const desc = document.createElement('div');
            desc.className = 'dol-desc';
            desc.textContent = '管理眼睛顏色，可設定左右眼或雙眼顏色，貓化Pc異色曈自己設定。';
            body.appendChild(desc);
            body.appendChild(document.createElement('br'));

            

            /* ==== 自訂眼色列表 ==== */
            V.customEye.forEach((eye, idx)=>{
                const eyeBlock = document.createElement('div');
                eyeBlock.className='dol-section-block';
                eyeBlock.style.border='2px solid #aaa';  // 外框變寬
                eyeBlock.style.padding='6px';
                eyeBlock.style.marginBottom='8px';

                // 名稱
                const nameInput = document.createElement('input');
                nameInput.type='text';
                nameInput.value=eye.name;
                nameInput.style.width='140px';
                nameInput.onchange = function(){
                    eye.name = this.value.trim() || eye.name || eye.variable || `自訂眼色${idx+1}`;
                    eye.name_cap = eye.name;
                    pushCustomEyesToSetup();
                    render();
                };
                eyeBlock.appendChild(nameInput);

                // 顏色選擇
                const colorInput=document.createElement('input');
                colorInput.type='text';
                colorInput.value=eye.canvasfilter?.blend||'#ffffff';
                colorInput.style.width='70px';
                eyeBlock.appendChild(colorInput);
                activeSpectrumInputs.push(colorInput);

                $(colorInput).spectrum({
                    theme: "sp-dark",
                    chooseText : "選擇", 
                    cancelText : "取消",
                    color: colorInput.value,
                    preferredFormat: "hsl",
                    showInput: true,
                    showPalette: true,
                    showSelectionPalette: true,
                    maxSelectionSize: 8,
                    palette: V.customEye.map(e=>[e.canvasfilter?.blend||'#ffffff']),
                    change: function(tc){
                        if (!tc || typeof tc.toHexString !== 'function') return;
                        eye.canvasfilter = eye.canvasfilter||{};
                        eye.canvasfilter.blend=tc.toHexString();
                        pushCustomEyesToSetup();
                        refreshEyesSidebar();
                        render();
                    },
                    move: function(tc){
                        if (!tc || typeof tc.toHexString !== 'function') return;
                        const hex = tc.toHexString();
                        colorInput.value = hex;
                        eye.canvasfilter = eye.canvasfilter||{};
                        eye.canvasfilter.blend = hex;
                        pushCustomEyesToSetup();
                        throttledRefreshEyesSidebar();
                    }
                });

                // natural 勾選
                const naturalCheckbox=document.createElement('input');
                naturalCheckbox.type='checkbox';
                naturalCheckbox.checked=!!eye.natural;
                naturalCheckbox.onchange=function(){
                    eye.natural=this.checked;
                    pushCustomEyesToSetup();
                    render();
                };
                eyeBlock.appendChild(naturalCheckbox);
                const naturalLabel=document.createElement('span');
                naturalLabel.textContent=' natural ';
                eyeBlock.appendChild(naturalLabel);

                // lens 勾選
                const lensCheckbox=document.createElement('input');
                lensCheckbox.type='checkbox';
                lensCheckbox.checked=!!eye.lens;
                lensCheckbox.onchange=function(){
                    eye.lens=this.checked;
                    pushCustomEyesToSetup();
                    render();
                };
                eyeBlock.appendChild(lensCheckbox);
                const lensLabel=document.createElement('span');
                lensLabel.textContent=' lens';
                eyeBlock.appendChild(lensLabel);

                // 換行
                eyeBlock.appendChild(document.createElement('br'));
                
                // brightness slider
                const brightSlider = document.createElement('input');
                brightSlider.type = 'range';
                brightSlider.min = -1;
                brightSlider.max = 1;
                brightSlider.step = 0.1;
                brightSlider.value = eye.canvasfilter?.brightness ?? 0;
                brightSlider.style.marginLeft = '12px';
                brightSlider.oninput = function() {
                    eye.canvasfilter = eye.canvasfilter || {};
                    eye.canvasfilter.brightness = parseFloat(this.value);
                    pushCustomEyesToSetup();
                };
                eyeBlock.appendChild(brightSlider);
                
                eyeBlock.appendChild(document.createElement('br'));
                
                // 按鈕
                ['left','right','both'].forEach(side=>{
                    const btn=document.createElement('span');
                    btn.className='dol-btn';
                    btn.style.margin='2px';
                    btn.textContent = setup.eyeButtonLabels[side] || side;
                    btn.onclick=()=>setPlayerEyeColour(eye.variable, side);
                    eyeBlock.appendChild(btn);
                });

                // 刪除
                const delBtn=document.createElement('span');
                delBtn.className='dol-btn';
                delBtn.style.margin='2px';
                delBtn.textContent='刪除';
                delBtn.onclick = () => {
                    const removed = V.customEye.splice(idx, 1)[0];
                    const removedVar = removed?.variable;

                    // 更新 setup.colours.eyes（禁止刪除原版眼色）
                    if (removedVar && !isVanillaEyeVar(removedVar)) {
                        const stillUsed = V.customEye.some(c => c && c.variable === removedVar);
                        if (!stillUsed) {
                            setup.colours.eyes = setup.colours.eyes.filter(e => e && e.variable !== removedVar);
                            ceManagedEyeVars.delete(removedVar);
                        }

                        // 如果正在使用，切換到 fallback
                        if (V.leftEyeColour === removedVar || V.rightEyeColour === removedVar) {
                            const vanilla = ensureVanillaEyeVars();
                            const fallback = setup.colours.eyes.filter(e =>
                                e && typeof e.variable === 'string' &&
                                ((vanilla && vanilla.has(e.variable)) || (!ceManagedEyeVars.has(e.variable) && !V.customEye.some(c => c && c.variable === e.variable)))
                            );
                            const fallbackVar = fallback.length > 0
                                ? fallback[Math.floor(Math.random() * fallback.length)].variable
                                : 'blue';
                            if (V.leftEyeColour === removedVar) V.leftEyeColour = fallbackVar;
                            if (V.rightEyeColour === removedVar) V.rightEyeColour = fallbackVar;
                        }
                    }

                    // 重新建立 map
                    setup.colours.eyes_map = {};
                    if (typeof buildColourMap === 'function') {
                        buildColourMap("eyes");
                        if (Array.isArray(V.custom_eyecolours) && V.custom_eyecolours.length) {
                            buildColourMap("eyes", "custom_eyecolours");
                        }
                    }

                    lastSyncedEyeSignature = computeEyeSignature(V);
                    refreshEyesSidebar();

                    render();
                };
                eyeBlock.appendChild(delBtn);

                body.appendChild(eyeBlock);
            });

            // 新增眼色
            const addBtn=document.createElement('div');
            addBtn.className='dol-section-block dol-btn';
            addBtn.style.cursor='pointer';
            addBtn.style.marginTop='6px';
            addBtn.textContent='＋ 新增眼色';
            addBtn.onclick=()=>{
                const id = generateNextEyeId(V);
                V.customEye.push({
                    variable:`eye${id}`,
                    name:`自訂眼色${id}`,
                    name_cap:`自訂眼色${id}`,
                    csstext:`eye${id}`,
                    natural:true,
                    lens:true,
                    canvasfilter:{blend:'#00ff00'}
                });
                pushCustomEyesToSetup();
                render();
            };
            body.appendChild(addBtn);
            
            /* ==== 顯示原版眼色（摺疊） ==== */
            const vanillaEyes = ensureVanillaEyeVars();
            const allEyes = Array.isArray(setup?.colours?.eyes) ? setup.colours.eyes : [];
            const defaultEyes = allEyes.filter(e =>
                e && ((vanillaEyes && vanillaEyes.has(e.variable)) || (!ceManagedEyeVars.has(e.variable) && !V.customEye.some(c => c && c.variable === e.variable)))
            );

            if (defaultEyes.length) {
                const details = document.createElement('details');
                details.style.marginTop = '12px';
                details.style.marginBottom = '6px';
    
                // summary
                const summary = document.createElement('summary');
                summary.textContent = '原版眼睛顏色（點擊展開）';
                summary.style.fontWeight = 'bold';
                summary.style.cursor = 'pointer';
                summary.style.marginBottom = '4px';
                details.appendChild(summary);

                // 內部列表
                const innerDiv = document.createElement('div');
                innerDiv.style.display = 'flex';
                innerDiv.style.flexWrap = 'wrap';
                innerDiv.style.gap = '4px'; // 每個按鈕間隔
                innerDiv.style.marginTop = '4px';

                defaultEyes.forEach(eye => {
                    const row = document.createElement('div');
                    row.className = 'dol-section-block';
                    row.style.display = 'flex';
                    row.style.alignItems = 'center';
                    row.style.marginBottom = '4px';
                    row.style.flexWrap = 'wrap';

                    // 色塊
                    const colorBox = document.createElement('div');
                    colorBox.style.width = '20px';
                    colorBox.style.height = '20px';
                    colorBox.style.backgroundColor = eye.canvasfilter?.blend || '#ffffff';
                    colorBox.style.border = '1px solid #888';
                    colorBox.style.marginRight = '4px';
                    colorBox.title = eye.name;
                    row.appendChild(colorBox);

                    // 名稱
                    const label = document.createElement('span');
                    label.textContent = eye.name;
                    label.style.marginRight = '8px';
                    row.appendChild(label);

                    // 左右眼 / 雙眼按鈕
                    ['left','right','both'].forEach(side => {
                        const btn = document.createElement('span');
                        btn.className = 'dol-btn';
                        btn.style.margin = '2px';
                        btn.textContent = setup.eyeButtonLabels[side] || side;
                        btn.onclick = () => setPlayerEyeColour(eye.variable, side);
                            row.appendChild(btn);
                    });

                    innerDiv.appendChild(row);
                });

                details.appendChild(innerDiv);
                body.appendChild(details);
            }
        }

        render();
        appendEyeNodeToOutput(self.output, container);
    }
});
}

/* 註冊 Tab */
if (typeof CE_TabManager !== 'undefined' && typeof CE_TabManager?.register === 'function') {
CE_TabManager.register({
    id:'eyeCustomManager',
    title:'眼色自定義',
    onClick:()=>Wikifier.wikifyEval('<<replace #CE_settingsDiv>><<eyeCustomManager>><</replace>>')
});
}

/* 自訂眼色文字輸出(hook函數) */

/* =========================
   Hook buildEyeDetails 顯示顏色（無背景）
   ========================= */
(function(){
    const originalBuildEyeDetails = window.buildEyeDetails;

    function hasActiveCustomEye(vars, lenses) {
        const customList = Array.isArray(vars?.customEye) ? vars.customEye : [];
        if (!customList.length) return false;
        const customVars = new Set(customList.map(e => e && e.variable).filter(Boolean));
        if (!customVars.size) return false;
        return (
            customVars.has(vars.leftEyeColour) ||
            customVars.has(vars.rightEyeColour) ||
            customVars.has(lenses.left) ||
            customVars.has(lenses.right)
        );
    }

    window.buildEyeDetails = function(){
        const vars = (typeof V === 'object' && V !== null) ? V : {};
        const lenses = vars.makeup?.eyelenses || {};

        if (!hasActiveCustomEye(vars, lenses) && typeof originalBuildEyeDetails === 'function') {
            return originalBuildEyeDetails.apply(this, arguments);
        }

        let sentence = "";
        let concatFlag = false;
        const colourMap = (typeof setup === 'object' && setup?.colours?.eyes_map) || {};

        // 隱形眼鏡部分
        if (lenses.right || lenses.left) {
            if (typeof lenses.left === "string") {
                const leftL = colourMap[lenses.left];
                sentence += escapeHtml(leftL ? (leftL.name || leftL.variable || lenses.left) : lenses.left);
                concatFlag = true;
            }
            if (typeof lenses.right === "string" && lenses.left !== lenses.right) {
                if (concatFlag) sentence += "和";
                const rightL = colourMap[lenses.right];
                sentence += escapeHtml(rightL ? (rightL.name || rightL.variable || lenses.right) : lenses.right);
                concatFlag = true;
            }
            if (concatFlag) sentence += "的隐形眼镜";
            sentence += "盖住你的";
        } else {
            sentence += "你有着";
        }
        concatFlag = false;

        const resolveEye = varName => {
            if (typeof varName === 'string' && Object.prototype.hasOwnProperty.call(colourMap, varName)) {
                return colourMap[varName];
            }
            if (Array.isArray(vars.customEye)) {
                const found = vars.customEye.find(e => e && e.variable === varName);
                if (found) return found;
            }
            return varName ? { variable: varName } : {};
        };

        const leftEye = resolveEye(vars.leftEyeColour);
        const rightEye = resolveEye(vars.rightEyeColour);

        function colourSpan(eye){
            const blend = eye.canvasfilter?.blend || '#ffffff';
            const brightness = eye.canvasfilter?.brightness ?? 0;
            const color = adjustBrightness(blend, brightness);
            const label = escapeHtml(eye.name || eye.variable || '');

            return `<span style="color:${color};padding:0 2px;border-radius:2px;text-shadow:1px 1px 2px rgba(0,0,0,0.6),-1px 1px 2px rgba(0,0,0,0.6),1px -1px 2px rgba(0,0,0,0.6),-1px -1px 2px rgba(0,0,0,0.6);">${label}</span>`;
        }

        let leftText = colourSpan(leftEye);
        let rightText = (vars.leftEyeColour !== vars.rightEyeColour) ? colourSpan(rightEye) : '';
        if (rightText) sentence += leftText + "和" + rightText + "的眼睛";
        else sentence += leftText + "的眼睛";

        return sentence + "。";
    };

    const CSS_NAMED_COLORS = {
        aliceblue:'f0f8ff',antiquewhite:'faebd7',aqua:'00ffff',aquamarine:'7fffd4',azure:'f0ffff',
        beige:'f5f5dc',bisque:'ffe4c4',black:'000000',blanchedalmond:'ffebcd',blue:'0000ff',
        blueviolet:'8a2be2',brown:'a52a2a',burlywood:'deb887',cadetblue:'5f9ea0',chartreuse:'7fff00',
        chocolate:'d2691e',coral:'ff7f50',cornflowerblue:'6495ed',cornsilk:'fff8dc',crimson:'dc143c',
        cyan:'00ffff',darkblue:'00008b',darkcyan:'008b8b',darkgoldenrod:'b8860b',darkgray:'a9a9a9',
        darkgreen:'006400',darkgrey:'a9a9a9',darkkhaki:'bdb76b',darkmagenta:'8b008b',darkolivegreen:'556b2f',
        darkorange:'ff8c00',darkorchid:'9932cc',darkred:'8b0000',darksalmon:'e9967a',darkseagreen:'8fbc8f',
        darkslateblue:'483d8b',darkslategray:'2f4f4f',darkslategrey:'2f4f4f',darkturquoise:'00ced1',darkviolet:'9400d3',
        deeppink:'ff1493',deepskyblue:'00bfff',dimgray:'696969',dimgrey:'696969',dodgerblue:'1e90ff',
        firebrick:'b22222',floralwhite:'fffaf0',forestgreen:'228b22',fuchsia:'ff00ff',gainsboro:'dcdcdc',
        ghostwhite:'f8f8ff',gold:'ffd700',goldenrod:'daa520',gray:'808080',green:'008000',
        greenyellow:'adff2f',grey:'808080',honeydew:'f0fff0',hotpink:'ff69b4',indianred:'cd5c5c',
        indigo:'4b0082',ivory:'fffff0',khaki:'f0e68c',lavender:'e6e6fa',lavenderblush:'fff0f5',
        lawngreen:'7cfc00',lemonchiffon:'fffacd',lightblue:'add8e6',lightcoral:'f08080',lightcyan:'e0ffff',
        lightgoldenrodyellow:'fafad2',lightgray:'d3d3d3',lightgreen:'90ee90',lightgrey:'d3d3d3',lightpink:'ffb6c1',
        lightsalmon:'ffa07a',lightseagreen:'20b2aa',lightskyblue:'87cefa',lightslategray:'778899',lightslategrey:'778899',
        lightsteelblue:'b0c4de',lightyellow:'ffffe0',lime:'00ff00',limegreen:'32cd32',linen:'faf0e6',
        magenta:'ff00ff',maroon:'800000',mediumaquamarine:'66cdaa',mediumblue:'0000cd',mediumorchid:'ba55d3',
        mediumpurple:'9370db',mediumseagreen:'3cb371',mediumslateblue:'7b68ee',mediumspringgreen:'00fa9a',mediumturquoise:'48d1cc',
        mediumvioletred:'c71585',midnightblue:'191970',mintcream:'f5fffa',mistyrose:'ffe4e1',moccasin:'ffe4b5',
        navajowhite:'ffdead',navy:'000080',oldlace:'fdf5e6',olive:'808000',olivedrab:'6b8e23',
        orange:'ffa500',orangered:'ff4500',orchid:'da70d6',palegoldenrod:'eee8aa',palegreen:'98fb98',
        paleturquoise:'afeeee',palevioletred:'db7093',papayawhip:'ffefd5',peachpuff:'ffdab9',peru:'cd853f',
        pink:'ffc0cb',plum:'dda0dd',powderblue:'b0e0e6',purple:'800080',rebeccapurple:'663399',
        red:'ff0000',rosybrown:'bc8f8f',royalblue:'4169e1',saddlebrown:'8b4513',salmon:'fa8072',
        sandybrown:'f4a460',seagreen:'2e8b57',seashell:'fff5ee',sienna:'a0522d',silver:'c0c0c0',
        skyblue:'87ceeb',slateblue:'6a5acd',slategray:'708090',slategrey:'708090',snow:'fffafa',
        springgreen:'00ff7f',steelblue:'4682b4',tan:'d2b48c',teal:'008080',thistle:'d8bfd8',
        tomato:'ff6347',turquoise:'40e0d0',violet:'ee82ee',wheat:'f5deb3',white:'ffffff',
        whitesmoke:'f5f5f5',yellow:'ffff00',yellowgreen:'9acd32'
    };

    function escapeHtml(value){
        return String(value ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function parseAlpha(token){
        if (token === undefined) return 1;
        const trimmed = String(token).trim();
        if (trimmed.endsWith('%')) {
            const pct = parseFloat(trimmed.slice(0, -1));
            return Number.isFinite(pct) ? clamp(pct / 100, 0, 1) : 1;
        }
        const num = parseFloat(trimmed);
        return Number.isFinite(num) ? clamp(num, 0, 1) : 1;
    }

    function parseHexColor(str){
        const m = str.match(/^#([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/);
        if (!m) return null;
        let hex = m[1];
        if (hex.length === 3 || hex.length === 4) {
            hex = hex.split('').map(c => c + c).join('');
        }
        return {
            r: parseInt(hex.slice(0, 2), 16),
            g: parseInt(hex.slice(2, 4), 16),
            b: parseInt(hex.slice(4, 6), 16),
            alpha: hex.length === 8 ? Math.round((parseInt(hex.slice(6, 8), 16) / 255) * 1000) / 1000 : 1
        };
    }

    function parseRgbColor(str){
        const m = str.match(/^rgba?\(\s*([^)]+)\s*\)$/i);
        if (!m) return null;
        const parts = m[1].replace(/\//g, ' ').split(/[\s,]+/).filter(Boolean);
        if (parts.length < 3 || parts.length > 4) return null;
        const toChannel = token => {
            if (token.endsWith('%')) {
                const p = parseFloat(token.slice(0, -1));
                return Number.isFinite(p) ? clamp((p / 100) * 255, 0, 255) : NaN;
            }
            const v = parseFloat(token);
            return Number.isFinite(v) ? clamp(v, 0, 255) : NaN;
        };
        const r = toChannel(parts[0]);
        const g = toChannel(parts[1]);
        const b = toChannel(parts[2]);
        if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) return null;
        return { r, g, b, alpha: parseAlpha(parts[3]) };
    }

    function parseHslColor(str){
        const m = str.match(/^hsla?\(\s*([^)]+)\s*\)$/i);
        if (!m) return null;
        const parts = m[1].replace(/\//g, ' ').split(/[\s,]+/).filter(Boolean);
        if (parts.length < 3 || parts.length > 4) return null;
        const hueToken = parts[0].toLowerCase();
        let hueDeg;
        if (hueToken.endsWith('deg')) hueDeg = parseFloat(hueToken.slice(0, -3));
        else if (hueToken.endsWith('rad')) hueDeg = parseFloat(hueToken.slice(0, -3)) * (180 / Math.PI);
        else if (hueToken.endsWith('grad')) hueDeg = parseFloat(hueToken.slice(0, -4)) * 0.9;
        else if (hueToken.endsWith('turn')) hueDeg = parseFloat(hueToken.slice(0, -4)) * 360;
        else hueDeg = parseFloat(hueToken);
        const sPct = parts[1].endsWith('%') ? parseFloat(parts[1].slice(0, -1)) : NaN;
        const lPct = parts[2].endsWith('%') ? parseFloat(parts[2].slice(0, -1)) : NaN;
        if (!Number.isFinite(hueDeg) || !Number.isFinite(sPct) || !Number.isFinite(lPct)) return null;

        const h = ((hueDeg % 360) + 360) % 360;
        const s = clamp(sPct / 100, 0, 1);
        const l = clamp(lPct / 100, 0, 1);
        const c = (1 - Math.abs(2 * l - 1)) * s;
        const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
        const mod = l - c / 2;
        let r1 = 0, g1 = 0, b1 = 0;
        if (h < 60) { r1 = c; g1 = x; }
        else if (h < 120) { r1 = x; g1 = c; }
        else if (h < 180) { g1 = c; b1 = x; }
        else if (h < 240) { g1 = x; b1 = c; }
        else if (h < 300) { r1 = x; b1 = c; }
        else { r1 = c; b1 = x; }

        return {
            r: (r1 + mod) * 255,
            g: (g1 + mod) * 255,
            b: (b1 + mod) * 255,
            alpha: parseAlpha(parts[3])
        };
    }

    function parseColorToRgb(colorStr){
        if (typeof colorStr !== 'string') return null;
        const trimmed = colorStr.trim();
        if (!trimmed) return null;
        if (trimmed.startsWith('#')) return parseHexColor(trimmed);
        if (/^rgba?\(/i.test(trimmed)) return parseRgbColor(trimmed);
        if (/^hsla?\(/i.test(trimmed)) return parseHslColor(trimmed);
        const lower = trimmed.toLowerCase();
        if (Object.prototype.hasOwnProperty.call(CSS_NAMED_COLORS, lower)) {
            return parseHexColor(`#${CSS_NAMED_COLORS[lower]}`);
        }
        return null;
    }

    function adjustBrightness(colorStr, amount){
        const safeAmount = Number.isFinite(Number(amount)) ? Number(amount) : 0;
        const rgb = parseColorToRgb(colorStr);
        if (!rgb) {
            if (typeof colorStr === 'string' && /^[a-zA-Z]{1,32}$/.test(colorStr.trim())) {
                return colorStr.trim();
            }
            return 'rgb(255,255,255)';
        }
        const r = Math.round(clamp(rgb.r * (1 + safeAmount), 0, 255)) || 0;
        const g = Math.round(clamp(rgb.g * (1 + safeAmount), 0, 255)) || 0;
        const b = Math.round(clamp(rgb.b * (1 + safeAmount), 0, 255)) || 0;
        if (rgb.alpha !== undefined && rgb.alpha < 1) {
            return `rgba(${r},${g},${b},${rgb.alpha})`;
        }
        return `rgb(${r},${g},${b})`;
    }

    function clamp(value, min, max){ return Math.min(Math.max(value,min),max); }
})();
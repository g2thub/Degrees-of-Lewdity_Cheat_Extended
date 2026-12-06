(function () {
const FORBIDDEN_CLOTH_PRESET_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function isSafeClothPresetName(name) {
    return typeof name === "string" && name.length > 0 && !FORBIDDEN_CLOTH_PRESET_KEYS.has(name);
}

function appendClothNode(output, node) {
    if (!output) return;
    if (typeof output.appendChild === "function") {
        output.appendChild(node);
    } else if (typeof output.append === "function") {
        output.append(node);
    }
}

function defineSetupGetter(propName, getter) {
    Object.defineProperty(setup, propName, {
        configurable: true,
        enumerable: true,
        get: getter
    });
}

function renderClothStatus(targetEl, changeEntries, emptyMessage) {
    while (targetEl.firstChild) {
        targetEl.removeChild(targetEl.firstChild);
    }
    if (!changeEntries.length) {
        targetEl.textContent = emptyMessage;
        return;
    }
    changeEntries.forEach((entry, index) => {
        if (index > 0) {
            targetEl.appendChild(document.createElement("br"));
        }
        const bold = document.createElement("b");
        const partSpan = document.createElement("span");
        partSpan.className = "yellow";
        partSpan.textContent = entry.part;
        bold.appendChild(partSpan);
        targetEl.appendChild(bold);
        targetEl.appendChild(document.createTextNode("："));

        if (entry.added.length) {
            const addSpan = document.createElement("span");
            addSpan.className = "green";
            addSpan.textContent = `＋${entry.added.join(", ")}`;
            targetEl.appendChild(addSpan);
        }
        if (entry.added.length && entry.removed.length) {
            targetEl.appendChild(document.createTextNode(" "));
        }
        if (entry.removed.length) {
            const remSpan = document.createElement("span");
            remSpan.className = "red";
            remSpan.textContent = `－${entry.removed.join(", ")}`;
            targetEl.appendChild(remSpan);
        }
    });
}

function collectClothDiffEntry(part, before, after) {
    const added = after.filter(t => !before.includes(t));
    const removed = before.filter(t => !after.includes(t));
    if (!added.length && !removed.length) return null;
    return { part, added, removed };
}

function getSafeShopDetails() {
    if (typeof setup !== "object" || setup === null) return {};
    const details = setup.shopDetails;
    if (!details || typeof details !== "object" || Array.isArray(details)) return {};
    return details;
}

// 獲取原版特質
// setup.clothTypeList = Object.keys(setup.shopDetails);
defineSetupGetter("clothTypeList", () => Object.keys(getSafeShopDetails()));

// 獲取对应中文名称
/*
setup.clothTypeNameMap = Object.fromEntries(
    Object.entries(setup.shopDetails).map(([key, data]) => [
        key,
        data.name || key
    ])
);
*/
defineSetupGetter("clothTypeNameMap", () => {
    const details = getSafeShopDetails();
    const result = {};
    for (const key of Object.keys(details)) {
        result[key] = details[key]?.name ?? key;
    }
    return result;
});

/* === DOL 風格：服裝 Type 管理器 === */
Macro.add('clothTypeManager', {
    handler() {
        if (!V.worn || !setup.clothes) {
            appendClothNode(this.output, document.createTextNode('服裝資料不完整'));
            return;
        }

        if (!V.clothTypePresets || typeof V.clothTypePresets !== "object") V.clothTypePresets = {};
        if (V.clothTypeAutoApply === undefined) {
            V.clothTypeAutoApply = false;
        }

        /* ===== 核心函式 ===== */
        /*
        const applyTypesToPart = (part, typesToAdd) => {
            const cloth = V.worn[part];
            if (!cloth) return;

            const current = Array.isArray(cloth.type)
                ? cloth.type.slice()
                : cloth.type ? [cloth.type] : [];

            typesToAdd.forEach(t => {
                if (!current.includes(t)) current.push(t);
            });

            cloth.type = current;
        };
        */
        const applyTypesToPart = (part, types) => {
            const cloth = V.worn[part];
            if (!cloth) return;
            cloth.type = Array.from(new Set(types));
        };

        const restoreTypesForPart = (part) => {
            const cloth = V.worn[part];
            if (!cloth || !cloth.name) return;

            const partList = setup.clothes[part];
            if (!Array.isArray(partList)) return;

            const base = partList.find(item => item.name === cloth.name);
            if (!base) return;

            const baseType = base.type;
            if (Array.isArray(baseType)) cloth.type = baseType.slice();
            else if (baseType) cloth.type = [baseType];
            else cloth.type = [];
        };

        /* ===== 外框 ===== */
        const root = document.createElement('div');
        root.className = 'dol-settings dol-shadow';

        const header = document.createElement('div');
        header.className = 'dol-header';
        const headerTitle = document.createElement('span');
        headerTitle.className = 'dol-title';
        headerTitle.textContent = '服裝類型管理';
        header.appendChild(headerTitle);
        root.appendChild(header);

        const body = document.createElement('div');
        body.className = 'dol-body';

        const descDiv = document.createElement('div');
        descDiv.className = 'dol-desc';
        descDiv.textContent = '可為目前穿著的各部位服裝動態指定多個類型，並可隨時還原為原始定義。';
        body.appendChild(descDiv);
        body.appendChild(document.createElement('br'));

        /* ===== 服裝部位 ===== */
        const partsContainer = document.createElement('div');
        body.appendChild(partsContainer);

        const selections = {};
        const checkboxes = {};

        Object.keys(V.worn).forEach(part => {
            const cloth = V.worn[part];
            if (!cloth || (cloth.name === 'naked' && !V.debug)) return;

            selections[part] = new Set();
            checkboxes[part] = {};

            const block = document.createElement('div');
            block.className = 'dol-section-block';

            const itemRow = document.createElement('div');
            itemRow.style.marginBottom = '4px';
            const partLabel = document.createElement('span');
            partLabel.style.color = 'gold';
            partLabel.style.fontWeight = 'bold';
            partLabel.textContent = `${part}：`;
            const clothLabel = document.createElement('span');
            clothLabel.style.color = 'white';
            clothLabel.textContent = cloth.cn_name_cap || cloth.name || '';
            itemRow.appendChild(partLabel);
            itemRow.appendChild(clothLabel);
            block.appendChild(itemRow);

            const currentTypes = Array.isArray(cloth.type)
                ? cloth.type
                : cloth.type ? [cloth.type] : [];

            const typeNameMap = setup.clothTypeNameMap;
            setup.clothTypeList.forEach(type => {
                const label = document.createElement('label');
                label.style.display = 'inline-block';
                label.style.marginRight = '8px';
                label.style.fontSize = '0.85rem';

                const checkbox = document.createElement('input');
                checkbox.type = 'checkbox';

                if (currentTypes.includes(type)) {
                    checkbox.checked = true;
                    selections[part].add(type);
                }

                checkbox.onchange = () => {
                    checkbox.checked
                        ? selections[part].add(type)
                        : selections[part].delete(type);
                };

                label.appendChild(checkbox);
                const displayType = Object.prototype.hasOwnProperty.call(typeNameMap, type)
                    ? typeNameMap[type]
                    : type;
                label.appendChild(document.createTextNode(` ${displayType}`));
                block.appendChild(label);

                checkboxes[part][type] = checkbox;
            });

            partsContainer.appendChild(block);
        });

        /* ===== 套用 / 還原 ===== */
        const buttonBlock = document.createElement('div');
        buttonBlock.className = 'dol-section-block';

        const applyBtn = document.createElement('span');
        applyBtn.className = 'dol-btn';
        applyBtn.textContent = '套用';

        const restoreBtn = document.createElement('span');
        restoreBtn.className = 'dol-btn';
        restoreBtn.style.marginLeft = '6px';
        restoreBtn.textContent = '還原';

        const statusDiv = document.createElement('div');
        statusDiv.id = 'clothStatus';
        statusDiv.style.marginTop = '6px';
        statusDiv.style.fontSize = '0.85rem';

        applyBtn.onclick = () => {
            const changes = [];

            Object.keys(selections).forEach(part => {
                const cloth = V.worn[part];
                if (!cloth) return;

                const before = Array.isArray(cloth.type) ? cloth.type.slice() : [];
                applyTypesToPart(part, Array.from(selections[part]));
                const after = Array.isArray(cloth.type) ? cloth.type : [];

                const entry = collectClothDiffEntry(part, before, after);
                if (entry) changes.push(entry);
            });

            renderClothStatus(statusDiv, changes, "未產生任何變更");
        };

        restoreBtn.onclick = () => {
            const changes = [];

            Object.keys(selections).forEach(part => {
                const cloth = V.worn[part];
                if (!cloth) return;

                const before = Array.isArray(cloth.type) ? cloth.type.slice() : [];
                restoreTypesForPart(part);
                const after = Array.isArray(cloth.type) ? cloth.type : [];

                selections[part] = new Set(after);
                Object.keys(checkboxes[part]).forEach(t => {
                    checkboxes[part][t].checked = after.includes(t);
                });

                const entry = collectClothDiffEntry(part, before, after);
                if (entry) changes.push(entry);
            });

            renderClothStatus(statusDiv, changes, "已還原，無差異");
        };

        buttonBlock.appendChild(applyBtn);
        buttonBlock.appendChild(restoreBtn);
        buttonBlock.appendChild(document.createElement('br'));
        buttonBlock.appendChild(statusDiv);
        body.appendChild(buttonBlock);

        /* ===== 分隔線 ===== */
        body.appendChild(document.createElement('br'));
        body.appendChild(document.createElement('hr'));

        /* ===== 預設管理 ===== */
        const presetDiv = document.createElement('div');
        presetDiv.style.marginTop = '6px';

        const presetSelect = document.createElement('select');
        Object.keys(V.clothTypePresets)
            .filter(isSafeClothPresetName)
            .forEach(name => {
                const opt = document.createElement('option');
                opt.value = name;
                opt.textContent = name;
                presetSelect.appendChild(opt);
            });

        const applyPresetBtn = document.createElement('span');
        applyPresetBtn.className = 'dol-btn';
        applyPresetBtn.textContent = '套用預設';
        applyPresetBtn.onclick = () => {
            const selectedName = presetSelect.value;
            if (!isSafeClothPresetName(selectedName)) return;
            if (!Object.prototype.hasOwnProperty.call(V.clothTypePresets, selectedName)) return;
            const preset = V.clothTypePresets[selectedName];
            if (!preset || typeof preset !== "object") return;
            Object.keys(selections).forEach(p => {
                const partTypes = Object.prototype.hasOwnProperty.call(preset, p) && Array.isArray(preset[p])
                    ? preset[p]
                    : [];
                selections[p] = new Set(partTypes);
                Object.keys(checkboxes[p]).forEach(t => {
                    checkboxes[p][t].checked = selections[p].has(t);
                });
            });
            V.clothTypeLastPreset = selectedName;
        };

        const savePresetBtn = document.createElement('span');
        savePresetBtn.className = 'dol-btn';
        savePresetBtn.textContent = '保存新預設';
        savePresetBtn.onclick = () => {
            const rawName = typeof prompt === 'function' ? prompt('預設名稱') : null;
            const name = typeof rawName === 'string' ? rawName.trim() : '';
            if (!isSafeClothPresetName(name)) return;
            V.clothTypePresets[name] = {};
            Object.keys(selections).forEach(p => {
                V.clothTypePresets[name][p] = Array.from(selections[p]);
            });
            const existingOpt = Array.from(presetSelect.options || []).find(opt => opt.value === name);
            if (!existingOpt) {
                const opt = document.createElement('option');
                opt.value = name;
                opt.textContent = name;
                presetSelect.appendChild(opt);
            }
            presetSelect.value = name;
        };

        const deletePresetBtn = document.createElement('span');
        deletePresetBtn.className = 'dol-btn';
        deletePresetBtn.textContent = '刪除預設';
        deletePresetBtn.onclick = () => {
            const idx = presetSelect.selectedIndex;
            const options = presetSelect.options;
            if (typeof idx !== 'number' || idx < 0 || !options || idx >= options.length) return;
            const selectedOption = options[idx];
            const n = selectedOption ? selectedOption.value : presetSelect.value;
            if (!isSafeClothPresetName(n)) return;
            if (Object.prototype.hasOwnProperty.call(V.clothTypePresets, n)) {
                delete V.clothTypePresets[n];
            }
            if (V.clothTypeLastPreset === n) {
                delete V.clothTypeLastPreset;
            }
            if (typeof selectedOption?.remove === 'function') {
                selectedOption.remove();
            } else if (typeof presetSelect.remove === 'function') {
                presetSelect.remove(idx);
            } else if (selectedOption?.parentNode && typeof selectedOption.parentNode.removeChild === 'function') {
                selectedOption.parentNode.removeChild(selectedOption);
            }
        };

        presetDiv.appendChild(presetSelect);
        presetDiv.appendChild(applyPresetBtn);
        presetDiv.appendChild(savePresetBtn);
        presetDiv.appendChild(deletePresetBtn);

        /* 預設 / 自動套用 分隔 */
        presetDiv.appendChild(document.createElement('hr'));

        const autoLabel = document.createElement('label');
        const autoCheck = document.createElement('input');
        autoCheck.type = 'checkbox';
        autoCheck.checked = V.clothTypeAutoApply;
        autoCheck.onchange = () => V.clothTypeAutoApply = autoCheck.checked;
        autoLabel.appendChild(autoCheck);
        autoLabel.appendChild(document.createTextNode(' 換裝後自動套用最後預設'));

        presetDiv.appendChild(autoLabel);
        body.appendChild(presetDiv);

        body.appendChild(document.createElement('br'));
        body.appendChild(Object.assign(document.createElement('span'), {
            className: 'note',
            textContent: '💡 套用添加或去掉指定類型；還原會回到原始服裝定義'
        }));

        root.appendChild(body);
        appendClothNode(this.output, root);
    }
});

if (typeof CE_TabManager !== "undefined" && typeof CE_TabManager.register === "function") {
    CE_TabManager.register({
        id: 'clothTypeManager',
        title: '服裝類型管理',
        onClick: () => Wikifier.wikifyEval('<<replace #CE_settingsDiv>><<clothTypeManager>><</replace>>')
    });
}

setup.autoApplyClothTypePreset = function () {
    if (typeof V !== "object" || V === null || !V.clothTypeAutoApply) return;
    const lastPreset = V.clothTypeLastPreset;
    if (!isSafeClothPresetName(lastPreset)) return;
    if (!V.clothTypePresets || !Object.prototype.hasOwnProperty.call(V.clothTypePresets, lastPreset)) return;

    const preset = V.clothTypePresets[lastPreset];
    if (!preset || typeof preset !== "object") return;

    if (!V.worn || typeof V.worn !== "object") return;

    Object.keys(V.worn).forEach(part => {
        const cloth = V.worn[part];
        if (!cloth || (cloth.name === 'naked' && !V.debug)) return;

        if (!Object.prototype.hasOwnProperty.call(preset, part)) return;
        const types = preset[part];
        if (!Array.isArray(types)) return;

        // 直接覆寫 type
        cloth.type = types.slice();
    });

    console.log(
        `[cheat extended][clothTypeManager] 已自動套用預設：${lastPreset}`
    );
};

if (typeof $ === "function") {
    $(document).on(':passagedisplay', () => {
        setup.autoApplyClothTypePreset();
    });
}



// 自动补全 setup.shopDetails 的函数

if (typeof $ === "function") {
    const runAutoCompleteShopDetails = () => {
        if (setup.autoCompleteShopDetailsFixed === true) {
            return;
        }

        console.log("[clothesTraitFix] === autoCompleteShopDetails 开始 ===");

        if (!setup.clothes || typeof setup.clothes !== "object" || Array.isArray(setup.clothes)) {
            console.warn("[clothesTraitFix] setup.clothes 未定义或不是对象，跳过补全特质");
            return;
        }

        if (!setup.shopDetails || typeof setup.shopDetails !== "object" || Array.isArray(setup.shopDetails)) {
            console.warn("[clothesTraitFix] setup.shopDetails 未定义或不是对象，跳过补全特质");
            return;
        }

        console.log("[clothesTraitFix] 开始收集所有服装特质...");

        const traitsInAllClothes = [
            ...new Set(
                Object.keys(setup.clothes)
                    .filter(cat => Array.isArray(setup.clothes[cat]))
                    .flatMap(cat => setup.clothes[cat])
                    .filter(item => item)
                    .flatMap(item => Array.isArray(item.type) ? item.type : [])
                    .filter(isSafeClothPresetName)
            )
        ];

        console.log(`[clothesTraitFix] 共收集到 ${traitsInAllClothes.length} 个特质`);

        let addedCount = 0;
        traitsInAllClothes.forEach(trait => {
            if (!Object.prototype.hasOwnProperty.call(setup.shopDetails, trait)) {
                setup.shopDetails[trait] = {
                    name: trait,
                    desc: "未定义描述",
                    details: "无"
                };
                console.log(`[clothesTraitFix] 已补全特质: ${trait}`);
                addedCount++;
            }
        });

        console.log(`[clothesTraitFix] 本次补全特质数量: ${addedCount}`);
        console.log("[clothesTraitFix] === autoCompleteShopDetails 完成 ===");

        setup.autoCompleteShopDetailsFixed = true;
        if (typeof $(document).off === "function") {
            $(document).off(':passagedisplay.ceAutoCompleteShopDetails');
        }
    };

    $(document).on(':passagedisplay.ceAutoCompleteShopDetails', runAutoCompleteShopDetails);
}
})();
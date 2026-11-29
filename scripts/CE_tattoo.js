// ----------------------------
// 1. 生成 CE 紋身資料
// ----------------------------
function createCETattoos() {
    return [
        { key: 'tattoo_CE0', type: 'text', name: '$CE_tattoo[0]', cn: '$CE_tattoo[0]', special: 'none', arrow: 0, gender: 'n', lewd: 0, degree: 0 },
        { key: 'tattoo_CE1', type: 'text', name: '$CE_tattoo[1]', cn: '$CE_tattoo[1]', special: 'none', arrow: 0, gender: 'n', lewd: 0, degree: 0 },
        { key: 'tattoo_CE2', type: 'text', name: '$CE_tattoo[2]', cn: '$CE_tattoo[2]', special: 'none', arrow: 0, gender: 'n', lewd: 0, degree: 0 },
        { key: 'tattoo_CE3', type: 'text', name: '$CE_tattoo[3]', cn: '$CE_tattoo[3]', special: 'none', arrow: 0, gender: 'n', lewd: 0, degree: 0 },
        { key: 'tattoo_CE4', type: 'text', name: '$CE_tattoo[4]', cn: '$CE_tattoo[4]', special: 'none', arrow: 0, gender: 'n', lewd: 0, degree: 0 },
        { key: 'tattoo_CE5', type: 'text', name: '$CE_tattoo[5]', cn: '$CE_tattoo[5]', special: 'none', arrow: 0, gender: 'n', lewd: 0, degree: 0 },
        { key: 'tattoo_CE6', type: 'text', name: '$CE_tattoo[6]', cn: '$CE_tattoo[6]', special: 'none', arrow: 0, gender: 'n', lewd: 0, degree: 0 },
        { key: 'tattoo_CE7', type: 'text', name: '$CE_tattoo[7]', cn: '$CE_tattoo[7]', special: 'none', arrow: 0, gender: 'n', lewd: 0, degree: 0 },
        { key: 'tattoo_CE8', type: 'text', name: '$CE_tattoo[8]', cn: '$CE_tattoo[8]', special: 'none', arrow: 0, gender: 'n', lewd: 0, degree: 0 },
        { key: 'tattoo_CE9', type: 'text', name: '$CE_tattoo[9]', cn: '$CE_tattoo[9]', special: 'none', arrow: 0, gender: 'n', lewd: 0, degree: 0 },
        { key: 'tattoo_CE10', type: 'text', name: '$CE_tattoo[10]', cn: '$CE_tattoo[10]', special: 'none', arrow: 0, gender: 'n', lewd: 0, degree: 0 },
        { key: 'tattoo_CE11', type: 'text', name: '$CE_tattoo[11]', cn: '$CE_tattoo[11]', special: 'none', arrow: 0, gender: 'n', lewd: 0, degree: 0 },
        { key: 'tattoo_CE12', type: 'text', name: '$CE_tattoo[12]', cn: '$CE_tattoo[12]', special: 'none', arrow: 0, gender: 'n', lewd: 0, degree: 0 },
    ];
}

// ----------------------------
// 2. Maplebirch 專用：添加紋身資料到 setup（fallback 路徑）
// ----------------------------
function addBodyWritingForMaplebirch(tattoos) {
    if (!window.setup) {
        console.error('[Cheat Extended] ❌ setup 不存在，無法添加紋身');
        return;
    }

    setup.bodywriting = setup.bodywriting || {};
    setup.bodywriting_namebyindex = setup.bodywriting_namebyindex || [];

    let nextIndex = Math.max(
        0,
        ...Object.values(setup.bodywriting).map(entry => Number(entry?.index) || 0)
    ) + 1;
    let addedCount = 0;

    tattoos.forEach(obj => {
        if (!setup.bodywriting[obj.key]) { // 避免重複添加
            while (setup.bodywriting_namebyindex[nextIndex] !== undefined) {
                nextIndex++;
            }
            const item = {
                index   : nextIndex++,
                writing : obj.name,
                type    : obj.type ?? 'text',
                writ_cn : obj.cn ?? obj.name,
                arrow   : obj.arrow ?? 0,
                special : obj.special ?? 'none',
                gender  : obj.gender ?? 'n',
                lewd    : typeof obj.lewd === 'number' ? obj.lewd : 1,
                degree  : obj.degree ?? 0,
                featSkip: true,
                key     : obj.key,
                sprites : obj.sprites ?? []
            };

            setup.bodywriting[obj.key] = item;
            setup.bodywriting_namebyindex[item.index] = obj.key;
            addedCount++;
        }
    });

    console.log(`[Cheat Extended] ✅ Maplebirch 環境下已添加 ${addedCount} 個 CE 紋身，總數 ${Object.keys(setup.bodywriting).length}`);
}

// ----------------------------
// 3. 註冊函數，兼容兩個框架（優先使用 Maplebirch v5.6+ 官方 Patch API）
// ----------------------------
function registerCETattoos() {
    const modUtils = window.modUtils;
    const logger = modUtils?.getLogger?.() || console;
    const getModExact = name => (
        typeof modUtils?.getAnyModByNameNoAlias === 'function'
            ? modUtils.getAnyModByNameNoAlias(name)
            : modUtils?.getMod?.(name)
    );
    const maplebirchMod = getModExact('maplebirch');
    const simpleMod = maplebirchMod ? undefined : getModExact('Simple Frameworks');

    const tattoos = createCETattoos();

    if (simpleMod) {
        setup.modTattoos = setup.modTattoos || [];
        setup.modTattoos.push(...tattoos);
        console.log(`[Cheat Extended] ✅ Simple Frameworks 已註冊 CE 紋身，總數 ${setup.modTattoos.length}`);
        return;
    }

    if (maplebirchMod) {
        const bodywritingPatch = window.maplebirch?.tool?.patch?.bodywriting;
        if (typeof bodywritingPatch?.add === 'function') {
            tattoos.forEach(obj => {
                bodywritingPatch.add(obj.key, {
                    writing : obj.name,
                    writ_cn : obj.cn ?? obj.name,
                    type    : obj.type ?? 'text',
                    arrow   : obj.arrow ?? 0,
                    special : obj.special ?? 'none',
                    gender  : obj.gender ?? 'n',
                    lewd    : typeof obj.lewd === 'number' ? obj.lewd : 0,
                    degree  : obj.degree ?? 0,
                    featSkip: true,
                    sprites : obj.sprites ?? []
                });
            });
            if (window.setup?.bodywriting && Object.keys(window.setup.bodywriting).length > 0 && typeof bodywritingPatch.apply === 'function') {
                bodywritingPatch.apply();
            }
            console.log(`[Cheat Extended] ✅ 已透過 maplebirch.tool.patch.bodywriting 註冊 ${tattoos.length} 個 CE 紋身`);
            return;
        }

        // 兼容舊版 Maplebirch：等待 setup.bodywriting 初始化且已有資料後再添加
        const interval = setInterval(() => {
            if (window.setup?.bodywriting && Object.keys(window.setup.bodywriting).length > 0) {
                addBodyWritingForMaplebirch(tattoos);
                clearInterval(interval);
            }
        }, 50);
        return;
    }

    logger.error('[Cheat Extended] ❌ 未檢測到 Maplebirch 或 Simple Frameworks，無法註冊 CE 紋身');
    console.error('[Cheat Extended] ❌ 未檢測到 Maplebirch 或 Simple Frameworks，無法註冊 CE 紋身');
}

// ----------------------------
// 4. 初始化
// ----------------------------
registerCETattoos();

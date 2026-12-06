(function () {
const CE_FEAT_METADATA_KEYS = new Set(["points", "specialClothes", "seeds"]);
const CE_FEAT_FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function ceFeatGetRoot() {
    return typeof window !== "undefined" ? window : globalThis;
}

function ceFeatGetVars() {
    if (typeof State !== "undefined" && State && typeof State.variables === "object" && State.variables !== null) {
        return State.variables;
    }
    if (typeof V === "object" && V !== null) {
        return V;
    }
    return null;
}

function ceFeatGetSetup() {
    if (typeof setup === "object" && setup !== null) {
        return setup;
    }
    const root = ceFeatGetRoot();
    if (root.setup && typeof root.setup === "object") {
        return root.setup;
    }
    return null;
}

function ceFeatIsSandboxActive() {
    const setupObj = ceFeatGetSetup();
    const sandbox = setupObj?.CEStorySandbox
        || (typeof window !== "undefined" && window.setup?.CEStorySandbox)
        || (typeof globalThis !== "undefined" && globalThis.setup?.CEStorySandbox);
    return Boolean(sandbox && typeof sandbox.isActive === "function" && sandbox.isActive());
}

function isValidFeatKey(featName) {
    return typeof featName === "string"
        && featName.length > 0
        && !CE_FEAT_METADATA_KEYS.has(featName)
        && !CE_FEAT_FORBIDDEN_KEYS.has(featName);
}

function ceFeatGetStorage() {
    try {
        if (typeof localStorage !== "undefined" && localStorage && typeof localStorage.getItem === "function" && typeof localStorage.setItem === "function") {
            return localStorage;
        }
    } catch (_) {
        return null;
    }
    return null;
}

function ceFeatDefaultAllSaves() {
    return { points: 0, specialClothes: [], seeds: [] };
}

function ceFeatIsPlainObject(value) {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function ceFeatUniqueArray(arr) {
    if (!Array.isArray(arr)) return [];
    const out = [];
    for (const item of arr) {
        if (item !== undefined && !out.includes(item)) out.push(item);
    }
    return out;
}

function ceFeatSanitizeAllSaves(obj) {
    const clean = ceFeatDefaultAllSaves();
    if (!ceFeatIsPlainObject(obj)) return clean;

    if (typeof obj.points === "number" && Number.isFinite(obj.points) && obj.points >= 0) {
        clean.points = obj.points;
    }
    clean.specialClothes = ceFeatUniqueArray(obj.specialClothes);
    clean.seeds = ceFeatUniqueArray(obj.seeds);

    for (const key of Object.keys(obj)) {
        if (!isValidFeatKey(key)) continue;
        if (obj[key] !== undefined) {
            clean[key] = obj[key];
        }
    }
    return clean;
}

function ceFeatReadStoredFeats() {
    const storage = ceFeatGetStorage();
    if (!storage) return ceFeatDefaultAllSaves();
    try {
        const raw = storage.getItem("dolFeats");
        if (!raw) return ceFeatDefaultAllSaves();
        const parsed = JSON.parse(raw);
        if (!ceFeatIsPlainObject(parsed)) return ceFeatDefaultAllSaves();
        return ceFeatSanitizeAllSaves(parsed);
    } catch (e) {
        console.warn('[cheat Extended] ⚠️ dolFeats JSON 解析失败，已安全回退:', e);
        return ceFeatDefaultAllSaves();
    }
}

function ceFeatWriteStoredFeats(data) {
    const storage = ceFeatGetStorage();
    if (!storage) return;
    storage.setItem("dolFeats", JSON.stringify(data));
}

function ceFeatMergeAllSaves(baseData, incomingData) {
    const base = ceFeatSanitizeAllSaves(baseData);
    const incoming = ceFeatSanitizeAllSaves(incomingData);
    const merged = ceFeatDefaultAllSaves();

    merged.points = Math.max(base.points, incoming.points);
    merged.specialClothes = ceFeatUniqueArray([...base.specialClothes, ...incoming.specialClothes]);
    merged.seeds = ceFeatUniqueArray([...base.seeds, ...incoming.seeds]);

    for (const key of Object.keys(base)) {
        if (isValidFeatKey(key)) merged[key] = base[key];
    }
    for (const key of Object.keys(incoming)) {
        if (isValidFeatKey(key)) merged[key] = incoming[key];
    }
    return merged;
}

function ceFeatRunUpdateFeats() {
    const root = ceFeatGetRoot();
    if (typeof updateFeats === "function") {
        updateFeats();
    } else if (typeof root.updateFeats === "function") {
        root.updateFeats();
    }
}

function unlockAllFeats() {
    if (ceFeatIsSandboxActive()) {
        console.warn('[cheat Extended] ⏸ 沙盒试玩激活中：已禁止解锁全部成就及写入全局存档');
        return false;
    }
    const vars = ceFeatGetVars();
    if (!vars) return false;
    if (!vars.feats) vars.feats = {};
    if (!vars.feats.currentSave) vars.feats.currentSave = {};
    if (!vars.feats.allSaves) vars.feats.allSaves = ceFeatDefaultAllSaves();

    const storedBefore = ceFeatReadStoredFeats();

    // Unlock achievements
    vars.feats.locked = false;
    const setupObj = ceFeatGetSetup();
    const featsDef = (setupObj?.feats && typeof setupObj.feats === "object") ? setupObj.feats : {};
    Object.keys(featsDef).forEach(feat => {
        if (!isValidFeatKey(feat)) return;
        const unlockedAt = new Date();
        vars.feats.currentSave[feat] = unlockedAt;
        vars.feats.allSaves[feat] = unlockedAt;
    });
    
    // Unlock all special clothes sets
    const specialClothes = ceFeatUniqueArray(vars.feats.allSaves.specialClothes);
    if (setupObj?.specialClothesSets) {
        Object.keys(setupObj.specialClothesSets).forEach(set => {
            if (setupObj.specialClothesSets[set]?.feat && !specialClothes.includes(set)) {
                specialClothes.push(set);
            }
        });
    }
    vars.feats.allSaves.specialClothes = specialClothes;
    if (!Array.isArray(vars.feats.allSaves.seeds)) vars.feats.allSaves.seeds = [];

    vars.feats.allSaves = ceFeatMergeAllSaves(storedBefore, vars.feats.allSaves);
    ceFeatWriteStoredFeats(vars.feats.allSaves);
    ceFeatRunUpdateFeats();

    vars.feats.allSaves = ceFeatMergeAllSaves(ceFeatReadStoredFeats(), vars.feats.allSaves);
    ceFeatWriteStoredFeats(vars.feats.allSaves);
    console.log('[cheat Extended] 🔓 已解锁全部成就并同步全局存档');
    return true;
}
ceFeatGetRoot().unlockAllFeats = unlockAllFeats;

function resetAllFeats() {
    if (ceFeatIsSandboxActive()) {
        console.warn('[cheat Extended] ⏸ 沙盒试玩激活中：已禁止重置全部成就及写入全局存档');
        return false;
    }
    const vars = ceFeatGetVars();
    if (!vars) return false;
    if (!vars.feats) vars.feats = {};
    vars.feats.currentSave = {};
    vars.feats.allSaves = ceFeatDefaultAllSaves();
    ceFeatWriteStoredFeats(vars.feats.allSaves);
    ceFeatRunUpdateFeats();
    console.log('[cheat Extended] 🔒 已重置全部成就并清空全局存档');
    return true;
}
ceFeatGetRoot().resetAllFeats = resetAllFeats;

function toggleFeat(featName, unlock) {
    if (ceFeatIsSandboxActive()) {
        console.warn('[cheat Extended] ⏸ 沙盒试玩激活中：已禁止修改成就及写入全局存档');
        return false;
    }
    if (!isValidFeatKey(featName)) {
        console.warn('[cheat Extended] ⚠️ 拒绝修改内部元数据或非法成就键:', featName);
        return false;
    }
    const vars = ceFeatGetVars();
    if (!vars) return false;
    if (!vars.feats) vars.feats = {};
    if (!vars.feats.currentSave) vars.feats.currentSave = {};
    if (!vars.feats.allSaves) vars.feats.allSaves = ceFeatDefaultAllSaves();

    const stored = ceFeatReadStoredFeats();

    if (unlock) {
        vars.feats.locked = false;
        const unlockedAt = new Date();
        vars.feats.currentSave[featName] = unlockedAt;
        vars.feats.allSaves[featName] = unlockedAt;
        
        // 播放原版成就解锁动画提示
        try {
            const root = ceFeatGetRoot();
            if (typeof displayFeat === "function") {
                displayFeat(featName);
            } else if (typeof root.displayFeat === "function") {
                root.displayFeat(featName);
            } else if (typeof $ === "function" && typeof $.wiki === "function") {
                $.wiki('<<displayFeat ' + JSON.stringify(featName) + '>>');
            }
        } catch (e) {
            console.error('[cheat Extended] 无法播放成就解锁提示动画:', e);
        }

        vars.feats.allSaves = ceFeatMergeAllSaves(stored, vars.feats.allSaves);
        ceFeatWriteStoredFeats(vars.feats.allSaves);
        ceFeatRunUpdateFeats();
        vars.feats.allSaves = ceFeatMergeAllSaves(ceFeatReadStoredFeats(), vars.feats.allSaves);
        ceFeatWriteStoredFeats(vars.feats.allSaves);
    } else {
        delete vars.feats.currentSave[featName];
        delete vars.feats.allSaves[featName];
        delete stored[featName];

        const mergedBefore = ceFeatMergeAllSaves(stored, vars.feats.allSaves);
        delete mergedBefore[featName];
        vars.feats.allSaves = mergedBefore;
        ceFeatWriteStoredFeats(mergedBefore);
        ceFeatRunUpdateFeats();

        const mergedAfter = ceFeatMergeAllSaves(ceFeatReadStoredFeats(), vars.feats.allSaves);
        delete mergedAfter[featName];
        if (typeof vars.feats.allSaves?.points === "number" && Number.isFinite(vars.feats.allSaves.points) && vars.feats.allSaves.points < stored.points) {
            mergedAfter.points = vars.feats.allSaves.points;
        }
        vars.feats.allSaves = mergedAfter;
        ceFeatWriteStoredFeats(mergedAfter);
    }

    console.log(`[cheat Extended] ⚙️ 成就 [${featName}] 状态已切换为: ${unlock ? '解锁' : '未解锁'}`);
    return true;
}
ceFeatGetRoot().toggleFeat = toggleFeat;

/* =========================================================
 * CE_FeatUnlockerPanel
 * 成就解鎖器 UI
 *
 * 用法：
 * 在 widget 內呼叫：
 * <<CE_FeatUnlockerPanel>>
 *
 * 功能：
 * - 一鍵解鎖全部成就
 * - 一鍵重置全部成就
 * - 單項解鎖 / 上鎖
 * - 每頁顯示 10 個成就
 * - 支援搜尋與篩選
 * ========================================================= */

if (typeof Macro !== "undefined" && typeof Macro?.add === "function") {
Macro.add("CE_FeatUnlockerPanel", {
	handler() {

		/* ===============================
		 * 建立最外層面板容器
		 * =============================== */
		const panelOutput = this.output;
		const root = document.createElement("div");
		root.className = "dol-settings dol-shadow";
		panelOutput.appendChild(root);

		/* ===============================
		 * UI 狀態
		 *
		 * 使用 window 保存狀態，避免面板重繪後
		 * 搜尋內容、頁碼、篩選條件全部重置。
		 * =============================== */
		const rootObj = ceFeatGetRoot();
		const state = rootObj.CE_FeatUnlockerState ??= {
			page: 1,        // 目前頁碼
			perPage: 10,    // 每頁顯示數量
			filter: "all",  // all / unlocked / locked
			search: "",     // 搜尋關鍵字
		};

		/* ===============================
		 * 重新載入整個 CE 設定面板
		 *
		 * 目前沒有使用。
		 * 若之後某些操作必須重新跑整個 widget，
		 * 可以改用 refreshPassage()。
		 * =============================== */
		const refreshPassage = () => {
			$("#CE_settingsDiv").empty().wiki("<<CE_FeatUnlockerPanel>>");
		};

		/* ===============================
		 * 取得目前已解鎖成就 key
		 *
		 * $feats.currentSave 會記錄目前存檔已解鎖成就。
		 * 這裡用 optional chaining 避免變數不存在報錯。
		 * =============================== */
		const getUnlockedKeys = () => {
			const vars = ceFeatGetVars();
			return Object.keys(vars?.feats?.currentSave ?? {});
		};

		/* ===============================
		 * 整理成就資料
		 *
		 * setup.feats：
		 *   遊戲中全部成就定義
		 *
		 * 回傳格式：
		 * {
		 *   key: 成就 id,
		 *   title: 成就標題,
		 *   desc: 解鎖後描述,
		 *   hint: 未解鎖提示,
		 *   unlocked: 是否已解鎖
		 * }
		 * =============================== */
		const DEFAULT_SEARCH_DEBOUNCE_MS = 120;
		const featSearchCache = new WeakMap();
		const getFeatSearchText = (featObj, key, title, desc, hint) => {
			if (featObj && typeof featObj === "object") {
				const cached = featSearchCache.get(featObj);
				if (cached && cached.key === key && cached.title === title && cached.desc === desc && cached.hint === hint) {
					return cached.text;
				}
				const text = [key, title, desc, hint].join(" ").toLowerCase();
				featSearchCache.set(featObj, { key, title, desc, hint, text });
				return text;
			}
			return [key, title, desc, hint].join(" ").toLowerCase();
		};

		const getFeatList = () => {
			const setupObj = ceFeatGetSetup();
			const feats = (setupObj?.feats && typeof setupObj.feats === "object") ? setupObj.feats : {};
			const unlockedKeys = new Set(getUnlockedKeys());

			return Object.keys(feats)
				.filter(key => isValidFeatKey(key))
				.map(key => {
					const feat = (feats[key] && typeof feats[key] === "object") ? feats[key] : null;
					const title = feat?.title ?? key;
					const desc = feat?.desc ?? "";
					const hint = feat?.hint ?? "";

					return {
						key,
						title,
						desc,
						hint,
						unlocked: unlockedKeys.has(key),
						searchText: getFeatSearchText(feat, key, title, desc, hint),
					};
				});
		};

		/* ===============================
		 * DOM 建立工具
		 *
		 * el("div", { className, text, style, attrs, on }, children)
		 *
		 * options:
		 * - className: class 名稱
		 * - text: textContent
		 * - html: innerHTML
		 * - style: inline style 物件
		 * - attrs: HTML attributes
		 * - on: 事件監聽
		 * =============================== */
		const el = (tag, options = {}, children = []) => {
			const node = document.createElement(tag);

			if (options.className) node.className = options.className;
			if (options.text !== undefined) node.textContent = options.text;
			if (options.html !== undefined) node.innerHTML = options.html;

			if (options.style) {
				Object.assign(node.style, options.style);
			}

			if (options.attrs) {
				for (const [k, v] of Object.entries(options.attrs)) {
					node.setAttribute(k, v);
				}
			}

			if (options.on) {
				for (const [event, fn] of Object.entries(options.on)) {
					node.addEventListener(event, fn);
				}
			}

			for (const child of children) {
				if (child) node.appendChild(child);
			}

			return node;
		};

		/* ===============================
		 * 按鈕建立工具
		 * =============================== */
		const button = (text, onClick, disabled = false) => {
			const btn = el("button", {
				text,
				on: { click: onClick },
			});

			btn.disabled = disabled;
			return btn;
		};

		/* ===============================
		 * 固定外殼 DOM（保持搜尋框持久掛載）
		 * =============================== */
		let isComposing = false;
		let searchTimer = null;
		let hasPendingSearch = false;

		const clearSearchTimer = () => {
			if (searchTimer !== null && typeof clearTimeout === "function") {
				clearTimeout(searchTimer);
			}
			searchTimer = null;
			hasPendingSearch = false;
		};

		const flushPendingSearch = () => {
			if (hasPendingSearch && !isComposing) {
				clearSearchTimer();
				if (state.search !== searchInput.value) {
					state.search = searchInput.value;
					state.page = 1;
				}
			}
		};

		const commitSearchNow = () => {
			clearSearchTimer();
			if (state.search !== searchInput.value) {
				state.search = searchInput.value;
				state.page = 1;
				renderResults();
			}
		};

		const scheduleSearch = () => {
			const rawDelay = rootObj.CE_FeatUnlockerSearchDebounceMs;
			const delay = (typeof rawDelay === "number" && Number.isFinite(rawDelay) && rawDelay >= 0)
				? rawDelay
				: DEFAULT_SEARCH_DEBOUNCE_MS;
			if (delay === 0 || typeof setTimeout !== "function") {
				commitSearchNow();
				return;
			}
			clearSearchTimer();
			hasPendingSearch = true;
			searchTimer = setTimeout(() => {
				searchTimer = null;
				if (!hasPendingSearch || isComposing) return;
				const isAttached = typeof panelOutput?.contains === "function"
					? panelOutput.contains(root)
					: (Array.isArray(panelOutput?.children) ? panelOutput.children.includes(root) : true);
				if (!isAttached) return;
				hasPendingSearch = false;
				if (state.search !== searchInput.value) {
					state.search = searchInput.value;
					state.page = 1;
					renderResults();
				}
			}, delay);
		};

		root.appendChild(
			el("div", { className: "dol-header" }, [
				el("span", {
					className: "dol-title",
					text: "🏆 成就解锁器 (Achievement Unlocker)",
				}),
			])
		);

		const body = el("div", { className: "dol-body" });
		root.appendChild(body);

		body.appendChild(
			el("div", {
				className: "dol-desc",
				text: "管理当前存档与浏览器本地全局成就，可单独解锁、上锁，或一键批量处理。",
			})
		);

		body.appendChild(el("br"));

		/* ===============================
		 * 全局操作區
		 * =============================== */
		body.appendChild(
			el("div", { className: "dol-header" }, [
				el("span", {
					className: "dol-title",
					text: "全局操作 (Bulk Operations)",
				}),
			])
		);

		body.appendChild(el("br"));

		const unlockAllBtn = button("一键解锁全部成就 (Unlock All)", () => {
			flushPendingSearch();
			unlockAllFeats();
			renderResults();
		});
		const resetAllBtn = button("一键重置全部成就 (Reset All)", () => {
			flushPendingSearch();
			resetAllFeats();
			state.page = 1;
			renderResults();
		});
		const bulkNotice = el("div", {
			className: "dol-desc",
			style: {
				fontSize: "0.85em",
				color: "gray",
				marginTop: "6px",
			},
		});

		body.appendChild(
			el("div", { className: "dol-section" }, [
				el("div", {
					className: "dol-btn",
					style: {
						display: "flex",
						gap: "10px",
						flexWrap: "wrap",
					},
				}, [
					unlockAllBtn,
					resetAllBtn,
				]),
				bulkNotice,
			])
		);

		body.appendChild(el("br"));
		body.appendChild(el("br"));

		/* ===============================
		 * 成就列表標題
		 * =============================== */
		body.appendChild(
			el("div", { className: "dol-header" }, [
				el("span", {
					className: "dol-title",
					text: "成就列表 (Achievement List)",
				}),
			])
		);

		body.appendChild(el("br"));

		const listSection = el("div", { className: "dol-section" });
		body.appendChild(listSection);

		/* ===============================
		 * 搜尋框（持久掛載於結果容器外）
		 * =============================== */
		const searchInput = el("input", {
			attrs: {
				type: "text",
				placeholder: "搜索成就标题 / 描述 / 提示...",
			},
			style: {
				flex: "1",
				minWidth: "180px",
				padding: "4px",
			},
			on: {
				compositionstart() {
					isComposing = true;
					clearSearchTimer();
				},
				compositionend() {
					isComposing = false;
					commitSearchNow();
				},
				input(event) {
					if (isComposing || event?.isComposing === true) return;
					scheduleSearch();
				},
				change() {
					if (!isComposing) commitSearchNow();
				},
				search() {
					if (!isComposing) commitSearchNow();
				},
			},
		});

		searchInput.value = state.search;

		/* ===============================
		 * 篩選選單
		 * =============================== */
		const filterSelect = el("select", {
			style: { padding: "4px" },
			on: {
				change() {
					flushPendingSearch();
					state.filter = filterSelect.value;
					state.page = 1;
					renderResults();
				},
			},
		});

		[
			["all", "全部"],
			["unlocked", "已解锁"],
			["locked", "未解锁"],
		].forEach(([value, text]) => {
			const option = el("option", {
				text,
				attrs: { value },
			});

			if (state.filter === value) {
				option.selected = true;
			}

			filterSelect.appendChild(option);
		});

		/* 搜尋 + 篩選列 */
		listSection.appendChild(
			el("div", {
				style: {
					display: "flex",
					gap: "8px",
					flexWrap: "wrap",
					alignItems: "center",
					marginBottom: "10px",
				},
			}, [
				searchInput,
				filterSelect,
			])
		);

		/* 動態結果容器：僅重繪列表與分頁 */
		const resultsContainer = el("div", { className: "CE-feat-results" });
		listSection.appendChild(resultsContainer);

		/* ===============================
		 * 局部結果渲染函式
		 *
		 * 僅重繪 resultsContainer 與操作狀態，
		 * 保持搜尋輸入框與焦點、中文輸入法狀態不被重建。
		 * =============================== */
		const renderResults = () => {
			resultsContainer.innerHTML = "";

			/* 取得全部成就 */
			const allFeats = getFeatList();
			const sandboxLocked = ceFeatIsSandboxActive();

			unlockAllBtn.disabled = sandboxLocked;
			resetAllBtn.disabled = sandboxLocked;
			bulkNotice.textContent = sandboxLocked
				? "⏸ 沙盒试玩 (Scene Sandbox) 激活期间已禁止修改当前存档与全局成就 localStorage。"
				: "※ 解锁或重置会直接同步修改当前存档及浏览器的本地全局成就 localStorage。";
			bulkNotice.style.color = sandboxLocked ? "#d9534f" : "gray";

			/* ===============================
			 * 套用篩選與搜尋
			 * =============================== */
			const keyword = state.search.trim().toLowerCase();
			let filtered = allFeats.filter(feat => {
				if (state.filter === "unlocked" && !feat.unlocked) return false;
				if (state.filter === "locked" && feat.unlocked) return false;
				if (keyword && !feat.searchText.includes(keyword)) return false;
				return true;
			});

			/* ===============================
			 * 分頁計算
			 * =============================== */
			const totalPages = Math.max(1, Math.ceil(filtered.length / state.perPage));
			state.page = Math.min(Math.max(state.page, 1), totalPages);

			const start = (state.page - 1) * state.perPage;
			const pageItems = filtered.slice(start, start + state.perPage);

			/* ===============================
			 * 沒有搜尋結果時顯示提示
			 * =============================== */
			if (pageItems.length === 0) {
				resultsContainer.appendChild(
					el("div", {
						className: "dol-desc",
						text: "没有符合条件的成就。",
						style: { color: "gray" },
					})
				);
			}

			/* ===============================
			 * 成就卡片列表
			 * =============================== */
			for (const feat of pageItems) {
				const card = el("div", {
					className: "dol-settings dol-shadow",
					style: {
						padding: "8px",
						marginBottom: "8px",
					},
				});

				const status = el("span", {
					className: feat.unlocked ? "dol-green" : "dol-red",
					text: feat.unlocked
						? "★ [已解锁 / Unlocked]"
						: "☆ [未解锁 / Locked]",
				});

				const title = el("span", {
					className: "gold bold",
					text: feat.title,
					style: { marginLeft: "5px" },
				});

				const desc = el("div", {
					className: "dol-desc",
					text: feat.unlocked || !feat.hint ? feat.desc : feat.hint,
					style: {
						fontSize: "0.85em",
						color: "gray",
						marginTop: "3px",
					},
				});

				const info = el("div", { style: { flex: "1" } }, [
					status,
					title,
					el("br"),
					desc,
				]);

				const action = el("div", {
					className: "dol-btn",
					style: { whiteSpace: "nowrap" },
				}, [
					button(feat.unlocked ? "上锁 (Lock)" : "解锁 (Unlock)", () => {
						flushPendingSearch();
						toggleFeat(feat.key, !feat.unlocked);
						renderResults();
					}, sandboxLocked),
				]);

				card.appendChild(
					el("div", {
						style: {
							display: "flex",
							justifyContent: "space-between",
							alignItems: "center",
							gap: "10px",
						},
					}, [
						info,
						action,
					])
				);

				resultsContainer.appendChild(card);
			}

			/* ===============================
			 * 分頁按鈕
			 * =============================== */
			resultsContainer.appendChild(
				el("div", {
					style: {
						display: "flex",
						justifyContent: "center",
						alignItems: "center",
						gap: "10px",
						marginTop: "10px",
					},
				}, [
					button("上一页", () => {
						flushPendingSearch();
						state.page--;
						renderResults();
					}, state.page <= 1),

					el("span", {
						className: "dol-desc",
						text: `第 ${state.page} / ${totalPages} 页，共 ${filtered.length} 项`,
					}),

					button("下一页", () => {
						flushPendingSearch();
						state.page++;
						renderResults();
					}, state.page >= totalPages),
				])
			);
		};

		/* 初次渲染 */
		renderResults();
	},
});
}
})();
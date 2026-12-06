(function () {
if (typeof setup !== "object" || setup === null) return;

const DEFAULT_CLOTHES_COLORS = [
	"black", "blue", "brown", "green",
	"pink", "purple", "red", "tangerine", "teal"
];
const FORBIDDEN_SLOTS = new Set(["__proto__", "constructor", "prototype"]);
const SAFE_SLOT_RE = /^[a-zA-Z0-9_-]+$/;
const SAFE_COLOR_RE = /^[#a-zA-Z0-9 _-]+$/;

function isSafeColorToken(value) {
	if (typeof value !== "string") return false;
	const trimmed = value.trim();
	if (!trimmed || trimmed === "undefined" || trimmed === "null") return false;
	return SAFE_COLOR_RE.test(trimmed);
}

function getClothesColors() {
	const hostClothesColours = setup?.colours?.clothes;
	if (Array.isArray(hostClothesColours)) {
		const validColors = hostClothesColours
			.map(c => (typeof c === "string" ? c : c?.variable))
			.filter(isSafeColorToken)
			.map(c => c.trim());
		if (validColors.length > 0) {
			return validColors;
		}
	}
	return DEFAULT_CLOTHES_COLORS.slice();
}

function isSafeClothesSlot(type, allowGenitals = false) {
	if (typeof type !== "string" || !SAFE_SLOT_RE.test(type)) return false;
	if (FORBIDDEN_SLOTS.has(type)) return false;
	if (!allowGenitals && type === "genitals") return false;
	const clothes = setup?.clothes;
	if (!clothes || typeof clothes !== "object") return false;
	return Object.prototype.hasOwnProperty.call(clothes, type) && Array.isArray(clothes[type]);
}

function normalizeColorArg(color, api) {
	if (isSafeColorToken(color)) {
		return color.trim();
	}
	return api.randomColor();
}

function sendWardrobeCloth(type, index, color, accColor, api) {
	if (!Number.isInteger(index) || index < 0) return false;
	if (typeof Wikifier === "undefined" || typeof Wikifier.wikifyEval !== "function") return false;
	const safeMain = normalizeColorArg(color, api);
	const safeAcc = normalizeColorArg(accColor, api);
	Wikifier.wikifyEval(
		`<<generalSend "wardrobe" ${JSON.stringify(type)} ${Number(index)} ${JSON.stringify(safeMain)} ${JSON.stringify(safeAcc)}>>`
	);
	return true;
}

const api = setup.CEaddAllClotehes || {};
setup.CEaddAllClotehes = api;

/* ========= 常數（延遲求值） ========= */
Object.defineProperty(api, "colors", {
	configurable: true,
	enumerable: true,
	get: getClothesColors
});

/* ========= 工具 ========= */
api.randomColor = function () {
	const colors = getClothesColors();
	if (!colors.length) return DEFAULT_CLOTHES_COLORS[0];
	let idx;
	if (typeof random === "function") {
		idx = Number(random(0, colors.length - 1));
	} else {
		idx = Math.floor(Math.random() * colors.length);
	}
	if (!Number.isFinite(idx) || idx < 0 || idx >= colors.length) {
		idx = 0;
	}
	return colors[idx];
};

api.getDisplayName = function (item) {
	if (!item || typeof item !== "object") return "";
	return item.cn_name_cap || item.name_cap || item.name || "";
};

api.isNaked = function (item) {
	if (!item || typeof item !== "object") return true;
	return (
		item.name === "naked" ||
		item.name_cap === "Naked" ||
		item.variable === "naked" ||
		item.cn_name_cap === "赤裸"
	);
};

/* ========= 取得指定類型的服裝名稱（UI 用） ========= */
api.getClothesNameList = function (type) {
	if (!isSafeClothesSlot(type, true)) return [];

	return setup.clothes[type]
		.filter(c => !api.isNaked(c) && api.getDisplayName(c))
		.map(c => api.getDisplayName(c));
};

/* ========= 指定名稱添加一件 ========= */
api.addOneByName = function (type, name, color, accColor) {
	if (!isSafeClothesSlot(type, false) || !name) return false;
	const list = setup.clothes[type];

	for (let i = 0; i < list.length; i++) {
		const item = list[i];
		if (!item || api.isNaked(item)) continue;
		if (
			api.getDisplayName(item) === name ||
			item.cn_name_cap === name ||
			item.name_cap === name ||
			item.name === name
		) {
			return sendWardrobeCloth(type, i, color, accColor, api);
		}
	}
	return false;
};

/* ========= 一鍵全添加 ========= */
api.addAll = function (type) {
	if (!isSafeClothesSlot(type, false)) return 0;
	const list = setup.clothes[type];

	let count = 0;
	for (let i = list.length - 1; i >= 0; i--) {
		const item = list[i];
		if (!item || api.isNaked(item)) continue;
		if (sendWardrobeCloth(type, i, undefined, undefined, api)) {
			count++;
		}
	}
	return count;
};

//模糊搜索
api.addByKeyword = function (type, keyword, mainColor, accColor) {
	if (!isSafeClothesSlot(type, false) || typeof keyword !== "string" || !keyword) return 0;
	const list = setup.clothes[type];

	const keys = keyword
		.toLowerCase()
		.trim()
		.split(/\s+/)
		.filter(Boolean); // 支援多關鍵字
	if (keys.length === 0) return 0;

	let count = 0;

	for (let i = 0; i < list.length; i++) {
		const item = list[i];
		if (!item || api.isNaked(item)) continue;

		const haystack = [item.cn_name_cap, item.name_cap, item.name]
			.filter(Boolean)
			.join(" ")
			.toLowerCase();
		if (!haystack) continue;

		// 每個關鍵字都要命中
		const matched = keys.every(k => haystack.includes(k));
		if (!matched) continue;

		if (sendWardrobeCloth(type, i, mainColor, accColor, api)) {
			count++;
		}
	}
	return count;
};

/* ========= 穿上指定 genitals ========= */
api.wearGenitalsByName = function (name) {
	const list = setup.clothes?.genitals;
	if (!Array.isArray(list) || !name) return false;
	if (typeof Wikifier === "undefined" || typeof Wikifier.wikifyEval !== "function") return false;

	for (let i = 0; i < list.length; i++) {
		const item = list[i];
		if (!item || api.isNaked(item)) continue;
		if (
			api.getDisplayName(item) === name ||
			item.cn_name_cap === name ||
			item.name_cap === name ||
			item.name === name
		) {
			Wikifier.wikifyEval(`<<genitalswear ${Number(i)}>>`);
			Wikifier.wikifyEval(`<<set $worn.genitals.origin to "Temple">>`);
			return true;
		}
	}
	return false;
};
})();

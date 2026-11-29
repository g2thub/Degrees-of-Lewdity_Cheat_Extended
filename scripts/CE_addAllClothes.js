setup.CEaddAllClotehes = setup.CEaddAllClotehes || {};

/* ========= 常數 ========= */
setup.CEaddAllClotehes.colors =
	setup.colours?.clothes
		? setup.colours.clothes.map(c => c.variable)
		: ["black", "blue", "brown", "green",
	"pink", "purple", "red", "tangerine", "teal"];

/* ========= 工具 ========= */
setup.CEaddAllClotehes.randomColor = function () {
	return setup.CEaddAllClotehes.colors[random(0, setup.CEaddAllClotehes.colors.length - 1)];
};

setup.CEaddAllClotehes.getDisplayName = function (item) {
	if (!item) return "";
	return item.cn_name_cap || item.name_cap || item.name || "";
};

setup.CEaddAllClotehes.isNaked = function (item) {
	if (!item) return true;
	return item.name === "naked" || item.cn_name_cap === "赤裸";
};

/* ========= 取得指定類型的服裝名稱（UI 用） ========= */
setup.CEaddAllClotehes.getClothesNameList = function (type) {
	if (!setup.clothes?.[type]) return [];

	return setup.clothes[type]
		.filter(c => !setup.CEaddAllClotehes.isNaked(c) && setup.CEaddAllClotehes.getDisplayName(c))
		.map(c => setup.CEaddAllClotehes.getDisplayName(c));
};

/* ========= 指定名稱添加一件 ========= */
setup.CEaddAllClotehes.addOneByName = function (type, name, color, accColor) {
	const list = setup.clothes?.[type];
	if (!list || !name) return false;

	for (let i = 0; i < list.length; i++) {
		const item = list[i];
		if (!item || setup.CEaddAllClotehes.isNaked(item)) continue;
		if (
			setup.CEaddAllClotehes.getDisplayName(item) === name ||
			item.cn_name_cap === name ||
			item.name_cap === name ||
			item.name === name
		) {
			Wikifier.wikifyEval(
				`<<generalSend "wardrobe" "${type}" ${i} "${color}" "${accColor}">>`
			);
			return true;
		}
	}
	return false;
};

/* ========= 一鍵全添加 ========= */
setup.CEaddAllClotehes.addAll = function (type) {
	const list = setup.clothes?.[type];
	if (!list) return;

	for (let i = list.length - 1; i > 0; i--) {
		Wikifier.wikifyEval(
			`<<generalSend "wardrobe" "${type}" ${i} "${setup.CEaddAllClotehes.randomColor()}" "${setup.CEaddAllClotehes.randomColor()}">>`
		);
	}
};

//模糊搜索
setup.CEaddAllClotehes.addByKeyword = function (type, keyword, mainColor, accColor) {
	const list = setup.clothes?.[type];
	if (!list || !keyword) return 0;

	const keys = keyword
		.toLowerCase()
		.trim()
		.split(/\s+/)
		.filter(Boolean); // 支援多關鍵字
	if (keys.length === 0) return 0;

	let count = 0;

	for (let i = 0; i < list.length; i++) {
		const item = list[i];
		if (!item || setup.CEaddAllClotehes.isNaked(item)) continue;

		const haystack = [item.cn_name_cap, item.name_cap, item.name]
			.filter(Boolean)
			.join(" ")
			.toLowerCase();
		if (!haystack) continue;

		// 每個關鍵字都要命中
		const matched = keys.every(k => haystack.includes(k));
		if (!matched) continue;

		Wikifier.wikifyEval(
			`<<generalSend "wardrobe" "${type}" ${i} "${mainColor}" "${accColor}">>`
		);
		count++;
	}
	return count;
};

/* ========= 穿上指定 genitals ========= */
setup.CEaddAllClotehes.wearGenitalsByName = function (name) {
	const list = setup.clothes?.genitals;
	if (!list || !name) return false;

	for (let i = 0; i < list.length; i++) {
		const item = list[i];
		if (!item || setup.CEaddAllClotehes.isNaked(item)) continue;
		if (
			setup.CEaddAllClotehes.getDisplayName(item) === name ||
			item.cn_name_cap === name ||
			item.name_cap === name ||
			item.name === name
		) {
			Wikifier.wikifyEval(`<<genitalswear ${i}>>`);
			Wikifier.wikifyEval(`<<set $worn.genitals.origin to "Temple">>`);
			return true;
		}
	}
	return false;
};

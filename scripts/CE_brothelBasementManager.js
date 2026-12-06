(function () {
    "use strict";

    const PENCE_PER_UNIT = 100;
    const MIN_PRICE_PENCE = 500 * PENCE_PER_UNIT;  // €500 -> 50000 便士
    const MAX_PRICE_PENCE = 3000 * PENCE_PER_UNIT; // €3000 -> 300000 便士

    function getStateVariables() {
        if (typeof State !== "undefined" && State && typeof State.variables === "object" && State.variables !== null) {
            return State.variables;
        }
        if (typeof V === "object" && V !== null) {
            return V;
        }
        return null;
    }

    function parseFiniteNumber(value) {
        if (typeof value === "number") {
            return Number.isFinite(value) ? value : null;
        }
        if (typeof value === "string") {
            const trimmed = value.trim();
            if (!trimmed) return null;
            const num = Number(trimmed);
            return Number.isFinite(num) ? num : null;
        }
        return null;
    }

    function normalizeMultiplier(value) {
        const parsed = parseFiniteNumber(value);
        return (parsed !== null && parsed >= 1) ? parsed : 1;
    }

    function ensureBrothelVars(vars) {
        if (!vars) return;
        if (typeof vars.brothel_basement_switch !== "boolean") {
            vars.brothel_basement_switch = false;
        }
        vars.brothel_basement_multiplier = normalizeMultiplier(vars.brothel_basement_multiplier);

        const price = parseFiniteNumber(vars.brothel_basement_price);
        vars.brothel_basement_price = (price !== null && price >= 0)
            ? Math.round(price)
            : MIN_PRICE_PENCE;

        const basePrice = parseFiniteNumber(vars.brothel_basement_price_base);
        vars.brothel_basement_price_base = (basePrice !== null && basePrice >= 0)
            ? Math.round(basePrice)
            : vars.brothel_basement_price;
    }

    if (typeof Macro !== "undefined" && typeof Macro?.add === "function") {
        Macro.add("brothelBasementManager", {
            handler() {
                const vars = getStateVariables();
                if (!vars || typeof document === "undefined") return;

                /* ===== 初始化（統一以便士為單位） ===== */
                ensureBrothelVars(vars);

                /* ===== 核心函式 ===== */
                const applyMultiplier = () => {
                    let mult = normalizeMultiplier(vars.brothel_basement_multiplier);
                    if (!vars.brothel_basement_switch) {
                        mult = 1;
                        slider.value = 1;
                        sliderValue.textContent = "1";
                    }
                    vars.brothel_basement_multiplier = mult;

                    const rawBase = parseFiniteNumber(vars.brothel_basement_price_base);
                    const safeBase = (rawBase !== null && rawBase >= 0) ? Math.round(rawBase) : MIN_PRICE_PENCE;
                    vars.brothel_basement_price_base = safeBase;
                    vars.brothel_basement_price = Math.round(safeBase * mult);
                };

                const resetPrice = () => {
                    const rngVal = parseFiniteNumber(vars.rng);
                    const rng = rngVal !== null ? rngVal : 0;
                    let basePence = MIN_PRICE_PENCE;
                    if (rng >= 95) basePence = MAX_PRICE_PENCE;
                    else if (rng >= 85) basePence = 2000 * PENCE_PER_UNIT;
                    else if (rng >= 45) basePence = 1000 * PENCE_PER_UNIT;

                    vars.brothel_basement_price = basePence;
                    vars.brothel_basement_price_base = basePence;
                    vars.brothel_basement_multiplier = 1;
                };

                /* ===== 外框 ===== */
                const root = document.createElement("div");
                root.className = "dol-settings dol-shadow";

                const header = document.createElement("div");
                header.className = "dol-header";
                header.innerHTML = `<span class="dol-title gold">尋歡洞報酬加倍</span>`;
                root.appendChild(header);

                const body = document.createElement("div");
                body.className = "dol-body";

                const descBox = document.createElement("div");
                descBox.className = "dol-desc";
                descBox.innerHTML = `
                    尋歡洞報酬加倍，功能開啟後：<br>
                    <b>(1) 可更改倍數</b><br>
                    <b>(2) 每日報酬基礎值默認為 <span class="gold">€500~€3000</span> 浮動，取代原版相當於白嫖的金額。</b><br>
                `;
                body.appendChild(descBox);
                body.appendChild(document.createElement("br"));

                /* ===== 開關區 ===== */
                const toggleBlock = document.createElement("div");
                toggleBlock.className = "dol-section-block";

                const toggleBtn = document.createElement("span");
                toggleBtn.className = "dol-btn";
                toggleBtn.textContent = "尋歡洞報酬加倍";

                const statusText = document.createElement("div");
                statusText.className = "dol-desc";
                statusText.style.marginTop = "6px";

                const updateStatus = () => {
                    statusText.innerHTML = `
                        尋歡洞報酬加倍：
                        <span class="${vars.brothel_basement_switch ? "green" : "red"}">
                            ${vars.brothel_basement_switch ? "開" : "關"}
                        </span>
                    `;
                };

                toggleBtn.onclick = () => {
                    vars.brothel_basement_switch = !vars.brothel_basement_switch;
                    applyMultiplier();
                    updateStatus();
                    updateDisplay();
                };

                toggleBlock.appendChild(toggleBtn);
                toggleBlock.appendChild(statusText);
                body.appendChild(toggleBlock);
                body.appendChild(document.createElement("br"));

                updateStatus();

                /* ===== 滑桿倍率 ===== */
                const sliderBlock = document.createElement("div");
                sliderBlock.className = "dol-section-block";
                const sliderLabel = document.createElement("div");
                sliderLabel.className = "dol-desc";
                sliderLabel.textContent = "在此設定尋歡洞報酬倍率：";
                sliderBlock.appendChild(sliderLabel);

                const slider = document.createElement("input");
                slider.type = "range";
                slider.min = 1;
                slider.max = 200;
                slider.step = 1;
                slider.value = vars.brothel_basement_multiplier;

                const sliderValue = document.createElement("span");
                sliderValue.className = "blue";
                sliderValue.style.marginLeft = "6px";
                sliderValue.textContent = String(vars.brothel_basement_multiplier);

                slider.oninput = () => {
                    vars.brothel_basement_multiplier = normalizeMultiplier(slider.value);
                    sliderValue.textContent = String(vars.brothel_basement_multiplier);
                };

                sliderBlock.appendChild(slider);
                sliderBlock.appendChild(sliderValue);
                body.appendChild(sliderBlock);
                body.appendChild(document.createElement("br"));

                /* ===== 套用按鈕 ===== */
                const applyBtn = document.createElement("span");
                applyBtn.className = "dol-btn";
                applyBtn.textContent = "確定";
                applyBtn.onclick = () => {
                    applyMultiplier();
                    updateDisplay();
                };

                body.appendChild(applyBtn);
                body.appendChild(document.createElement("br"));
                body.appendChild(document.createElement("br"));

                /* ===== 顯示區 ===== */
                const displayDiv = document.createElement("div");
                displayDiv.id = "brothelBasementDisplay";
                displayDiv.className = "dol-desc";

                const updateDisplay = () => {
                    if (typeof Wikifier === "undefined" || typeof Wikifier?.wikifyEval !== "function") return;
                    const safeMult = normalizeMultiplier(vars.brothel_basement_multiplier);
                    Wikifier.wikifyEval(`
                        <<replace #brothelBasementDisplay>>
                            當前尋歡洞基礎值：
                            <span class="gold"><<printmoney $brothel_basement_price_base>></span><br>
                            當前倍率：
                            <span class="blue">${Number(safeMult)}</span> 倍<br>
                            當前報酬：
                            <span class="gold"><<printmoney $brothel_basement_price>></span>
                        <</replace>>
                    `);
                };

                body.appendChild(displayDiv);
                body.appendChild(document.createElement("br"));

                /* ===== 重置 ===== */
                const resetBtn = document.createElement("span");
                resetBtn.className = "dol-btn";
                resetBtn.textContent = "恢復預設";

                resetBtn.onclick = () => {
                    resetPrice();
                    slider.value = 1;
                    sliderValue.textContent = "1";
                    updateDisplay();
                };

                body.appendChild(resetBtn);

                /* ===== 完成 ===== */
                root.appendChild(body);
                if (this?.output && typeof this.output.appendChild === "function") {
                    this.output.appendChild(root);
                } else if (this?.output && typeof this.output.append === "function") {
                    this.output.append(root);
                }
                if (typeof setTimeout === "function") {
                    setTimeout(updateDisplay, 10);
                } else {
                    updateDisplay();
                }
            }
        });
    }

    if (typeof registerCE_genericTimeEvent === "function") {
        registerCE_genericTimeEvent(
            "onDay",
            "CE_尋歡洞報酬基礎值更新",
            () => {
                const vars = getStateVariables();
                if (!vars || !vars.brothel_basement_switch) return;

                const rawRng = (typeof random === "function")
                    ? parseFiniteNumber(random(1, 100))
                    : Math.floor(Math.random() * 100) + 1;
                const rng = (rawRng !== null) ? Math.min(100, Math.max(1, rawRng)) : 1;

                // 線性映射至統一便士區間（€500~€3000 -> 50000~300000 便士）
                const basePrice = Math.round(
                    MIN_PRICE_PENCE + ((MAX_PRICE_PENCE - MIN_PRICE_PENCE) * (rng - 1)) / 99
                );

                const mult = normalizeMultiplier(vars.brothel_basement_multiplier);
                vars.brothel_basement_multiplier = mult;
                vars.brothel_basement_price_base = basePrice;
                vars.brothel_basement_price = Math.round(basePrice * mult);
            }
        );
    }
})();


/* global WA */

"use strict";


// ==========================================
// 1. ЗАГАЛЬНІ НАЛАШТУВАННЯ
// ==========================================

// Інтервал перевірки зайнятості (мс).
const CHECK_INTERVAL = 500;

// Інтервал перевірки стану плашки (мс).
const PANEL_CHECK_INTERVAL = 500;

// Мінімальний час підтвердження зайнятості.
const BUSY_CONFIRMATION_TIME = 500;

// Шляхи до файлів.
let companiesUrl;
let panelUrl;

// Список компаній.
let companies = [];

// Контролери компаній.
const controllers = [];

// Поточна відкрита плашка.
let activePanel = null;

// Захист від одночасного відкриття плашок.
let isOpeningPanel = false;

// Захист від одночасних перевірок.
let isCheckingPanel = false;


// ==========================================
// 2. ЗАВАНТАЖЕННЯ COMPANIES.JSON
// ==========================================

async function loadCompanies() {

    const response = await fetch(companiesUrl);

    if (!response.ok) {

        throw new Error(
            "Failed to load companies.json: " +
            response.status
        );
    }

    const data = await response.json();

    if (!Array.isArray(data)) {

        throw new Error(
            "companies.json must contain an array."
        );
    }

    const usedIds = new Set();

    companies = data.filter(company => {

        const valid =
            company &&
            typeof company.id === "string" &&
            company.id.trim() !== "" &&
            typeof company.name === "string" &&
            typeof company.meetingArea === "string" &&
            typeof company.deskArea === "string" &&
            Number.isInteger(company.maxUsers) &&
            company.maxUsers >= 2 &&
            !usedIds.has(company.id);

        if (!valid) {

            console.warn(
                "[CareerDay] Invalid company configuration:",
                company
            );

            return false;
        }

        usedIds.add(company.id);

        return true;
    });

    console.log(
        `[CareerDay] Loaded companies: ${companies.length}`
    );
}


// ==========================================
// 3. ПЕРЕВІРКА КООРДИНАТ ГРАВЦЯ
// ==========================================

function isInsideArea(position, area) {

    if (!position || !area) {

        return false;
    }

    return (
        position.x >= area.x &&
        position.x < area.x + area.width &&

        position.y >= area.y &&
        position.y < area.y + area.height
    );
}


// ==========================================
// 4. ПІДРАХУНОК ЛЮДЕЙ У ЗОНІ
// ==========================================

function countPlayersInArea(area) {

    const playerIds = new Set();

function countPlayersInArea(area) {

    const playerIds = new Set();
    const players = WA.players.list();

    console.log("[CareerDay] Meeting area:", area);
    console.log("[CareerDay] Tracked players:", players.length);

    for (const player of players) {

        if (!player.position) {
            continue;
        }

        const inside = isInsideArea(player.position, area);

        console.log("[CareerDay] Player:", {
            id: player.id,
            position: player.position,
            insideMeetingArea: inside
        });

        if (inside) {
            playerIds.add(player.id);
        }
    }

    return playerIds.size;
}
}


// ==========================================
// 5. ВІДКРИТТЯ ПЛАШКИ
// ==========================================

async function openBusyPanel(company, state) {

    // Не відкриваємо декілька плашок одночасно.
    if (
        activePanel !== null ||
        isOpeningPanel ||
        state.messageShown ||
        !state.atDesk
    ) {

        return;
    }

    isOpeningPanel = true;

    try {

        const url = new URL(panelUrl);

        // Передаємо ID відповідної компанії.
        url.searchParams.set(
            "company",
            company.id
        );

        // Відкриваємо HTML усередині WorkAdventure.
        const website = await WA.ui.website.open({

            url: url.href,

            visible: true,

            allowApi: true,

            allowPolicy:
                "autoplay; encrypted-media; fullscreen; picture-in-picture",

            position: {
                vertical: "bottom",
                horizontal: "middle"
            },

            size: {
                width: "100vw",
                height: "100vh"
            },

            margin: {
                top: "0px",
                bottom: "0px",
                left: "0px",
                right: "0px"
            }

        });


        // Якщо студент уже залишив стіл,
        // закриваємо щойно створене вікно.
        if (!state.atDesk) {

            await website.close();

            return;
        }


        // Зберігаємо інформацію про плашку.
        activePanel = {
            companyId: company.id,
            website: website
        };

        state.messageShown = true;

        console.log(
            `[CareerDay] Panel opened: ${company.name}`
        );

    } catch (error) {

        console.error(
            "[CareerDay] Failed to open panel:",
            error
        );

        // Запобігаємо безперервним повторним
        // спробам відкриття після помилки.
        state.messageShown = true;

    } finally {

        isOpeningPanel = false;
    }
}


// ==========================================
// 6. ПЕРЕВІРКА СТАНУ ПЛАШКИ
// ==========================================

async function checkPanelStatus() {

    if (
        activePanel === null ||
        isCheckingPanel
    ) {

        return;
    }

    isCheckingPanel = true;

    const currentPanel = activePanel;

    try {

        // Отримуємо всі відкриті UI-вікна.
        const websites =
            await WA.ui.website.getAll();

        // Перевіряємо, чи існує наша плашка.
        const panelExists = websites.some(

            website =>
                website.id === currentPanel.website.id

        );

        // Якщо користувач закрив плашку,
        // очищаємо інформацію про неї.
        if (
            !panelExists &&
            activePanel === currentPanel
        ) {

            console.log(
                "[CareerDay] Panel closed:",
                currentPanel.companyId
            );

            activePanel = null;
        }

    } catch (error) {

        console.error(
            "[CareerDay] Panel status error:",
            error
        );

    } finally {

        isCheckingPanel = false;
    }
}


// ==========================================
// 7. НАЛАШТУВАННЯ ОКРЕМОЇ КОМПАНІЇ
// ==========================================

async function setupCompany(company) {

    // Отримуємо переговорну зону з Tiled.
    const meetingArea = await WA.room.area.get(
        company.meetingArea
    );

    // Отримуємо зону перед основним столом.
    const deskArea = await WA.room.area.get(
        company.deskArea
    );


    // Перевіряємо наявність обох зон.
    if (!meetingArea || !deskArea) {

        console.warn(
            `[CareerDay] Areas not found: ${company.name}`
        );

        return null;
    }


    // Отримуємо початкові координати
    // поточного користувача.
    const position =
        await WA.player.getPosition();


    // Локальний стан компанії.
    const state = {

        atDesk: isInsideArea(
            position,
            deskArea
        ),

        messageShown: false,

        occupancy: null,

        busySince: null

    };


    // ======================================
    // 8. ПЕРЕВІРКА ЗАЙНЯТОСТІ
    // ======================================

    function checkOccupancy() {

        // Перевіряємо лише ту компанію,
        // біля столу якої перебуває користувач.
        if (!state.atDesk) {

            return;
        }


        const count =
            countPlayersInArea(meetingArea);


        // Виводимо інформацію в консоль,
        // лише якщо кількість людей змінилася.
        if (state.occupancy !== count) {

            state.occupancy = count;

            console.log(
                `[CareerDay] ${company.name}: ` +
                `${count}/${company.maxUsers}`
            );
        }


        // Визначаємо, чи заповнена
        // переговорна зона.
        const isBusy =
            count >= company.maxUsers;


        // Якщо зона не заповнена,
        // плашку не відкриваємо.
        if (!isBusy) {

            state.busySince = null;

            return;
        }


        // Фіксуємо момент, коли зона
        // стала зайнятою.
        if (state.busySince === null) {

            state.busySince = Date.now();
        }


        // Перевіряємо стабільність стану.
        const busyDuration =
            Date.now() - state.busySince;


        if (
            busyDuration <
            BUSY_CONFIRMATION_TIME
        ) {

            return;
        }


        // Якщо плашка ще не показувалася
        // під час поточного відвідування столу.
        if (
            !state.messageShown &&
            activePanel === null &&
            !isOpeningPanel
        ) {

            openBusyPanel(company, state);
        }
    }


    // ======================================
    // 9. ВХІД ДО ЗОНИ БІЛЯ СТОЛУ
    // ======================================

    WA.room.area
        .onEnter(company.deskArea)
        .subscribe(() => {

            if (!state.atDesk) {

                state.messageShown = false;
                state.busySince = null;
            }

            state.atDesk = true;

            console.log(
                `[CareerDay] Entered: ${company.deskArea}`
            );

            checkOccupancy();

        });


    // ======================================
    // 10. ВИХІД ІЗ ЗОНИ БІЛЯ СТОЛУ
    // ======================================

    WA.room.area
        .onLeave(company.deskArea)
        .subscribe(() => {

            state.atDesk = false;

            // Дозволяємо показати плашку
            // при наступному відвідуванні.
            state.messageShown = false;

            state.occupancy = null;

            state.busySince = null;

            console.log(
                `[CareerDay] Left: ${company.deskArea}`
            );

        });


    console.log(
        `[CareerDay] Company initialized: ${company.name}`
    );


    return {

        company: company,

        state: state,

        update: checkOccupancy

    };
}


// ==========================================
// 11. ОНОВЛЕННЯ ІНФОРМАЦІЇ ПРО КОМПАНІЇ
// ==========================================

function updateAllCompanies() {

    for (const controller of controllers) {

        try {

            controller.update();

        } catch (error) {

            console.error(
                `[CareerDay] Update error: ` +
                controller.company.name,
                error
            );
        }
    }
}


// ==========================================
// 12. ІНІЦІАЛІЗАЦІЯ WORKADVENTURE
// ==========================================

WA.onInit().then(async () => {

    console.log(
        "[CareerDay] Initializing system..."
    );


    // --------------------------------------
    // Визначаємо шляхи до файлів.
    // --------------------------------------

    const baseUrl = new URL(
        "./",
        WA.room.mapURL
    );

    companiesUrl = new URL(
        "scripts/companies.json",
        baseUrl
    ).href;

    panelUrl = new URL(
        "ui/company-busy.html",
        baseUrl
    ).href;


    console.log(
        "[CareerDay] Companies URL:",
        companiesUrl
    );

    console.log(
        "[CareerDay] Panel URL:",
        panelUrl
    );


    // --------------------------------------
    // Завантажуємо конфігурацію партнерів.
    // --------------------------------------

    await loadCompanies();


    // --------------------------------------
    // Вмикаємо відстеження інших гравців.
    // --------------------------------------

    await WA.players.configureTracking({

        players: true,

        movement: true

    });


    // --------------------------------------
    // Налаштовуємо всі компанії.
    // --------------------------------------

    for (const company of companies) {

        try {

            const controller =
                await setupCompany(company);

            if (controller) {

                controllers.push(controller);
            }

        } catch (error) {

            console.error(
                `[CareerDay] Setup error: ${company.name}`,
                error
            );
        }
    }


    // --------------------------------------
    // Автоматична перевірка зайнятості.
    // --------------------------------------

    setInterval(

        updateAllCompanies,

        CHECK_INTERVAL

    );


    // --------------------------------------
    // Перевірка відкриття та закриття плашки.
    // --------------------------------------

    setInterval(

        checkPanelStatus,

        PANEL_CHECK_INTERVAL

    );


    // Початкова перевірка.
    updateAllCompanies();


    console.log(
        "[CareerDay] System initialized successfully"
    );

    console.log(
        `[CareerDay] Active companies: ${controllers.length}`
    );

}).catch(error => {

    console.error(
        "[CareerDay] Initialization error:",
        error
    );

});

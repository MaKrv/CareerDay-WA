
/* global WA */

"use strict";

// ==========================================
// 1. ОТРИМАННЯ HTML-ЕЛЕМЕНТІВ
// ==========================================

const companyModal =
    document.getElementById("companyModal");

const messageSection =
    document.getElementById("messageSection");

const videoSection =
    document.getElementById("videoSection");

const watchVideoButton =
    document.getElementById("watchVideoButton");

const comeLaterButton =
    document.getElementById("comeLaterButton");

const closeModalButton =
    document.getElementById("closeModalButton");

const backButton =
    document.getElementById("backButton");

const returnToMapButton =
    document.getElementById("returnToMapButton");

const youtubePlayer =
    document.getElementById("youtubePlayer");

const mp4Player =
    document.getElementById("mp4Player");

const videoUnavailableMessage =
    document.getElementById("videoUnavailableMessage");

const videoErrorMessage =
    document.getElementById("videoErrorMessage");


// ==========================================
// 2. НАЛАШТУВАННЯ
// ==========================================

// Шлях до файлу з інформацією про компанії.
const COMPANIES_URL = "../scripts/companies.json";

// Підтримувані типи відео.
const SUPPORTED_VIDEO_TYPES = [
    "youtube",
    "mp4"
];

// Поточна компанія.
let currentCompany = null;

// Перевірка доступності API WorkAdventure.
let waReady = false;

// Захист від повторного закриття.
let isClosing = false;


// ==========================================
// 3. ОТРИМАННЯ ID КОМПАНІЇ
// ==========================================

function getCompanyId() {

    const params = new URLSearchParams(
        window.location.search
    );

    return params.get("company");
}


// ==========================================
// 4. ЗАВАНТАЖЕННЯ COMPANIES.JSON
// ==========================================

async function loadCompanyData() {

    const companyId = getCompanyId();

    if (!companyId) {
        throw new Error(
            "Company ID was not provided."
        );
    }

    const response = await fetch(COMPANIES_URL);

    if (!response.ok) {
        throw new Error(
            "Failed to load companies.json: " +
            response.status
        );
    }

    const companies = await response.json();

    if (!Array.isArray(companies)) {
        throw new Error(
            "Invalid companies.json structure."
        );
    }

    currentCompany = companies.find(
        company => company.id === companyId
    );

    if (!currentCompany) {
        throw new Error(
            `Company not found: ${companyId}`
        );
    }

    console.log(
        "[CareerDay] Company loaded:",
        currentCompany.id
    );

    return currentCompany;
}


// ==========================================
// 5. ПЕРЕВІРКА ДОСТУПНОСТІ ВІДЕО
// ==========================================

function isVideoAvailable() {

    if (!currentCompany) {
        return false;
    }

    const { videoType, videoUrl } = currentCompany;

    if (
        !SUPPORTED_VIDEO_TYPES.includes(videoType) ||
        typeof videoUrl !== "string" ||
        videoUrl.trim() === ""
    ) {
        return false;
    }

    try {

        const url = new URL(videoUrl);

        if (url.protocol !== "https:") {
            return false;
        }

        if (videoType === "youtube") {

            return (
                url.hostname === "www.youtube.com" ||
                url.hostname === "www.youtube-nocookie.com"
            ) &&
            /^\/embed\/[A-Za-z0-9_-]{11}$/.test(
                url.pathname
            );
        }

        return true;

    } catch {

        return false;

    }
}


// ==========================================
// 6. НАЛАШТУВАННЯ КНОПКИ ВІДЕО
// ==========================================

function updateVideoAvailability() {

    const available = isVideoAvailable();

    watchVideoButton.disabled = !available;

    videoUnavailableMessage.hidden = available;
}


// ==========================================
// 7. ЗУПИНКА ВІДТВОРЕННЯ ВІДЕО
// ==========================================

function stopVideo() {

    // Зупиняємо YouTube.
    youtubePlayer.removeAttribute("src");
    youtubePlayer.hidden = true;

    // Зупиняємо MP4.
    mp4Player.pause();
    mp4Player.removeAttribute("src");
    mp4Player.load();

    mp4Player.hidden = true;

    // Приховуємо попередню помилку.
    videoErrorMessage.hidden = true;
}


// ==========================================
// 8. ВІДКРИТТЯ ВІДЕОПРЕЗЕНТАЦІЇ
// ==========================================

function openVideo() {

    if (!isVideoAvailable()) {
        return;
    }

    stopVideo();

    // Приховуємо повідомлення.
    messageSection.hidden = true;

    // Показуємо секцію відео.
    videoSection.hidden = false;

    const videoType = currentCompany.videoType;
    const videoUrl = currentCompany.videoUrl;


    // --------------------------------------
    // YouTube
    // --------------------------------------

    if (videoType === "youtube") {

        youtubePlayer.src = videoUrl;

        youtubePlayer.hidden = false;

        console.log(
            "[CareerDay] YouTube player opened"
        );

    }


    // --------------------------------------
    // MP4
    // --------------------------------------

    else if (videoType === "mp4") {

        mp4Player.src = videoUrl;

        mp4Player.hidden = false;

        mp4Player.load();

        console.log(
            "[CareerDay] MP4 player opened"
        );

    }

    // Переносимо фокус на доступний елемент.
    backButton.focus();
}


// ==========================================
// 9. ПОВЕРНЕННЯ ДО ПОВІДОМЛЕННЯ
// ==========================================

function showMessage() {

    stopVideo();

    videoSection.hidden = true;

    messageSection.hidden = false;

    watchVideoButton.focus();
}


// ==========================================
// 10. ЗАКРИТТЯ ПЛАШКИ
// ==========================================

async function closePanel() {

    if (isClosing) {
        return;
    }

    isClosing = true;

    stopVideo();

    try {

        // Якщо сторінку відкрито у WorkAdventure.
        if (waReady) {

            // Закриття фіксованого UI-iframe.
            if (WA.iframeId != null) {

                const website =
                    await WA.ui.website.getById(
                        WA.iframeId
                    );

                if (website) {

                    await website.close();

                    return;
                }
            }

            // Запасний варіант для Modal API.
            WA.ui.modal.closeModal();

            return;
        }

        // Локальне тестування у браузері.
        companyModal.hidden = true;

        console.log(
            "[CareerDay] Panel closed locally"
        );

    } catch (error) {

        console.error(
            "[CareerDay] Failed to close panel:",
            error
        );

        isClosing = false;
    }
}


// ==========================================
// 11. ОБРОБКА ПОМИЛОК ВІДЕО
// ==========================================

mp4Player.addEventListener("error", () => {

    if (
        !videoSection.hidden &&
        !mp4Player.hidden
    ) {

        videoErrorMessage.hidden = false;

        console.error(
            "[CareerDay] MP4 loading error"
        );
    }
});


// ==========================================
// 12. ОБРОБКА НАТИСКАННЯ КНОПОК
// ==========================================

// Переглянути відео.
watchVideoButton.addEventListener(
    "click",
    openVideo
);

// Підійти пізніше.
comeLaterButton.addEventListener(
    "click",
    closePanel
);

// Хрестик.
closeModalButton.addEventListener(
    "click",
    closePanel
);

// Назад до повідомлення.
backButton.addEventListener(
    "click",
    showMessage
);

// Повернутися до мапи.
returnToMapButton.addEventListener(
    "click",
    closePanel
);


// Закриття клавішею Escape.
document.addEventListener("keydown", event => {

    if (event.key === "Escape") {

        closePanel();

    }
});


// ==========================================
// 13. ІНІЦІАЛІЗАЦІЯ WORKADVENTURE API
// ==========================================

async function initializeWorkAdventure() {

    // Якщо HTML відкритий окремо у браузері,
    // не очікуємо підключення до WorkAdventure.
    if (
        window.self === window.top ||
        typeof WA === "undefined"
    ) {

        console.log(
            "[CareerDay] Local preview mode"
        );

        return;
    }

    try {

        await WA.onInit();

        waReady = true;

        console.log(
            "[CareerDay] WorkAdventure API ready"
        );

    } catch (error) {

        console.error(
            "[CareerDay] WA initialization error:",
            error
        );
    }
}


// ==========================================
// 14. ІНІЦІАЛІЗАЦІЯ ПЛАШКИ
// ==========================================

async function initialize() {

    console.log(
        "[CareerDay] Initializing company panel..."
    );

    // За замовчуванням показуємо повідомлення.
    messageSection.hidden = false;

    videoSection.hidden = true;

    watchVideoButton.disabled = true;

    videoUnavailableMessage.hidden = true;

    videoErrorMessage.hidden = true;

    // Ініціалізуємо API незалежно від JSON.
    initializeWorkAdventure();

    try {

        await loadCompanyData();

        updateVideoAvailability();

        console.log(
            "[CareerDay] Company panel initialized"
        );

    } catch (error) {

        console.error(
            "[CareerDay] Initialization error:",
            error
        );

        watchVideoButton.disabled = true;

        videoUnavailableMessage.hidden = false;
    }
}


// Запуск програми.
initialize();

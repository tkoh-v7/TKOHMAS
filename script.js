
"use strict";

const PENALTY_GP = 250000;
const STORAGE_KEY = "tkoh-pvm-chaos-2026-v1";
const TOTAL_DAYS = 24;
const TAU = Math.PI * 2;

const $ = id => document.getElementById(id);

const canvas = $("wheel");
const ctx = canvas.getContext("2d");

let bosses = [];
let advent = [];
let spinning = false;
let ready = false;
let rotation = 0;

const freshState = () => ({
    day: 1,
    restriction: null,
    boss: null,
    remaining: [...bosses],
    history: []
});

let state;

function save() {
    try {
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(state)
        );
    } catch {
        $("error").textContent =
            "Unable to save progress. Browser storage is unavailable.";
    }
}

function validateState(s) {
    if (!s || !Number.isInteger(s.day)) return false;
    if (s.day < 1 || s.day > 25) return false;
    if (!Array.isArray(s.history)) return false;
    if (!Array.isArray(s.remaining)) return false;
    if (s.history.length !== s.day - 1) return false;

    const used = new Set();

    for (let i = 0; i < s.history.length; i++) {
        const entry = s.history[i];

        if (!entry || entry.day !== i + 1) return false;
        if (!bosses.includes(entry.boss)) return false;
        if (used.has(entry.boss)) return false;
        if (typeof entry.success !== "boolean") return false;

        if (
            entry.restriction !==
            advent[i].restriction
        ) return false;

        used.add(entry.boss);
    }

    if (s.day === 25) {
        if (
            s.boss !== null ||
            s.restriction !== null
        ) {
            return false;
        }
    } else if (
        s.restriction !== null &&
        s.restriction !== advent[s.day - 1].restriction
    ) {
        return false;
    }

    if (s.boss !== null) {
        if (!s.restriction) return false;
        if (!bosses.includes(s.boss)) return false;
        if (used.has(s.boss)) return false;

        used.add(s.boss);
    }

    const expected = bosses.filter(
        boss => !used.has(boss)
    );

    return (
        expected.length === s.remaining.length &&
        new Set(s.remaining).size === s.remaining.length &&
        expected.every(boss => s.remaining.includes(boss))
    );
}

function drawWheel(entries, angle = 0) {
    const size = canvas.width;
    const centre = size / 2;
    const radius = centre - 12;

    ctx.clearRect(0, 0, size, size);

    if (!entries.length) {
        ctx.fillStyle = "#d9b66b";
        ctx.font = "bold 30px Georgia";
        ctx.textAlign = "center";
        ctx.fillText("COMPLETE", centre, centre);

        return;
    }

    const slice = TAU / entries.length;

    entries.forEach((name, index) => {
        const start = angle + index * slice;
        const end = start + slice;

        ctx.beginPath();
        ctx.moveTo(centre, centre);
        ctx.arc(
            centre,
            centre,
            radius,
            start,
            end
        );
        ctx.closePath();

        ctx.fillStyle = index % 2
            ? "#326347"
            : "#782e32";

        ctx.fill();

        ctx.strokeStyle = "#d9b66b";
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.save();

        ctx.translate(centre, centre);
        ctx.rotate(start + slice / 2);

        ctx.fillStyle = "#f4ead5";

        ctx.font = entries.length > 16
            ? "bold 17px Arial"
            : "bold 22px Arial";

        ctx.textAlign = "right";
        ctx.textBaseline = "middle";

        ctx.fillText(
            name,
            radius - 18,
            0,
            radius - 90
        );

        ctx.restore();
    });

    ctx.beginPath();
    ctx.arc(centre, centre, 56, 0, TAU);

    ctx.fillStyle = "#d9b66b";
    ctx.fill();

    ctx.fillStyle = "#201c14";
    ctx.font = "bold 23px Georgia";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    ctx.fillText(
        "TKOH V7",
        centre,
        centre
    );
}

function renderCalendar() {
    $("calendar").replaceChildren();

    advent.forEach(entry => {
        const door = document.createElement("button");
        const number = document.createElement("span");
        const detail = document.createElement("small");

        const opened =
            entry.day < state.day ||
            (
                entry.day === state.day &&
                state.restriction !== null
            );

        door.className = "door";
        number.textContent = entry.day;

        detail.textContent = opened
            ? entry.restriction
            : "🎁";

        door.append(number, detail);

        if (opened) {
            door.classList.add("opened");
        }

        const available =
            entry.day === state.day &&
            !state.restriction &&
            !spinning;

        if (available) {
            door.classList.add("available");
        }

        door.disabled = !available;

        door.addEventListener("click", () => {
            if (
                spinning ||
                entry.day !== state.day ||
                state.restriction
            ) return;

            state.restriction = entry.restriction;

            save();
            render();
        });

        $("calendar").appendChild(door);
    });
}

function renderHistory() {
    $("history").replaceChildren();

    if (!state.history.length) {
        $("history").textContent =
            "Your Christmas chaos begins here.";

        return;
    }

    [...state.history].reverse().forEach(entry => {
        const row = document.createElement("div");
        const description = document.createElement("span");
        const result = document.createElement("strong");

        row.className = "history-row";

        description.textContent =
            `Day ${entry.day}: ${entry.boss} — ` +
            entry.restriction;

        result.textContent = entry.success
            ? "SUCCESS"
            : "FAILED";

        result.className = entry.success
            ? "won"
            : "lost";

        row.append(description, result);

        $("history").appendChild(row);
    });
}

function render() {
    const wins = state.history.filter(
        entry => entry.success
    ).length;

    const losses = state.history.length - wins;
    const complete = state.day > TOTAL_DAYS;

    $("day").textContent = complete
        ? "FINALE"
        : `${state.day} / 24`;

    $("wins").textContent = wins;
    $("losses").textContent = losses;

    $("jar").textContent =
        (losses * PENALTY_GP).toLocaleString("en-GB") +
        " GP";

    $("restriction").textContent = complete
        ? "The Christmas Gauntlet awaits"
        : state.restriction || "Open today's door";

    $("boss").textContent = state.boss ||
        (
            complete
                ? "Advent complete!"
                : "Awaiting spin..."
        );

    $("spin").disabled =
        complete ||
        spinning ||
        !state.restriction ||
        !!state.boss ||
        !state.remaining.length;

    $("win").disabled =
        spinning || !state.boss;

    $("lose").disabled =
        spinning || !state.boss;

    $("reset").disabled =
        !ready || spinning;

    renderCalendar();
    renderHistory();

    if (!spinning) {
        if (state.boss) {
            drawWheel([state.boss]);
        } else {
            drawWheel(state.remaining, rotation);
        }
    }
}

function randomIndex(length) {
    const buffer = new Uint32Array(1);
    const limit = 2 ** 32 - (2 ** 32 % length);

    do {
        crypto.getRandomValues(buffer);
    } while (buffer[0] >= limit);

    return buffer[0] % length;
}

function spinWheel() {
    if (
        !ready ||
        spinning ||
        state.boss ||
        !state.restriction ||
        !state.remaining.length
    ) return;

    const entries = [...state.remaining];
    const selected = randomIndex(entries.length);
    const winner = entries[selected];

    const slice = TAU / entries.length;

    const target =
        -Math.PI / 2 -
        (selected + 0.5) * slice;

    const startAngle = rotation;

    const difference =
        ((target - startAngle) % TAU + TAU) % TAU;

    const endAngle =
        startAngle + TAU * 6 + difference;

    spinning = true;

    state.boss = winner;

    state.remaining = state.remaining.filter(
        name => name !== winner
    );

    save();
    render();

    $("boss").textContent = "Spinning...";

    const duration = 5000;
    const started = performance.now();

    function animate(now) {
        const progress = Math.min(
            (now - started) / duration,
            1
        );

        const eased =
            1 - Math.pow(1 - progress, 4);

        rotation =
            startAngle +
            (endAngle - startAngle) * eased;

        drawWheel(entries, rotation);

        if (progress < 1) {
            requestAnimationFrame(animate);
        } else {
            spinning = false;
            rotation = 0;

            render();
            drawWheel(entries, endAngle);
        }
    }

    requestAnimationFrame(animate);
}

function recordResult(success) {
    if (
        !ready ||
        spinning ||
        !state.boss ||
        !state.restriction
    ) return;

    const message = success
        ? "Confirm successful challenge?"
        : `Confirm failure and add ${
            PENALTY_GP.toLocaleString("en-GB")
        } GP to the forfeit jar?`;

    if (!window.confirm(message)) return;

    state.history.push({
        day: state.day,
        boss: state.boss,
        restriction: state.restriction,
        success
    });

    state.day++;
    state.boss = null;
    state.restriction = null;

    rotation = 0;

    save();
    render();
}

async function loadJSON(path) {
    const response = await fetch(path, {
        cache: "no-cache"
    });

    if (!response.ok) {
        throw new Error(`Unable to load ${path}`);
    }

    return response.json();
}

async function initialise() {
    try {
        const [bossData, adventData] = await Promise.all([
            loadJSON("./bosses.json"),
            loadJSON("./advent.json")
        ]);

        if (
            !Array.isArray(bossData) ||
            bossData.length < TOTAL_DAYS ||
            !bossData.every(
                boss =>
                    typeof boss === "string" &&
                    boss.trim()
            ) ||
            new Set(bossData).size !== bossData.length
        ) {
            throw new Error(
                "bosses.json requires at least 24 unique bosses."
            );
        }

        if (
            !Array.isArray(adventData) ||
            adventData.length !== TOTAL_DAYS ||
            !adventData.every((entry, index) =>
                entry &&
                entry.day === index + 1 &&
                typeof entry.restriction === "string" &&
                entry.restriction.trim()
            )
        ) {
            throw new Error(
                "advent.json requires ordered days 1–24."
            );
        }

        bosses = bossData;
        advent = adventData;

        let stored = null;

        try {
            stored = localStorage.getItem(STORAGE_KEY);
        } catch {
            $("error").textContent =
                "Browser storage is unavailable. Progress will not persist.";
        }

        if (stored) {
            let parsed;

            try {
                parsed = JSON.parse(stored);
            } catch {
                parsed = null;
            }

            if (!validateState(parsed)) {
                throw new Error(
                    "Saved progress conflicts with the JSON files. " +
                    "Reset progress to continue."
                );
            }

            state = parsed;
        } else {
            state = freshState();
        }

        ready = true;

        render();

    } catch (error) {
        $("error").textContent = error.message;

        if (bosses.length && advent.length) {
            $("reset").disabled = false;
        }
    }
}

$("spin").addEventListener("click", spinWheel);

$("win").addEventListener("click", () => {
    recordResult(true);
});

$("lose").addEventListener("click", () => {
    recordResult(false);
});

$("reset").addEventListener("click", () => {
    if (spinning) return;

    if (
        window.confirm(
            "Delete all December challenge progress?"
        )
    ) {
        try {
            localStorage.removeItem(STORAGE_KEY);
            location.reload();
        } catch {
            $("error").textContent =
                "Unable to reset browser storage.";
        }
    }
});

initialise();

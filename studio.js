import { createRoom } from "./scene.js";

const body = document.body;
const stage = document.querySelector(".world-stage");
const canvas = document.querySelector("#world-canvas");
const stops = [...document.querySelectorAll(".world-stops .stop")];
const captions = [...document.querySelectorAll("[data-caption]")];
const nav = [...document.querySelectorAll("[data-nav]")];
const $ = (selector) => document.querySelector(selector);
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const narrow = matchMedia("(max-width: 820px)");

const projects = [
    ["goalwright", "Goalwright", "Turns a special-ed teacher's notes into a draft IEP, then flags anything that breaks federal or state rules. Student names are stripped on the teacher's machine first.",
        "Caught 300 of 300 planted errors in testing", "FastAPI · React · TypeScript · Gemini · SQLCipher · sqlite-vec", "https://goalwright.com/", "https://github.com/TheJegede/Goalwright", "about.html#case-goalwright"],
    ["agroadvisor", "AgroAdvisor AR", "Arkansas growers ask about crops or spray rules in English or Spanish, and every answer cites the Extension guide it came from.",
        "Peer-reviewed paper, 2026", "React 19 · FastAPI · Pinecone · Supabase · Groq · Gemini", "https://agroadvisor-eta.vercel.app/", "https://github.com/TheJegede/AgroAdvisorAR", "about.html#case-agroadvisor"],
    ["retention", "Student Retention AI", "Spots students who are drifting six to eight weeks before the formal warning letter, from how they use the course site.",
        "0.844 AUC on 32,000 students", "Python · XGBoost · SHAP · Streamlit · scikit-learn", "https://studentretentionsystem.streamlit.app/", "https://github.com/TheJegede/StudentRetentionSystem"],
    ["enrollment", "Enrollment Decline AI", "Forecasts college enrollment to 2035 and predicts who will enroll. Its bias audit caught first-gen applicants being under-rated, so I fixed the threshold.",
        "3.9% forecast error on held-out years", "Python · SARIMA · XGBoost · SHAP · ChromaDB · Groq", "https://enrollementdecline.streamlit.app/", "https://github.com/TheJegede/EnrollementDecline"],
    ["churn", "Customer Churn Prediction", "Ranks telecom customers by how likely they are to cancel and shows why for each one.",
        "Catches 81% of customers who leave", "XGBoost · Optuna · MLflow · Streamlit · Docker", "https://whychurn.streamlit.app/", "https://github.com/TheJegede/Customer_ChurnPred"],
].map(([key, title, summary, result, tech, site, source, caseStudy]) => ({ key, title, summary, result, tech, site, source, caseStudy }));
const projectByKey = Object.fromEntries(projects.map((project) => [project.key, project]));

// Oldest first, so the book ends on the current role.
const roles = [
    { title: "Data Analyst & Data Engineer", company: "Doctall Telemedicine", short: "Doctall", dates: "Sep 2021 – Dec 2023",
        notes: ["Cut clinical data retrieval time by 50%", "Helped reduce critical downtime by 37%", "Fine-tuned ClinicalBERT on about 20,000 notes"] },
    { title: "AI Engineer & Senior Data Analyst", company: "East Tennessee State University", short: "ETSU", dates: "Jan 2024 – Dec 2025",
        notes: ["Built a GenAI negotiation simulation", "Increased campaign ROI by 23%", "Reduced manual reporting hours by 40%"] },
    { title: "AI Systems Developer", company: "University System of New Hampshire", short: "USNH", dates: "Jun 2026 – present",
        notes: ["Built a Python app that writes 1,000+ personalized enrollment emails a week", "Shipped to production in under a month, eliminating $580,000 in vendor costs", "Staff approve every AI draft in Streamlit before it sends"] },
];

let room;
try {
    room = createRoom(canvas, roles);
    stage.dataset.renderer = "webgl";
} catch (error) {
    console.warn("WebGL is unavailable.", error);
    canvas.hidden = true;
    stage.dataset.renderer = "fallback";
    $(".world-status").textContent = "3D is unavailable on this device. The written portfolio is on the About page.";
}

const images = {};
for (const project of projects) {
    const picture = new Image();
    picture.addEventListener("load", () => { if (project.key === shownProject) { room?.setScreen(project.key, picture); queueFrame(); } });
    picture.src = `media/${project.key}.jpg`;
    images[project.key] = picture;
}

// shortcut: activity.json is a snapshot of TheJegede's public GitHub calendar; refresh it before deploying.
fetch("activity.json").then((response) => response.json()).then((activity) => {
    $(".activity-title").textContent = `${activity.total} contributions in the last year`;
    room?.setActivity(activity.days);
    queueFrame();
}).catch(() => {});

// Eye position, point of interest and vertical field of view for each scene.
const poses = {
    wide: {
        home: [1.45, 3.35, 4.2, -.2, 1.85, -1.8, 34],
        work: [.05, 2.1, .05, .0, 1.8, -2.2, 40],
        experience: [-1.3, 3.25, -.45, -1.35, 1.38, -1.0, 40],
        activity: [-.85, 2.7, 1.7, -1.3, .95, -.25, 40],
        about: [-1.95, 2.55, 1.0, -2.55, 2.2, -3.0, 40],
        contact: [1.15, 2.6, -.35, 1.1, 1.34, -1.0, 40],
    },
    narrow: {
        home: [1.05, 3.25, 4.6, .2, 1.75, -1.6, 50],
        work: [.2, 2.05, .2, .2, 1.3, -2.15, 56],
        experience: [-.86, 2.85, -.5, -.92, 1.38, -.82, 56],
        activity: [-1.0, 2.9, 1.6, -1.1, 1.0, .25, 56],
        about: [-1.75, 2.55, 1.6, -1.85, 2.05, -3.0, 56],
        contact: [1.42, 2.45, -.48, 1.42, 1.34, -.65, 56],
    },
};
const sceneOf = (stop) => projectByKey[stop.dataset.stop] ? "work" : stop.dataset.stop;

const stepList = $(".cap-steps");
const steps = projects.map((project, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "cap-step";
    button.setAttribute("aria-label", project.title);
    button.innerHTML = '<span aria-hidden="true"></span>';
    button.addEventListener("click", () => scrollToStop(stops.findIndex((stop) => stop.dataset.stop === projects[index].key)));
    stepList.append(button);
    return button;
});

let shownScene;
let shownProject;
let shownRole = -1;
let offsets = [];
let cameraScroll;
let requestedFrame = null;
let lastFrame = 0;
let folio = 0;
let drawer = 0;
let width = 0;
let height = 0;

const link = (label, href, primary) => `<a class="w-btn${primary ? " w-btn--primary" : ""}" href="${href}"${href.startsWith("http") ? ' target="_blank" rel="noopener"' : ""}>${label} <i class="ph ph-arrow-${href.startsWith("http") ? "up-right" : "right"}" aria-hidden="true"></i>${href.startsWith("http") ? '<span class="sr-only">(opens in a new tab)</span>' : ""}</a>`;

function showProject(key) {
    if (key === shownProject) return;
    shownProject = key;
    const project = projectByKey[key];
    $(".project-title").textContent = project.title;
    $(".project-body").textContent = project.summary;
    $(".project-result").textContent = project.result;
    $(".project-tech").textContent = project.tech;
    $(".project-actions").innerHTML = link("Visit site", project.site, true) + link("Source", project.source)
        + (project.caseStudy ? link("Case study", project.caseStudy) : "");
    steps.forEach((step, index) => step.toggleAttribute("aria-current", projects[index].key === key));
    room?.setScreen(key, images[key], !reduce.matches);
    if (!reduce.matches) {
        [".project-title", ".project-body", ".project-result", ".project-tech", ".project-actions"].forEach((selector, index) => {
            $(selector).animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }],
                { duration: 380, delay: 60 + index * 45, easing: "cubic-bezier(.2, 0, 0, 1)", fill: "backwards" });
        });
    }
}

function showRole(index) {
    if (index === shownRole) return;
    shownRole = index;
    const role = roles[index];
    $(".role-count").textContent = `Experience · ${index + 1} of ${roles.length}`;
    $(".role-title").textContent = role.title;
    $(".role-meta").textContent = `${role.short} · ${role.dates}`;
    $(".role-actions").hidden = index !== roles.length - 1;
}

let soundedStop = null;
function setScene(scene, stop) {
    if (stop !== soundedStop) { if (soundedStop) window.studioSound?.play("navigate"); soundedStop = stop; }
    if (projectByKey[stop.dataset.stop]) showProject(stop.dataset.stop);
    if (scene === "experience") showRole(Number(stop.dataset.role));
    if (scene === shownScene) return;
    shownScene = scene;
    body.dataset.scene = scene;
    for (const caption of captions) caption.hidden = caption.dataset.caption !== scene;
    for (const item of nav) item.toggleAttribute("aria-current", item.dataset.nav === scene);
    if (scene === "contact") room?.refreshPhone();
}

const clamp = (value) => Math.min(1, Math.max(0, value));
const smooth = (value) => value * value * (3 - 2 * value);

function render(time) {
    requestedFrame = null;
    const y = scrollY;
    const elapsed = Math.min(96, lastFrame ? time - lastFrame : 16.67);
    lastFrame = time;
    const still = reduce.matches;
    if (cameraScroll === undefined || still || Math.abs(y - cameraScroll) > 1.8 * height) cameraScroll = y;
    else {
        // Time-based damping absorbs wheel ticks without retaining motion after scrolling stops.
        cameraScroll += (y - cameraScroll) * (1 - Math.exp(-elapsed / 96));
        if (Math.abs(y - cameraScroll) < .65) cameraScroll = y;
    }

    const start = Math.max(0, offsets.findLastIndex((offset) => cameraScroll >= offset));
    const finish = Math.min(start + 1, stops.length - 1);
    const span = offsets[finish] - offsets[start];
    const progress = span > 0 ? clamp((cameraScroll - offsets[start]) / span) : 0;
    const current = progress > .5 ? finish : start;
    setScene(sceneOf(stops[current]), stops[current]);
    if (!room) return;

    const set = narrow.matches ? poses.narrow : poses.wide;
    const from = set[sceneOf(stops[start])];
    const to = set[sceneOf(stops[finish])];
    // Neighbouring stops in one scene share a pose; between scenes the camera eases over the middle 60% of the gap.
    const blend = still ? Math.round(progress) : smooth(clamp((progress - .2) / .6));
    const pose = from.map((value, i) => value + (to[i] - value) * blend);

    // The book's leaf turns between role stops.
    let page = Math.max(0, Number(stops[start].dataset.role ?? (sceneOf(stops[start]) === "activity" ? roles.length - 1 : 0)));
    if (stops[start].dataset.role && stops[finish].dataset.role && finish !== start) page += still ? Math.round(progress) : smooth(clamp((progress - .3) / .4));

    const folioTarget = Number(shownScene === "experience");
    const drawerTarget = Number(shownScene === "activity");
    const step = (value, target, open, close) => still ? target
        : value < target ? Math.min(target, value + elapsed / open) : Math.max(target, value - elapsed / close);
    folio = step(folio, folioTarget, 1150, 660);
    drawer = step(drawer, drawerTarget, 900, 600);

    const density = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(2100000 / (width * height)));
    room.draw(pose, folio, page, density, width, height, drawer);
    if (cameraScroll !== y || folio !== folioTarget || drawer !== drawerTarget) queueFrame();
    else lastFrame = 0;
}

function queueFrame() {
    if (requestedFrame === null) requestedFrame = requestAnimationFrame(render);
}

function measure() {
    width = stage.clientWidth;
    height = stage.clientHeight;
    offsets = stops.map((stop) => stop.getBoundingClientRect().top + scrollY);
    queueFrame();
}

function scrollToStop(index) {
    if (index < 0) return;
    scrollTo({ top: offsets[index], behavior: reduce.matches ? "auto" : "smooth" });
}

// The hidden chat bubble toggles, so only press it when the panel is closed.
const openChat = () => {
    if (!document.querySelector("#chat-panel")?.classList.contains("chat-panel--open")) document.querySelector("#chat-bubble")?.click();
};
document.querySelector(".ask-ai").addEventListener("click", openChat);
// The phone on the desk is a shortcut to the chat; the "Ask my AI" button stays the keyboard route.
const onPhone = (event) => {
    if (!room) return false;
    const box = canvas.getBoundingClientRect();
    return room.isPhoneAt((event.clientX - box.left) / box.width * 2 - 1, -((event.clientY - box.top) / box.height) * 2 + 1);
};
canvas.addEventListener("click", (event) => { if (onPhone(event)) openChat(); });
canvas.addEventListener("pointermove", (event) => { canvas.style.cursor = onPhone(event) ? "pointer" : ""; });
new ResizeObserver(measure).observe(document.body);
addEventListener("resize", measure, { passive: true });
addEventListener("scroll", queueFrame, { passive: true });
document.addEventListener("visibilitychange", () => { if (!document.hidden) queueFrame(); });
canvas.addEventListener("studio-asset", queueFrame);
reduce.addEventListener("change", queueFrame);
// Page keys step between stops instead of scrolling a fixed distance.
addEventListener("keydown", (event) => {
    const forward = event.key === "PageDown" || event.key === " " && !event.shiftKey;
    const back = event.key === "PageUp" || event.key === " " && event.shiftKey;
    if (!forward && !back || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.target.closest("input, textarea, select, button, [contenteditable]")) return;
    const y = scrollY;
    const index = forward ? offsets.findIndex((offset) => offset > y + 4) : offsets.findLastIndex((offset) => offset < y - 4);
    if (index < 0) return;
    event.preventDefault();
    scrollToStop(index);
});
showProject(projects[0].key);
measure();

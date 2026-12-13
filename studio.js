import { readProfile } from "./profile.js";
import { createRoom } from "./scene.js";

const body = document.body;
const stage = document.querySelector(".world-stage");
const canvas = document.querySelector("#world-canvas");

const captions = [...document.querySelectorAll("[data-caption]")];
const nav = [...document.querySelectorAll("[data-nav]")];
const $ = (selector) => document.querySelector(selector);
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const narrow = matchMedia("(max-width: 820px)");

// Keep normal HTML links if the written portfolio can't load.
readProfile().then(startDesk).catch(error => console.warn("Desk unavailable", error));

function startDesk({ projects, roles }) {
    const projectByKey = Object.fromEntries(projects.map(project => [project.key, project]));
    function addStop(key, index, type) {
        const stop = document.createElement("div");
        stop.className = `stop stop--${type}`;
        stop.dataset.stop = key;
        if (type === "role") stop.dataset.role = index;
        stop.id = type === "role" ? (index ? roles[index].id : "experience") : (index ? key : "work");
        $("#activity").before(stop);
    }
    projects.forEach((project, i) => { addStop(project.key, i, "project"); });
    roles.forEach((_, i) => { addStop("experience", i, "role"); });
    const stops = [...document.querySelectorAll(".stop")];

    let room;
    try {
        room = createRoom(canvas, roles);
        stage.dataset.renderer = "webgl";
    } catch (error) {
        console.warn("WebGL is unavailable.", error);
        canvas.hidden = true;
        stage.dataset.renderer = "fallback";
        $(".world-status").innerHTML = '<a href="about.html">3D unavailable. Open the written portfolio.</a>';
    }

    const images = {};
    for (const project of projects) {
        const picture = new Image();
        picture.addEventListener("load", () => { if (project.key === shownProject) paintProject(false); });
        picture.src = `media/${project.key}.jpg`;
        images[project.key] = picture;
    }

    // Use the snapshot’s actual range, even after a later deployment.
    fetch("activity.json").then((response) => response.json()).then((activity) => {
        const total = activity.days.reduce((sum, count) => sum + count, 0);
        const start = Date.parse(activity.from);
        const date = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });
        $(".activity-title").textContent = `${total} contributions`;
        $(".range").textContent = `${date.formatRange(start, start + (activity.days.length - 1) * 86400000)}.`;
        room?.setActivity(activity.days);
        queueFrame();
    }).catch(() => { $(".activity-title").textContent = "See my latest work on GitHub"; });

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
            work: [.2, 2.05, .69, .2, 1.32, -2.15, 56],
            experience: [-.86, 2.85, -.5, -.92, 1.38, -.82, 56],
            activity: [-1.0, 2.9, 1.6, -1.1, 1.0, .25, 56],
            about: [-1.75, 2.55, 1.6, -1.85, 2.05, -3.0, 56],
            contact: [1.42, 2.45, -.48, 1.42, 1.34, -.65, 56],
        },
    };
    const sceneOf = (stop) => projectByKey[stop.dataset.stop] ? "work" : stop.dataset.stop;

    const stepList = $(".cap-steps");
    const steps = projects.map(project => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "cap-step";
        button.textContent = project.title;
        button.addEventListener("click", () => scrollToStop(stops.findIndex((stop) => stop.dataset.stop === project.key)));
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

    let sampleIndex = -1;

    function paintProject(animate) {
        const project = projectByKey[shownProject];
        const frame = project.sample[sampleIndex];
        $(".project-body").textContent = frame?.body ?? project.summary;
        $(".project-result").textContent = frame
            ? `Sample · ${frame.title} · ${sampleIndex + 1} of ${project.sample.length}` : project.result;
        $(".sample").textContent = sampleIndex < 0 ? "Try example" : frame === project.sample.at(-1) ? "Finish" : "Next step";
        room?.setScreen(project, images[shownProject], animate && !reduce.matches, frame);
        queueFrame();
    }

    $(".sample").onclick = () => {
        sampleIndex++;
        if (sampleIndex >= projectByKey[shownProject].sample.length) sampleIndex = -1;
        window.studioSound?.play("tick");
        paintProject(true);
    };

    function showProject(key) {
        if (key === shownProject) return;
        shownProject = key;
        sampleIndex = -1;
        const project = projectByKey[key];
        $(".project-title").textContent = project.title;
        $(".study").href = project.caseStudy;
        $(".visit").href = project.site;
        steps.forEach((step, i) => { step.setAttribute("aria-pressed", String(projects[i].key === key)); });
        paintProject(true);
        if (!reduce.matches) $(".project-title").animate(
            [{ opacity: .3, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }],
            { duration: 350, easing: "ease-out" });
    }

    function showRole(index) {
        if (index === shownRole) return;
        shownRole = index;
        const role = roles[index];
        $(".role-count").textContent = `Experience · ${index + 1} of ${roles.length}`;
        $(".role-title").textContent = role.title;
        $(".role-meta").textContent = `${role.company} · ${role.dates}`;
        $(".role-link").href = `about.html#${role.id}`;
    }

    let activeStop;
    let focusTarget;
    function setScene(scene, stop) {
        if (stop !== activeStop) {
            if (activeStop) {
                window.studioSound?.play("navigate");
                // Restore the exact project or notebook page when returning from its details.
                const hash = `#${stop.id}`;
                if (location.hash !== hash) history.replaceState(null, "", hash);
            }
            activeStop = stop;
        }
        if (projectByKey[stop.dataset.stop]) showProject(stop.dataset.stop);
        if (scene === "experience") showRole(Number(stop.dataset.role));
        if (scene !== shownScene) {
            shownScene = scene;
            body.dataset.scene = scene;
            for (const caption of captions) caption.hidden = caption.dataset.caption !== scene;
            for (const item of nav) item.setAttribute("aria-current", item.dataset.nav === scene ? "location" : "false");
            if (scene === "contact") room?.refreshPhone();
        }
        if (focusTarget === stop.id) {
            const caption = $(`[data-caption="${scene}"]`);
            caption.tabIndex = -1;
            caption.focus({ preventScroll: true });
            focusTarget = null;
        }
    }

    const clamp = (value) => Math.min(1, Math.max(0, value));
    const smooth = (value) => value * value * (3 - 2 * value);

    function render(time) {
        requestedFrame = null;
        const y = scrollY;
        const elapsed = Math.min(96, lastFrame ? time - lastFrame : 16.67);
        lastFrame = time;
        const still = reduce.matches || !room;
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

    // The phone on the desk is a shortcut to the chat; the "Ask my AI" button stays the keyboard route.
    const onPhone = (event) => {
        if (!room) return false;
        const box = canvas.getBoundingClientRect();
        return room.isPhoneAt((event.clientX - box.left) / box.width * 2 - 1, -((event.clientY - box.top) / box.height) * 2 + 1);
    };
    canvas.addEventListener("click", (event) => { if (onPhone(event)) $(".ask-ai").click(); });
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
        if (event.target.closest("dialog, input, textarea, select, [contenteditable]") || (event.key === " " && event.target.closest("button"))) return;
        const y = scrollY;
        const index = forward ? offsets.findIndex((offset) => offset > y + 4) : offsets.findLastIndex((offset) => offset < y - 4);
        if (index < 0) return;
        event.preventDefault();
        scrollToStop(index);
    });
    for (const item of nav) item.href = `#${item.dataset.nav}`;
    $(".cap-actions a[href='about.html#work']").href = "#work";
    // The scroll stops sit after the controls. Move keyboard focus to the visible section.
    for (const link of document.querySelectorAll('a[href^="#"]')) {
        link.addEventListener('click', event => {
            focusTarget = event.detail === 0 ? link.hash.slice(1) : null;
            queueFrame();
        });
    }
    body.classList.add("ready");
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
    showProject(projects[0].key);
    measure();
}

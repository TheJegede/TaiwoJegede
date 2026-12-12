// Interface sounds for the desk and the About page, synthesized live with Web Audio (no files).
// Recipes and engine ported from beUI's sound kit (MIT, github.com/starc007/ui-components, lib/sounds).
// On by default, quiet; the header speaker button mutes and the choice is remembered.
(() => {
    const STORE = "studio-sound-muted";
    const VOLUME = 0.55;          // "quiet": beUI's master gain times this
    const MASTER_GAIN = 0.16, SILENT = 0.0001, SETTLE = 0.015, ROOM_GAIN = 6;
    const MATERIALS = {
        wood: { partials: [[1, 1], [2.76, 0.3], [5.4, 0.08]], damping: 1.3 },
        plastic: { partials: [[1, 1], [2.43, 0.4], [4.86, 0.14]], damping: 0.9 },
        glass: { partials: [[1, 1], [2.32, 0.42], [4.25, 0.2], [6.63, 0.08]], damping: 0.55 },
        metal: { partials: [[1, 1], [2.76, 0.5], [5.4, 0.26], [8.93, 0.1]], damping: 0.4 },
        mallet: { partials: [[1, 1], [3.99, 0.2], [9.14, 0.05]], damping: 0.8 },
    };
    const RECIPES = {
        navigate: { vary: 0.03, room: 0.15, build: (v) => {
            v.noise({ freq: 1000, to: 3600, q: 0.7, attack: 0.025, decay: 0.06, gain: 0.55 });
            v.noise({ freq: 5500, q: 1, attack: 0.02, decay: 0.04, gain: 0.04 });
            v.click({ freq: 2400, q: 1.2, at: 0.055, decay: 0.004, gain: 0.08 });
        } },
        open: { room: 0.2, build: (v) => {
            v.noise({ freq: 600, to: 2600, q: 1.2, attack: 0.035, decay: 0.11, gain: 0.75 });
            v.noise({ freq: 4500, to: 6000, q: 1, attack: 0.03, decay: 0.07, gain: 0.05 });
            v.strike({ freq: 1320, material: "glass", at: 0.05, decay: 0.07, gain: 0.12 });
        } },
        close: { room: 0.18, build: (v) => {
            v.noise({ freq: 2600, to: 700, q: 1.2, attack: 0.012, decay: 0.09, gain: 0.7 });
            v.click({ freq: 1400, q: 1.2, at: 0.05, decay: 0.006, gain: 0.2 });
            v.strike({ freq: 260, material: "wood", bend: 1.2, at: 0.05, decay: 0.045, gain: 0.3 });
        } },
        send: { room: 0.15, build: (v) => {
            v.noise({ freq: 800, to: 2800, q: 1, decay: 0.12, gain: 0.5 });
            v.tone({ freq: 440, to: 1200, attack: 0.01, decay: 0.1, gain: 0.35 });
            v.click({ freq: 3800, q: 1.5, at: 0.09, decay: 0.004, gain: 0.25 });
        } },
        receive: { room: 0.22, build: (v) => {
            v.click({ freq: 4000, q: 1.2, decay: 0.003, gain: 0.18 });
            v.strike({ freq: 1318.5, material: "mallet", decay: 0.18, gain: 0.45 });
            v.click({ freq: 3500, q: 1.2, at: 0.065, decay: 0.003, gain: 0.18 });
            v.strike({ freq: 880, material: "mallet", at: 0.065, decay: 0.24, gain: 0.5 });
        } },
        tick: { vary: 0.02, room: 0, build: (v) => {
            v.click({ freq: 5000, q: 3, decay: 0.0025, gain: 0.4 });
            v.strike({ freq: 3400, material: "metal", decay: 0.01, gain: 0.32 });
        } },
        toggleOn: { room: 0.1, build: (v) => {
            v.click({ freq: 2000, q: 1.5, decay: 0.004, gain: 0.22 });
            v.click({ freq: 3800, q: 2, at: 0.024, decay: 0.005, gain: 0.5 });
            v.strike({ freq: 980, material: "plastic", bend: 1.05, at: 0.024, decay: 0.045, gain: 0.5 });
            v.strike({ freq: 190, material: "wood", bend: 1.3, at: 0.024, decay: 0.03, gain: 0.35 });
        } },
    };

    let ctx = null, noiseBuf = null, room = null;
    let muted = localStorage.getItem(STORE) === "1";

    function context() {
        if (!ctx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return null;
            ctx = new AC();
            noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
            const data = noiseBuf.getChannelData(0);
            for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
            room = ctx.createConvolver();
            room.buffer = roomBuffer(ctx);
            room.connect(ctx.destination);
        }
        if (ctx.state === "suspended") ctx.resume();
        return ctx;
    }

    // A small soft room: early reflections, then a 0.3 s tail that darkens as it fades.
    function roomBuffer(c) {
        const rate = c.sampleRate, length = Math.ceil(0.3 * rate), buffer = c.createBuffer(2, length, rate);
        for (let ch = 0; ch < 2; ch++) {
            const data = buffer.getChannelData(ch);
            let smooth = 0;
            for (let i = Math.floor(0.004 * rate); i < length; i++) {
                const t = i / rate;
                smooth += (0.7 * Math.exp(-t / 0.08) + 0.08) * (Math.random() * 2 - 1 - smooth);
                data[i] = smooth * Math.exp(-t / 0.043);
            }
            for (let r = 0; r < 8; r++) data[Math.floor((0.005 + Math.random() * 0.022) * rate)] += (Math.random() < 0.5 ? -1 : 1) * (0.5 - r * 0.05);
        }
        return buffer;
    }

    function envelope(param, start, attack, decay, peak) {
        param.setValueAtTime(0, start);
        param.linearRampToValueAtTime(Math.max(peak, SILENT), start + attack);
        param.exponentialRampToValueAtTime(SILENT, start + attack + decay);
    }

    function voice(c, output, when, pitch) {
        const ceiling = Math.min(12000, c.sampleRate * 0.45);
        const tone = ({ type = "sine", freq, to, glide, bend, at = 0, attack = 0.002, decay, gain }) => {
            const start = when + at, osc = c.createOscillator(), amp = c.createGain(), base = freq * pitch;
            osc.type = type;
            osc.frequency.setValueAtTime(base * (bend ?? 1), start);
            if (bend !== undefined) osc.frequency.exponentialRampToValueAtTime(base, start + SETTLE);
            if (to !== undefined) osc.frequency.exponentialRampToValueAtTime(to * pitch, start + Math.max(glide ?? attack + decay, SETTLE));
            envelope(amp.gain, start, attack, decay, gain);
            osc.connect(amp).connect(output);
            osc.start(start); osc.stop(start + attack + decay + 0.02);
        };
        const noise = ({ filter = "bandpass", freq, to, q = 1, at = 0, attack = 0.002, decay, gain }) => {
            const start = when + at, src = c.createBufferSource(), shape = c.createBiquadFilter(), amp = c.createGain();
            src.buffer = noiseBuf; shape.type = filter; shape.Q.value = q;
            shape.frequency.setValueAtTime(freq * pitch, start);
            if (to !== undefined) shape.frequency.exponentialRampToValueAtTime(to * pitch, start + attack + decay);
            envelope(amp.gain, start, attack, decay, gain);
            src.connect(shape).connect(amp).connect(output);
            src.start(start, Math.random() * 0.5); src.stop(start + attack + decay + 0.02);
        };
        return {
            tone, noise,
            click: ({ freq, q = 2, at = 0, decay = 0.005, gain }) => noise({ freq: freq * (0.94 + Math.random() * 0.12), q, at, attack: 0.0005, decay, gain }),
            strike: ({ freq, material = "plastic", bend = 1.01, at = 0, decay, gain }) => {
                const { partials, damping } = MATERIALS[material];
                for (const [ratio, level] of partials) {
                    if (freq * ratio * pitch * bend > ceiling) continue;
                    tone({ freq: freq * ratio * (1 + (Math.random() * 2 - 1) * 0.003), bend, at, attack: 0.001, decay: decay / ratio ** damping, gain: gain * level });
                }
            },
        };
    }

    function play(name, force = false) {
        const recipe = RECIPES[name];
        if (!recipe || (muted && !force)) return;
        if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return; // browsers only allow sound after a first click
        const c = context();
        if (!c) return;
        const output = c.createGain();
        output.gain.value = MASTER_GAIN * VOLUME;
        output.connect(c.destination);
        const roomMix = recipe.room ?? 0.12;
        if (roomMix > 0) { const send = c.createGain(); send.gain.value = roomMix * ROOM_GAIN; output.connect(send).connect(room); }
        const vary = recipe.vary ?? 0;
        recipe.build(voice(c, output, c.currentTime + 0.005, 1 + (Math.random() * 2 - 1) * vary));
    }

    function setMuted(value) {
        muted = value;
        localStorage.setItem(STORE, value ? "1" : "0");
        for (const button of document.querySelectorAll(".sound-toggle")) {
            button.setAttribute("aria-pressed", String(value));
            button.setAttribute("aria-label", value ? "Turn sounds on" : "Mute sounds");
            button.querySelector("i").className = `ph ph-speaker-${value ? "slash" : "high"}`;
        }
    }

    window.studioSound = { play, setMuted, get muted() { return muted; } };

    document.addEventListener("DOMContentLoaded", () => {
        setMuted(muted);
        for (const button of document.querySelectorAll(".sound-toggle")) {
            button.addEventListener("click", () => { setMuted(!muted); if (!muted) play("toggleOn"); });
        }

        // Leaving for the other page: the crossfade gives the sound time to play.
        document.addEventListener("click", (event) => {
            const link = event.target.closest("a[href]");
            if (link && /(^|\/)(about|index)\.html(#.*)?$/.test(link.getAttribute("href"))) play("navigate");
        });

        // Chat: watch the shared widget instead of editing the live site's chatbot.js.
        const panel = document.getElementById("chat-panel");
        let openedAt = 0;
        if (panel) new MutationObserver(() => {
            const open = panel.classList.contains("chat-panel--open");
            if (open === panel._wasOpen) return;
            panel._wasOpen = open;
            if (open) openedAt = performance.now();
            play(open ? "open" : "close");
        }).observe(panel, { attributes: true, attributeFilter: ["class"] });
        const messages = document.getElementById("chat-messages");
        if (messages) new MutationObserver((records) => {
            for (const record of records) for (const node of record.addedNodes) {
                if (!node.classList?.contains("chat-msg")) continue;
                if (node.classList.contains("chat-msg--user")) play("send");
                else if (!node.classList.contains("chat-msg--typing") && panel?._wasOpen && performance.now() - openedAt > 400) play("receive"); // not the greeting that arrives with the panel
            }
        }).observe(messages, { childList: true });

        // Workflow players: a tick each time a step becomes the current one.
        for (const step of document.querySelectorAll(".motion-preview [data-step]")) {
            new MutationObserver(() => { if (step.getAttribute("aria-pressed") === "true") play("tick"); })
                .observe(step, { attributes: true, attributeFilter: ["aria-pressed"] });
        }
    });
})();

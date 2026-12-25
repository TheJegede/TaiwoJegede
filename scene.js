import * as T from "./vendor/three-r160.js";

const wood = (x, y, random) => {
    const drift = Math.sin(x * .016 + Math.sin(y * .029)) * 3.7 + Math.sin(x * .045) * 1.2;
    const streak = Math.sin(y * .27 + drift) * 5.5 + Math.sin(y * 1.92 + drift * .73) * 2.3;
    const grain = streak + Math.sin(y * .064 + x * .009) * 7 + random * 8;
    return [107 + grain, 73 + grain * .73, 51 + grain * .52];
};

function surface(width, height, pixels) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    const data = context.createImageData(width, height);
    let seed = 557;
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            const color = pixels(x, y, seed / 4294967296 - .5);
            const i = (y * width + x) * 4;
            data.data[i] = color[0];
            data.data[i + 1] = color[1];
            data.data[i + 2] = color[2];
            data.data[i + 3] = 255;
        }
    }
    context.putImageData(data, 0, 0);
    return canvas;
}

function paintedCanvas(width, height, paint) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    paint(canvas.getContext("2d"), width, height);
    return canvas;
}

function texture(canvas) {
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    return map;
}

function roundedBox(width, height, depth, bevel = .035) {
    const x = width / 2 - bevel;
    const y = height / 2 - bevel;
    const shape = new T.Shape();
    shape.moveTo(-x, -y);
    shape.lineTo(x, -y);
    shape.lineTo(x, y);
    shape.lineTo(-x, y);
    shape.closePath();
    const geometry = new T.ExtrudeGeometry(shape, {
        depth: depth - bevel * 2, bevelEnabled: true,
        bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, steps: 1,
    });
    geometry.translate(0, 0, -depth / 2 + bevel);
    return geometry;
}

// A rounded-corner rectangle extruded along z (centred on z). Lay it flat with rotateX(-PI / 2).
function roundedPanel(width, height, radius, depth, bevel = 0) {
    const [x, y, w, h, r] = [-width / 2 + bevel, -height / 2 + bevel, width - 2 * bevel, height - 2 * bevel, radius];
    const shape = new T.Shape();
    shape.moveTo(x + r, y); shape.lineTo(x + w - r, y); shape.quadraticCurveTo(x + w, y, x + w, y + r);
    shape.lineTo(x + w, y + h - r); shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    shape.lineTo(x + r, y + h); shape.quadraticCurveTo(x, y + h, x, y + h - r);
    shape.lineTo(x, y + r); shape.quadraticCurveTo(x, y, x + r, y);
    const geometry = new T.ExtrudeGeometry(shape, {
        depth: depth - 2 * bevel, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 10,
    });
    geometry.translate(0, 0, -depth / 2 + bevel);
    return geometry;
}

function wrap(context, text, x, y, width, step) {
    let line = "";
    for (const word of text.split(" ")) {
        if (line && context.measureText(line + word).width > width) {
            context.fillText(line.trim(), x, y);
            y += step;
            line = "";
        }
        line += `${word} `;
    }
    if (line) context.fillText(line.trim(), x, y);
    return y;
}

export function createRoom(canvas, roles) {
    const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    const scene = new T.Scene();
    scene.background = new T.Color("#161b21");
    scene.fog = new T.FogExp2("#191e25", .016);

    // A small lit room baked into an environment map gives metal, glass and varnish believable reflections.
    const pmrem = new T.PMREMGenerator(renderer);
    const studio = new T.Scene();
    const glow = (color, strength, geometry, x, y, z, ry = 0) => {
        const light = new T.Mesh(geometry, new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(strength), side: T.DoubleSide }));
        light.position.set(x, y, z);
        light.rotation.y = ry;
        studio.add(light);
    };
    studio.add(new T.Mesh(new T.BoxGeometry(14, 7, 12), new T.MeshBasicMaterial({ color: "#262c35", side: T.BackSide })));
    glow("#a9b8cf", 1.5, new T.PlaneGeometry(5, 3.2), 2, 3, 5.9);
    glow("#ffc98c", 9, new T.SphereGeometry(.35, 16, 8), -2, 2.6, -2);
    glow("#59616d", 1.3, new T.PlaneGeometry(9, 6), 0, 3.4, 0);
    glow("#2a221c", 1, new T.PlaneGeometry(12, 10), 0, -1.2, 0);
    studio.children.at(-2).rotation.x = Math.PI / 2;
    studio.children.at(-1).rotation.x = -Math.PI / 2;
    scene.environment = pmrem.fromScene(studio, .03).texture;
    pmrem.dispose();
    const camera = new T.PerspectiveCamera(41, 1, .055, 45);
    let dirty = true;
    const shared = {};
    const standard = (color, roughness = .68, metalness = 0) => new T.MeshStandardMaterial({ color, roughness, metalness });
    const matte = standard("#1d2024", .74, .2);
    const walnut = new T.MeshStandardMaterial({ map: texture(surface(512, 256, wood)), roughness: .62 });
    const deskTop = new T.MeshPhysicalMaterial({ color: "#a3a6aa", roughness: .5, clearcoat: .22, clearcoatRoughness: .42, envMapIntensity: .3 });
    const laminate = standard("#25282c", .58, .1);
    const blackMetal = standard("#151618", .42, .55);
    const steel = standard("#2a2e33", .5, .55);
    const paper = standard("#e6e0cf", .9);
    const plasterTexture = texture(surface(256, 256, (x, y, noise) => {
        const stoneNoise = noise * 5 + Math.sin(x * .047 + y * .06) * Math.sin(y * .084) * 1.6;
        return [112 + stoneNoise, 119 + stoneNoise, 134 + stoneNoise];
    }));
    plasterTexture.wrapS = plasterTexture.wrapT = T.RepeatWrapping;
    plasterTexture.repeat.set(4, 2);
    const wall = new T.MeshStandardMaterial({ map: plasterTexture, roughness: .96 });

    function mesh(geometry, material, x, y, z, parent = scene, castShadow = true) {
        const object = new T.Mesh(geometry, material);
        object.position.set(x, y, z);
        object.castShadow = castShadow;
        object.receiveShadow = true;
        parent.add(object);
        return object;
    }

    function box(material, x, y, z, w, h, d, parent = scene, bevel = 0) {
        const cacheKey = [w, h, d, bevel].join("/");
        shared[cacheKey] ??= bevel ? roundedBox(w, h, d, bevel) : new T.BoxGeometry(w, h, d);
        return mesh(shared[cacheKey], material, x, y, z, parent);
    }

    function cylinder(material, x, y, z, top, base, height, parent = scene, facets = 32, open = false) {
        return mesh(new T.CylinderGeometry(top, base, height, facets, 1, open), material, x, y, z, parent);
    }

    function rod(material, from, to, radius, sides = 16) {
        const a = new T.Vector3(...from);
        const b = new T.Vector3(...to);
        const line = b.clone().sub(a);
        const mid = a.clone().lerp(b, .5);
        const pipe = cylinder(material, mid.x, mid.y, mid.z, radius, radius, line.length(), scene, sides);
        pipe.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), line.normalize());
        return pipe;
    }

    function plane(canvas, w, h, x, y, z, parent = scene, lit = false) {
        const map = texture(canvas);
        const material = lit ? new T.MeshStandardMaterial({ map, roughness: .84 }) : new T.MeshBasicMaterial({ map, toneMapped: false });
        return mesh(new T.PlaneGeometry(w, h), material, x, y, z, parent, false);
    }

    // Poly Haven scans (CC0) in models/: colour, OpenGL normal and roughness maps, swapped in as they load.
    const scanLoader = new T.TextureLoader();
    function scanned(material, name, repeatX = 1, repeatY = 1, onColor) {
        for (const [slot, suffix] of [["map", "diff"], ["normalMap", "nor_gl"], ["roughnessMap", "rough"]]) {
            scanLoader.load(`models/${name}_${suffix}_1k.jpg`, (map) => {
                if (slot === "map") { map.colorSpace = T.SRGBColorSpace; material.color.set("#ffffff"); }
                if (slot === "roughnessMap") material.roughness = 1;
                map.wrapS = map.wrapT = T.RepeatWrapping;
                map.repeat.set(repeatX, repeatY);
                map.anisotropy = 4;
                material[slot] = map;
                material.needsUpdate = true;
                if (slot === "map") onColor?.();
                dirty = true;
                canvas.dispatchEvent(new Event("studio-asset"));
            });
        }
        return material;
    }

    const fill = new T.HemisphereLight("#b8c4d6", "#2c2824", .2);
    scene.add(fill);
    const key = new T.DirectionalLight("#cbd7ea", .22);
    key.position.set(-3.1, 7.1, 4.5);
    key.target.position.set(.2, 1, -1.8);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: .1, far: 20 });
    key.shadow.bias = -.0004;
    key.shadow.normalBias = .014;
    key.shadow.radius = 3;
    scene.add(key, key.target);
    const sky = new T.PointLight("#9fb4d6", 3.5, 12, 2);
    sky.position.set(2.4, 3.3, 2.4);
    scene.add(sky);

    box(wall, 0, 4, -3.2, 18, 8, .25, scene);
    box(wall, 6.9, 2.8, -1.9, .24, 5.6, 6.75, scene);
    box(matte, 0, .12, -3.03, 15, .22, .12);
    box(standard("#21170f"), 0, -.12, 0, 19, .22, 13);
    // Plank floor: the Wood Floor scan tiled at its real size (1.7 m square).
    box(scanned(new T.MeshStandardMaterial({ color: "#6b4630", roughness: .83 }), "wood_floor", 18 / 1.7, 12.5 / 1.7), 0, -.006, 0, 18, .025, 12.5);
    // Cork board with prints of the real work, repainted as the screenshots load.
    const cork = surface(840, 536, (_x, _y, n) => {
        const fleck = n > .44 ? -26 : n < -.46 ? 18 : 0;
        return [139 + n * 22 + fleck, 104 + n * 18 + fleck, 70 + n * 14 + fleck];
    });
    const corkboard = paintedCanvas(840, 536, () => {});
    const photo = new Image();
    function paintBoard() {
        const c = corkboard.getContext("2d");
        c.drawImage(cork, 0, 0);
        const pinned = (x, y, w, h, angle, paint, pin = "#9b2f2a") => {
            c.save(); c.translate(x, y); c.rotate(angle);
            c.shadowColor = "rgba(20,12,6,.5)"; c.shadowBlur = 16; c.shadowOffsetY = 6;
            c.fillStyle = "#f4f1ea"; c.fillRect(0, 0, w, h);
            c.shadowColor = "transparent";
            paint(c);
            c.fillStyle = pin; c.beginPath(); c.arc(w / 2, 10, 7, 0, Math.PI * 2); c.fill();
            c.restore();
        };
        pinned(90, 150, 330, 248, -.08, (c) => {
            if (sketch.naturalWidth) c.drawImage(sketch, 0, 0, 330, 248);
        }, "#c9a443");
        pinned(430, 52, 112, 150, .14, (c) => { if (ticket.naturalWidth) c.drawImage(ticket, 0, 0, 112, 150); }, "#c9a443");
        pinned(560, 40, 190, 230, .03, (c) => {
            if (photo.naturalWidth) c.drawImage(photo, 0, 40, photo.naturalWidth, photo.naturalWidth * 1.2, 10, 10, 170, 204);
        }, "#9b2f2a");
        pinned(596, 296, 138, 184, -.05, (c) => { if (postcard.naturalWidth) c.drawImage(postcard, 0, 0, 138, 184); }, "#9b2f2a");
        boardMap.needsUpdate = true;
        dirty = true;
    }
    const [sketch, ticket, postcard] = [new Image(), new Image(), new Image()];
    for (const picture of [photo, sketch, ticket, postcard]) picture.addEventListener("load", () => { paintBoard(); canvas.dispatchEvent(new Event("studio-asset")); });
    photo.src = "media/taiwo.jpg";
    sketch.src = "media/board-sketch.jpg";
    ticket.src = "media/board-ticket.jpg";
    postcard.src = "media/board-postcard.jpg";
    box(scanned(new T.MeshStandardMaterial({ color: "#2a1c13", roughness: .7 }), "dark_wood", 1, .65), -2.3, 2.6, -3.03, 2.3, 1.5, .08, scene, .02);
    const boardMap = plane(corkboard, 2.16, 1.34, -2.3, 2.6, -2.985, scene, true).material.map;
    paintBoard();

    box(deskTop, -.05, 1.26, -1.54, 6.34, .15, 2.58, scene, .02);
    for (const x of [-2.98, 2.86]) {
        for (const z of [-2.56, -.52]) box(laminate, x, .59, z, .13, 1.18, .13, scene, .016);
        box(steel, x, .26, -1.53, .115, .10, 2.11);
    }
    box(steel, -.06, .08, -2.55, 5.88, .12, .10, scene);
    const contactMaterial = new T.MeshBasicMaterial({
        map: texture(paintedCanvas(96, 96, (c, w, h) => {
            const shadow = c.createRadialGradient(w * .5, h * .5, 0, w * .5, h * .5, w * .5);
            shadow.addColorStop(0, "rgba(18,13,10,.46)");
            shadow.addColorStop(.42, "rgba(18,13,10,.23)");
            shadow.addColorStop(1, "rgba(18,13,10,0)");
            c.fillStyle = shadow; c.fillRect(0, 0, w, h);
        })),
        transparent: true, depthWrite: false, toneMapped: false,
    });
    for (const [x, y, z, w, d] of [
        [.15, 1.337, -1.55, 1.75, 1.3],
        [1.08, 1.337, -1.6, .45, .45],
        [-2.25, 1.337, -2.0, .5, .5],
        [-.9, 1.337, -1.0, 1.0, 1.15],
        [1.42, 1.337, -.9, .34, .56],
    ]) {
        const contact = mesh(new T.PlaneGeometry(w, d), contactMaterial, x, y, z, scene, false);
        contact.rotation.x = -Math.PI / 2;
    }

    // A silver laptop in the middle of the desk; its screen shows the selected project.
    const laptop = new T.Group();
    laptop.position.set(.15, 1.335, -1.55);
    laptop.rotation.y = -.1;
    scene.add(laptop);
    const aluminum = new T.MeshPhysicalMaterial({ color: "#c3c4c6", roughness: .34, metalness: .85, clearcoat: .2, clearcoatRoughness: .4 });
    const bezel = standard("#0b0c0e", .32, .2);
    const flat = (geometry) => geometry.rotateX(-Math.PI / 2);
    mesh(flat(roundedPanel(1.44, 1.0, .05, .05, .006)), aluminum, 0, .025, 0, laptop);
    // Keyboard deck: a straight-down keyboard photo (media/laptop-keys.jpg) laid on the base.
    const keys = paintedCanvas(1024, 439, (c, w, h) => { c.fillStyle = "#b9babd"; c.fillRect(0, 0, w, h); });
    const deck = plane(keys, 1.2, .514, 0, .0525, -.19, laptop, true);
    deck.rotation.x = -Math.PI / 2;
    const keyPhoto = new Image();
    keyPhoto.addEventListener("load", () => {
        keys.getContext("2d").drawImage(keyPhoto, 0, 0, 1024, 439);
        deck.material.map.needsUpdate = true;
        dirty = true;
        canvas.dispatchEvent(new Event("studio-asset"));
    });
    keyPhoto.src = "media/laptop-keys.jpg";
    mesh(flat(roundedPanel(.62, .33, .02, .002)), standard("#b9babd", .24, .7), 0, .0505, .255, laptop);
    // Hinge barrel along the back edge, between the base and the lid.
    const laptopHinge = cylinder(standard("#2b2c2f", .4, .6), 0, .048, -.488, .016, .016, 1.04, laptop, 20);
    laptopHinge.rotation.z = Math.PI / 2;
    const lid = new T.Group();
    lid.position.set(0, .05, -.49);
    lid.rotation.x = -.24;
    laptop.add(lid);
    mesh(roundedPanel(1.42, .88, .045, .016, .004), aluminum, 0, .455, -.009, lid);
    mesh(roundedPanel(1.39, .85, .034, .002), bezel, 0, .455, 0, lid, false);
    mesh(new T.CircleGeometry(.0065, 16), standard("#1d2a33", .2, .3), 0, .876, .0012, lid, false);
    const screenCanvas = paintedCanvas(1600, 900, (c, w, h) => {
        c.fillStyle = "#243832";
        c.fillRect(0, 0, w, h);
    });
    const screen = plane(screenCanvas, 1.33, .748, 0, .49, .003, lid);
    screen.material.color.set("#e2e2df");
    const reflectedWindow = paintedCanvas(768, 432, (c, w, h) => {
        const wash = c.createLinearGradient(0, h, w, 0);
        wash.addColorStop(0, "rgba(220, 230, 245, 0)");
        wash.addColorStop(1, "rgba(220, 230, 245, .16)");
        c.fillStyle = wash;
        c.fillRect(0, 0, w, h);
    });
    const reflection = mesh(new T.PlaneGeometry(1.33, .748), new T.MeshBasicMaterial({
        map: texture(reflectedWindow), transparent: true, depthWrite: false, toneMapped: false,
    }), 0, .49, .0035, lid, false);
    reflection.renderOrder = 2;

    // Black dome lamp: round base, one leaning arm, an elbow, and a bell shade aimed at the laptop.
    const lampPlastic = new T.MeshPhysicalMaterial({ color: "#0e0f11", roughness: .32, metalness: .2, clearcoat: .7, clearcoatRoughness: .25 });
    const lampFoot = [1.66, 1.335, -1.86];
    const elbow = [1.84, 2.02, -2.04];
    const head = new T.Vector3(1.47, 2.24, -1.86);
    const aim = new T.Vector3(.25, 1.34, -1.15).sub(head).normalize();
    cylinder(lampPlastic, lampFoot[0], lampFoot[1] + .022, lampFoot[2], .25, .265, .044, scene, 48);
    mesh(new T.SphereGeometry(.05, 20, 12), lampPlastic, lampFoot[0], lampFoot[1] + .06, lampFoot[2]);
    rod(lampPlastic, [lampFoot[0], lampFoot[1] + .06, lampFoot[2]], elbow, .022);
    mesh(new T.SphereGeometry(.035, 16, 10), lampPlastic, ...elbow);
    rod(lampPlastic, elbow, head.toArray(), .02);
    const bell = [];
    for (let i = 0; i <= 16; i++) {
        const t = i / 16;
        bell.push(new T.Vector2(.165 * Math.sqrt(1 - .82 * t * t) + .004, t * .25));
    }
    const shadeShape = new T.LatheGeometry(bell, 48);
    const shade = new T.Group();
    shade.position.copy(head).addScaledVector(aim, -.08);
    shade.quaternion.setFromUnitVectors(new T.Vector3(0, -1, 0), aim);
    scene.add(shade);
    mesh(shadeShape, lampPlastic, 0, 0, 0, shade).castShadow = false;
    mesh(shadeShape, new T.MeshBasicMaterial({ color: "#cdbf9f", side: T.BackSide }), 0, 0, 0, shade, false).scale.setScalar(.985);
    mesh(new T.SphereGeometry(.06, 20, 12), new T.MeshBasicMaterial({ color: "#fff3da", toneMapped: false }), 0, .07, 0, shade, false);
    const bulb = shade.localToWorld(new T.Vector3(0, .02, 0));
    // The lamp is the key light: a warm pool on the notebook, falling off across the desk.
    const deskLight = new T.SpotLight("#ffe6c4", 85, 7, .72, .8, 2);
    deskLight.position.copy(bulb);
    deskLight.target.position.set(-.2, 1.34, -1.1);
    deskLight.castShadow = true;
    deskLight.shadow.mapSize.set(1024, 1024);
    deskLight.shadow.bias = -.0005;
    deskLight.shadow.normalBias = .01;
    deskLight.shadow.radius = 4;
    scene.add(deskLight, deskLight.target);
    const bulbGlow = new T.PointLight("#ffbf73", 1.6, 1.6, 2);
    bulbGlow.position.copy(bulb);
    scene.add(bulbGlow);

    const cup = new T.Group();
    cup.position.set(1.08, 1.335, -1.6);
    scene.add(cup);
    const cupPaper = standard("#ece9e2", .55);
    cylinder(cupPaper, 0, .235, 0, .128, .095, .47, cup, 40);
    cylinder(standard("#8a5d3b", .8), 0, .2, 0, .121, .108, .17, cup, 40);
    cylinder(cupPaper, 0, .48, 0, .136, .136, .028, cup, 40);
    cylinder(cupPaper, 0, .505, 0, .1, .124, .026, cup, 40);
    // Phone face up: rounded body, edge-to-edge screen, Dallas wallpaper under the live clock.
    const phoneCanvas = paintedCanvas(390, 820, () => {});
    const phone = new T.Group();
    phone.position.set(1.42, 1.335, -.9);
    phone.rotation.y = -.12;
    phone.scale.setScalar(1.45);
    scene.add(phone);
    const phoneShape = roundedPanel(.19, .39, .026, .018, .002).rotateX(-Math.PI / 2);
    mesh(phoneShape, new T.MeshPhysicalMaterial({ color: "#1a1d20", roughness: .28, metalness: .75, clearcoat: .6 }), 0, .009, 0, phone);
    const phoneScreen = plane(phoneCanvas, .182, .3827, 0, .0185, 0, phone);
    phoneScreen.rotation.x = -Math.PI / 2;
    phoneScreen.material.transparent = true;
    const screenCorner = (c) => { c.beginPath(); c.roundRect(0, 0, 390, 820, 52); };
    const sheenCanvas = paintedCanvas(390, 820, (c, w, h) => {
        screenCorner(c); c.clip();
        const sheen = c.createLinearGradient(0, h, w, 0);
        sheen.addColorStop(0, "rgba(255,255,255,0)"); sheen.addColorStop(.62, "rgba(255,255,255,0)");
        sheen.addColorStop(.7, "rgba(255,255,255,.07)"); sheen.addColorStop(1, "rgba(255,255,255,.02)");
        c.fillStyle = sheen; c.fillRect(0, 0, w, h);
    });
    const glass = mesh(new T.PlaneGeometry(.182, .3827), new T.MeshBasicMaterial({ map: texture(sheenCanvas), transparent: true, depthWrite: false, toneMapped: false }), 0, .019, 0, phone, false);
    glass.rotation.x = -Math.PI / 2;
    glass.renderOrder = 2;
    const wallpaper = new Image();
    wallpaper.addEventListener("load", () => { paintPhone(); canvas.dispatchEvent(new Event("studio-asset")); });
    wallpaper.src = "media/phone-wallpaper.jpg";
    function paintPhone() {
        const c = phoneCanvas.getContext("2d");
        const now = new Date();
        const zone = { timeZone: "America/Chicago" };
        c.clearRect(0, 0, 390, 820);
        c.save();
        screenCorner(c); c.clip();
        c.fillStyle = "#0b0f14"; c.fillRect(0, 0, 390, 820);
        if (wallpaper.naturalWidth) {
            const wide = 820 * wallpaper.naturalWidth / wallpaper.naturalHeight;
            c.drawImage(wallpaper, (390 - wide) / 2, 0, wide, 820);
        }
        const shade = c.createLinearGradient(0, 0, 0, 380);
        shade.addColorStop(0, "rgba(0,0,0,.35)"); shade.addColorStop(1, "rgba(0,0,0,0)");
        c.fillStyle = shade; c.fillRect(0, 0, 390, 380);
        c.textAlign = "center"; c.fillStyle = "#f4f2ec"; c.font = "300 96px sans-serif";
        c.fillText(now.toLocaleTimeString("en-GB", { ...zone, hour: "2-digit", minute: "2-digit" }), 195, 215);
        c.font = "23px sans-serif"; c.fillStyle = "#d4dad6";
        c.fillText(now.toLocaleDateString("en-US", { ...zone, weekday: "long", month: "long", day: "numeric" }), 195, 262);
        c.fillText("Local time in Dallas", 195, 296);
        c.fillStyle = "rgba(24,26,30,.62)"; c.beginPath(); c.roundRect(24, 548, 342, 168, 28); c.fill();
        c.fillStyle = "#e0a46b"; c.beginPath(); c.arc(74, 600, 26, 0, Math.PI * 2); c.fill();
        c.fillStyle = "#1b1712"; c.font = "600 20px sans-serif"; c.textAlign = "center"; c.fillText("TJ", 74, 607);
        c.textAlign = "left"; c.fillStyle = "#f1eee6"; c.font = "600 25px sans-serif"; c.fillText("Ask my AI", 116, 594);
        c.font = "21px sans-serif"; c.fillStyle = "#d8ded9";
        wrap(c, "Questions about my work? Tap to chat.", 116, 630, 230, 29);
        c.fillStyle = "rgba(255,255,255,.8)"; c.beginPath(); c.roundRect(135, 796, 120, 6, 3); c.fill();
        c.restore();
        phoneScreen.material.map.needsUpdate = true;
        dirty = true;
    }
    paintPhone();
    const stylus = cylinder(standard("#141517", .35, .4), 1.66, 1.346, -.86, .011, .011, .36, scene, 12);
    stylus.rotation.x = Math.PI / 2; stylus.rotation.z = .1;
    const picture = new T.Group();
    picture.position.set(-1.45, 1.72, -2.3);
    picture.rotation.set(-.16, .22, 0);
    scene.add(picture);
    box(walnut, 0, 0, 0, .60, .74, .078, picture, .025);
    box(paper, 0, 0, .045, .543, .683, .02, picture, .006);
    const portraitMaterial = standard("#746e57", .96);
    mesh(new T.PlaneGeometry(.45, .55), portraitMaterial, 0, .013, .058, picture, false);
    const portrait = new T.TextureLoader().load("./portrait.jpg", () => {
        portrait.colorSpace = T.SRGBColorSpace;
        portraitMaterial.color.set("#ffffff");
        portraitMaterial.map = portrait;
        portraitMaterial.needsUpdate = true;
        dirty = true;
        canvas.dispatchEvent(new Event("studio-asset"));
    });

    const cube = new T.Group();
    cube.position.set(-2.25, 1.335, -2.0);
    cube.rotation.y = .38;
    scene.add(cube);
    const plastic = standard("#121314", .45);
    const faces = [["#1f8a3c", 2, 1], ["#2a52a8", 2, -1], ["#b8322a", 0, 1], ["#d9702a", 0, -1], ["#e8e6df", 1, 1], ["#e2c231", 1, -1]];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
        const at = [i * .102, .153 + j * .102, k * .102];
        box(plastic, ...at, .1, .1, .1, cube, .012);
        for (const [color, axis, sign] of faces) {
            if ([i, j, k][axis] !== sign) continue;
            const spot = [...at];
            spot[axis] += sign * .051;
            const size = [.082, .082, .082];
            size[axis] = .004;
            box(standard(color, .3), ...spot, ...size, cube);
        }
    }

    // The desk's own wide, shallow drawer holds the activity towers.
    const drawerClosed = -.59;
    const drawer = new T.Group();
    drawer.position.set(-1.3, 1.075, drawerClosed);
    scene.add(drawer);
    const drawerShell = standard("#a7a9ab", .6, .1);
    box(drawerShell, 0, -.085, 0, 3.0, .03, .6, drawer);
    for (const x of [-1.49, 1.49]) box(drawerShell, x, 0, 0, .03, .18, .6, drawer);
    box(drawerShell, 0, 0, -.29, 3.0, .18, .03, drawer);
    box(standard("#16171a", .9), 0, -.068, 0, 2.94, .004, .54, drawer);
    box(standard("#3b3f46", .55, .15), 0, -.002, .315, 3.06, .2, .05, drawer, .01);
    const handle = mesh(new T.TorusGeometry(.17, .017, 10, 28, Math.PI), blackMetal, 0, .02, .36, drawer);
    handle.rotation.z = Math.PI;
    const drawerGlow = new T.PointLight("#39d353", 0, 2.4, 2);
    drawerGlow.position.set(0, .3, .1);
    drawer.add(drawerGlow);
    const towerRig = new T.Group();
    drawer.add(towerRig);
    let towers;
    // One tower per day in a single strip: a column per week, oldest at the left.
    function setActivity(days) {
        if (towers) towerRig.remove(towers);
        const most = Math.max(1, ...days);
        const levels = ["#1d232b", "#0e4429", "#006d32", "#26a641", "#39d353"].map((color) => new T.Color(color));
        towers = new T.InstancedMesh(new T.BoxGeometry(.045, 1, .045), new T.MeshStandardMaterial({ roughness: .55, emissive: "#0c3d1e", emissiveIntensity: .55 }), days.length);
        const place = new T.Matrix4();
        days.forEach((count, i) => {
            const week = Math.floor(i / 7);
            const day = i % 7;
            const tall = count ? .022 + Math.sqrt(count / most) * .1 : .014;
            place.makeScale(1, tall, 1).setPosition(-1.43 + week * .055, -.066 + tall / 2, -.165 + day * .055);
            towers.setMatrixAt(i, place);
            towers.setColorAt(i, levels[count ? Math.min(4, 1 + Math.floor(count / most * 4)) : 0]);
        });
        towers.castShadow = true;
        towers.receiveShadow = true;
        towerRig.add(towers);
        renderer.shadowMap.needsUpdate = true;
        dirty = true;
    }
    const cloth = new T.MeshStandardMaterial({
        map: texture(surface(512, 512, (x, y, noise) => wood(y * 1.6, x * .7, noise).map((value) => value * .78))),
        roughness: .58, metalness: .05,
    });
    scanned(cloth, "dark_wood", 1, 1, () => {
        paintCover(coverTitle.getContext("2d"), 760, 1050);
        coverFace.material.map.needsUpdate = true;
    });
    const pageEdge = new T.MeshStandardMaterial({
        map: texture(surface(64, 256, (_x, y, noise) => {
            const tone = (y % 3 === 0 ? 200 : 226) + noise * 10;
            return [tone, tone - 5, tone - 16];
        })),
        roughness: .95,
    });
    const serif = (weight, size, style = "") => `${style} ${weight} ${size}px Georgia, "Times New Roman", serif`;
    const pageCanvas = (paint, ruled) => paintedCanvas(760, 1050, (c, w, h) => {
        const grain = c.createLinearGradient(0, 0, w, 0);
        grain.addColorStop(0, "#d8d3c6");
        grain.addColorStop(.08, "#efebe2");
        grain.addColorStop(.9, "#efebe2");
        grain.addColorStop(1, "#e0dbcf");
        c.fillStyle = grain; c.fillRect(0, 0, w, h);
        if (ruled) {
            c.strokeStyle = "rgba(96, 120, 150, .22)"; c.lineWidth = 1.4;
            for (let y = 230; y < h - 90; y += 40) { c.beginPath(); c.moveTo(60, y); c.lineTo(w - 60, y); c.stroke(); }
            c.strokeStyle = "rgba(176, 70, 60, .35)"; c.lineWidth = 1.6;
            c.beginPath(); c.moveTo(58, 60); c.lineTo(58, h - 60); c.stroke();
        }
        c.textBaseline = "alphabetic";
        paint(c);
    });
    const indexPages = roles.map((_, active) => pageCanvas((c) => {
        c.fillStyle = "#1f1d1a"; c.font = serif(700, 78);
        c.fillText("Experience", 82, 220);
        c.fillStyle = "#8c867a"; c.fillRect(82, 252, 470, 2);
        const top = 360;
        c.fillStyle = "#3a3631"; c.fillRect(99, top, 2, (roles.length - 1) * 150);
        for (const [index, role] of roles.entries()) {
            const y = top + index * 150;
            c.fillStyle = index === active ? "#8a2f2a" : "#26231f";
            c.beginPath(); c.arc(100, y, index === active ? 12 : 9, 0, Math.PI * 2); c.fill();
            c.fillStyle = "#302a24"; c.font = serif(700, 28); c.fillText(role.dates.match(/\d{4}/)[0], 136, y - 16);
            c.fillStyle = "#1f1d1a"; c.font = serif(700, 31);
            wrap(c, role.title, 136, y + 24, 540, 36);
        }
        c.fillStyle = "#302a24"; c.font = serif(700, 28);
        c.fillText(roles[active].company, 82, 960);
    }));
    const detailPages = roles.map((role, number) => pageCanvas((c) => {
        c.fillStyle = "#302a24"; c.font = serif(700, 29);
        c.fillText(role.dates, 80, 112);
        c.fillStyle = "#1f1d1a"; c.font = serif(700, role.title.length > 24 ? 50 : 58);
        const titleBottom = wrap(c, role.title, 80, 176, 600, 58);
        c.fillStyle = "#302a24"; c.font = serif(700, 29);
        const employerBottom = wrap(c, role.company, 80, titleBottom + 46, 600, 36);
        c.fillStyle = "#14110d"; c.font = serif(400, 35);
        let y = Math.max(310, employerBottom + 76);
        for (const text of role.notes) {
            c.fillText("—", 80, y);
            y = wrap(c, text, 128, y, 552, 40) + 80;
        }
        if (role.dates.endsWith("present")) {
            // A stamp marks the current role, as in the reference.
            c.save(); c.translate(80, y - 10); c.rotate(-.03);
            c.strokeStyle = "#a33a2e"; c.lineWidth = 4; c.strokeRect(0, 0, 300, 64);
            c.fillStyle = "#a33a2e"; c.font = serif(700, 30); c.fillText("CURRENT ROLE", 28, 44);
            c.restore();
        }
        c.fillStyle = "#8c867a"; c.font = serif(400, 24); c.textAlign = "center";
        c.fillText(`— ${number + 1} —`, 380, 1000);
    }, true));
    function paintCover(c, w, h) {
        c.drawImage(cloth.map.image, 0, 0, w, h);
        const edge = c.createRadialGradient(w / 2, h / 2, h * .2, w / 2, h / 2, h * .72);
        edge.addColorStop(0, "rgba(0,0,0,0)"); edge.addColorStop(1, "rgba(20,10,4,.55)");
        c.fillStyle = edge; c.fillRect(0, 0, w, h);
        c.strokeStyle = "rgba(20,10,4,.5)"; c.lineWidth = 4; c.strokeRect(40, 42, w - 80, h - 84);
        c.font = serif(700, 76); c.fillStyle = "rgba(24,12,5,.6)"; c.fillText("Experience", 112, 480);
        c.font = serif(400, 28, "italic"); c.fillText("Taiwo Jegede", 116, 548);
    }
    const coverTitle = paintedCanvas(760, 1050, paintCover);
    const file = new T.Group();
    file.position.set(-.9, 1.377, -1.0);
    file.rotation.set(-Math.PI / 2, 0, .18);
    scene.add(file);
    box(cloth, 0, 0, -.027, .666, .875, .029, file, .008);
    box(pageEdge, 0, 0, .0175, .623, .835, .06, file, .004);
    box(cloth, -.334, 0, .003, .022, .875, .089, file, .007);
    // The top page lifts toward its outer edge, most at the top corner, as an open book's page does.
    const curl = (x, y) => .045 * Math.max(0, x / .611) ** 2.4 * (.55 + .45 * (y + .4075) / .815);
    const curledPage = new T.PlaneGeometry(.611, .815, 24, 8);
    const pagePoints = curledPage.getAttribute("position");
    for (let i = 0; i < pagePoints.count; i++) pagePoints.setZ(i, curl(pagePoints.getX(i) + .3055, pagePoints.getY(i)));
    curledPage.computeVertexNormals();
    const detailSheet = mesh(curledPage, new T.MeshStandardMaterial({ map: texture(detailPages[0]), color: "#d2cbba", roughness: .9, side: T.DoubleSide }), .003, 0, .0485, file, false);
    const hinge = new T.Group();
    hinge.position.set(-.331, 0, .075);
    file.add(hinge);
    box(cloth, .332, 0, 0, .665, .874, .023, hinge, .007);
    const coverFace = plane(coverTitle, .631, .84, .333, 0, .014, hinge, true);
    box(pageEdge, .331, 0, -.015, .626, .831, .016, hinge, .004);
    const indexSheet = plane(indexPages[0], .612, .817, .332, 0, -.0255, hinge, true);
    indexSheet.rotation.y = Math.PI;
    indexSheet.material.color.set("#d2cbba");
    const detailMaps = detailPages.map((page, i) => i ? texture(page) : detailSheet.material.map);
    const indexMaps = indexPages.map((page, i) => i ? texture(page) : indexSheet.material.map);

    const leafPivot = new T.Group();
    leafPivot.position.set(-.315, 0, .0565);
    file.add(leafPivot);
    const pageWidth = .619;
    const leafFront = new T.PlaneGeometry(pageWidth, .815, 30, 1).translate(pageWidth / 2, 0, 0);
    const leafBack = leafFront.clone();
    const backUv = leafBack.getAttribute("uv");
    for (let i = 0; i < backUv.count; i++) backUv.setX(i, 1 - backUv.getX(i));
    const flatLeaf = leafFront.getAttribute("position").array.slice();
    const face = mesh(leafFront, new T.MeshStandardMaterial({ map: detailMaps[0], roughness: .86 }), 0, 0, 0, leafPivot);
    const reverse = mesh(leafBack, new T.MeshStandardMaterial({
        map: indexMaps[1], roughness: .86, side: T.BackSide,
    }), 0, 0, -.001, leafPivot);
    leafPivot.visible = false;

    function turnPage(page, bookOpen) {
        const settled = Math.round(page);
        if (Math.abs(settled - page) < .001) page = settled;
        const index = Math.floor(page);
        const angle = page - index;
        const turning = bookOpen && angle > .001 && angle < .999;
        indexSheet.material.map = indexMaps[index];
        detailSheet.material.map = detailMaps[turning ? index + 1 : index];
        leafPivot.visible = turning;
        if (!turning) return;

        face.material.map = detailMaps[index];
        reverse.material.map = indexMaps[index + 1];
        leafPivot.rotation.y = angle * -3.1;
        // The leaf settles onto the lower left-hand stack.
        leafPivot.position.z = .0565 - angle * .058;
        // Curl peaks halfway through the turn, then the sheet settles flat.
        const curvature = Math.sin(angle * Math.PI) * .88 / pageWidth;
        for (const geometry of [leafFront, leafBack]) {
            const points = geometry.getAttribute("position");
            for (let i = 0; i < points.count; i++) {
                const originalX = flatLeaf[i * 3];
                const bend = curvature * originalX;
                points.setX(i, Math.sin(bend) / curvature);
                points.setZ(i, (1 - Math.cos(bend)) / curvature + curl(originalX, flatLeaf[i * 3 + 1]) * (1 - angle));
            }
            points.needsUpdate = true;
            geometry.computeVertexNormals();
        }
    }


    const context = screenCanvas.getContext("2d");
    const screenScale = screenCanvas.width / 1280;
    context.scale(screenScale, screenScale);
    const shadeScreen = (color = "#edf1e7") => {
        context.fillStyle = color;
        context.fillRect(0, 0, 1280, 720);
    };

    function browserBar(url) {
        context.fillStyle = "#e3e1db"; context.fillRect(0, 0, 1280, 58);
        context.fillStyle = "#fbfaf7"; context.beginPath(); context.roundRect(150, 12, 760, 34, 17); context.fill();
        for (const [i, color] of ["#d8705f", "#dfb758", "#73ad6a"].entries()) {
            context.fillStyle = color; context.beginPath(); context.arc(34 + i * 30, 29, 8, 0, Math.PI * 2); context.fill();
        }
        context.fillStyle = "#4b4f4c"; context.font = "21px sans-serif"; context.fillText(url, 176, 36);
    }
    // Switching projects plays like a page load: an amber progress line runs under the address bar
    // while the new page rises a few pixels into place. `animate` is false for reduced motion.
    let screenAnimation = 0;
    function setScreen(project, image, animate, frame) {
        const ready = image?.complete && image.naturalWidth;
        const w = image.naturalWidth || 1, h = image.naturalHeight || 1;
        const scale = Math.min(1280 / w, 662 / h);
        const paint = (t) => {
            const page = 1 - (1 - Math.min(1, Math.max(0, (t - .12) / .88))) ** 3;   // ease-out
            shadeScreen(frame ? "#f3eee1" : "#17191d");
            if (frame) {
                context.save();
                context.globalAlpha = page;
                context.fillStyle = "#835024";
                context.font = "bold 44px sans-serif";
                context.fillText(`Sample  /  ${frame.title}`, 84, 191);
                context.fillStyle = "#24211b";
                context.font = "56px Georgia, serif";
                wrap(context, frame.body, 84, 310, 1100, 76);
                context.restore();
            } else if (ready) {
                context.save();
                context.globalAlpha = page;
                context.drawImage(image, 0, 0, w, h, (1280 - w * scale) / 2, 58 + (1 - page) * 34, w * scale, h * scale);
                context.restore();
            }
            browserBar(new URL(project.site).hostname);
            if (t < 1) {
                context.globalAlpha = 1 - Math.max(0, (t - .7) / .3);
                context.fillStyle = "#e0a46b";
                context.fillRect(0, 54, 1280 * Math.min(1, t / .7), 4);
                context.globalAlpha = 1;
            }
            screen.material.map.needsUpdate = true;
            dirty = true;
        };
        cancelAnimationFrame(screenAnimation);
        if (!animate) { paint(1); return; }
        const start = performance.now();
        const step = (now) => {
            const t = Math.min(1, (now - start) / 560);
            paint(t);
            canvas.dispatchEvent(new Event("studio-asset"));
            if (t < 1) screenAnimation = requestAnimationFrame(step);
        };
        screenAnimation = requestAnimationFrame(step);
    }

    // Real models (Poly Haven, CC0) replace the stand-ins once loaded; if the loaders fail, the stand-ins stay.
    const openDrawer = (amount) => { drawer.position.z = drawerClosed + amount * .62; };
    const ready = () => { renderer.shadowMap.needsUpdate = true; dirty = true; canvas.dispatchEvent(new Event("studio-asset")); };
    // Fires once every texture and model has arrived or failed; the first batch can finish before the models are requested.
    let allRequested = false;
    const complete = () => { if (allRequested) canvas.dispatchEvent(new Event("studio-complete")); };
    T.DefaultLoadingManager.onLoad = complete;
    const shadowed = (object) => object.traverse((part) => { if (part.isMesh) { part.castShadow = true; part.receiveShadow = true; } });
    Promise.all([
        import("three/addons/loaders/GLTFLoader.js"),
        import("three/addons/loaders/RGBELoader.js"),
    ]).then(([{ GLTFLoader }, { RGBELoader }]) => {
        const gltf = new GLTFLoader();
        const load = (name) => gltf.loadAsync(`models/${name}/${name}_1k.gltf`).then(({ scene: model }) => { shadowed(model); return model; });

        new RGBELoader().loadAsync("models/night_1k.hdr").then((hdr) => {
            hdr.mapping = T.EquirectangularReflectionMapping;
            const generator = new T.PMREMGenerator(renderer);
            scene.environment = generator.fromEquirectangular(hdr).texture;
            generator.dispose();
            hdr.dispose();
            ready();
        });

        load("standing_picture_frame_01").then((model) => {
            model.scale.setScalar(2.4);
            model.position.set(-1.45, 1.336, -2.3);
            model.rotation.y = -Math.PI / 2 + .25;
            model.traverse((part) => {
                if (part.material?.name === "standing_picture_frame_01_glass") {
                    part.material = new T.MeshPhysicalMaterial({ color: "#ffffff", roughness: .05, transparent: true, opacity: .12, depthWrite: false });
                }
                if (part.material?.name !== "standing_picture_frame_01_artwork") return;
                const material = part.material;
                const swap = () => {
                    const art = new T.Texture(portrait.image);
                    art.flipY = false;
                    art.colorSpace = T.SRGBColorSpace;
                    art.needsUpdate = true;
                    material.map = art;
                    material.needsUpdate = true;
                    ready();
                };
                if (portrait.image?.complete) swap(); else canvas.addEventListener("studio-asset", function once() { if (portrait.image?.complete) { canvas.removeEventListener("studio-asset", once); swap(); } });
            });
            scene.add(model);
            picture.visible = false;
            ready();
        });
        allRequested = true;

    }).catch((error) => {
        console.warn("Models unavailable; keeping the built-in desk.", error);
        allRequested = true;
        complete();
    });

    const raycaster = new T.Raycaster();
    let renderedPose;
    let renderedLift;
    let renderedDrawer;
    let renderedPage;
    let rendererWidth;
    let rendererHeight;
    let shadowProgress = -1;
    let shadowPage = -1;
    return {
        setScreen,
        setActivity,
        refreshPhone: paintPhone,
        // x and y are normalised device coordinates of the pointer on the canvas.
        isPhoneAt(x, y) {
            raycaster.setFromCamera(new T.Vector2(x, y), camera);
            return raycaster.intersectObject(phone, true).length > 0;
        },
        draw(pose, lift, page, pixelDensity, width, height, drawerLift = 0) {
            if (width !== rendererWidth || height !== rendererHeight || renderer.getPixelRatio() !== pixelDensity) {
                renderer.setPixelRatio(pixelDensity);
                renderer.setSize(width, height, false);
                rendererWidth = width;
                rendererHeight = height;
                dirty = true;
            }
            if (!dirty && lift === renderedLift && page === renderedPage && drawerLift === renderedDrawer && pose.every((value, i) => value === renderedPose[i])) return;
            renderedPose = pose;
            renderedLift = lift;
            renderedDrawer = drawerLift;
            renderedPage = page;
            dirty = false;
            camera.fov = pose[6];
            // Optional shares of the width and height slide the picture clear of a caption.
            const [shiftX = 0, shiftY = 0] = pose.slice(7);
            camera.setViewOffset(width, height, shiftX * width, shiftY * height, width, height);
            camera.position.set(...pose.slice(0, 3));
            camera.lookAt(...pose.slice(3, 6));
            const stage = (start, end, value = lift) => {
                const t = T.MathUtils.clamp((value - start) / (end - start), 0, 1);
                return t * t * (3 - 2 * t);
            };
            const open = stage(.12, .88);
            openDrawer(stage(0, 1, drawerLift));
            drawerGlow.intensity = stage(.4, 1, drawerLift) * .9;
            hinge.rotation.y = open * -3.1;
            // The cover drops to the desk as it opens; the lifted page relaxes when the book shuts.
            hinge.position.z = .075 - open * .102;
            detailSheet.scale.z = Math.max(.001, open);
            turnPage(page, open > .95);
            reflection.material.opacity = .3;
            const motion = lift + drawerLift * 2;
            const drawerMoved = Math.abs(motion - shadowProgress) >= .044 || Number.isInteger(motion) && motion !== shadowProgress;
            const pageMoved = Math.abs(page - shadowPage) >= .13 || Number.isInteger(page) && page !== shadowPage;
            if (drawerMoved || pageMoved) {
                renderer.shadowMap.needsUpdate = true;
                shadowProgress = motion;
                shadowPage = page;
            }
            renderer.render(scene, camera);
        },

    };
}

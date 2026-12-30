/*
 * Cartes de bienvenue, dessinées sur un canvas de 1200 x 500.
 * Même fichier dans le bot (src/utils) et sur le site (src/utils) : une modification se copie telle quelle dans l'autre dépôt.
 */
export const WIDTH = 1200, HEIGHT = 500;
const TAU = Math.PI * 2;
// valeurs enregistrées par l'ancien /welcome
const NAMED_COLORS = { white: "#FFFFFF", black: "#000000" };

const rgb = (color) => [1, 3, 5].map(at => parseInt((NAMED_COLORS[color] ?? color).slice(at, at + 2), 16) || 0);
const alpha = (color, opacity) => `rgba(${rgb(color).join(", ")}, ${opacity})`;
/** Vers le blanc (positif) ou vers le noir (négatif) */
const shade = (color, amount) => `rgb(${rgb(color).map(value => Math.round(amount > 0 ? value + (255 - value) * amount : value * (1 + amount))).join(", ")})`;
const isLight = (color) => { const [r, g, b] = rgb(color); return r * 0.299 + g * 0.587 + b * 0.114 > 150 };

const EMOJI = /\p{RGI_Emoji}/gv;

/** La police n'a pas les émojis en couleur : ce sont des images, les mêmes que sur Discord */
export const emojiUrl = (emoji) => `https://cdn.jsdelivr.net/gh/jdecked/twemoji@15.1.0/assets/72x72/${[...(emoji.includes("\u200d") ? emoji : emoji.replaceAll("\ufe0f", ""))].map(char => char.codePointAt(0).toString(16)).join("-")}.png`;

/** Les images des émojis de ces textes : Map émoji -> image. `load` renvoie null si l'image manque */
export const loadEmojis = async (texts, load) => new Map(await Promise.all([...new Set(Object.values(texts).join(" ").match(EMOJI))].slice(0, 20).map(async (emoji) => [emoji, await load(emojiUrl(emoji))])));

/** Un nom que la police sait écrire : lettres décorées ramenées à des lettres simples, émojis gardés */
export const cleanName = (text = "") => {
    const letters = (part) => part.normalize("NFKC").replace(/[^\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Greek}\p{M}\x20-\x7E’“”«»–—…€£°·•\u2190-\u22FF\u2500-\u27BF]/gu, " ");
    let last = 0, name = "";
    for (const { 0: emoji, index } of text.matchAll(EMOJI)) { name += letters(text.slice(last, index)) + emoji; last = index + emoji.length }
    return (name + letters(text.slice(last))).replace(/\s+/g, " ").trim();
};

/** 12458 -> « 12 458 », avec un espace que la police connaît */
export const formatCount = (count, locale) => count.toLocaleString(locale).replace(/\s/g, " ");

/** Le moteur du bot n'a l'épaisseur exacte que par `fontVariationSettings`, les navigateurs que par `font` */
const setFont = (ctx, weight, size) => {
    const exact = "fontVariationSettings" in ctx;
    ctx.font = `${exact ? 400 : weight} ${size}px Lexend, "DejaVu Sans", "Noto Sans", sans-serif`;
    if (exact) ctx.fontVariationSettings = `"wght" ${weight}`;
};

/** Texte et émojis à la suite. Sans `x`, mesure seulement */
const line = (ctx, text, size, emojis, x, y) => {
    let width = 0, last = 0;
    const part = (piece) => { if (!piece) return; if (x != null) ctx.fillText(piece, x + width, y); width += ctx.measureText(piece).width };
    for (const { 0: emoji, index } of text.matchAll(EMOJI)) {
        part(text.slice(last, index)); last = index + emoji.length;
        const image = emojis?.get(emoji);
        if (!image) continue;
        if (x != null) ctx.drawImage(image, x + width + size * 0.05, y - size * 0.82, size, size);
        width += size * 1.1;
    }
    part(text.slice(last));
    return width;
};

/** Écrit sur une ligne : plus petit si c'est trop long, puis coupé */
const write = (ctx, text, x, y, { size, weight = 400, max, min = size * 0.6, color, align = "left", spacing = 0, emojis }) => {
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic"; ctx.fillStyle = color; ctx.letterSpacing = `${spacing}px`;
    const measure = (value) => { setFont(ctx, weight, size); return line(ctx, value, size, emojis) };
    while (measure(text) > max && size > min) size--;
    if (measure(text) > max) {
        // un émoji ne se coupe pas en deux
        const units = Array.from(new Intl.Segmenter().segment(text), ({ segment }) => segment);
        while (units.length && measure(`${units.join("")}…`) > max) units.pop();
        text = `${units.join("").trimEnd()}…`;
    }
    line(ctx, text, size, emojis, x - measure(text) * ({ center: 0.5, right: 1 }[align] ?? 0), y);
    ctx.letterSpacing = "0px";
};

/** Remplit la zone sans déformer l'image */
const cover = (ctx, image, x, y, width, height) => {
    const scale = Math.max(width / image.width, height / image.height), w = width / scale, h = height / scale;
    ctx.drawImage(image, (image.width - w) / 2, (image.height - h) / 2, w, h, x, y, width, height);
};

const shape = (ctx, points) => { ctx.beginPath(); points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath() };
const circle = (ctx, x, y, radius) => { ctx.beginPath(); ctx.arc(x, y, radius, 0, TAU) };
const gradient = (ctx, from, to, ...colors) => { const fill = ctx.createLinearGradient(...from, ...to); colors.forEach((color, index) => fill.addColorStop(index / (colors.length - 1), color)); return fill };

/** Le fond, flouté (Safari ignore le flou), sous un voile qui garde le texte lisible */
const backdrop = (ctx, { background, accent, color }, { blur = 0, veil = 0.6 } = {}) => {
    if (background) {
        ctx.filter = blur ? `blur(${blur}px)` : "none";
        cover(ctx, background, -blur * 2, -blur * 2, WIDTH + blur * 4, HEIGHT + blur * 4);
        ctx.filter = "none";
    }
    else { ctx.fillStyle = gradient(ctx, [0, 0], [WIDTH, HEIGHT], shade(accent, -0.45), shade(accent, -0.8)); ctx.fillRect(0, 0, WIDTH, HEIGHT) }
    // un texte foncé demande un voile clair
    ctx.fillStyle = isLight(color) ? `rgba(12, 13, 18, ${veil})` : `rgba(255, 255, 255, ${veil + 0.1})`;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
};

const avatarIn = (ctx, { avatar, accent }, x, y, radius) => {
    ctx.save();
    circle(ctx, x, y, radius); ctx.clip();
    ctx.fillStyle = accent; ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    if (avatar) cover(ctx, avatar, x - radius, y - radius, radius * 2, radius * 2);
    ctx.restore();
};

/** Étiquette pleine, avec un texte noir ou blanc selon la couleur */
const pill = (ctx, text, x, y, { accent, size = 28, max, align = "left" }) => {
    setFont(ctx, 600, size);
    const width = Math.min(ctx.measureText(text).width, max) + size * 1.7, height = size * 2, left = align == "center" ? x - width / 2 : align == "right" ? x - width : x;
    ctx.fillStyle = accent; ctx.beginPath(); ctx.roundRect(left, y, width, height, height / 2); ctx.fill();
    write(ctx, text, left + width / 2, y + height / 2 + size * 0.36, { size, weight: 600, max, color: isLight(accent) ? "#111318" : "#FFFFFF", align: "center" });
};

const diagonal = (ctx, data) => {
    const { accent, avatar, color, emojis, texts } = data, slant = (x, width) => [[x, 0], [x + width, 0], [x + width + 100, HEIGHT], [x + 100, HEIGHT]];
    backdrop(ctx, data, { blur: 8, veil: 0.62 });

    ctx.save();
    shape(ctx, [[0, 0], [400, 0], [500, HEIGHT], [0, HEIGHT]]); ctx.clip();
    ctx.fillStyle = gradient(ctx, [0, 0], [500, HEIGHT], shade(accent, 0.15), shade(accent, -0.35)); ctx.fillRect(0, 0, 500, HEIGHT);
    if (avatar) cover(ctx, avatar, 0, 0, 500, HEIGHT);
    ctx.restore();

    for (const [x, width, opacity] of [[396, 20, 1], [430, 10, 0.55], [452, 5, 0.3]]) { ctx.fillStyle = alpha(accent, opacity); shape(ctx, slant(x, width)); ctx.fill() }

    write(ctx, texts.welcome.toUpperCase(), 572, 132, { size: 34, weight: 600, max: 560, color, spacing: 8 });
    write(ctx, texts.name, 568, 232, { size: 96, weight: 800, max: 590, min: 38, color, emojis });
    write(ctx, texts.server, 572, 296, { size: 42, weight: 300, max: 570, color: alpha(color, 0.85), emojis });
    pill(ctx, texts.member, 572, 352, { accent, max: 520 });
};

const glass = (ctx, data) => {
    const { accent, background, color, emojis, texts } = data, box = [150, 128, 900, 340, 40];
    backdrop(ctx, data, { veil: 0.35 });

    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.45)"; ctx.shadowBlur = 40; ctx.shadowOffsetY = 12;
    ctx.fillStyle = "#15171d"; ctx.beginPath(); ctx.roundRect(...box); ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.beginPath(); ctx.roundRect(...box); ctx.clip();
    if (background) backdrop(ctx, data, { blur: 22, veil: 0.45 });
    ctx.fillStyle = gradient(ctx, [150, 128], [1050, 468], alpha(accent, 0.55), alpha(accent, 0.18)); ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.restore();
    ctx.strokeStyle = gradient(ctx, [150, 128], [1050, 468], "rgba(255, 255, 255, 0.55)", "rgba(255, 255, 255, 0.08)", alpha(accent, 0.9));
    ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(...box); ctx.stroke();

    ctx.fillStyle = accent; circle(ctx, 600, 138, 112); ctx.fill();
    ctx.fillStyle = color; circle(ctx, 600, 138, 104); ctx.fill();
    avatarIn(ctx, data, 600, 138, 97);

    write(ctx, `${texts.welcome} ${texts.name}`, 600, 312, { size: 60, weight: 800, max: 820, min: 32, color, align: "center", emojis });
    write(ctx, texts.server, 600, 360, { size: 34, weight: 300, max: 780, color: alpha(color, 0.9), align: "center", emojis });
    pill(ctx, texts.member, 600, 388, { accent, size: 25, max: 700, align: "center" });
};

const waves = (ctx, data) => {
    const { accent, color, emojis, texts } = data;
    backdrop(ctx, data, { blur: 3, veil: 0.62 });

    // la même vague en haut à droite et, retournée, en bas à gauche
    const wave = (grow) => {
        ctx.beginPath(); ctx.moveTo(1200, 0); ctx.lineTo(800 - grow, 0);
        ctx.bezierCurveTo(800 - grow, 110 + grow * 0.5, 960 - grow, 60 + grow, 1000 - grow * 0.6, 170 + grow * 0.8);
        ctx.bezierCurveTo(1030 - grow * 0.5, 260 + grow, 1120, 200 + grow, 1200, 270 + grow);
        ctx.closePath(); ctx.fill();
    };
    for (const turned of [false, true]) {
        ctx.save();
        if (turned) { ctx.translate(WIDTH, HEIGHT); ctx.rotate(Math.PI) }
        for (const [grow, opacity] of [[70, 0.22], [35, 0.4]]) { ctx.fillStyle = alpha(accent, opacity); wave(grow) }
        ctx.fillStyle = gradient(ctx, [800, 0], [1200, 260], shade(accent, 0.12), shade(accent, -0.4)); wave(0);
        ctx.restore();
    }

    write(ctx, texts.count, 1150, 112, { size: 72, weight: 800, max: 230, min: 26, color: isLight(accent) ? "#111318" : "#FFFFFF", align: "right" });

    ctx.strokeStyle = alpha(accent, 0.45); ctx.lineWidth = 6; circle(ctx, 600, 165, 146); ctx.stroke();
    ctx.fillStyle = color; circle(ctx, 600, 165, 134); ctx.fill();
    avatarIn(ctx, data, 600, 165, 125);

    write(ctx, texts.name, 600, 390, { size: 76, weight: 800, max: 640, min: 38, color, align: "center", emojis });
    write(ctx, `${texts.welcome} ${texts.server}`, 600, 445, { size: 34, weight: 300, max: 600, color: alpha(color, 0.88), align: "center", emojis });
};

const portrait = (ctx, data) => {
    const { accent, color, emojis, texts } = data, x = 290, y = 330;
    backdrop(ctx, data, { blur: 5, veil: 0.66 });

    const glow = ctx.createRadialGradient(x, y, 120, x, y, 620);
    glow.addColorStop(0, alpha(accent, 0.6)); glow.addColorStop(1, alpha(accent, 0));
    ctx.fillStyle = glow; ctx.fillRect(0, 0, WIDTH, HEIGHT);

    for (const [radius, width, opacity] of [[352, 3, 0.25], [318, 6, 0.5]]) { ctx.strokeStyle = alpha(accent, opacity); ctx.lineWidth = width; circle(ctx, x, y, radius); ctx.stroke() }
    ctx.fillStyle = accent; circle(ctx, x, y, 284); ctx.fill();
    avatarIn(ctx, data, x, y, 268);

    write(ctx, texts.welcome, 1140, 128, { size: 54, weight: 300, max: 480, color, align: "right" });
    write(ctx, texts.name, 1140, 222, { size: 92, weight: 800, max: 500, min: 36, color, align: "right", emojis });
    write(ctx, texts.server, 1140, 280, { size: 40, weight: 400, max: 490, color: alpha(color, 0.88), align: "right", emojis });
    pill(ctx, texts.member, 1140, 334, { accent, max: 440, align: "right" });
    write(ctx, texts.rules, 1140, 440, { size: 25, weight: 300, max: 470, color: alpha(color, 0.75), align: "right" });
};

/** Billet : ce qui est écrit au-dessus de chaque case */
const TICKET = { fr: ["Nom", "Lieu", "Place"], en: ["Name", "Venue", "Seat"], es: ["Nombre", "Lugar", "Asiento"], it: ["Nome", "Luogo", "Posto"], de: ["Name", "Ort", "Platz"], pt: ["Nome", "Local", "Lugar"] };

const ticket = (ctx, data) => {
    const { accent, avatar, emojis, locale = "en", texts } = data, [left, top, right, bottom, cut, radius, notch] = [60, 60, 1140, 440, 806, 28, 24];
    const ink = "#1b1d24", quiet = "rgba(27, 29, 36, 0.55)", on = isLight(accent) ? "#111318" : "#FFFFFF", [name, venue, seat] = TICKET[locale.split("-")[0]] ?? TICKET.en;
    backdrop(ctx, data, { blur: 10, veil: 0.4 });

    const paper = () => {
        ctx.beginPath(); ctx.moveTo(left + radius, top);
        ctx.lineTo(cut - notch, top); ctx.arc(cut, top, notch, Math.PI, 0, true); ctx.arcTo(right, top, right, bottom, radius); ctx.arcTo(right, bottom, left, bottom, radius);
        ctx.lineTo(cut + notch, bottom); ctx.arc(cut, bottom, notch, 0, Math.PI, true); ctx.arcTo(left, bottom, left, top, radius); ctx.arcTo(left, top, right, top, radius);
        ctx.closePath();
    };
    ctx.save(); ctx.shadowColor = "rgba(0, 0, 0, 0.5)"; ctx.shadowBlur = 40; ctx.shadowOffsetY = 14; ctx.fillStyle = "#fbf8f1"; paper(); ctx.fill(); ctx.restore();
    ctx.save(); paper(); ctx.clip(); ctx.fillStyle = gradient(ctx, [left, 0], [right, 0], accent, shade(accent, -0.25)); ctx.fillRect(left, top, right - left, 76); ctx.restore();
    ctx.setLineDash([12, 12]); ctx.strokeStyle = "rgba(27, 29, 36, 0.35)"; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(cut, top + 92); ctx.lineTo(cut, bottom - 36); ctx.stroke(); ctx.setLineDash([]);

    write(ctx, texts.welcome.toUpperCase(), 96, 111, { size: 33, weight: 800, max: 400, color: on, spacing: 7 });
    write(ctx, texts.date, 766, 109, { size: 24, weight: 400, max: 230, color: on, align: "right" });
    ctx.save(); ctx.beginPath(); ctx.roundRect(96, 166, 240, 240, 26); ctx.clip(); ctx.fillStyle = accent; ctx.fillRect(96, 166, 240, 240); if (avatar) cover(ctx, avatar, 96, 166, 240, 240); ctx.restore();

    const label = (text, x, y, align) => write(ctx, text.toUpperCase(), x, y, { size: 18, max: 390, color: quiet, spacing: 3, align });
    label(name, 370, 190); write(ctx, texts.name, 368, 250, { size: 58, weight: 800, max: 405, min: 28, color: ink, emojis });
    label(venue, 370, 302); write(ctx, texts.guild, 369, 340, { size: 34, weight: 600, max: 405, min: 20, color: ink, emojis });
    write(ctx, texts.member, 370, 394, { size: 24, weight: 300, max: 400, color: ink });

    label(seat, 973, 188, "center"); write(ctx, texts.count, 973, 264, { size: 76, weight: 800, max: 270, min: 30, color: ink, align: "center" });
    ctx.fillStyle = ink;
    for (let x = 864, bar = 0, seed = 7; x < 1082; bar++) { seed = (seed * 73 + 41) % 101; const width = 2 + seed % 6; if (bar % 2 == 0) ctx.fillRect(x, 304, Math.min(width, 1082 - x), 100); x += width }
};

const comic = (ctx, data) => {
    const { accent, emojis, texts } = data, ink = "#141414", x = 290, y = 255, at = (angle, distance) => [x + distance * Math.cos(angle), y + distance * Math.sin(angle)];
    ctx.fillStyle = shade(accent, 0.1); ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = shade(accent, 0.42);
    for (let ray = 0; ray < 36; ray += 2) { shape(ctx, [[x, y], at(ray * TAU / 36, 1300), at((ray + 1) * TAU / 36, 1300)]); ctx.fill() }
    ctx.fillStyle = "rgba(20, 20, 20, 0.28)";
    for (let line = 0; line < 20; line++) for (let dot = 0; dot < 42; dot++) { const dx = dot * 14 + (line % 2) * 7, dy = line * 14, radius = (dx / 540 + dy / 250) * 2.9 - 0.6; if (radius > 0) { circle(ctx, 640 + dx, 250 + dy, radius); ctx.fill() } }

    ctx.strokeStyle = ink; ctx.lineJoin = "round"; ctx.lineWidth = 10; ctx.fillStyle = "#FFFFFF";
    shape(ctx, Array.from({ length: 30 }, (_, point) => at(point * Math.PI / 15, point % 2 ? 205 : 240))); ctx.fill(); ctx.stroke();
    ctx.lineWidth = 18; circle(ctx, x, y, 172); ctx.stroke(); avatarIn(ctx, data, x, y, 172);

    const title = `${texts.welcome.toUpperCase()} !`; let size = 92;
    ctx.save(); ctx.translate(858, 150); ctx.rotate(-0.06); ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; ctx.lineWidth = 22;
    do setFont(ctx, 800, size); while (ctx.measureText(title).width > 580 && --size > 20);
    ctx.strokeText(title, 6, 8); ctx.fillStyle = isLight(accent) ? "#FFFFFF" : "#ffe14a"; ctx.fillText(title, 0, 0); ctx.restore();

    ctx.fillStyle = "#FFFFFF"; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(630, 212); ctx.arcTo(1140, 212, 1140, 380, 40); ctx.arcTo(1140, 380, 600, 380, 40); ctx.arcTo(600, 380, 600, 212, 40); ctx.lineTo(600, 342); ctx.lineTo(512, 336); ctx.lineTo(600, 296); ctx.arcTo(600, 212, 700, 212, 40); ctx.closePath(); ctx.fill(); ctx.stroke();
    write(ctx, texts.name, 870, 298, { size: 70, weight: 800, max: 480, min: 32, color: ink, align: "center", emojis });
    write(ctx, texts.server, 870, 350, { size: 32, max: 480, color: ink, align: "center", emojis });
    ctx.save(); ctx.translate(935, 440); ctx.rotate(0.02); ctx.fillStyle = ink; ctx.fillRect(-215, -32, 430, 60); write(ctx, texts.member, 0, 9, { size: 26, weight: 600, max: 400, color: "#FFFFFF", align: "center" }); ctx.restore();
};

const polaroid = (ctx, data) => {
    const { accent, avatar, color, emojis, texts } = data;
    backdrop(ctx, data, { blur: 4, veil: 0.5 });
    const photo = (x, y, angle, draw) => {
        ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
        ctx.save(); ctx.shadowColor = "rgba(0, 0, 0, 0.5)"; ctx.shadowBlur = 34; ctx.shadowOffsetY = 12; ctx.fillStyle = "#fdfcf8"; ctx.fillRect(-165, -200, 330, 400); ctx.restore();
        ctx.fillStyle = gradient(ctx, [-143, -178], [143, 108], accent, shade(accent, -0.4)); ctx.fillRect(-143, -178, 286, 286);
        draw?.(); ctx.restore();
    };
    photo(330, 262, 0.13);
    photo(270, 250, -0.07, () => { if (avatar) cover(ctx, avatar, -143, -178, 286, 286); write(ctx, texts.name, 0, 163, { size: 40, max: 280, min: 18, color: "#2a2a2a", align: "center", emojis }) });
    ctx.save(); ctx.translate(262, 48); ctx.rotate(-0.1); ctx.fillStyle = alpha(accent, 0.8); ctx.fillRect(-70, -19, 140, 38); ctx.restore();

    write(ctx, texts.welcome, 560, 190, { size: 96, weight: 800, max: 580, color });
    ctx.fillStyle = accent; ctx.beginPath(); ctx.roundRect(562, 218, 190, 12, 6); ctx.fill();
    write(ctx, texts.server, 562, 296, { size: 44, weight: 300, max: 570, color, emojis });
    write(ctx, texts.member, 562, 352, { size: 30, weight: 600, max: 570, color });
    write(ctx, texts.rules, 562, 398, { size: 25, weight: 300, max: 570, color: alpha(color, 0.75) });
};

/* ---- Visuel créé sur le site ---- */

/** Numéro enregistré quand la carte est celle créée sur le site (welcome.guild.custom) */
export const CUSTOM = 100;
/** Seulement Imgur, où le site envoie les images : le bot ne télécharge jamais une autre adresse */
export const isCardImage = (url) => /^https:\/\/i\.imgur\.com\/\w+\.(png|jpe?g|gif|webp)$/i.test(url ?? "");
export const LINE_HEIGHT = 1.25;

/** Contour d'un élément, centré sur 0,0 */
const outline = (ctx, form, width, height) => {
    const x = width / 2, y = height / 2;
    if (form == "circle") { ctx.beginPath(); ctx.ellipse(0, 0, x, y, 0, 0, TAU) }
    else if (form == "hexagon") shape(ctx, [[0, -y], [x, -y / 2], [x, y / 2], [0, y], [-x, y / 2], [-x, -y / 2]]);
    else { ctx.beginPath(); ctx.roundRect(-x, -y, width, height, form == "round" ? Math.min(width, height) * 0.16 : 0) }
};

const custom = (ctx, { avatar, card, emojis, images, lines }) => {
    const { color = "#15171d", color2, image, blur = 0, veil = 0, layers = [] } = card, picture = images?.get(image);
    ctx.fillStyle = gradient(ctx, [0, 0], [WIDTH, HEIGHT], color, color2 || color); ctx.fillRect(0, 0, WIDTH, HEIGHT);
    if (picture) {
        ctx.filter = blur ? `blur(${blur}px)` : "none";
        cover(ctx, picture, -blur * 2, -blur * 2, WIDTH + blur * 4, HEIGHT + blur * 4);
        ctx.filter = "none";
    }
    if (veil) { ctx.fillStyle = `rgba(0, 0, 0, ${veil})`; ctx.fillRect(0, 0, WIDTH, HEIGHT) }

    layers.forEach(({ type, x, y, w, h, angle = 0, opacity = 1, form, color = "#FFFFFF", color2, border = 0, borderColor = "#FFFFFF", shadow, size, weight, align, image }, index) => {
        ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.rotate(angle * TAU / 360); ctx.globalAlpha = opacity;
        if (shadow) { ctx.shadowColor = "rgba(0, 0, 0, 0.55)"; ctx.shadowBlur = 24; ctx.shadowOffsetY = 6 }

        if (type == "text") {
            const rows = (lines[index] ?? "").split("\n"), step = size * LINE_HEIGHT;
            rows.forEach((row, at) => write(ctx, row, { center: 0, right: w / 2 }[align] ?? -w / 2, (at - (rows.length - 1) / 2) * step + size * 0.35, { size, weight, max: w, min: size * 0.4, color, align, emojis }));
        }
        else {
            const picture = type == "avatar" ? avatar : type == "image" ? images?.get(image) : null;
            // une image garde sa transparence : pas de couleur dessous
            if (type != "image") { outline(ctx, form, w, h); ctx.fillStyle = gradient(ctx, [-w / 2, -h / 2], [w / 2, h / 2], color, color2 || color); ctx.fill() }
            if (type != "image" || form != "rect") ctx.shadowColor = "transparent";
            if (picture) { ctx.save(); if (form != "rect") { outline(ctx, form, w, h); ctx.clip() } cover(ctx, picture, -w / 2, -h / 2, w, h); ctx.restore() }
            if (border) { ctx.shadowColor = "transparent"; ctx.strokeStyle = borderColor; ctx.lineWidth = border; ctx.lineJoin = "round"; outline(ctx, form, Math.max(w - border, 1), Math.max(h - border, 1)); ctx.stroke() }
        }
        ctx.restore();
    });
};

/** L'ordre est celui des numéros enregistrés dans les configurations : on ajoute à la fin */
const THEMES = [diagonal, glass, waves, portrait, ticket, comic, polaroid];
const NAMES = { fr: ["Diagonale", "Verre", "Vagues", "Portrait", "Billet", "BD", "Polaroïd"], en: ["Diagonal", "Glass", "Waves", "Portrait", "Ticket", "Comic", "Polaroid"] };
export const THEME_COUNT = THEMES.length;
export const themeName = (theme, locale = "en") => `${theme + 1} · ${(NAMES[locale.split("-")[0]] ?? NAMES.en)[theme]}`;
/** Ce réglage donne-t-il une carte ? -1 : aucune */
export const hasCard = ({ design, custom }) => design == CUSTOM ? !!custom : design >= 0 && design < THEME_COUNT;

/**
 * @param {CanvasRenderingContext2D} ctx - canvas de 1200 x 500, police Lexend déjà chargée
 * @param {number} theme
 * @param {{ avatar?: CanvasImageSource, background?: CanvasImageSource, accent: string, color: string, locale?: string, emojis?: Map<string, CanvasImageSource>, texts: { welcome: string, name: string, guild: string, server: string, count: string, member: string, rules: string, date: string } }
 *   | { avatar?: CanvasImageSource, card: Object, images?: Map<string, CanvasImageSource>, emojis?: Map<string, CanvasImageSource>, lines: string[] }} data - la seconde forme pour CUSTOM : `lines[i]` est le texte de l'élément i, variables remplacées
 */
export const drawWelcomeCard = (ctx, theme, data) => {
    ctx.save();
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    ctx.beginPath(); ctx.roundRect(0, 0, WIDTH, HEIGHT, 28); ctx.clip();
    (theme == CUSTOM ? custom : THEMES[theme])(ctx, data);
    ctx.restore();
};

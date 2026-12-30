import { useContext, useEffect, useRef } from "react"
import { useTranslation } from "react-i18next";
import { VariableExamples, useFilled } from "./variables";
import lexend from "../../assets/fonts/lexend.woff2";
import { CUSTOM, HEIGHT, WIDTH, cleanName, drawWelcomeCard, formatCount, hasCard, loadEmojis } from "../../utils/welcomeCards.mjs";

const DEFAULT_BACKGROUND = "https://i.imgur.com/0QIj93P.png"

/** Gardées : l'éditeur redessine à chaque mouvement de la souris */
const images = new Map()
const loadImage = (url) => {
    if (!url) return Promise.resolve(null)
    if (!images.has(url)) images.set(url, new Promise(resolve => {
        const image = new Image()
        image.onload = () => resolve(image)
        image.onerror = () => { images.delete(url); resolve(null) }
        image.src = url
    }))
    return images.get(url)
}

let font
const loadFont = () => font ??= new FontFace("Lexend", `url(${lexend})`, { weight: "100 900" }).load().then(face => document.fonts.add(face)).catch(() => { })

/** La carte telle que le bot l'enverra : welcomeCards.mjs est commun aux deux. `guild` : configuration.welcome.guild */
export const CardCanvas = ({ guild, user, name }) => {
    const { t, i18n: { language } } = useTranslation(), { membercount = 1250 } = useContext(VariableExamples), filled = useFilled("welcome")
    const canvas = useRef(null), last = useRef(0)

    const themeData = async () => {
        const count = formatCount(membercount, language), server = cleanName(name) || name, onServer = t("dashboard.welcome.render.onGuild", { guild: server, interpolation: { escapeValue: false } })
        const texts = {
            welcome: t("dashboard.welcome.render.welcome"), name: cleanName(user?.global_name) || user?.username || "Wumpus", guild: server,
            server: onServer.charAt(0).toLowerCase() + onServer.slice(1), count: `#${count}`, date: new Date().toLocaleDateString(language, { dateStyle: "long" }),
            member: t("dashboard.welcome.render.youarethe", { number: count }), rules: t("dashboard.welcome.render.readRules")
        }
        const [background, emojis] = await Promise.all([loadImage(guild.background).then(image => image ?? loadImage(DEFAULT_BACKGROUND)), loadEmojis(texts, loadImage)])
        return { background, emojis, texts, locale: language, accent: guild.colorAmbiance || "#fb0f32", color: guild.colorText || "#FFFFFF" }
    }

    const customData = async () => {
        const { custom: card } = guild, lines = card.layers.map(({ type, text }) => type === "text" ? filled(text).split("\n").map(cleanName).join("\n") : "")
        const urls = [...new Set([card.image, ...card.layers.map(layer => layer.image)].filter(Boolean))]
        return { card, lines, emojis: await loadEmojis(lines, loadImage), images: new Map(await Promise.all(urls.map(async (url) => [url, await loadImage(url)]))) }
    }

    useEffect(() => {
        const turn = ++last.current, design = Number(guild?.design ?? 0), draw = async () => {
            const [avatar, data] = hasCard({ ...guild, design }) ? await Promise.all([
                loadImage(user?.avatar ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.webp?size=512` : "https://cdn.discordapp.com/embed/avatars/0.png"),
                design === CUSTOM ? customData() : themeData(), loadFont()
            ]) : []
            // un réglage a changé pendant le chargement : seule la dernière carte est dessinée
            if (turn !== last.current || !canvas.current) return
            const ctx = canvas.current.getContext("2d")
            if (data) return drawWelcomeCard(ctx, design, { avatar, ...data })

            ctx.reset()
            ctx.fillStyle = "rgba(0, 0, 0, 0.5)"
            ctx.fillRect(0, 0, WIDTH, HEIGHT)
            ctx.textBaseline = "middle"
            ctx.textAlign = "center"
            ctx.font = "bold 70px Arial"
            ctx.fillStyle = "#FFFFFF"
            ctx.fillText(t("dashboard.welcome.render.cardDisable"), WIDTH / 2, HEIGHT / 2)
        }
        draw()
    }, [guild, user, name, language, membercount])

    return <canvas width={WIDTH} height={HEIGHT} ref={canvas} />
}

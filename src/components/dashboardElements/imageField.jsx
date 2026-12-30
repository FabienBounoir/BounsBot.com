import { Form } from 'react-bootstrap/'
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { useBot } from "./bot";

const MAX_FILE = 700_000

const read = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = reject
    reader.readAsDataURL(file)
})
/** Trop lourde pour le bot : 1600 pixels au plus, en JPEG */
const shrink = async (file) => {
    const image = await createImageBitmap(file), scale = Math.min(1, 1600 / Math.max(image.width, image.height)), canvas = document.createElement("canvas")
    canvas.width = Math.round(image.width * scale)
    canvas.height = Math.round(image.height * scale)
    canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL("image/jpeg", 0.85)
}

export const ImageField = ({ guildId, label, value, onChange }) => {
    const { t } = useTranslation();
    const { busy, run } = useBot(guildId)
    const send = async (event) => {
        const [file] = event.target.files
        event.target.value = ""
        if (!file) return
        const data = await (file.size > MAX_FILE && file.type !== "image/gif" ? shrink(file) : read(file)).catch(() => null)
        // une image en base64 pèse un tiers de plus
        if (!data || data.length > MAX_FILE * 4 / 3 + 100) return toast.error(t("dashboard.templates.fileTooBig"))
        const link = await run("uploadImage", { data }, { quiet: true })
        if (link) onChange(link)
    }
    return (
        <div className="templateImage">
            {value && <img src={value} alt="" height="38" />}
            <Form.Control aria-label={label} placeholder="https://i.imgur.com/….png" value={value ?? ""} onChange={(event) => onChange(event.target.value.trim())} />
            <label className="cancelButton">{busy ? "…" : t("dashboard.templates.chooseFile")}<input type="file" hidden accept="image/png,image/jpeg,image/gif" disabled={busy} onChange={send} /></label>
        </div>
    )
}

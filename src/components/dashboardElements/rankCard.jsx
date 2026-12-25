import { useEffect, useRef, useState } from "react"
import { useTranslation } from "react-i18next";
import * as guildsAPI from "../../utils/API/guildsAPI";
import LoadingComponent from "../loading/LoadingComponent.jsx";
import { toast } from "sonner";
import { useBot, useBotData } from "./bot";
import { Setting, Toggle } from "./settings";

const SIZE = { width: 1868, height: 564 }, MAX_BYTES = 650_000

/** Recadre l'image au centre, à la taille attendue par le bot @returns {Promise<string>} en base64 */
const cropImage = async (file) => {
    const image = await createImageBitmap(file)
    const scale = Math.max(SIZE.width / image.width, SIZE.height / image.height)
    const width = SIZE.width / scale, height = SIZE.height / scale
    const canvas = Object.assign(document.createElement("canvas"), SIZE)
    canvas.getContext("2d").drawImage(image, (image.width - width) / 2, (image.height - height) / 2, width, height, 0, 0, SIZE.width, SIZE.height)
    for (const quality of [0.9, 0.75, 0.6, 0.4]) {
        const data = canvas.toDataURL("image/jpeg", quality).split(",")[1]
        if (data.length < MAX_BYTES || quality === 0.4) return data
    }
}

export const RankCard = () => {
    const { t } = useTranslation();
    const { data, setData, state, reload } = useBotData("user", "readCard")
    const { busy, run } = useBot("user")
    const [form, setForm] = useState(null)
    const [preview, setPreview] = useState(null)
    const [drawing, setDrawing] = useState(false)
    const [failed, setFailed] = useState(false)
    const input = useRef(null)

    useEffect(() => { if (data) setForm({ colors: data.colors, opacity: data.opacity, always: data.always }) }, [data])

    const look = form && JSON.stringify([form.colors, form.opacity, data?.banner])
    useEffect(() => {
        if (!look) return
        let last = true
        // une image à la fois, une fois les réglages posés
        const timer = setTimeout(async () => {
            setDrawing(true)
            const card = await guildsAPI.bot("user", "previewCard", { colors: form.colors, opacity: form.opacity }).catch(error => console.error("Preview error", error))
            if (!last) return
            if (card) setPreview(card.image)
            setFailed(!card)
            setDrawing(false)
        }, 500)
        return () => { last = false; clearTimeout(timer) }
    }, [look])

    if (!data || !form) return <LoadingComponent error={state === "ERROR"} errorMessage={t("account.card.unavailable")} onRetry={reload} />

    const act = async (action, values) => {
        const result = await run(action, values)
        if (result) setData(result)
    }
    const upload = async (file) => {
        if (!file) return
        const image = await cropImage(file).catch(() => null)
        input.current.value = ""
        if (!image) return toast.error(t("dashboard.botError.BAD_IMAGE"))
        await act("setBanner", { image })
    }
    const setColor = (index, color) => setForm({ ...form, colors: form.colors.map((old, i) => i === index ? color : old) })
    const changed = JSON.stringify(form) !== JSON.stringify({ colors: data.colors, opacity: data.opacity, always: data.always })

    return (<>
        <div className={"cardPreview" + (drawing ? " drawing" : "")} aria-busy={drawing}>{preview ? <img src={preview} alt={t("account.card.preview")} /> : <span>{t(failed ? "account.card.noPreview" : "account.card.drawing")}</span>}</div>

        <div className="block"><div className="modules">
            <Setting emoji="🖼️" name="accountCard.banner" control={<div className="rowActions">
                {data.custom && <button type="button" className="cancelButton" disabled={busy} onClick={() => act("setBanner", { image: null })}>{t("account.card.reset")}</button>}
                <button type="button" className="saveButton" disabled={busy} onClick={() => input.current.click()}>{t("account.card.choose")}</button>
                <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(event) => upload(event.target.files[0])} />
            </div>} />
            <Setting emoji="🎨" name="accountCard.colors" control={<div className="rowActions">
                {form.colors.map((color, index) => <input key={index} type="color" className="colorInput" aria-label={`${t("dashboard.accountCard.colors.title")} ${index + 1}`} value={color.toLowerCase()} onChange={(event) => setColor(index, event.target.value)} />)}
                {form.colors.length > 1 && <button type="button" className="cancelButton" aria-label={t("account.card.removeColor")} onClick={() => setForm({ ...form, colors: form.colors.slice(0, -1) })}>−</button>}
                {form.colors.length < 3 && <button type="button" className="cancelButton" aria-label={t("account.card.addColor")} onClick={() => setForm({ ...form, colors: [...form.colors, "#ffffff"] })}>+</button>}
            </div>} />
            {data.custom && <Setting emoji="🌫️" name="accountCard.opacity" control={<input type="range" className="rangeInput" min="0" max="10" aria-label={t("dashboard.accountCard.opacity.title")} value={form.opacity} onChange={(event) => setForm({ ...form, opacity: Number(event.target.value) })} />} />}
            <Setting emoji="📌" name="accountCard.always" control={<Toggle label={t("dashboard.accountCard.always.title")} checked={form.always} onChange={(always) => setForm({ ...form, always })} />} />
        </div></div>
        <div className="rowActions formActions">
            <button type="button" className="cancelButton" disabled={!changed || busy} onClick={() => setForm({ colors: data.colors, opacity: data.opacity, always: data.always })}>{t("dashboard.cancel")}</button>
            <button type="button" className="saveButton" disabled={!changed || busy} onClick={() => act("saveCard", form)}>{t("dashboard.save")}</button>
        </div>
    </>)
}

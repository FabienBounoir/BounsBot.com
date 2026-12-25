import { useEffect, useRef } from "react"
import { Link } from "react-router-dom"
import { useTranslation } from "react-i18next";
import { docsUrl } from "../../utils/docs";
import { defaultAvatar, fallbackImage } from "../../utils/fallbackImage";

const Icon = ({ children }) => <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>

const LINKS = [
    ["description", <><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6" /></>],
    ["card", <><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="8.5" cy="11" r="2" /><path d="M13 10h5M13 14h5M6 16h5" /></>],
    ["reminders", <><circle cx="12" cy="13" r="8" /><path d="M12 9v4l3 2M5 3 2 6M19 3l3 3" /></>],
    ["birthday", <><path d="M4 21h16v-8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8zM4 16c2.5 2 5.5 2 8 0s5.5-2 8 0M12 11V7M12 4v.01" /></>],
    ["privacy", <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z" />],
]

/** Bouton du compte et son menu, en haut à droite. Sur téléphone, `open` ouvre le menu du site */
export const AccountMenu = ({ user, open, setOpen, onLogout }) => {
    const { t } = useTranslation();
    const root = useRef(null)
    const avatar = user?.avatar ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.webp?size=80` : defaultAvatar(0)
    const name = user?.global_name || user?.username

    useEffect(() => {
        if (!open) return
        // le menu du téléphone est hors de ce bloc : ses liens doivent rester cliquables
        const outside = (event) => { if (!event.target.closest(".compte")) setOpen(false) }
        const escape = (event) => { if (event.key === "Escape") { setOpen(false); root.current?.querySelector("button").focus() } }
        document.addEventListener("pointerdown", outside)
        document.addEventListener("keydown", escape)
        return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", escape) }
    }, [open])

    return (
        <div className="account" ref={root}>
            <button type="button" className="accountButton" aria-expanded={open} aria-label={t("account.menu.open")} onClick={() => setOpen(!open)}>
                <img src={avatar} alt="" width="32" height="32" onError={fallbackImage(defaultAvatar(0))} />
                <span>{name}</span>
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
            </button>
            {open && <div className="accountMenu">
                <div className="accountHeader">
                    <img src={avatar} alt="" width="40" height="40" onError={fallbackImage(defaultAvatar(0))} />
                    <div><strong>{name}</strong><small>@{user?.username}</small></div>
                </div>
                <hr />
                {LINKS.map(([url, icon]) => <Link key={url} to={`/dashboard/user/${url}`} onClick={() => setOpen(false)}><Icon>{icon}</Icon>{t(`dashboard.pages.${url}`)}</Link>)}
                <hr />
                <a href={docsUrl()} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)}><Icon><path d="M5 4h10a4 4 0 0 1 4 4v12H8a3 3 0 0 1-3-3V4zM5 17a3 3 0 0 1 3-3h11" /></Icon>{t("docs.title")}</a>
                <button type="button" className="logout" onClick={onLogout}><Icon><path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9" /></Icon>{t("title.disconnect")}</button>
            </div>}
        </div>
    )
}

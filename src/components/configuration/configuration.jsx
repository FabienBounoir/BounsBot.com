import { lazy, Suspense, useState, useEffect, useRef } from "react"
import Avatar from "../avatar/avatar";
import { useParams, Link, useNavigate } from 'react-router-dom';
import * as guildsAPI from "../../utils/API/guildsAPI";
import { docsUrl } from "../../utils/docs";

import "./_configuration.css";
import "../dashboardElements/_dashboardElements.css";

import isEqual from 'lodash/isEqual';
import { Toaster, toast } from 'sonner'
import { useStore } from "../../utils/store";
import { useTranslation } from "react-i18next";
import ErrorBoundary from "../ErrorBoundary";
import LoadingComponent from "../loading/LoadingComponent";
import { clearSession } from "../../utils/API/request";
import { VariableExamples } from "../dashboardElements/variables";

const page = (load, name) => lazy(() => load().then(module => ({ default: module[name] })))

/** Pages d'un serveur, chargées à l'ouverture. `docs` : page de la documentation, `isNew` : signalée dans le menu */
const MENU = [
    ["global", {
        dashboard: { component: page(() => import("../dashboardElements/dashboard"), "Dashboard"), docs: "dashboard" },
        members: { component: page(() => import("../dashboardElements/members"), "Members"), docs: "infos-membres", isNew: true },
        journal: { component: page(() => import("../dashboardElements/journal"), "Journal"), docs: "dashboard", isNew: true },
    }],
    ["manageGuild", {
        welcome: { component: page(() => import("../dashboardElements/welcome"), "Welcome"), docs: "bienvenue" },
        verification: { component: page(() => import("../dashboardElements/verification"), "Verification"), docs: "verification", isNew: true },
        rename: { component: page(() => import("../dashboardElements/rename"), "Rename"), docs: "pseudos" },
        channels: { component: page(() => import("../dashboardElements/channels"), "Channels"), docs: "salons" },
        voice: { component: page(() => import("../dashboardElements/voice"), "Voice"), docs: "vocaux-temporaires", isNew: true },
        commands: { component: page(() => import("../dashboardElements/commands"), "Commands"), docs: "commandes-optionnelles", isNew: true },
    }],
    ["security", {
        moderation: { component: page(() => import("../dashboardElements/moderation"), "Moderation"), docs: "sanctions" },
        automod: { component: page(() => import("../dashboardElements/automod"), "AutoMod"), docs: "automod", isNew: true },
        infractions: { component: page(() => import("../dashboardElements/infractions"), "Infractions"), docs: "sanctions" },
        logs: { component: page(() => import("../dashboardElements/logs"), "Logs"), docs: "logs" },
        tickets: { component: page(() => import("../dashboardElements/tickets"), "Tickets"), docs: "tickets" },
    }],
    ["community", {
        levels: { component: page(() => import("../dashboardElements/levels"), "LevelsConfig"), docs: "niveaux" },
        community: { component: page(() => import("../dashboardElements/community"), "Community"), docs: "anniversaires", isNew: true },
        activities: { component: page(() => import("../dashboardElements/activities"), "Activities"), docs: "concours", isNew: true },
    }],
    ["utility", {
        recurrents: { component: page(() => import("../dashboardElements/recurrents"), "Recurrents"), docs: "messages-programmes" },
        templates: { component: page(() => import("../dashboardElements/templates"), "Templates"), docs: "templates", isNew: true },
        guild_message: { component: page(() => import("../dashboardElements/send"), "Send"), docs: "dashboard" },
    }],
]
/** Pages de la personne connectée */
const USER_MENU = {
    description: { component: page(() => import("../dashboardElements/profile"), "Profile"), docs: "" },
    card: { component: page(() => import("../dashboardElements/rankCard"), "RankCard"), docs: "niveaux", isNew: true },
    reminders: { component: page(() => import("../dashboardElements/reminders"), "Reminders"), docs: "rappels", isNew: true },
    birthday: { component: page(() => import("../dashboardElements/birthday"), "Birthday"), docs: "anniversaires", isNew: true },
    privacy: { component: page(() => import("../dashboardElements/privacy"), "Privacy"), docs: "donnees", isNew: true },
}
const PAGES = Object.assign({}, ...MENU.map(([, pages]) => pages))

export const Configuration = (props) => {
    const { t } = useTranslation();

    const { id, typeconfig } = useParams();
    const [guild, setGuild] = useState({})
    const [activeGuild, setActiveGuild] = useState(id || "user")
    const [user, setUser] = useState({})
    const [type, setType] = useState(typeconfig.toLowerCase() || "description")
    const [configGuildSelected, setConfigGuildSelected] = useState({})
    const [configGuildUpdateSelected, setConfigGuildUpdateSelected] = useState({})
    const [channels, setChannels] = useState([])
    const [roles, setRoles] = useState([])
    const [guildInfo, setGuildInfo] = useState({})
    const [loading, setLoading] = useState("LOADING")
    const [errorMessage, setErrorMessage] = useState("")
    const [offline, setOffline] = useState(false)
    const lastGuild = useRef(null)
    const openedGuild = useRef(null)
    const navigate = useNavigate();

    const [open, setOpen] = useState(true)
    const [state, dispatch] = useStore();

    const [loadingChargement, setLoadingChargement] = useState(false);

    let resetChange = () => {
        setConfigGuildUpdateSelected(configGuildSelected)
    }

    let updateConfig = async () => {
        setLoadingChargement(true)

        const diff = Object.fromEntries(Object.entries(configGuildUpdateSelected).filter(([key, value]) => !isEqual(value, configGuildSelected[key])))

        try {
            await guildsAPI.updateConfiguration(activeGuild, diff)
        } catch (error) {
            toast.error(t(error.status === 503 ? "dashboard.error.bot" : "dashboard.error.save"))
            setLoadingChargement(false)
            return console.log("Save Configuration Error", error)
        }

        // un autre serveur a été ouvert pendant l'enregistrement
        if (openedGuild.current !== activeGuild) return
        if (offline) toast.info(t("dashboard.offline.saved"))
        setConfigGuildSelected(configGuildUpdateSelected)
        setLoadingChargement(false)
    }

    /** Réglage déjà enregistré par le bot : les changements en attente ne sont pas perdus */
    const applySaved = (update) => {
        if (openedGuild.current !== activeGuild) return
        setConfigGuildSelected(previous => ({ ...previous, ...update(previous) }))
        setConfigGuildUpdateSelected(previous => ({ ...previous, ...update(previous) }))
    }

    /** Un salon vient d'être créé depuis le site */
    const reloadGuild = async () => {
        const info = await guildsAPI.getElement(activeGuild, 'all').catch(() => null)
        if (!info || info.offline || openedGuild.current !== activeGuild) return
        setChannels(info.channels.filter(Boolean))
        setRoles(info.roles.filter(Boolean))
    }

    useEffect(() => {
        const diff = !isEqual(configGuildSelected, configGuildUpdateSelected)

        props.setChangeNotSave(diff)
    }, [configGuildUpdateSelected, configGuildSelected])

    const getData = async () => {
        lastGuild.current = activeGuild
        setLoading("LOADING")

        try {
            const [info, configuration] = await Promise.all([
                guildsAPI.getElement(activeGuild, 'all'),
                guildsAPI.getConfiguration(activeGuild),
            ])
            // un autre serveur a été ouvert entre-temps
            if (lastGuild.current !== activeGuild) return

            const { channels, roles, offline, ...guildInfo } = info ?? {}
            if (!Array.isArray(channels) || !Array.isArray(roles) || !configuration) throw Object.assign(new Error("Empty answer"), { status: 503 })

            setChannels(channels.filter(Boolean))
            setRoles(roles.filter(Boolean))
            setGuildInfo(guildInfo)
            setOffline(!!offline)
            setConfigGuildSelected(configuration)
            setConfigGuildUpdateSelected(configuration)
            setLoading("LOADED")
        }
        catch (error) {
            if (lastGuild.current !== activeGuild) return
            console.error("Load guild error", error)

            if (error.status !== 401) {
                setErrorMessage({ 503: "dashboard.error.bot", 403: "dashboard.error.access" }[error.status] ?? "dashboard.error.load")
                return setLoading("ERROR")
            }

            clearSession()
            dispatch({ logged: false, user: null })
            navigate('/login?status=invalidToken');
        }
    }


    // bot en panne : on guette son retour, sans toucher aux réglages en cours de modification
    useEffect(() => {
        if (!offline || activeGuild === "user") return

        const timer = setInterval(async () => {
            const info = await guildsAPI.getElement(activeGuild, 'all').catch(() => null)
            if (!info || info.offline || lastGuild.current !== activeGuild) return

            setChannels(info.channels)
            setRoles(info.roles)
            setOffline(false)
            toast.success(t("dashboard.offline.back"))
        }, 30000)

        return () => clearInterval(timer)
    }, [offline, activeGuild])

    useEffect(() => {
        // ne jamais proposer d'enregistrer ici les changements faits sur le serveur précédent
        openedGuild.current = activeGuild
        setConfigGuildSelected({})
        setConfigGuildUpdateSelected({})
        if (activeGuild == "user") return

        getData()
        setLoadingChargement(false)

        return () => { }
    }, [activeGuild])


    useEffect(() => {
        setActiveGuild(id || "user")
        setType(typeconfig.toLowerCase() || "description")
        if (props.guilds && props.guilds.length > 0) {
            setGuild(props.guilds.find(guild => guild.id === id))
        }

        if (props.user) {
            setUser(props.user)
        }

        return () => { }

    }, [id, typeconfig, props.guilds])

    useEffect(() => {
        if (props.user) {
            setUser(props.user)
        }

        return () => { }
    }, [props.user])

    /** page inconnue : le tableau de bord */
    const pages = activeGuild === "user" ? USER_MENU : PAGES
    const current = pages[type] ? type : Object.keys(pages)[0]

    const getHeaderType = () => {
        if (activeGuild === "user" ? user?.avatar : guild?.icon || guildInfo?.banner) {
            return 'withBanner'
        }

        return 'withoutBanner'
    }

    const renderListingGuildConfiguration = () => {
        return (<header className={getHeaderType()} style={{ backgroundImage: `url(${guildInfo && guildInfo?.banner ? guildInfo?.banner : `"https://cdn.discordapp.com/icons/${guild?.id}/${guild?.icon}.webp?size=1024"`})` }}>
            <p>{guild?.name}</p>
        </header>)
    }

    const renderListingUserConfiguration = () => {
        return (<header className={getHeaderType()} style={{ backgroundImage: `url("https://cdn.discordapp.com/avatars/${user?.id}/${user?.avatar}.webp?size=1024")` }}>
            <p>{user?.global_name || user?.username}</p>
        </header>
        )
    }

    const renderListingConfig = () => {
        const link = (url, isNew) => (
            <Link key={url} onClick={() => triggerListServer(false)} to={`/dashboard/${activeGuild}/${url}`}><li className={"element " + (current === url ? "active" : "")}>
                <div>
                    <p>{t(`dashboard.pages.${url}`)}</p>
                    {isNew && <p className="newModule">NEW</p>}
                </div>
            </li></Link>
        )
        const title = (name) => <li key={`title-${name}`} className="title"><div><p>{t(`dashboard.menu.${name}`)}</p></div></li>
        if (activeGuild === "user") return [title("account"), ...Object.entries(USER_MENU).map(([url, { isNew }]) => link(url, isNew))]

        return MENU.flatMap(([name, pages]) => [title(name), ...Object.entries(pages).map(([url, { isNew }]) => link(url, isNew))])
    }

    const renderConfigComponent = () => {
        const Page = pages[current].component

        return (
            <Suspense fallback={<LoadingComponent />}><VariableExamples.Provider value={{ user: props.user?.global_name || props.user?.username, server: guild?.name, membercount: guildInfo?.memberCount }}>
                <Page guildId={id} configuration={configGuildUpdateSelected} setConfiguration={setConfigGuildUpdateSelected} updateConfiguration={setConfigGuildUpdateSelected} applySaved={applySaved} reloadGuild={reloadGuild}
                    dirty={props.changeNotSave} channels={channels} roles={roles} rolesGuild={roles} loading={loading} offline={offline}
                    user={props.user} guilds={props.guilds} name={guild?.name} iconLink={guild?.icon ? `https://cdn.discordapp.com/icons/${guild?.id}/${guild?.icon}.gif?size=256` : null} />
            </VariableExamples.Provider></Suspense>
        )
    }

    const triggerListServer = (etat) => {
        if (!etat) {
            setOpen(!open)
        }
        else {
            setOpen(etat)
        }

        if (open) {
            document.getElementsByClassName("configuration_list")[0].classList.add("close")
            document.getElementsByClassName("servers")[0].classList.add("close")
            document.getElementsByClassName("config")[0].classList.add("disabledConfig")
        }
        else {
            document.getElementsByClassName("configuration_list")[0].classList.remove("close")
            document.getElementsByClassName("servers")[0].classList.remove("close")
            document.getElementsByClassName("config")[0].classList.remove("disabledConfig")
        }
    }

    return (<>
        <div className="configuration_list">
            {id !== "user" ? renderListingGuildConfiguration() : renderListingUserConfiguration()}
            <ul className="configList">
                {renderListingConfig()}
            </ul>

        </div>

        <div onClick={() => { triggerListServer() }} className="buttonMenu"><span className={open ? "rotate" : ""}>
            <svg className="arrow" version="1.1" xmlns="http://www.w3.org/2000/svg" x="0px" y="0px" width="15px" height="15px" viewBox="0 0 30.021 30.021"><path d="M29.069,22.276c-0.791,0.932-1.917,1.409-3.052,1.409c-0.913,0-1.834-0.312-2.587-0.949l-8.42-7.152l-8.42,7.151 c-1.683,1.43-4.208,1.225-5.639-0.459c-1.43-1.686-1.224-4.208,0.46-5.64l11.01-9.351c1.493-1.269,3.686-1.269,5.178,0 l11.011,9.351C30.294,18.068,30.499,20.591,29.069,22.276z" fill="var(--color-principal)" /></svg>
        </span> </div >
        <div className="config">
            <div className="configTitle">
                <h2>{t(`dashboard.pages.${current}`)}</h2>
                <a href={docsUrl(pages[current].docs)} target="_blank" rel="noopener noreferrer">📖 {t("docs.title")}</a>
            </div>
            {offline && activeGuild !== "user" && loading === "LOADED" && <div className="offlineBanner" role="status">⚠️ {t("dashboard.offline.banner")}</div>}
            {activeGuild !== "user" && loading === "ERROR" ?
                <LoadingComponent error errorMessage={t(errorMessage)} onRetry={getData} /> :
                <ErrorBoundary key={`${id}-${current}`}>{renderConfigComponent()}</ErrorBoundary>}
            <div id="card" className={"cardSave" + (props.changeNotSave ? " hidden" : " closeCardSave")} ><div className="saveConfig"><div style={{ display: "flex", alignItems: "center", flexDirection: "row", gap: "0.3em" }}><Avatar classElement="logoChangement" width="30" height="28" /> {t("dashboard.changeDetected")}</div><div className="buttonContainer"><button className="cancelButton" disabled={loadingChargement} type="button" onClick={() => { resetChange() }}>{t("dashboard.cancel")}</button><button className="saveButton" type="button" disabled={loadingChargement} onClick={updateConfig}>{t("dashboard.save")}</button></div></div></div>
        </div>
        <Toaster richColors expand={false} position="top-center" />
    </>
    )
}




import { useState, useEffect, useRef } from "react"
import Avatar from "../avatar/avatar";
import { useParams, Link } from 'react-router-dom';
import { Dashboard } from "../dashboardElements/dashboard.jsx";
import { Logs } from "../dashboardElements/logs.jsx";
import { Welcome } from "../dashboardElements/welcome.jsx";
import { Send } from "../dashboardElements/send.jsx";
import { Musique } from "../dashboardElements/musique.jsx";
import { InfoDashboard } from "../dashboardElements/infoDashboard.jsx";
import { LevelsConfig } from "../dashboardElements/levels.jsx";
import { Rename } from "../dashboardElements/rename";
import * as guildsAPI from "../../utils/API/guildsAPI";

import { useNavigate } from 'react-router-dom';

import "./_configuration.css";
import "../dashboardElements/_dashboardElements.css";

import isEqual from 'lodash/isEqual';
import { Toaster, toast } from 'sonner'
import { useStore } from "../../utils/store";
import { useTranslation } from "react-i18next";
import { Moderation } from "../dashboardElements/moderation";
import { Infractions } from "../dashboardElements/infractions";
import { Tickets } from "../dashboardElements/tickets";
import { Channels } from "../dashboardElements/channels";
import { Recurrents } from "../dashboardElements/recurrents";
import ErrorBoundary from "../ErrorBoundary";
import LoadingComponent from "../loading/LoadingComponent";
import { clearSession } from "../../utils/API/request";

export const Configuration = (props) => {
    const { t } = useTranslation();

    const { id, typeconfig } = useParams();
    const [guild, setGuild] = useState({})
    const [activeGuild, setActiveGuild] = useState(id || "user")
    const [user, setUser] = useState({})
    const [type, setType] = useState(typeconfig.toLowerCase() || "description")
    const [menu, setMenu] = useState([])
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

    const updateMenu = () => {
        if (activeGuild !== "user") {
            setMenu([
                {
                    "name": "dashboard.menu.global",
                    "elements": [
                        {
                            "name": "dashboard.menu.dashboard",
                            "url": "dashboard"
                        }
                    ]
                },
                {
                    "name": "dashboard.menu.manageGuild",
                    "elements": [
                        {
                            "name": "dashboard.menu.welcome",
                            "url": "welcome"
                        },
                        {
                            "name": "dashboard.menu.rename",
                            "url": "rename"
                        },
                        {
                            "name": "dashboard.menu.level",
                            "url": "levels"
                        },
                        {
                            "name": "dashboard.menu.tickets",
                            "url": "tickets",
                            "new": true
                        },
                        {
                            "name": "dashboard.menu.channels",
                            "url": "channels",
                            "new": true
                        },
                        {
                            "name": "dashboard.menu.logs",
                            "url": "logs"
                        },
                        {
                            "name": "dashboard.menu.moderation",
                            "url": "moderation"
                        },
                        {
                            "name": "dashboard.menu.infractions",
                            "url": "infractions"
                        }
                    ]
                },
                {
                    "name": "dashboard.menu.utility",
                    "elements": [
                        {
                            "name": "dashboard.menu.recurrents",
                            "url": "recurrents",
                            "new": true
                        },
                        {
                            "name": "dashboard.menu.sendMessage",
                            "url": "guild_message"
                        }
                    ]
                }
            ])
        }
        else {
            setMenu([
                {
                    "name": "dashboard.menu.dashboard",
                    "elements": [{
                        "name": "dashboard.menu.information",
                        "url": "description",
                    }]
                }
            ])
        }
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
        updateMenu()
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
        let list = []
        for (let i = 0; i < menu.length; i++) {
            list.push(<li key={i} className="title">
                <div>
                    <p>{t(menu[i].name)}</p>
                </div>
            </li>);

            for (let j = 0; j < menu[i].elements.length; j++) {
                list.push(<Link key={i + "-" + j} onClick={() => triggerListServer(false)} to={`/dashboard/${activeGuild}/` + menu[i].elements[j].url}><li className={"element " + (type === menu[i].elements[j].url ? "active" : "")}>
                    <div>
                        <p>{t(menu[i].elements[j].name)}</p>
                        {menu[i].elements[j].new && <p className="newModule">NEW</p>}
                    </div>
                </li></Link>)
            }
        }

        return list;
    }

    const renderConfigComponent = () => {
        //check if element url in config is equal to type
        let element = menu.find(element => element.elements.find(element => element.url === type))
        if (!element && activeGuild !== "user") {
            return <Dashboard guildId={id} configuration={configGuildUpdateSelected} updateConfiguration={setConfigGuildUpdateSelected} channels={channels} loading={loading} />
        }

        switch (type) {
            case "description":
                return <InfoDashboard />;
            case "dashboard":
                return <Dashboard guildId={id} configuration={configGuildUpdateSelected} updateConfiguration={setConfigGuildUpdateSelected} channels={channels} loading={loading} />;
            case "logs":
                return <Logs guildId={id} configuration={configGuildUpdateSelected} updateConfiguration={setConfigGuildUpdateSelected} channels={channels} loading={loading} />;
            case "welcome":
                return <Welcome guildId={id} configuration={configGuildUpdateSelected} setConfiguration={setConfigGuildUpdateSelected} channels={channels} rolesGuild={roles} loading={loading} user={props.user} name={guild?.name} iconLink={guild?.icon ? `https://cdn.discordapp.com/icons/${guild?.id}/${guild?.icon}.gif?size=256` : null} />;
            case "guild_message":
                return <Send guildId={id} channels={channels} loading={loading} offline={offline} />;
            case "levels":
                return <LevelsConfig guildId={id} configuration={configGuildUpdateSelected} setConfiguration={setConfigGuildUpdateSelected} channels={channels} roles={roles} loading={loading} />;
            case "tickets":
                return <Tickets guildId={id} configuration={configGuildUpdateSelected} setConfiguration={setConfigGuildUpdateSelected} channels={channels} roles={roles} loading={loading} />;
            case "channels":
                return <Channels guildId={id} configuration={configGuildUpdateSelected} setConfiguration={setConfigGuildUpdateSelected} channels={channels} roles={roles} loading={loading} />;
            case "recurrents":
                return <Recurrents guildId={id} channels={channels} loading={loading} />;
            case "rename":
                return <Rename guildId={id} configuration={configGuildUpdateSelected} setConfiguration={setConfigGuildUpdateSelected} loading={loading} />;
            case "musique":
                return <Musique guildId={id} />;
            case "moderation":
                return <Moderation guildId={id} configuration={configGuildUpdateSelected} loading={loading} updateConfiguration={setConfigGuildUpdateSelected} />;
            case "infractions":
                return <Infractions guildId={id} loading={loading} updateConfiguration={setConfigGuildUpdateSelected} />;
            default:
                return <h1 style={{ color: "red" }} >{type}</h1>;
        }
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
            {(() => {
                const page = menu.flatMap(({ elements }) => elements).find(({ url }) => url === type)
                return page && <h2 className="configTitle">{t(page.name)}</h2>
            })()}
            {offline && activeGuild !== "user" && loading === "LOADED" && <div className="offlineBanner" role="status">⚠️ {t("dashboard.offline.banner")}</div>}
            {activeGuild !== "user" && loading === "ERROR" ?
                <LoadingComponent error errorMessage={t(errorMessage)} onRetry={getData} /> :
                <ErrorBoundary key={`${id}-${type}`}>{renderConfigComponent()}</ErrorBoundary>}
            <div id="card" className={"cardSave" + (props.changeNotSave ? " hidden" : " closeCardSave")} ><div className="saveConfig"><div style={{ display: "flex", alignItems: "center", flexDirection: "row", gap: "0.3em" }}><Avatar classElement="logoChangement" width="30" height="28" /> {t("dashboard.changeDetected")}</div><div className="buttonContainer"><button className="cancelButton" disabled={loadingChargement} type="button" onClick={() => { resetChange() }}>{t("dashboard.cancel")}</button><button className="saveButton" type="button" disabled={loadingChargement} onClick={updateConfig}>{t("dashboard.save")}</button></div></div></div>
        </div>
        <Toaster richColors expand={false} position="top-center" />
    </>
    )
}




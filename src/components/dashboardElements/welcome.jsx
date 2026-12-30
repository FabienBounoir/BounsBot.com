
import { useState, useEffect } from "react"
import { Form } from 'react-bootstrap/'
import Avatar from "../../components/avatar/avatar";

import LoadingComponent from "../loading/LoadingComponent.jsx";
import { useTranslation } from "react-i18next";
import { VariableField } from "./variables";
import { CardCanvas } from "./cardCanvas";
import { CardEditor, startCards } from "./cardEditor";
import { CUSTOM, THEME_COUNT, themeName } from "../../utils/welcomeCards.mjs";


export const Welcome = ({ guildId, configuration, setConfiguration, channels, rolesGuild, loading, iconLink, name, user }) => {
    const { t, i18n } = useTranslation();
    const [embedNumber] = useState(0) //setEmbedNumber
    const [roles, setRoles] = useState([])

    const [channel, setChannel] = useState([])
    const [roleXp, setRoleXp] = useState("0")

    useEffect(() => {
        setChannel(channels?.filter(channel => channel.type === 0) || [])
    }, [channels])

    useEffect(() => {
        setRoles(rolesGuild?.filter(role => !role.tags?.botId && role.name !== "@everyone") || [])
    }, [rolesGuild])

    useEffect(() => {
        if (roleXp !== "0") {
            updateRoleConfig(roleXp)
        }
        setRoleXp("0")
    }, [roleXp])

    let updateRoleConfig = async (newRole) => {
        // let config = { ...configuration }

        // config.welcome.roles = [...config.ROLE.roles, newRole]

        setConfiguration({ ...configuration, welcomeRole: { ...configuration.welcomeRole, roles: [...configuration.welcomeRole.roles, newRole] } })
    }

    const updateEtatDm = (e) => {
        setConfiguration({ ...configuration, welcome: { ...configuration.welcome, DM: { ...configuration.welcome.DM, active: e.target.checked } } })
    }

    const updateEtatROLE = (e) => {
        setConfiguration({ ...configuration, welcomeRole: { ...configuration.welcomeRole, active: e.target.checked } })
    }

    const updateEtatGuild = (e) => {
        setConfiguration({ ...configuration, welcome: { ...configuration.welcome, guild: { ...configuration.welcome.guild, active: e.target.checked } } })
    }

    const updateEmbedDm = (embedNumber, configElement) => {
        let embeds = JSON.parse(JSON.stringify(configuration.welcome.DM.embeds))

        embeds[embedNumber] = { ...embeds[embedNumber], ...configElement }

        setConfiguration({ ...configuration, welcome: { ...configuration.welcome, DM: { ...configuration.welcome.DM, embeds: embeds } } })
    }

    const updateColorGuild = (color) => {
        setConfiguration({ ...configuration, welcome: { ...configuration.welcome, guild: { ...configuration.welcome.guild, ...color } } })
    }

    const updateSelectMenu = (value) => {
        setConfiguration({ ...configuration, welcome: { ...configuration.welcome, guild: { ...configuration.welcome.guild, channel: value } } })
    }

    const updateGuild = (changes) => {
        setConfiguration({ ...configuration, welcome: { ...configuration.welcome, guild: { ...configuration.welcome.guild, ...changes } } })
    }

    /** Première fois : le visuel part d'un modèle aux couleurs du serveur */
    const updateTheme = (design) => {
        const { guild } = configuration.welcome
        updateGuild(design === CUSTOM && !guild.custom ? { design, custom: startCards(t, guild).glass } : { design })
    }

    let updateContent = (e) => {
        setConfiguration({ ...configuration, welcome: { ...configuration.welcome, guild: { ...configuration.welcome.guild, content: (e.target.value || null) } } })
    }

    let updateDefaultPseudo = (value) => {
        // if (value == "") value = null

        setConfiguration({ ...configuration, welcome: { ...configuration.welcome, guild: { ...configuration.welcome.guild, defaultPseudo: value } } })
    }

    let getChannelForSelector = (allChannel, selectedchannel) => {
        let option = [];

        option.push(<option value={"0"}>⛔️ {t("dashboard.welcome.guild.none")}</option>)

        for (let value of allChannel) {
            if (value.id === selectedchannel) {
                option.push(<option key={value.id} value={value.id} selected>{value.name}</option>)
            }
            else {
                option.push(<option key={value.id} value={value.id}>{value.name}</option>)
            }
        }

        return option;
    }

    let fixRoleConfig = (roles) => {
        setConfiguration({ ...configuration, welcomeRole: { ...configuration.welcomeRole, roles: roles } })
    }

    function decimalToHex(decimal) {
        if (decimal == 0) return "#000000"

        var r = (decimal >> 16) & 255;
        var g = (decimal >> 8) & 255;
        var b = decimal & 255;

        var hexR = r.toString(16).padStart(2, '0');
        var hexG = g.toString(16).padStart(2, '0');
        var hexB = b.toString(16).padStart(2, '0');

        return "#" + hexR + hexG + hexB;
    }



    let moduleRole = () => {
        let rolesModule = []
        for (let role of (configuration?.welcomeRole?.roles || [])) {
            let roleElement = roles.find(r => r.id == role)

            if (roleElement != undefined) {
                rolesModule.push(
                    <div className="roleRenderXP">
                        <span style={{ background: `${decimalToHex(roleElement?.color)}` }}></span>
                        <div>{roleElement?.name}</div>
                    </div>
                )
            }
        }

        rolesModule.push(
            <Form.Select defaultValue={roleXp} onChange={(e) => { setRoleXp(e.target.value) }}>
                {getRolesForSelector(roles, roleXp, configuration?.welcomeRole?.roles)}
            </Form.Select>
        )

        return rolesModule
    }

    let getRolesForSelector = (roles, id, filterRole = []) => {
        let rolesForSelector = []

        if (filterRole) {
            rolesForSelector.push(
                <option value={"0"} selected>{t("dashboard.welcome.guild.giveRole")}</option>
            )
        }

        for (let i = 0; i < roles.length; i++) {
            if (filterRole && filterRole.includes(roles[i].id)) {
                continue
            }


            if (roles[i].id === id) {
                rolesForSelector.push(
                    <option value={roles[i].id} selected>{roles[i].name}</option>
                )
            }
            else {
                rolesForSelector.push(
                    <option value={roles[i].id}>{roles[i].name}</option>
                )
            }
        }

        return rolesForSelector
    }

    // un serveur sans visuel enregistré garde l'aperçu simple
    const isCustom = configuration?.welcome?.guild?.design === CUSTOM && !!configuration.welcome.guild.custom

    return (<>
        {["ERROR", "LOADING"].includes(loading) ? <LoadingComponent error={loading == "ERROR"} errorMessage="Une erreur est survenue" /> :
            <>
                <div className="block padding-1">
                    <div className="infoActive">
                        <h5>{t("dashboard.welcome.category.sendInDm")}</h5>
                        <Form.Check className="picto" type="switch" id="custom-switch success" checked={configuration?.welcome?.DM?.active} onChange={(e) => { updateEtatDm(e) }} />
                    </div>

                    {configuration?.welcome?.DM?.active && <><div className="separator"></div>

                        <div className={"informationConfig" + (configuration?.welcome?.DM?.active ? "" : " welcomeDisable")}>
                            <div className="WelcomeComponente" >
                                <div className="embed">
                                    <div>
                                        <div className="embedAuthor">
                                            {iconLink ?
                                                //on error replace .gif to .webp
                                                <img className="iconEmbed" src={iconLink} alt="icon" onError={(e) => { e.target.src = iconLink.replace(".gif", ".webp") }} />
                                                : <span className="iconEmbed color"></span>}
                                            {name}
                                        </div>
                                        <VariableField variables="welcome" as="textarea" bsPrefix="embedDescripton" maxLength={4096} id="messageWelcome" disabled={!configuration?.welcome?.DM?.active} style={{ Background: "#313442", maxHeight: '300px', minHeight: "100px", resize: configuration?.welcome?.DM?.active ? "vertical" : "none" }} rows="6" placeholder={t("dashboard.welcome.guild.messageplaceholder")} value={configuration?.welcome?.DM.embeds[embedNumber]?.description} onChange={event => { updateEmbedDm(embedNumber, { description: event.target.value }) }} />
                                    </div>
                                    <div>
                                        {iconLink ?
                                            <img className="thumbnailEmbed" src={iconLink} alt="icon" onError={(e) => { e.target.src = iconLink.replace(".gif", ".webp") }} />
                                            : <span className="thumbnailEmbed color"></span>}
                                    </div>
                                </div>
                            </div>
                        </div></>}
                </div>

                <div className={"block padding-1" + (configuration?.welcome?.guild?.active ? "" : " disabled")}>
                    <div className="infoActive">
                        <h5>{t("dashboard.welcome.category.sendInGuild")}</h5>
                        <Form.Check className="picto" type="switch" id="custom-switch success" checked={configuration?.welcome?.guild?.active} onChange={(e) => { updateEtatGuild(e) }} />
                    </div>

                    {configuration?.welcome?.guild?.active && <><div className="separator"></div>

                        <p className="categorie_config" >{t("dashboard.welcome.guild.channel")}</p>

                        <Form.Select style={{ "max-width": "530px" }} defaultValue={configuration?.welcome.guild?.channel} value={configuration?.welcome.guild?.channel} disabled={!configuration?.welcome?.guild?.active} onChange={(event) => { updateSelectMenu(event.target.value) }}>
                            {(() => {
                                return getChannelForSelector(channel, configuration?.welcome?.guild?.channel);
                            })()}
                        </Form.Select>

                        <div className="separator" style={{ "marginTop": "15px" }} ></div>

                        <p className="categorie_config" >{t("dashboard.welcome.guild.message")}</p>

                        <VariableField
                            variables="welcome"
                            as="textarea"
                            maxLength={1900}
                            rows={3}
                            placeholder={t("dashboard.welcome.guild.messageplaceholder")}
                            disabled={!configuration?.welcome?.guild?.active}
                            value={configuration?.welcome?.guild?.content ?? ""}
                            onChange={(event) => { updateContent(event) }}
                        />


                        <div className="separator" style={{ "marginTop": "15px" }} ></div>

                        <div className={"informationWelcomeCanvas" + (configuration?.welcome?.guild?.active ? "" : " welcomeDisable")}>
                            {isCustom ? <CardEditor guildId={guildId} guild={configuration.welcome.guild} user={user} name={name} onChange={(custom) => updateGuild({ custom })} />
                                : <div className="WelcomeComponente"><CardCanvas guild={configuration?.welcome?.guild} user={user} name={name} /></div>}
                            <div className="configWelcomeCanvas">
                                <div style={{ marginBottom: "10px" }}>
                                    <p>{t("dashboard.welcome.guild.themecard")}</p>
                                    <Form.Select value={configuration?.welcome?.guild?.design ?? 0} onChange={(event) => { updateTheme(Number(event.target.value)) }}>
                                        <option value={-1}>⛔️ {t("dashboard.welcome.guild.dontsendcard")}</option>
                                        {Array.from({ length: THEME_COUNT }, (_, theme) => <option key={theme} value={theme}>🃏 {themeName(theme, i18n.language)}</option>)}
                                        <option value={CUSTOM}>🖌️ {t("dashboard.welcome.editor.title")}</option>
                                    </Form.Select>
                                </div>

                                {!isCustom && <><div className="separator"></div>

                                <div >
                                    <p>{t("dashboard.welcome.guild.color")}</p>
                                    <div style={{ display: "flex", flexDirection: "row" }}>
                                        <div className="colorModule">
                                            <span>{t("dashboard.welcome.guild.ambient")}</span>
                                            <input type="color" defaultValue={"#000000"} value={configuration?.welcome?.guild?.colorAmbiance} onChange={(e) => { updateColorGuild({ colorAmbiance: e.target.value }) }} />
                                        </div>
                                        <div className="colorModule">
                                            <span>{t("dashboard.welcome.guild.text")}</span>
                                            <input type="color" defaultValue={"#FFFFFF"} value={configuration?.welcome?.guild?.colorText} onChange={(e) => { updateColorGuild({ colorText: e.target.value }) }} />
                                        </div>
                                    </div>
                                </div></>}
                            </div>
                        </div></>}

                </div>

                <div className={"block padding-1" + (configuration?.welcomeRole?.active ? "" : " disabled")}>
                    <div className="infoActive">
                        <h5>{t("dashboard.welcome.category.giveRole")}</h5>
                        <Form.Check className="picto" type="switch" id="custom-switch success" checked={configuration?.welcomeRole?.active} onChange={(e) => { updateEtatROLE(e) }} />
                    </div>
                    {configuration?.welcomeRole?.active && <div className="separator"></div>}

                    {configuration?.welcomeRole?.active && <div className="roleElements" style={{ display: "flex", pointerEvents: (configuration?.welcomeRole?.active ? "auto" : "none") }}>
                        {moduleRole()}
                    </div>}
                </div>

                <div className="block padding-1">
                    <div className="infoActive">
                        <h5>{t("dashboard.welcome.category.renameOnJoin")}</h5>
                        <Form.Check className="picto" type="switch" id="custom-switch success" checked={configuration?.welcome?.guild?.defaultPseudo || configuration?.welcome?.guild?.defaultPseudo == ""} onChange={(e) => { updateDefaultPseudo((configuration?.welcome?.guild?.defaultPseudo || configuration?.welcome?.guild?.defaultPseudo == "") ? null : "") }} />
                    </div>

                    {(configuration?.welcome?.guild?.defaultPseudo || configuration?.welcome?.guild?.defaultPseudo == "") && <div className="separator"></div>}
                    {(configuration?.welcome?.guild?.defaultPseudo || configuration?.welcome?.guild?.defaultPseudo == "") && <VariableField
                        variables="nickname"
                        maxLength={32}
                        placeholder={t("dashboard.welcome.guild.enterNickname")}
                        value={configuration?.welcome?.guild?.defaultPseudo || ""}
                        onChange={(event) => { updateDefaultPseudo(event.target.value) }}
                    />}
                </div>
            </>
        }
    </>)
}



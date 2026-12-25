import "./_navbar.css";
import React, { useEffect, useState } from 'react'
import { Link } from "react-router-dom"
import Avatar from "../avatar/avatar";
import { useTranslation } from "react-i18next";
import { getUser } from "../../utils/API/authAPI";
import * as authAPI from "../../utils/API/authAPI";
import { useStore } from "../../utils/store";
import { useNavigate } from "react-router-dom";

import { clearSession } from "../../utils/API/request";
import { docsUrl } from "../../utils/docs";
import { AccountMenu } from "./accountMenu";

// la barre est recréée à chaque page : le profil n'est relu que toutes les 5 minutes
let lastCheck = 0

export const Navigation = ({ props, sticky, background }) => {
    const { t } = useTranslation();
    const navigate = useNavigate();

    const [state, dispatch] = useStore()
    const [open, setOpen] = useState(false)

    useEffect(() => {
        updateLogin();
    }, []);

    const clickMe = () => {
        authAPI.logout().catch(() => { });
        navigate("/")

        dispatch({ logged: false, user: null })
        clearSession()
    }

    const updateLogin = async () => {
        if (window.localStorage.getItem('user') && Date.now() - lastCheck > 5 * 60 * 1000) {
            lastCheck = Date.now()
            try {
                dispatch({ logged: true, user: await getUser() })
            }
            catch (e) {
                if (e.status !== 401) return
                clearSession()
                dispatch({ logged: false, user: null })
            }
        }
    }

    const eventClick = () => {
        if (window.innerWidth <= 991) {
            setOpen(false)
        }
    }

    return (
        <header className={(sticky ? "nav sticky " : "nav ") + (open ? "navMenuOpen" : "")} style={{ '--background': background }}>
            <div className="container">
                <div className="navigation">
                    <Link to="/" onClick={() => { eventClick() }}>
                        <Avatar classElement="d-inline-block align-top" width="32" height="30" />
                        {' '}
                        <span className="logoNavbar">Bouns'Bot</span>
                    </Link>
                    <div className="links">
                        <Link className="link" to="/commands" onClick={() => { eventClick() }}>{t("title.commands")}</Link>
                        <Link className="link" to="/level" onClick={() => { eventClick() }}>{t("title.levels")}</Link>
                        <Link className="link" to="/status" onClick={() => { eventClick() }}>{t("title.status")}</Link>
                        <Link className="link" to="/demo" onClick={() => { eventClick() }}>{t("title.demo")}</Link>
                        <a className="link" href={docsUrl()} target="_blank" rel="noopener noreferrer" onClick={() => { eventClick() }}>{t("docs.title")}</a>
                    </div>
                </div>

                <div className="compte">
                    {state?.logged ? <AccountMenu user={state.user} open={open} setOpen={setOpen} onLogout={clickMe} /> : <>
                        <a className="button-login-discord" href={import.meta.env.VITE_OAUTH2_LINK} onClick={eventClick}>{t("title.login")}</a>
                        <button type="button" className=" navbar-toggler collapsed" aria-label={t("account.menu.open")} aria-expanded={open} onClick={() => { setOpen(!open) }}>
                            <span className="navbar-toggler-icon"></span>
                        </button>
                    </>}

                    <div id="buttonToggleNav">
                        <div className={"navigationMenu " + (open ? "hidden" : "")}>
                            <Link className="link" to="/commands" onClick={eventClick}>{t("title.commands")}</Link>
                            <Link className="link" to="/level" onClick={eventClick}>{t("title.levels")}</Link>
                            <Link className="link" to="/status" onClick={eventClick}>{t("title.status")}</Link>
                            <a className="link" href={docsUrl()} target="_blank" rel="noopener noreferrer" onClick={eventClick}>{t("docs.title")}</a>

                            {state?.logged ? <>
                                <div className="divider"></div>
                                <Link className="link" to="/dashboard/user/description" onClick={eventClick}>{t("title.dashboard")}</Link>
                                <span className="link disconnect" onClick={clickMe}>{t("title.disconnect")}</span>
                            </> : <a className="button-login-discord" href={import.meta.env.VITE_OAUTH2_LINK} onClick={eventClick}>{t("title.login")}</a>}
                        </div>
                    </div>
                </div>

            </div>

        </header >
    )
}

export default Navigation;
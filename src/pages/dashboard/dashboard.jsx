import "./_dashboard.css";
import React, { useEffect, useState } from 'react'
import { ListServer } from "../../components/listServer/listServer";
import { Configuration } from "../../components/configuration/configuration";
import * as guildsAPI from "../../utils/API/authAPI";
import { useStore } from "../../utils/store";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { clearSession } from "../../utils/API/request";

export const Dashboard = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [guilds, setGuilds] = useState([])
    const [loading, setLoading] = useState(true)
    const [changeNotSave, setChangeNotSave] = useState(false);
    const [state, dispatch] = useStore();

    useEffect(() => {
        if (!state?.logged) {
            navigate("/login?status=invalidToken")
        }
    }, [])

    useEffect(() => {
        if (!state?.logged) {
            navigate("/login?status=invalidToken")
        }
    }, [state])


    const getGuilds = async () => {
        try {
            const res = await guildsAPI.getGuilds()
            setGuilds(res || [])
        } catch (e) {
            console.error("get user guilds error", e)
            if (e.status !== 401) {
                toast.error(t(e.status === 503 ? "dashboard.error.bot" : "dashboard.error.load"), { action: { label: t("dashboard.error.retry"), onClick: getGuilds }, duration: Infinity })
                return
            }

            clearSession()
            dispatch({ logged: false, user: null })
            navigate("/login?status=invalidToken")
        }
        finally {
            setLoading(false)
        }
    }

    const onResize = () => {
        const doc = document.documentElement
        // doc.style.setProperty('--doc-height', `${window.innerHeight}px`)

        //get the height of nav
        const nav = document.querySelector(".nav")
        const navHeight = nav?.offsetHeight || 80
        //create a variable for the height of the dashboard
        doc.style.setProperty('--dashboard-height', `calc(100dvh - ${navHeight}px)`)
    }

    useEffect(() => {
        onResize()
        document.getElementsByTagName("body")[0].style.overflow = "hidden";
        getGuilds();
        window.addEventListener("resize", onResize)

        //when rotate the phone
        window.addEventListener("orientationchange", onResize)

        //when nav element change size
        const nav = document.querySelector("nav")
        if (nav) {
            nav.addEventListener("transitionend", onResize)
        }

        return () => {
            document.getElementsByTagName("body")[0].style.overflow = "auto";
            window?.removeEventListener?.("resize", onResize)
            window?.removeEventListener?.("orientationchange", onResize)
            nav?.removeEventListener?.("transitionend", onResize)
        }
    }, [])

    return (<div className="dashboard" >
        <ListServer guilds={guilds} loading={loading} changeNotSave={changeNotSave} />
        <Configuration guilds={guilds} setChangeNotSave={setChangeNotSave} changeNotSave={changeNotSave} user={JSON.parse(window.localStorage.getItem("user") || `{"id":"0","username":"wumpus","avatar":"656908def8d35773ccabf8feacb23e02","discriminator":"0","accent_color":1579292,"verified":true}`)} loading={loading} />
    </div>)
}


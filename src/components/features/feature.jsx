import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { docsUrl } from "../../utils/docs";

export const Feature = ({ featureElement, revert }) => {
    const { t } = useTranslation();

    const [actualFeature, setActualFeature] = useState(0);

    useEffect(() => {
        setActualFeature(Math.floor(Math.random() * featureElement?.length));
    }, []);

    const moveTo = (page) => {

    }

    return (
        <div className={"features__container__card" + (revert ? " reverted" : "")}>
            {revert && <div className="features__container__card__image" style={{ backgroundImage: `url(${featureElement[actualFeature].img})` }} />}

            <div className="features__container__card__description">
                <div className="features__container__card__item">
                    <h2>{t(featureElement[actualFeature].title)}</h2>
                    <p>{t(featureElement[actualFeature].description)}</p>
                    <div className="features__container__card__button">
                        <a href={"https://discord.com/oauth2/authorize?client_id=" + import.meta.env.VITE_CLIENT_ID + "&permissions=1945627743&scope=bot%20applications.commands"}>{t("homepage.invite_button")}</a>
                        {featureElement[actualFeature].module && <Link to={"/commands?module=" + featureElement[actualFeature].module} >{t("homepage.learn_more")}</Link>}
                    </div>
                    {featureElement[actualFeature].docs && <a className="features__container__card__docs" href={docsUrl(featureElement[actualFeature].docs)} target="_blank" rel="noopener noreferrer">{t("docs.read")}</a>}
                </div>
            </div>

            {!revert && <div className="features__container__card__image" style={{ backgroundImage: `url(${featureElement[actualFeature].img})` }} />}
            <div className="features__container__background" ></div>
        </div >
    )
}
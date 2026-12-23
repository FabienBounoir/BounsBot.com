import React from 'react';
import { Helmet } from 'react-helmet';
import { useLocation } from 'react-router-dom';

export default function SEO({ title, description, name = "@BadbounsTV", type = "website" }) {
    const url = `https://bounsbot.com${useLocation().pathname}`;

    return (
        <Helmet>
            <title>{title}</title>
            <meta name='description' content={description} />

            <link rel="canonical" href={url} />
            <meta property="og:url" content={url} />
            <meta property="og:type" content={type} />
            <meta property="og:title" content={title} />
            <meta property="og:description" content={description} />

            <meta name="twitter:creator" content={name} />
            <meta name="twitter:card" content="summary_large_image" />
            <meta name="twitter:title" content={title} />
            <meta name="twitter:description" content={description} />
        </Helmet>
    );
}

import Script from "next/script";
import { cookies } from "next/headers";
import { CONSENT_COOKIE, parseConsent } from "@/lib/consent";

/**
 * Server component: optional tags are only rendered when the stored consent
 * allows them AND the ID is configured. No consent, no script.
 * Never pass personal data into these tags.
 */
export async function OptionalScripts() {
  const consent = parseConsent((await cookies()).get(CONSENT_COOKIE)?.value);
  if (!consent) return null;
  const gtm = process.env.NEXT_PUBLIC_GTM_ID;
  const ga = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;
  return (
    <>
      {consent.analytics && ga && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${ga}`} strategy="afterInteractive" />
          <Script id="ga4" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${ga}',{anonymize_ip:true,allow_google_signals:false});`}</Script>
        </>
      )}
      {consent.marketing && gtm && (
        <Script id="gtm" strategy="afterInteractive">{`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s);j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${gtm}');`}</Script>
      )}
    </>
  );
}

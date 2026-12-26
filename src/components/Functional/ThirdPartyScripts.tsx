import { GoogleAnalytics } from '@next/third-parties/google';
import Script from 'next/script';
import { GOOGLE_ADSENSE } from '@/constants';
import { isProduction } from '@/lib/config/environment';

/**
 * @summary 外部サービスのスクリプトと、その接続先への preconnect を 1 か所で読み込む。計測と広告は本番だけ。
 */
export function ThirdPartyScripts() {
  const gaId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;

  // 外部の URL を読む Script を afterInteractive（既定）にしない。next/script が優先度 High の preload を HTML に出し、初回描画に要る CSS と回線を取り合うため
  return (
    <>
      {isProduction ? (
        <>
          <link crossOrigin="anonymous" href="https://www.googletagmanager.com" rel="preconnect" />
          {gaId ? <GoogleAnalytics gaId={gaId} /> : null}
          {/*
            次の 2 ホストは、接続の有無を測らずに外さない。どちらも読み込むスクリプトの URL にはない。
            gtag.js の本文には、2 ホストとも通信先として載っている。adsbygoogle.js の本文にも、googleads.g.doubleclick.net が載っている。
            実際に接続するかは未確認で、使われている場合に外すと、初回の接続が遅れるため
          */}
          <link crossOrigin="anonymous" href="https://www.google.com" rel="preconnect" />
          <link crossOrigin="anonymous" href="https://googleads.g.doubleclick.net" rel="preconnect" />
          <link crossOrigin="anonymous" href="https://pagead2.googlesyndication.com" rel="preconnect" />
          <Script
            async
            crossOrigin="anonymous"
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${GOOGLE_ADSENSE.CLIENT}`}
            strategy="lazyOnload"
          />
          <link crossOrigin="anonymous" href="https://fundingchoicesmessages.google.com" rel="preconnect" />
          <Script
            src={`https://fundingchoicesmessages.google.com/i/${GOOGLE_ADSENSE.CLIENT.replace('ca-', '')}?ers=1`}
            strategy="lazyOnload"
          />
          <Script id="googlefc-present" strategy="afterInteractive">{`(function() {
        function signalGooglefcPresent() {
          if (!window.frames['googlefcPresent']) {
            if (document.body) {
              const iframe = document.createElement('iframe');
              iframe.style = 'width: 0; height: 0; border: none; z-index: -1000; left: -1000px; top: -1000px;';
              iframe.style.display = 'none';
              iframe.name = 'googlefcPresent';
              document.body.appendChild(iframe);
            } else {
              setTimeout(signalGooglefcPresent, 0);
            }
          }
        }
        signalGooglefcPresent();
      })()`}</Script>
        </>
      ) : null}
      {/* publisher.js を外さない。Page/Post/Share.tsx の google-add-preferred-source-btn の要素を、このスクリプトがボタンに置き換えるため */}
      <Script async src="https://news.google.com/swg/js/v1/publisher.js" strategy="lazyOnload" />
    </>
  );
}

'use client';

import { useEffect, useRef, useState } from 'react';

interface TurnstileWidgetApi {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      callback: (token: string) => void;
      'expired-callback': () => void;
      'error-callback': () => void;
    }
  ) => string;
  remove: (widgetId: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileWidgetApi;
  }
}

interface TurnstileWidgetProps {
  onVerify: (token: string | null) => void;
}

const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

export function TurnstileWidget({ onVerify }: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
    if (!siteKey) {
      setMessage('Security check is not configured.');
      onVerify(null);
      return;
    }

    let widgetId: string | undefined;
    let cancelled = false;
    const renderWidget = () => {
      if (cancelled || !window.turnstile || !containerRef.current) return;
      widgetId = window.turnstile.render(containerRef.current, {
        sitekey: siteKey,
        callback: (token) => {
          setMessage('');
          onVerify(token);
        },
        'expired-callback': () => {
          onVerify(null);
          setMessage('Security check expired. Please complete it again.');
        },
        'error-callback': () => {
          onVerify(null);
          setMessage('Security check failed. Please try again.');
        },
      });
    };

    if (window.turnstile) {
      renderWidget();
    } else {
      let script = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT_URL}"]`);
      if (!script) {
        script = document.createElement('script');
        script.src = SCRIPT_URL;
        script.async = true;
        script.defer = true;
        document.head.appendChild(script);
      }
      script.addEventListener('load', renderWidget);
      script.addEventListener('error', () => setMessage('Unable to load the security check.'));
    }

    return () => {
      cancelled = true;
      if (widgetId && window.turnstile) window.turnstile.remove(widgetId);
    };
  }, [onVerify]);

  return (
    <div className="flex flex-col gap-xs">
      <div ref={containerRef} />
      {message && <p className="font-label text-[12px] text-danger" role="status">{message}</p>}
    </div>
  );
}

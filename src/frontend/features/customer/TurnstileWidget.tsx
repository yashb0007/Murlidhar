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
  reset: (widgetId?: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileWidgetApi;
  }
}

interface TurnstileWidgetProps {
  onVerify: (token: string | null) => void;
  resetKey: number;
}

const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

export function TurnstileWidget({ onVerify, resetKey }: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | undefined>(undefined);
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
      widgetIdRef.current = widgetId;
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
      widgetIdRef.current = undefined;
    };
  }, [onVerify]);

  useEffect(() => {
    if (resetKey === 0) return;
    onVerify(null);
    if (window.turnstile && widgetIdRef.current) {
      window.turnstile.reset(widgetIdRef.current);
    }
  }, [onVerify, resetKey]);

  return (
    <div className="flex flex-col gap-xs">
      <div ref={containerRef} />
      {message && <p className="font-label text-[12px] text-danger" role="status">{message}</p>}
    </div>
  );
}

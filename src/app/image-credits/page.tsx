import Link from 'next/link';
import { MENU_IMAGE_ATTRIBUTIONS } from '@/shared/menu-image-attributions';

export default function ImageCreditsPage() {
  return (
    <main className="min-h-screen bg-surface-2 px-phone-gutter py-lg">
      <div className="mx-auto max-w-2xl rounded-lg border border-hairline bg-surface p-lg">
        <Link href="/" className="font-label text-label text-brand-strong underline">
          Back to menu
        </Link>
        <h1 className="mt-md font-h1 text-h1 text-ink">Image credits</h1>
        <p className="mt-sm font-body text-body-sm text-muted">
          These preview photos are cropped, resized, and re-encoded as WebP for display.
          Some photos are used for more than one menu item. Each source and its license
          are listed below.
        </p>
        <ul className="mt-lg divide-y divide-hairline">
          {MENU_IMAGE_ATTRIBUTIONS.map((attribution) => (
            <li key={attribution.sourceUrl} className="py-md font-body text-body-sm text-ink">
              <p className="font-semibold">{attribution.title}</p>
              <p className="mt-xs text-muted">
                By{' '}
                <a
                  href={attribution.creatorUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="underline"
                >
                  {attribution.creator}
                </a>
                {' · '}
                <a
                  href={attribution.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="underline"
                >
                  Source
                </a>
                {' · '}
                <a
                  href={attribution.licenseUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="underline"
                >
                  {attribution.license}
                </a>
              </p>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}

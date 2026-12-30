import Link from "next/link";

function FieldIllustration({ intelligence = false }: { intelligence?: boolean }) {
  return (
    <svg viewBox="0 0 240 112" fill="none" aria-hidden="true" className="offering-illustration">
      {intelligence ? (
        <g stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M95 49l18-9h14l18 9-7 14h-36zM107 62l-4 9m29-9 4 9M96 48L72 36m72 12 24-12M109 41L92 29m39 12 17-12" />
          <ellipse cx="70" cy="33" rx="16" ry="3" />
          <ellipse cx="170" cy="33" rx="16" ry="3" />
          <ellipse cx="90" cy="26" rx="13" ry="2.5" />
          <ellipse cx="150" cy="26" rx="13" ry="2.5" />
          <path d="M114 66h12v8h-12zM99 84l-7 8m49-8 7 8" />
        </g>
      ) : (
        <g stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M32 81l89-37 86 32-91 30zM32 81V54l89-37 86 32v27M121 17v27M32 54l84 32 91-37m-91 37v20" />
          <path d="M52 62v-20m22 28V49m23 30V58m43 20V56m22 14V48m23 14V40M52 42l69-29 64 24" />
        </g>
      )}
    </svg>
  );
}

export function CoreOfferings() {
  return (
    <section className="offerings-section estate-section" aria-labelledby="offerings-heading">
      <p className="estate-eyebrow">Explore MIRAI</p>
      <h2 id="offerings-heading">Land, with the intelligence to act.</h2>
      <div className="offerings-grid">
        <article className="offering-card">
          <div className="offering-art land-art">
            <FieldIllustration />
          </div>
          <h3>Land</h3>
          <p>Explore available plots, review the record and follow your purchase through to allocation.</p>
          <Link href="/plots">Explore land <span aria-hidden="true">→</span></Link>
        </article>
        <article className="offering-card">
          <div className="offering-art intelligence-art">
            <FieldIllustration intelligence />
          </div>
          <h3>MIRAI Land Intelligence</h3>
          <p>Read the MIRAI Pass for boundaries, suitability, findings, next steps and evidence before you pay.</p>
          <Link href="/plots">Explore land intelligence <span aria-hidden="true">→</span></Link>
        </article>
      </div>
    </section>
  );
}

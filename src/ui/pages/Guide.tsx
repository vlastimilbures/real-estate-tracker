import { useEffect, type ReactNode } from "react";
import { PageFrame } from "../components/PageFrame";
import { usePageRequest } from "../hooks/usePageRequest";
import { Panel } from "../components/layout";
import { useT } from "../hooks/useT";
import { useSectionSpy } from "../hooks/useSectionSpy";
import { SectionNav } from "../components/SectionNav";
import { guideSectionId, guideSections } from "../model/guideSections";
import type { Dictionary } from "../../i18n";
import "../styles/guide.css";

// Static, dependency-free reference page. Pure presentation — no engine imports; the only
// store read is the glossary term a metric label asked to show. Explains how the
// financial engine computes each number and what it means, using generic round-number
// examples (not the sample portfolio). Left-aligned definition grids replace the
// right-aligned StatList primitive, which is for label→number rows.

/** Inline formula chip (text font, petrol wash) — not monospace. */
function F({ children, wrap }: { children: ReactNode; wrap?: boolean }) {
  return (
    <span className={wrap ? "guide-formula wrap" : "guide-formula"}>
      {children}
    </span>
  );
}

type Def = {
  name: string;
  formula: string;
  meaning: string;
  /** What the figure does not mean (ADR 0091). */
  caveat?: string;
  eg?: string;
};

/** Two-column definition grid: name + formula chip | meaning + caveat + example. */
function Defs({ rows, egLabel }: { rows: Def[]; egLabel: string }) {
  return (
    <div className="guide-defs">
      {rows.map((r) => (
        <div className="guide-def" key={r.name}>
          <div className="guide-def-term">
            <span className="guide-def-name">{r.name}</span>
            <F wrap>{r.formula}</F>
          </div>
          <div className="guide-def-desc">
            {r.meaning}
            {r.caveat && <span className="guide-caveat">{r.caveat}</span>}
            {r.eg && (
              <span className="guide-eg">
                {egLabel} {r.eg}
              </span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

/** One section of the page: its anchor and its panel. */
function Section({
  id,
  title,
  hint,
  children,
}: {
  id: Parameters<typeof guideSectionId>[0];
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="pd-section" id={guideSectionId(id)}>
      <Panel title={title} hint={hint}>
        {children}
      </Panel>
    </div>
  );
}

type SectionProps = { t: Dictionary };

function HowItWorksSection({ t }: SectionProps) {
  const g = t.guide;
  return (
    <Section id="howItWorks" title={g.howItWorksTitle} hint={g.howItWorksHint}>
      <div className="guide-cards">
        <div className="guide-card">
          <h3>{g.cardFlowTitle}</h3>
          <p>{g.cardFlowBody}</p>
        </div>
        <div className="guide-card">
          <h3>{g.cardAsOfTitle}</h3>
          <p>{g.cardAsOfBody}</p>
        </div>
        <div className="guide-card">
          <h3>{g.cardEffectiveTitle}</h3>
          <p>{g.cardEffectiveBody}</p>
        </div>
        <div className="guide-card">
          <h3>{g.cardDataCheckTitle}</h3>
          <p>{g.cardDataCheckBody}</p>
        </div>
      </div>
      {/* ADR 0105: the same line as About — language never changes Kč or the formats. */}
      <p className="guide-prose spaced">{t.about.formatsNote}</p>
    </Section>
  );
}

function SnapshotSection({ t }: SectionProps) {
  const g = t.guide;
  const sd = g.snapshotDefs;
  const rows: Def[] = [
    sd.value,
    sd.debt,
    sd.equity,
    sd.ltv,
    sd.grossRent,
    sd.effectiveIncome,
    sd.holdingCosts,
    sd.noi,
    sd.debtService,
    sd.netCashFlow,
    sd.dscr,
    sd.grossYield,
    sd.netYield,
    sd.weightedAvgRate,
  ];
  return (
    <Section id="snapshot" title={g.snapshotTitle} hint={g.snapshotHint}>
      <Defs rows={rows} egLabel={g.eg} />
      <p className="guide-prose spaced">{g.snapshotProse}</p>
    </Section>
  );
}

function MortgagesSection({ t }: SectionProps) {
  const g = t.guide;
  return (
    <Section id="mortgages" title={g.mortgagesTitle} hint={g.mortgagesHint}>
      <p className="guide-prose">
        {g.mortgagesProse1Pre}
        <strong>{g.mortgagesProse1Annuities}</strong>
        {g.mortgagesProse1Mid}
        <F wrap>{g.fInterest}</F> <F wrap>{g.fPrincipal}</F>{" "}
        <F wrap>{g.fNewBalance}</F>
        {g.mortgagesProse1Post}
      </p>
      <p className="guide-prose">
        {g.mortgagesProse2Pre}
        <strong>{g.mortgagesProse2Fixation}</strong>
        {g.mortgagesProse2Mid}
        <strong>{g.mortgagesProse2Resets}</strong>
        {g.mortgagesProse2Mid2}
        <strong>{g.mortgagesProse2Reamortizes}</strong>
        {g.mortgagesProse2Post}
      </p>
      <p className="guide-prose">{g.mortgagesProse3}</p>
    </Section>
  );
}

function ProjectionSection({ t }: SectionProps) {
  const g = t.guide;
  const pd = g.projectionDefs;
  const rows: Def[] = [
    pd.value,
    pd.rent,
    pd.vacancy,
    pd.costs,
    pd.debt,
    pd.nextReset,
    pd.debtResetting,
    pd.totalInterest,
  ];
  return (
    <Section id="projection" title={g.projectionTitle} hint={g.projectionHint}>
      <p className="guide-prose">{g.projectionProse1}</p>
      <Defs rows={rows} egLabel={g.eg} />
      <p className="guide-prose spaced">{g.projectionProse2}</p>
    </Section>
  );
}

function NominalRealSection({ t }: SectionProps) {
  const g = t.guide;
  return (
    <Section
      id="nominalReal"
      title={g.nominalRealTitle}
      hint={g.nominalRealHint}
    >
      <p className="guide-prose">
        {g.nominalRealProsePre}
        <F wrap>{g.fCpi}</F> <F wrap>{g.fReal}</F>
        {g.nominalRealProsePost}
      </p>
      <p className="guide-prose spaced">{g.nominalRealTodayNote}</p>
    </Section>
  );
}

function ReturnsSection({ t }: SectionProps) {
  const g = t.guide;
  const rd = g.returnsDefs;
  const rows: Def[] = [
    rd.multiple,
    rd.cagr,
    rd.irr,
    rd.cashInvested,
    rd.sourcesUses,
  ];
  return (
    <Section id="returns" title={g.returnsTitle} hint={g.returnsHint}>
      <Defs rows={rows} egLabel={g.eg} />
    </Section>
  );
}

function ScenariosSection({ t }: SectionProps) {
  const g = t.guide;
  const cd = g.scenarioDefs;
  return (
    <Section id="scenarios" title={g.scenariosTitle} hint={g.scenariosHint}>
      <p className="guide-prose">{g.scenariosProse}</p>
      <Defs
        rows={[cd.inflationShock, cd.rateShock, cd.valueCrash]}
        egLabel={g.eg}
      />
    </Section>
  );
}

function DevelopmentSection({ t }: SectionProps) {
  const g = t.guide;
  return (
    <Section
      id="development"
      title={g.developmentTitle}
      hint={g.developmentHint}
    >
      <p className="guide-prose">
        {g.developmentProsePre}
        <strong>{g.developmentTranches}</strong>
        {g.developmentProseMid}
        <strong>{g.developmentInterestOnly}</strong>
        {g.developmentProsePost}
      </p>
    </Section>
  );
}

function GlossarySection({ t }: SectionProps) {
  const g = t.guide;
  const glossary = Object.entries(g.glossary).map(([key, v]) => ({
    key,
    ...v,
  }));
  return (
    <Section id="glossary" title={g.glossaryTitle}>
      <div className="guide-glossary">
        {glossary.map((gl) => (
          <div
            className="guide-gloss"
            key={gl.key}
            id={`glossary-${gl.key}`}
            tabIndex={-1}
          >
            <span className="guide-gloss-term">{gl.term}</span>{" "}
            <span className="guide-gloss-def">— {gl.def}</span>
          </div>
        ))}
      </div>
    </Section>
  );
}

function LimitsSection({ t }: SectionProps) {
  return (
    <Section id="limits" title={t.guide.limitsTitle}>
      <p className="guide-prose">{t.guide.limitsProse}</p>
      <dl className="guide-docs">
        <dt>{t.about.limitsLabel}</dt>
        <dd>{t.about.limitsText}</dd>
        <dt>{t.about.dataSafetyLabel}</dt>
        <dd>{t.about.dataSafetyText}</dd>
      </dl>
    </Section>
  );
}

export function Guide() {
  const t = useT();
  const g = t.guide;
  // A metric label asked for this term: bring it into view and focus it, once per
  // request (ADR 0269).
  const request = usePageRequest("guide");
  useEffect(() => {
    if (!request) return;
    const el = document.getElementById(`glossary-${request.term}`);
    el?.scrollIntoView?.({ block: "center" });
    el?.focus();
  }, [request]);
  // Section links in the top bar, the current one marked while scrolling (ADR 0213).
  const sections = guideSections(t);
  const [currentSection, setCurrentSection] = useSectionSpy(
    sections.map((s) => s.id),
  );

  return (
    <PageFrame
      title={g.title}
      subtitle={g.subtitle}
      showLens={false}
      subnav={
        <SectionNav
          label={g.sectionNavLabel}
          sections={sections}
          current={currentSection}
          onSelect={setCurrentSection}
          // Ten links: one row in a narrow window (ADR 0225 §2).
          oneRow
        />
      }
    >
      <HowItWorksSection t={t} />
      <SnapshotSection t={t} />
      <MortgagesSection t={t} />
      <ProjectionSection t={t} />
      <NominalRealSection t={t} />
      <ReturnsSection t={t} />
      <ScenariosSection t={t} />
      <DevelopmentSection t={t} />
      <GlossarySection t={t} />
      <LimitsSection t={t} />
    </PageFrame>
  );
}

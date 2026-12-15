import Link from "next/link";
import { Section } from "@/layouts/general-layouts";
import Text from "@/refresh-components/texts/Text";

export interface LegalSectionData {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface LegalPageProps {
  title: string;
  updated: string;
  intro: string;
  sections: LegalSectionData[];
}

export function LegalPage({ title, updated, intro, sections }: LegalPageProps) {
  return (
    <main className="min-h-dvh bg-background px-4 py-12 sm:px-6">
      <Section flexDirection="column" alignItems="center" width="full">
        <Section
          flexDirection="column"
          alignItems="start"
          gap={4}
          width="full"
          className="max-w-3xl"
        >
          <Text as="p" headingH1>
            {title}
          </Text>
          <Text as="p">{`Dernière mise à jour : ${updated}`}</Text>
          <Text as="p">{intro}</Text>

          {sections.map((section) => (
            <Section
              key={section.heading}
              flexDirection="column"
              alignItems="start"
              gap={2}
              width="full"
            >
              <Text as="p" headingH2>
                {section.heading}
              </Text>
              {section.paragraphs.map((paragraph) => (
                <Text as="p" key={paragraph}>
                  {paragraph}
                </Text>
              ))}
              {section.bullets && (
                <Section flexDirection="column" alignItems="start" width="full">
                  {section.bullets.map((bullet) => (
                    <Text as="p" key={bullet}>{`• ${bullet}`}</Text>
                  ))}
                </Section>
              )}
            </Section>
          ))}

          <Section flexDirection="row" alignItems="center" gap={3} width="fit">
            <Link href="/app" className="text-action-selection-05 underline">
              Retour à l&apos;application
            </Link>
            <Link href="/terms" className="text-action-selection-05 underline">
              Conditions de service
            </Link>
            <Link href="/privacy" className="text-action-selection-05 underline">
              Politique de confidentialité
            </Link>
          </Section>
        </Section>
      </Section>
    </main>
  );
}

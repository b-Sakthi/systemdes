import { notFound } from "next/navigation";
import { getCaseBySlug, SYSTEM_DESIGN_CASES } from "@/lib/cases/cases";
import { CaseStudyWorkspace } from "@/components/cases/CaseStudyWorkspace";

export function generateStaticParams() {
  return SYSTEM_DESIGN_CASES.map((c) => ({ slug: c.slug }));
}

export default async function CaseStudyPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const caseStudy = getCaseBySlug(slug);

  if (!caseStudy) {
    notFound();
  }

  return <CaseStudyWorkspace caseStudy={caseStudy} />;
}

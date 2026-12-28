import { notFound } from "next/navigation";
import {
  getChallengeBySlug,
  getChallengeReferenceMetrics,
} from "@/lib/challenges/challenges";
import { ChallengeWorkspace } from "@/components/challenges/ChallengeWorkspace";

export default async function ChallengeDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const challenge = getChallengeBySlug(slug);
  if (!challenge) notFound();

  const reference = getChallengeReferenceMetrics(challenge);

  return <ChallengeWorkspace challengeSlug={challenge.slug} reference={reference} />;
}

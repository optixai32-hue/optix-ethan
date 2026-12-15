import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "Conditions de service — Nelth-IA",
  description: "Conditions d'utilisation de la plateforme Nelth-IA.",
};

export default function TermsPage() {
  return (
    <LegalPage
      title="Conditions de service"
      updated="15 décembre 2026"
      intro="En utilisant Nelth-IA, vous acceptez les présentes conditions. Elles définissent les règles d'accès et d'utilisation du service."
      sections={[
        {
          heading: "Service",
          paragraphs: [
            "Nelth-IA est un assistant conversationnel qui peut générer du texte, des images et des vidéos à partir de vos instructions. Les résultats sont produits par des modèles automatisés et peuvent être imparfaits.",
          ],
        },
        {
          heading: "Compte et accès",
          paragraphs: [
            "Vous êtes responsable de l'exactitude des informations de votre compte et de la confidentialité de vos identifiants. Vous devez être autorisé à utiliser le service depuis votre juridiction.",
          ],
        },
        {
          heading: "Utilisation acceptable",
          paragraphs: [
            "Vous ne devez pas utiliser le service pour enfreindre la loi, violer les droits de tiers, publier des contenus trompeurs ou nuisibles, ni tenter de contourner les limitations techniques.",
          ],
        },
        {
          heading: "Contenu et propriété",
          paragraphs: [
            "Vous conservez la responsabilité des contenus que vous soumettez et des instructions que vous donnez. Les résultats générés vous sont fournis pour l'usage prévu par le service.",
          ],
        },
        {
          heading: "Services tiers",
          paragraphs: [
            "Le service s'appuie sur des prestataires externes pour l'authentification, l'hébergement, le stockage et la génération de médias. Leur disponibilité peut varier.",
          ],
        },
        {
          heading: "Limitation de responsabilité",
          paragraphs: [
            "Nelth-IA est fourni « en l'état ». Dans la limite autorisée par la loi, nous ne pouvons garantir une disponibilité continue ni l'exactitude des résultats générés.",
          ],
        },
        {
          heading: "Modifications",
          paragraphs: [
            "Nous pouvons mettre à jour ces conditions. La date de dernière mise à jour indique la version en vigueur.",
          ],
        },
        {
          heading: "Contact",
          paragraphs: [
            "Pour toute question sur ces conditions, écrivez à optixai2@gmail.com.",
          ],
        },
      ]}
    />
  );
}

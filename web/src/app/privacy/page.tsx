import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "Politique de confidentialité — Nelth-IA",
  description: "Comment Nelth-IA collecte, utilise et protège vos données.",
};

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Politique de confidentialité"
      updated="15 décembre 2026"
      intro="Nelth-IA (« nous ») fournit un assistant IA hébergé sur Vercel. Cette politique explique quelles données sont traitées, pourquoi, et quels contrôles vous disposez."
      sections={[
        {
          heading: "Données que nous traitons",
          paragraphs: [
            "Données de compte : adresse e-mail, nom affiché et identifiant fournis par Firebase lors de la connexion avec Google, GitHub ou e-mail/mot de passe.",
            "Données de conversation : messages, fichiers joints, invites et réponses générées, nécessaires pour assurer le service et conserver l'historique.",
            "Médias générés : images et vidéos créées à votre demande, stockées dans le stockage de l'application.",
            "Données techniques : journaux d'erreurs, horodatages et informations de navigation utilisées pour la sécurité et le diagnostic.",
          ],
        },
        {
          heading: "Finalités",
          paragraphs: [
            "Nous utilisons ces données uniquement pour : authentifier les utilisateurs, exécuter les conversations et les générations de médias, persister l'historique, assurer la sécurité et améliorer la fiabilité du service.",
          ],
        },
        {
          heading: "Prestataires",
          paragraphs: [
            "Certains traitements sont délégués à des prestataires : Firebase/Google (authentification), Vercel (hébergement), Supabase (stockage), et les passerelles de génération d'images/vidéo utilisées pour les demandes explicites.",
          ],
        },
        {
          heading: "Conservation et suppression",
          paragraphs: [
            "Les données sont conservées tant que votre compte est actif. Vous pouvez demander la suppression de votre compte et des données associées en nous contactant.",
          ],
        },
        {
          heading: "Vos droits",
          paragraphs: [
            "Selon votre juridiction, vous pouvez demander l'accès, la rectification, l'export ou la suppression de vos données personnelles.",
          ],
          bullets: [
            "Accéder à vos données et à leur finalité",
            "Corriger des informations inexactes",
            "Demander la suppression de votre compte",
            "Retirer votre consentement à tout moment",
          ],
        },
        {
          heading: "Contact",
          paragraphs: [
            "Pour toute question relative à cette politique ou à vos données, contactez-nous à l'adresse optixai2@gmail.com.",
          ],
        },
      ]}
    />
  );
}

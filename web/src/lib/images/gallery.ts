/**
 * Nelth-IA Images — curated inspiration gallery.
 * Assets reuse the existing local hero cards + ImageKit photos so nothing
 * is missing after the Next.js adaptation.
 */

export interface GalleryEntry {
  id: string;
  category: string;
  prompt: string;
  asset: string;
  ratio: string;
}

const IK = {
  mountain:
    "https://ik.imagekit.io/big9hcdtmk/5%20NEW/Cinematic%20Golden-Hour%20Mountain%20Action.jpg?updatedAt=1790546340902",
  urban:
    "https://ik.imagekit.io/big9hcdtmk/5%20NEW/Cinematic%20Urban%20Realism%20%C3%97%203D%20Cartoon%20Character.jpg?updatedAt=1790546340843",
  pixar:
    "https://ik.imagekit.io/big9hcdtmk/image%20edit/Hyper-Realistic%20Human%20%C3%97%20Pixar%203D%20Character%20Studio%20Composite.jpg?updatedAt=1790535152627",
};

export const GALLERY_ENTRIES: GalleryEntry[] = [
  {
    id: "exploratrice",
    category: "photorealistic",
    prompt:
      "Une exploratrice traversant une forêt tropicale mature, lumière dorée, photographie réaliste, 35 mm",
    asset: "/home-cards/tulips.png",
    ratio: "2:3",
  },
  {
    id: "aviatrice",
    category: "fashion",
    prompt:
      "Portrait d'une aviatrice rétro, casque cuir, studio photo, éclairage doux, style éditorial",
    asset: "/home-cards/friends.png",
    ratio: "1:1",
  },
  {
    id: "renardeau",
    category: "3d",
    prompt:
      "Un renardeau 3D style Pixar, grand yeux expressifs, rendu studio, fond pastel",
    asset: IK.pixar,
    ratio: "1:1",
  },
  {
    id: "marche",
    category: "illustration",
    prompt:
      "Marché coloré animé, étals de fruits tropicaux, illustration détaillée",
    asset: "/home-cards/interior.png",
    ratio: "4:3",
  },
  {
    id: "villa",
    category: "architecture",
    prompt:
      "Villa moderne en béton et verre au coucher du soleil, photographie d'architecture, grand angle",
    asset: "/home-cards/abstract.png",
    ratio: "16:9",
  },
  {
    id: "baobabs",
    category: "nature",
    prompt:
      "Paysage de baobabs à Madagascar sous un ciel orangé, nature sauvage, photographie",
    asset: "/home-cards/silhouette.png",
    ratio: "4:3",
  },
  {
    id: "robe",
    category: "fashion",
    prompt:
      "Robe de soie rouge en motion, défilé, mode haute couture, lumière de studio",
    asset: "/home-cards/bwfaces.png",
    ratio: "2:3",
  },
  {
    id: "casque",
    category: "product",
    prompt:
      "Casque audio premium sur fond neutre, rendu produit photoréaliste, éclairage doux",
    asset: IK.urban,
    ratio: "1:1",
  },
  {
    id: "collines",
    category: "wallpaper",
    prompt:
      "Collines verdoyantes à l'aube, brume légère, paysage cinématique, ultra grand angle",
    asset: IK.mountain,
    ratio: "16:9",
  },
  {
    id: "expressionnisme",
    category: "art",
    prompt:
      "Portrait expressionniste aux couleurs vives, touches épaisses, style peinture abstraite",
    asset: "/home-cards/dog.png",
    ratio: "1:1",
  },
];

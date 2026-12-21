export interface OnboardingSlide {
  key: string;
  step: string;
  title: string;
  description: string;
  image: string;
  imageAlt: string;
}

export const ONBOARDING_SLIDES: OnboardingSlide[] = [
  {
    key: "preparation",
    step: "Menu",
    title: "Siapkan menu hari ini",
    description: "Catat menu dan jumlah porsi hari ini.",
    image: "/images/splash_image_1.png",
    imageAlt: "Ompreng stainless berisi nasi dan lauk",
  },
  {
    key: "portions",
    step: "Porsi",
    title: "Porsi siap dibagikan",
    description: "Pantau pengambilan dan pengembalian per kelas.",
    image: "/images/splash_image_2.png",
    imageAlt: "Tumpukan ompreng siap dibagikan",
  },
];

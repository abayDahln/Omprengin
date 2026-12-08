export interface OnboardingSlide {
  key: string;
  title: string;
  description: string;
  image: string;
  imageAlt: string;
}

export const ONBOARDING_SLIDES: OnboardingSlide[] = [
  {
    key: "preparation",
    title: "Siapkan menu hari ini",
    description: "Catat menu dan jumlah porsi sebelum makanan dibagikan ke kelas.",
    image: "/images/splash_image_1.png",
    imageAlt: "Ompreng stainless berisi nasi dan lauk",
  },
  {
    key: "portions",
    title: "Porsi siap dibagikan",
    description: "Pantau pengambilan agar distribusi ke setiap kelas berjalan lancar.",
    image: "/images/splash_image_2.png",
    imageAlt: "Tumpukan ompreng siap dibagikan",
  },
];

import Image, { type StaticImageData } from 'next/image';

interface Props {
  photo: { src: StaticImageData; alt: string };
  sizes?: string;
  eager?: boolean;
  // Loads straight away without jumping ahead of the page's main image.
  loadNow?: boolean;
  className?: string;
}

export default function Photo({ photo, sizes = '100vw', eager = false, loadNow = false, className }: Props) {
  return (
    <Image
      className={className}
      src={photo.src}
      alt={photo.alt}
      sizes={sizes}
      preload={eager}
      loading={eager || loadNow ? 'eager' : 'lazy'}
    />
  );
}

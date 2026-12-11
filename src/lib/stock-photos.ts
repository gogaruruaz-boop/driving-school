/**
 * Car photos supplied by the owner and bundled with the site (`public/cars`), shown while a car has no photos
 * uploaded in the admin panel. They are cut-outs on a transparent background, so they are fitted, not cropped.
 */
export interface StockPhoto {
  src: string;
  width: number;
  height: number;
}

const PHOTOS: { brand: RegExp; model: RegExp; photo: StockPhoto }[] = [
  { brand: /volkswagen|^vw$/i, model: /jetta/i, photo: { src: '/cars/volkswagen-jetta.png', width: 616, height: 309 } },
  { brand: /^(škoda|skoda)$/i, model: /octavia/i, photo: { src: '/cars/skoda-octavia.png', width: 573, height: 341 } },
];

export function stockPhotoFor(brand: string, model: string): StockPhoto | null {
  return PHOTOS.find((p) => p.brand.test(brand) && p.model.test(model))?.photo ?? null;
}

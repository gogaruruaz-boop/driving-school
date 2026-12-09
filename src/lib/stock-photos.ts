/**
 * Freely licensed photos of the car models, shown only while a car has no photos uploaded in the admin panel.
 * They show the model, not the school's own car, and are labelled as such on the site.
 */
export interface StockPhoto {
  src: string;
  width: number;
  height: number;
  /** Author and licence as listed on Wikimedia Commons. */
  credit: string;
  sourceUrl: string;
}

const PHOTOS: { brand: RegExp; model: RegExp; photo: StockPhoto }[] = [];

export function stockPhotoFor(brand: string, model: string): StockPhoto | null {
  return PHOTOS.find((p) => p.brand.test(brand) && p.model.test(model))?.photo ?? null;
}

export function allStockPhotos(): StockPhoto[] {
  return PHOTOS.map((p) => p.photo);
}

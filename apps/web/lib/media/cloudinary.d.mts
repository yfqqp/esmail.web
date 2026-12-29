export interface CloudinaryImageOptions {
  cloudName: string;
  publicId: string;
  width: number;
  quality?: "auto";
  format?: "auto";
}
export interface CloudinaryResponsiveImageOptions {
  cloudName: string;
  publicId: string;
  widths?: number[];
  sizes?: string;
}
export interface CloudinaryResponsiveImage {
  src: string;
  srcSet: string;
  sizes: string;
  width: number;
}
export function buildCloudinaryImageUrl(options: CloudinaryImageOptions): string;
export function buildCloudinaryResponsiveImage(options: CloudinaryResponsiveImageOptions): CloudinaryResponsiveImage;
export const cloudinaryImageWidths: readonly number[];

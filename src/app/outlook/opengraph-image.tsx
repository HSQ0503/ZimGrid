import { imageAlt, shareImage } from "@/components/ShareImage";

export { contentType, size } from "@/components/ShareImage";
export const alt = imageAlt("/outlook");

export default function Image() {
  return shareImage("/outlook");
}

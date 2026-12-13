import { imageAlt, shareImage } from "@/components/ShareImage";

export { contentType, size } from "@/components/ShareImage";
export const alt = imageAlt("/kariba");

export default function Image() {
  return shareImage("/kariba");
}

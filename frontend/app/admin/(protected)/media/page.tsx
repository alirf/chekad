import type { Metadata } from "next";
import { MediaLibraryManager } from "../../../../components/media-library-manager";

export const metadata: Metadata = {
  title: "کتابخانه رسانه | پنل چکاد",
  robots: { index: false, follow: false },
};

export default function MediaLibraryPage() {
  return <MediaLibraryManager />;
}

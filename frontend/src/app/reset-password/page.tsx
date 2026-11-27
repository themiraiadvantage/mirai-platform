import Auth from "@/features/auth/Auth";

export const metadata = { title: "Reset password", robots: { index: false, follow: false } };

export default function Page() {
  return <Auth mode="reset" />;
}

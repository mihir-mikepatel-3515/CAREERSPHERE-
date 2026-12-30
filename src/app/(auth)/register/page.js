
import MembershipForm from "@/app/components/auth/MembershipForm";

export const metadata = {
  title: "Create Account",
  description: "Create your CareerSphere candidate account.",
  openGraph: {
    title: "Create Account | CareerSphere",
    description: "Create your CareerSphere candidate account.",
    type: "website",
    siteName: "CareerSphere",
  },
};

export default function RegisterPage() {
  return <MembershipForm mode="register" />;
}

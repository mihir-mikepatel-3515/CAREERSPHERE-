
import MembershipForm from "@/app/components/auth/MembershipForm";

export const metadata = {
  title: "Create Account | CareerSphere",
  description: "Create your CareerSphere candidate account.",
};

export default function RegisterPage() {
  return <MembershipForm mode="register" />;
}


import MembershipForm from "@/app/components/auth/MembershipForm";

export const metadata = {
  title: "Sign In | CareerSphere",
  description: "Sign in to your CareerSphere account.",
};

export default function SignInPage() {
  return <MembershipForm mode="signin" />;
}

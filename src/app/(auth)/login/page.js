import MembershipForm from "@/app/components/auth/MembershipForm";

export const metadata = {
  title: "Sign In",
  description: "Sign in to your CareerSphere account.",
};

export default function LoginPage() {
  return <MembershipForm mode="signin" />;
}

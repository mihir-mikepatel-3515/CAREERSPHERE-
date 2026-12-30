
import MembershipForm from "@/app/components/auth/MembershipForm";

export const metadata = {
  title: "Sign In",
  description: "Sign in to your CareerSphere account.",
  openGraph: {
    title: "Sign In | CareerSphere",
    description: "Sign in to your CareerSphere account.",
    type: "website",
    siteName: "CareerSphere",
  },
};

export default function SignInPage() {
  return <MembershipForm mode="signin" />;
}

import NotificationsClientPage from "./NotificationsClientPage";

export const metadata = {
  title: "Notifications",
  description: "Review pending profile approvals, unlocked studios, and interview reminders.",
};

export const instant = false;

export default function NotificationsPage() {
  return <NotificationsClientPage />;
}

import DocumentsLibraryClient from "./DocumentsLibraryClient";

export const metadata = {
  title: "Saved Documents",
  description: "All your saved resumes, cover letters, online portfolios, saved jobs, and wishlist items.",
};

export const instant = false;

export default function SavedDocumentsPage() {
  return <DocumentsLibraryClient />;
}

import DocumentsLibraryClient from "./DocumentsLibraryClient";

export const metadata = {
  title: "My Library | Saved Documents",
  description: "All your saved resumes, CVs, cover letters, online portfolios, saved jobs, and wishlist items.",
};

export const instant = false;

export default function SavedDocumentsPage() {
  return <DocumentsLibraryClient />;
}

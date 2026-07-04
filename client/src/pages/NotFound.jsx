import { Link } from "react-router-dom";
import { Info } from "lucide-react";
import { Seo } from "../utils/helpers.jsx";
import { EmptyState } from "../utils/components.jsx";

export default function NotFoundPage() {
  return (
    <main className="page-shell narrow">
      <Seo title="Page not found" description="This PaSSSna page could not be found." noIndex />
      <EmptyState icon={<Info />} title="Page not found" action={<Link className="primary-btn" to="/menu">Browse Menu</Link>} />
    </main>
  );
}

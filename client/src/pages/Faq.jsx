import { Seo } from "../utils/helpers.jsx";
import { PageTitle } from "../utils/components.jsx";
import { api, useAsync } from "../utils/api.js";

export default function FaqPage() {
  const { data } = useAsync(() => api("/faq"), []);
  return (
    <main className="page-shell narrow">
      <Seo title="FAQ" description="Answers about PaSSSna reservations, delivery, takeaway, dining, and custom meals." />
      <PageTitle title="FAQ" text="Common restaurant, reservation and ordering questions." />
      {(data || []).map((x) => <details className="faq" key={x.q}><summary>{x.q}</summary><p>{x.a}</p></details>)}
    </main>
  );
}

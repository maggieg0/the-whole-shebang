import { ModuleCard, PageHeader } from "@/components/ui";

export const metadata = { title: "Vault" };

const SHELVES = [
  { title: "Taxes & W-2s", blurb: "W-2s, 1099s and past returns, by year" },
  { title: "IDs & Passports", blurb: "Copies of IDs, passport, Social Security card" },
  { title: "Insurance", blurb: "Health, auto, home and life policies" },
  { title: "Medical", blurb: "Records, prescriptions, vaccine cards" },
  { title: "Car", blurb: "Title, registration, warranty, receipts" },
  { title: "Home", blurb: "Lease or deed, warranties, manuals" },
  { title: "Consumer Core Agreements", blurb: "Signed brand contracts and media kits" },
  { title: "Statements", blurb: "Bank, credit card and 401(k) statements" },
];

export default function VaultPage() {
  return (
    <>
      <PageHeader title="Vault" subtitle="A safe place for your important documents" />
      <div className="card mb-6 border-dusty bg-blush/30 p-4 text-sm text-burgundy">
        Uploading documents is coming soon. It needs private, encrypted file storage set up first, so your documents are never in a public place.
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{SHELVES.map((s) => <ModuleCard key={s.title} m={s} />)}</div>
    </>
  );
}

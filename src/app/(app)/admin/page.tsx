import { requireUser } from "@/lib/auth";
import { Card, ModuleCard, PageHeader } from "@/components/ui";
import { PasswordForm } from "@/components/PasswordForm";

export const metadata = { title: "Admin" };

export default async function AdminPage() {
  const user = await requireUser();
  return (
    <>
      <PageHeader title="Admin" subtitle="Your account, your data and how the app is running" />
      <div className="mb-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <ModuleCard m={{ title: "Notifications", blurb: "Everything that needs you, across every area", href: "/notifications" }} />
        <ModuleCard m={{ title: "System Status", blurb: "Health of the app, database and connections", href: "/status" }} />
        <ModuleCard m={{ title: "Email & Calendars", blurb: "Connect Gmail, Outlook and iCloud for your daily brief", href: "/connections" }} />
        <ModuleCard m={{ title: "Shared Access", blurb: "Let someone else see a part of your life, read-only" }} />
      </div>
      <div className="grid gap-5 lg:grid-cols-3">
        <Card title="Account">
          <dl className="space-y-2 text-sm">
            <div><dt className="label">Name</dt><dd>{user.name}</dd></div>
            <div><dt className="label">Email</dt><dd>{user.email}</dd></div>
          </dl>
        </Card>
        <Card title="Password"><PasswordForm /></Card>
        <Card title="Your data">
          <p className="mb-3 text-sm text-mocha">Download a copy of everything in the app as one file. Good to keep as a backup.</p>
          <a href="/api/export" className="btn">Download my data</a>
        </Card>
      </div>
    </>
  );
}

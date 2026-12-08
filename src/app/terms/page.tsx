import { LegalPage } from "@/components/legal/LegalPage";

export const metadata = { title: "Terms" };

export default function Terms() {
  return (
    <LegalPage title="Terms of use" updated="December 8, 2026">
      <p>The Whole Shebang is a private, personal organizer for its owner. It is provided as is, with no guarantees, and is not offered as a service to anyone else.</p>
      <p>Connected email and calendar accounts are accessed read-only and only to show the owner their own information. See the <a className="link" href="/privacy">privacy policy</a> for details.</p>
    </LegalPage>
  );
}

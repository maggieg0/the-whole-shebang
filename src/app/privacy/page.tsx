import { LegalPage } from "@/components/legal/LegalPage";

export const metadata = { title: "Privacy policy" };

export default function Privacy() {
  return (
    <LegalPage title="Privacy policy" updated="December 8, 2026">
      <p>The Whole Shebang is a private, personal organizer used by its owner. It is not offered to the public, and it has no ads, analytics or tracking.</p>
      <h2>What it reads</h2>
      <p>When the owner connects an email or calendar account (Google, Microsoft or Apple iCloud), the app gets read-only access to:</p>
      <ul>
        <li>Recent inbox messages (about the last 10 days), to find deadlines and messages that need a fast reply.</li>
        <li>Calendar events (about the next 3 weeks), to show today's schedule and work out the weather location.</li>
      </ul>
      <p>The app cannot send, delete or change any email or calendar event.</p>
      <h2>What it keeps</h2>
      <p>Only the sender, subject, a short preview and the date of messages that contain a deadline or need a reply are stored, along with calendar event titles, times and locations. Promotions and newsletters are never stored. Sign-in tokens and app passwords are encrypted. Data is kept in the app's own database and deleted when the account is disconnected.</p>
      <h2>Sharing</h2>
      <p>Nothing is sold, shared with third parties, or used for advertising or to train AI models. Data is only shown back to the owner inside the app.</p>
      <h2>Google user data</h2>
      <p>The app's use and transfer of information received from Google APIs adheres to the <a className="link" href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>, including the Limited Use requirements.</p>
      <h2>Removing access</h2>
      <p>Disconnect an account on the app's Email &amp; Calendars page, or remove access at any time from your Google, Microsoft or Apple account settings.</p>
    </LegalPage>
  );
}

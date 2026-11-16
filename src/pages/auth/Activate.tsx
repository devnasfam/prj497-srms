import { EmailLinkForm } from './EmailLinkForm';

export default function Activate() {
  return (
    <EmailLinkForm
      title="Activate your account"
      intro="For staff, and for students already on the institution's record. Enter the email on your institutional record and we will send a link for setting your password."
      submitLabel="Send activation link"
    />
  );
}

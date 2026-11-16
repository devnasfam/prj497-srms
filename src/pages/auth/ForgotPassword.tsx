import { EmailLinkForm } from './EmailLinkForm';

export default function ForgotPassword() {
  return <EmailLinkForm title="Reset your password" intro="Enter your email and we will send a link for choosing a new password." submitLabel="Send reset link" />;
}

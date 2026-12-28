import { redirect } from "next/navigation";

/** Das interne Nachrichtensystem wurde entfernt – alte Links (z. B. aus Benachrichtigungen) führen zur Übersicht. */
export default function MessagesRemoved() {
  redirect("/dashboard");
}

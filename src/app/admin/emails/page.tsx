import React from "react";
import { EmailsManagerClient } from "@/components/admin/emails/EmailsManagerClient";

export const metadata = {
  title: "Email & Campaigns | Timex Ceramic Admin",
  description: "Manage automated abandoned cart reminders, promotional email templates, and campaign delivery logs.",
};

export default function AdminEmailsPage() {
  return <EmailsManagerClient />;
}


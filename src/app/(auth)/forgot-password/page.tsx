import type { Metadata } from "next";
import { ForgotForm } from "@/components/auth";
export const metadata: Metadata = { title: "Reset your password" };
export default function Forgot() { return <ForgotForm />; }

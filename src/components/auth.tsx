"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Bike, ShieldCheck, Store, User } from "lucide-react";
import { toast } from "sonner";
import { api, ApiError, messageOf } from "@/lib/api";
import { AREA_NAMES, CUISINES } from "@/lib/catalog";
import { DEMO_ACCOUNTS, ROLES, type Role } from "@/lib/demo";
import { Button } from "./ui/button";
import { Chip, Field, Input, Select } from "./ui/form";

const ROLE_ICON = { customer: User, restaurant: Store, delivery: Bike, admin: ShieldCheck };
/** Only same-site paths. Anything else would let a crafted link send people elsewhere after login. */
const safeNext = (next: string | null) => (next && /^\/(?![/\\])/.test(next) ? next : null);
const link = "font-semibold text-brand-ink underline underline-offset-4";

function useSubmit() {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const submit = async (fn: () => Promise<void>) => {
    setBusy(true); setErrors({});
    try { await fn(); } catch (e) { setErrors(e instanceof ApiError && Object.keys(e.fields).length ? e.fields : { form: messageOf(e) }); setBusy(false); }
  };
  return { errors, busy, submit, setBusy };
}
const FormError = ({ text }: { text?: string }) => (text ? <p role="alert" className="rounded-xl bg-red-soft px-4 py-3 text-red">{text}</p> : null);

export function useDemoLogin() {
  const router = useRouter();
  const [busy, setBusy] = useState<Role | null>(null);
  const enter = async (role: Role, next?: string | null) => {
    setBusy(role);
    try { const { home } = await api<{ home: string }>("/demo/login", "POST", { role }); router.push(next ?? home); router.refresh(); } catch (e) { toast.error(messageOf(e)); setBusy(null); }
  };
  return { busy, enter };
}

export function LoginForm({ demo, role, next }: { demo: boolean; role: string; next: string | null }) {
  const router = useRouter();
  const { errors, busy, submit } = useSubmit();
  const demoLogin = useDemoLogin();
  const [v, setV] = useState({ email: "", password: "" });
  const target = safeNext(next);
  return (
    <>
      <h1 className="display text-4xl">Welcome back</h1>
      <p className="mt-2 text-muted">{role === "restaurant" ? "Sign in to your partner account." : role === "delivery" ? "Sign in to your delivery account." : role === "admin" ? "Sign in as an administrator." : "Sign in to order, track and reorder."}</p>
      <form noValidate className="mt-7 grid gap-4" onSubmit={(e) => { e.preventDefault(); void submit(async () => { const r = await api<{ role: Role }>("/auth/login", "POST", v); router.push(r.role === role || r.role === "customer" ? target ?? DEMO_ACCOUNTS[r.role].home : DEMO_ACCOUNTS[r.role].home); router.refresh(); }); }}>
        <FormError text={errors.form} />
        <Field label="Email" error={errors.email}>{(p) => <Input {...p} type="email" autoComplete="email" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} />}</Field>
        <Field label="Password" error={errors.password}>{(p) => <Input {...p} type="password" autoComplete="current-password" value={v.password} onChange={(e) => setV({ ...v, password: e.target.value })} />}</Field>
        <Button type="submit" size="lg" loading={busy}>Log in</Button>
      </form>
      <div className="mt-4 flex justify-between text-[0.95rem]"><Link href="/forgot-password" className="text-muted underline underline-offset-4">Forgot password?</Link><Link href={`/signup${role === "restaurant" || role === "delivery" ? `?role=${role}` : ""}`} className={link}>Create an account</Link></div>
      {demo && (
        <section className="mt-10 border-t border-line pt-6" aria-labelledby="demo">
          <h2 id="demo" className="font-semibold">Try a demo account</h2>
          <p className="text-sm text-muted">Sample data only. These buttons exist only in demo mode.</p>
          <div className="mt-3 grid grid-cols-2 gap-2">{ROLES.map((r) => { const Icon = ROLE_ICON[r]; return <Button key={r} variant={r === role ? "soft" : "outline"} className="justify-start" loading={demoLogin.busy === r} disabled={Boolean(demoLogin.busy)} onClick={() => demoLogin.enter(r, r === role ? target : null)}>{demoLogin.busy !== r && <Icon aria-hidden />}{DEMO_ACCOUNTS[r].label.split(" ")[0]}</Button>; })}</div>
        </section>
      )}
    </>
  );
}

type SignupRole = "customer" | "restaurant" | "delivery";
export function SignupForm({ initialRole, next }: { initialRole: SignupRole; next: string | null }) {
  const router = useRouter();
  const { errors, busy, submit } = useSubmit();
  const [role, setRole] = useState(initialRole);
  const [v, setV] = useState({ fullName: "", email: "", password: "", restaurantName: "", cuisine: CUISINES[0] as string, area: AREA_NAMES[0] as string, addressLine: "", vehicle: "", plate: "" });
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV({ ...v, [k]: e.target.value });
  const text = (k: keyof typeof v, label: string, props: React.ComponentProps<"input"> = {}, hint?: string) => <Field label={label} error={errors[k]} hint={hint}>{(p) => <Input {...p} {...props} value={v[k]} onChange={set(k)} />}</Field>;
  return (
    <>
      <h1 className="display text-4xl">{role === "restaurant" ? "Add your restaurant" : role === "delivery" ? "Deliver with FoodFlow" : "Create your account"}</h1>
      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Account type">{([["customer", "Order food"], ["restaurant", "Sell food"], ["delivery", "Deliver"]] as const).map(([r, label]) => <Chip key={r} active={role === r} onClick={() => setRole(r)}>{label}</Chip>)}</div>
      <form noValidate className="mt-6 grid gap-4" onSubmit={(e) => { e.preventDefault(); void submit(async () => { await api("/auth/signup", "POST", { role, ...v }); router.push(role === "customer" ? safeNext(next) ?? "/" : DEMO_ACCOUNTS[role].home); router.refresh(); }); }}>
        <FormError text={errors.form} />
        {text("fullName", "Your name", { autoComplete: "name" })}
        {text("email", "Email", { type: "email", autoComplete: "email" })}
        {text("password", "Password", { type: "password", autoComplete: "new-password" }, "At least 8 characters.")}
        {role === "restaurant" && <>
          {text("restaurantName", "Restaurant name")}
          <div className="grid grid-cols-2 gap-3">
            <Field label="Main cuisine" error={errors.cuisine}>{(p) => <Select {...p} value={v.cuisine} onChange={set("cuisine")}>{CUISINES.map((c) => <option key={c}>{c}</option>)}</Select>}</Field>
            <Field label="Area" error={errors.area}>{(p) => <Select {...p} value={v.area} onChange={set("area")}>{AREA_NAMES.map((c) => <option key={c}>{c}</option>)}</Select>}</Field>
          </div>
          {text("addressLine", "Street address")}
          <p className="text-sm text-muted">Our team reviews new restaurants before they go live. You can set up your menu while you wait.</p>
        </>}
        {role === "delivery" && <div className="grid grid-cols-2 gap-3">{text("vehicle", "Vehicle", { placeholder: "Scooter" })}{text("plate", "Number plate", { placeholder: "KA 01 AB 1234" })}</div>}
        <Button type="submit" size="lg" loading={busy}>Create account</Button>
      </form>
      <p className="mt-4 text-[0.95rem] text-muted">Already have an account? <Link href={`/login${role === "customer" ? "" : `?role=${role}`}`} className={link}>Log in</Link></p>
    </>
  );
}

export function ForgotForm() {
  const { errors, busy, submit, setBusy } = useSubmit();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState<{ demoLink?: string; noEmail?: true } | null>(null);
  if (sent?.noEmail && !sent.demoLink) return <div role="status"><h1 className="display text-4xl">Email is not set up</h1><p className="mt-3 text-muted">This site cannot send reset links yet, so nothing was sent. On the demo site you can create a new account instead.</p></div>;
  if (sent) return <div role="status"><h1 className="display text-4xl">Check your email</h1><p className="mt-3 text-muted">If {email} has an account, a reset link is on its way. It works for 30 minutes.</p>{sent.demoLink && <p className="mt-5 rounded-2xl bg-amber-soft p-4 text-amber-ink">Demo mode sends no email. <Link href={sent.demoLink} className="font-semibold underline underline-offset-4">Open the reset link</Link></p>}</div>;
  return (
    <>
      <h1 className="display text-4xl">Reset your password</h1><p className="mt-2 text-muted">Enter your email and we will send you a link.</p>
      <form noValidate className="mt-7 grid gap-4" onSubmit={(e) => { e.preventDefault(); void submit(async () => { setSent(await api("/auth/forgot", "POST", { email })); setBusy(false); }); }}>
        <FormError text={errors.form} />
        <Field label="Email" error={errors.email}>{(p) => <Input {...p} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
        <Button type="submit" size="lg" loading={busy}>Send reset link</Button>
      </form>
      <Link href="/login" className="mt-4 text-muted underline underline-offset-4">Back to log in</Link>
    </>
  );
}
export function ResetForm({ token }: { token: string }) {
  const router = useRouter();
  const { errors, busy, submit } = useSubmit();
  const [password, setPassword] = useState("");
  return (
    <>
      <h1 className="display text-4xl">Choose a new password</h1>
      <form noValidate className="mt-7 grid gap-4" onSubmit={(e) => { e.preventDefault(); void submit(async () => { await api("/auth/reset", "POST", { token, password }); toast.success("Password changed. Log in with it now."); router.push("/login"); }); }}>
        <FormError text={errors.form ?? (errors.token && "This link is incomplete. Request a new one.")} />
        <Field label="New password" error={errors.password} hint="At least 8 characters. This signs you out everywhere else.">{(p) => <Input {...p} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />}</Field>
        <Button type="submit" size="lg" loading={busy}>Change password</Button>
      </form>
    </>
  );
}

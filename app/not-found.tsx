import Link from "next/link";

export default function NotFound() {
  return (
    <div className="wrap py-24">
      <p className="caption">404</p>
      <h1 className="mt-3 text-[24px] font-medium">There is no page at this address</h1>
      <p className="mt-3 text-[14px] text-muted">
        Go to the <Link href="/" className="text-accent-hi underline-offset-4 hover:underline">overview</Link> or{" "}
        <Link href="/scan" className="text-accent-hi underline-offset-4 hover:underline">scan an address</Link>.
      </p>
    </div>
  );
}

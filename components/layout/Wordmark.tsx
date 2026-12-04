import Image from "next/image";

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <Image src="/logo-mark.png" alt="" width={288} height={256} className="h-[19px] w-auto" priority />
      <span className="text-[16px] font-medium tracking-[-0.02em]">QuantDash</span>
    </span>
  );
}

import QRCode from "qrcode";

/**
 * Admin only: a QR code for the product's page on the website, with a PNG download
 * (for labels, packs, shelf cards). Shown on the product's edit page once the product is saved.
 */
export async function ProductQr({ url, slug, name }: { url: string; slug: string; name: string }) {
  const opts = { errorCorrectionLevel: "M" as const, margin: 2, color: { dark: "#174D36", light: "#FFFFFF" } };
  const [svg, png] = await Promise.all([QRCode.toString(url, { ...opts, type: "svg" }), QRCode.toDataURL(url, { ...opts, width: 1024 })]);
  return (
    <section aria-label="Product QR code" className="mb-6 flex flex-col gap-4 rounded-2xl border border-[#e3e8e5] bg-white p-4 sm:flex-row sm:items-center">
      <div className="h-36 w-36 shrink-0 rounded-xl border border-[#e3e8e5] p-1.5 [&>svg]:h-full [&>svg]:w-full" role="img" aria-label={`QR code for ${name}`} dangerouslySetInnerHTML={{ __html: svg }} />
      <div className="min-w-0">
        <p className="font-semibold text-[#1f3d2b]">Product QR code</p>
        <p className="mt-0.5 text-sm text-[#56685d]">Scanning it opens this product on the website.</p>
        <p className="mt-1 break-all text-sm text-[#2e6b47]">{url}</p>
        <a href={png} download={`${slug}-qr.png`} className="a-btn-ghost mt-3 inline-flex">Download QR (PNG)</a>
      </div>
    </section>
  );
}

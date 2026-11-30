import Link from "next/link";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { requireArea } from "@/lib/auth";
import { db } from "@/lib/db";
import { productTypes } from "@/lib/catalog";
import { Flash, PageHeader } from "@/components/admin/PageHeader";
import { ProductForm } from "@/components/admin/ProductForm";
import { ProductQr } from "@/components/admin/ProductQr";
import { ConfirmButton } from "@/components/admin/ui";
import { deleteProduct } from "../actions";

export default async function EditProduct({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  await requireArea("products");
  const { id } = await params;
  const { saved } = await searchParams;
  const [p, concerns, types] = await Promise.all([
    db.product.findUnique({ where: { id }, include: { variants: { orderBy: { sortOrder: "asc" } }, concerns: true } }),
    db.concern.findMany({ orderBy: { sortOrder: "asc" } }),
    productTypes(),
  ]);
  if (!p) notFound();
  // Product link for the QR: the site address the admin is using (falls back to NEXT_PUBLIC_SITE_URL)
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const base = host ? `${h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https")}://${host}` : (process.env.NEXT_PUBLIC_SITE_URL ?? "");
  const productUrl = `${base.replace(/\/$/, "")}/product/${p.slug}`;

  return (
    <>
      <PageHeader title={p.name} subtitle={`/product/${p.slug}`}>
        <Link href={`/product/${p.slug}`} target="_blank" className="a-btn-ghost">View on website ↗</Link>
        <form action={deleteProduct.bind(null, p.id)}>
          <ConfirmButton message={`Delete ${p.name}? If it has orders it will be hidden instead.`}>Delete</ConfirmButton>
        </form>
      </PageHeader>
      <Flash show={!!saved}>Saved. Changes are live on the website.</Flash>
      <ProductQr url={productUrl} slug={p.slug} name={p.name} />
      <ProductForm
        concerns={concerns.map((c) => ({ id: c.id, name: c.name }))}
        types={types}
        product={{
          id: p.id,
          name: p.name,
          slug: p.slug,
          type: p.type,
          brand: p.brand ?? "",
          shortDesc: p.shortDesc,
          description: p.description,
          ingredients: p.ingredients,
          dosage: p.dosage,
          benefits: p.benefits,
          faqs: (Array.isArray(p.faqs) ? p.faqs : []) as { q: string; a: string }[],
          images: p.images,
          storyImages: p.storyImages,
          videoUrl: p.videoUrl ?? "",
          isActive: p.isActive,
          isBestseller: p.isBestseller,
          sortOrder: p.sortOrder,
          seoTitle: p.seoTitle ?? "",
          seoDesc: p.seoDesc ?? "",
          concernIds: p.concerns.map((c) => c.concernId),
          variants: p.variants.map((v) => ({ id: v.id, label: v.label, mrp: v.mrp, price: v.price, stock: v.stock, sku: v.sku ?? "" })),
        }}
      />
    </>
  );
}
